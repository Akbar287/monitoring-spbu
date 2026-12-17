"""Runtime compatibility and isolation tests. No database or gateway required."""

import contextlib
import ast
import copy
import importlib.util
import io
import json
import os
import subprocess
import sys
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest import mock


PACKAGE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PACKAGE / 'scripts'))
import check_km_approval as checker
from km_runtime import runtime_event
from resolve_km_approval_sender import GROUP, ResolutionError


LEGACY_CONTEXT = '''
from contextvars import ContextVar
_SESSION_USER_ID: ContextVar = ContextVar("HERMES_SESSION_USER_ID", default=None)
def set_session_vars(user_id="", chat_id="", platform=""):
    return [_SESSION_USER_ID.set(user_id)]
'''
LEGACY_RUN = '''
class Gateway:
    async def handle_message(self, event):
        source = event.source
        context = build_session_context(source, self.config, session_entry)
        tokens = self._set_session_env(context)
    def _set_session_env(self, context):
        return set_session_vars(
            platform=context.source.platform.value,
            chat_id=context.source.chat_id,
            user_id=context.source.user_id or "",
        )
'''
LEGACY_SESSION = '''
def build_session_context(source, config, session_entry=None):
    return SessionContext(source=source)
'''
FORWARDED_RUN = LEGACY_RUN.replace(
    'async def handle_message(self, event):\n        source = event.source\n        context = build_session_context(source, self.config, session_entry)\n        tokens = self._set_session_env(context)',
    'async def _handle_message(self, event: MessageEvent):\n        source = event.source\n        await self._handle_message_with_agent(event, source, _quick_key, _run_generation)\n    async def _handle_message_with_agent(self, event, source, _quick_key: str, run_generation: int):\n        context = build_session_context(source, self.config, session_entry)\n        tokens = self._set_session_env(context)',
).replace('context.source.user_id or ""', 'str(context.source.user_id) if context.source.user_id else ""')
THREAD_RECOVERY_RUN = FORWARDED_RUN.replace('class Gateway:', 'class GatewayRunner:').replace(
    '        context = build_session_context(source,',
    '        if recovered:\n            source = dataclasses.replace(source, thread_id=recovered)\n        context = build_session_context(source,')
OLD_EVENT_LOOP = """    event_bound = False
    for fn in ast.walk(run_tree):
        if not isinstance(fn, (ast.FunctionDef, ast.AsyncFunctionDef)):
            continue
        nodes = list(ast.walk(fn))
        has_event_source = any(
            isinstance(node, ast.Assign) and _path(node.value) == 'event.source'
            and any(_path(target) == 'source' for target in node.targets) for node in nodes)
        builds_context = any(
            isinstance(node, ast.Assign) and any(_path(target) == 'context' for target in node.targets)
            and isinstance(node.value, ast.Call) and _path(node.value.func) == 'build_session_context'
            and node.value.args and _path(node.value.args[0]) == 'source' for node in nodes)
        binds_context = any(
            isinstance(node, ast.Call) and _path(node.func) == 'self._set_session_env'
            and node.args and _path(node.args[0]) == 'context' for node in nodes)
        if has_event_source and builds_context and binds_context:
            event_bound = True
            break
"""
ACTOR_CONTEXT = '''
from contextvars import ContextVar
_ACTOR_ID = ContextVar("HERMES_SESSION_ACTOR_ID", default=None)
'''
LID = '131684267765907@lid'
PHONE = '6289991234567'


class RuntimeFixture:
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix='km-runtime-test-')
        self.root = Path(self.temporary.name).resolve()
        (self.root / 'gateway').mkdir()
        self.write_sources()
        self.env = {
            'HERMES_SESSION_PLATFORM': 'whatsapp',
            'HERMES_SESSION_CHAT_TYPE': 'group',
            'HERMES_SESSION_CHAT_ID': GROUP,
            'HERMES_SESSION_USER_ID': LID,
        }

    def tearDown(self):
        self.temporary.cleanup()

    def write_sources(self, context=LEGACY_CONTEXT, run=LEGACY_RUN, session=LEGACY_SESSION):
        for name, text in [('session_context.py', context), ('run.py', run), ('session.py', session)]:
            (self.root / 'gateway' / name).write_text(text)

    def event(self, env=None):
        return runtime_event(self.env if env is None else env, self.root)

    def assert_status(self, status, operation):
        with self.assertRaises(ResolutionError) as raised:
            operation()
        self.assertEqual(raised.exception.status, status)


class RuntimeTests(RuntimeFixture, unittest.TestCase):
    def test_legacy_lid_used_without_actor_or_message_id(self):
        result = self.event()
        self.assertEqual(result['sender_id'], LID)
        self.assertEqual(result['runtime_sender_field'], 'HERMES_SESSION_USER_ID')
        self.assertIsNone(result['message_id'])
        self.assertTrue(result['runtime_context_checked'])

    def test_message_id_is_taken_from_same_process(self):
        result = self.event({**self.env, 'HERMES_SESSION_MESSAGE_ID': 'same-event'})
        self.assertEqual(result['message_id'], 'same-event')

    def test_reported_server_conditional_string_export_is_accepted(self):
        self.write_sources(run=LEGACY_RUN.replace(
            'context.source.user_id or ""',
            'str(context.source.user_id) if context.source.user_id else ""'))
        self.assertEqual(self.event()['sender_id'], LID)

    def test_string_conversion_of_same_source_is_accepted(self):
        self.write_sources(run=LEGACY_RUN.replace(
            'context.source.user_id or ""', 'str(context.source.user_id)'))
        self.assertEqual(self.event()['sender_id'], LID)

    def test_conditional_conversion_cannot_substitute_stored_owner(self):
        self.write_sources(run=LEGACY_RUN.replace(
            'context.source.user_id or ""',
            'str(stored_source.user_id) if context.source.user_id else ""'))
        self.assert_status('LEGACY_BINDING_UNCONFIRMED', self.event)

    def test_conditional_conversion_cannot_fallback_to_owner(self):
        self.write_sources(run=LEGACY_RUN.replace(
            'context.source.user_id or ""',
            'str(context.source.user_id) if context.source.user_id else previous_owner'))
        self.assert_status('LEGACY_BINDING_UNCONFIRMED', self.event)

    def test_conversion_with_extra_arguments_not_accepted(self):
        self.write_sources(run=LEGACY_RUN.replace(
            'context.source.user_id or ""', 'str(context.source.user_id, another_source)'))
        self.assert_status('LEGACY_BINDING_UNCONFIRMED', self.event)

    def test_empty_optional_actor_on_legacy_does_not_hide_user(self):
        self.assertEqual(self.event({**self.env, 'HERMES_SESSION_ACTOR_ID': ''})['sender_id'], LID)

    def test_foreign_nonempty_actor_on_legacy_rejected(self):
        self.assert_status('RUNTIME_FIELD_CONFLICT', lambda: self.event({
            **self.env, 'HERMES_SESSION_ACTOR_ID': '6281111111111@s.whatsapp.net'}))

    def test_new_adapter_uses_actor_instead_of_route_owner(self):
        self.write_sources(context=ACTOR_CONTEXT)
        actor = '6281111111111@s.whatsapp.net'
        result = self.event({**self.env, 'HERMES_SESSION_ACTOR_ID': actor})
        self.assertEqual(result['sender_id'], actor)
        self.assertEqual(result['runtime_sender_field'], 'HERMES_SESSION_ACTOR_ID')

    def test_new_adapter_cleared_actor_never_uses_route(self):
        self.write_sources(context=ACTOR_CONTEXT)
        for actor in (None, ''):
            env = dict(self.env)
            if actor is not None:
                env['HERMES_SESSION_ACTOR_ID'] = actor
            self.assert_status('ACTOR_CONTEXT_MISSING', lambda env=env: self.event(env))

    def test_context_var_names_tuple_recognized(self):
        self.write_sources(context='names = ("HERMES_SESSION_ACTOR_ID", "HERMES_SESSION_USER_ID")')
        self.assert_status('ACTOR_CONTEXT_MISSING', self.event)

    def test_actor_in_comment_does_not_disable_legacy_adapter(self):
        self.write_sources(context=LEGACY_CONTEXT + '\n# HERMES_SESSION_ACTOR_ID is a newer field.\n')
        self.assertEqual(self.event()['sender_id'], LID)

    def test_shell_without_gateway_metadata_is_not_an_event(self):
        self.assert_status('EVENT_CONTEXT_MISSING', lambda: self.event({}))

    def test_cli_is_not_whatsapp(self):
        self.assert_status('RUNTIME_NOT_WHATSAPP', lambda: self.event({**self.env, 'HERMES_SESSION_PLATFORM': 'cli'}))

    def test_report_group_not_recording_scope(self):
        self.assert_status('GROUP_NOT_ALLOWED', lambda: self.event({**self.env, 'HERMES_SESSION_CHAT_ID': '120363431240237632@g.us'}))

    def test_non_group_context_denied(self):
        self.assert_status('RUNTIME_NOT_GROUP', lambda: self.event({**self.env, 'HERMES_SESSION_CHAT_TYPE': 'dm'}))

    def test_cron_route_cannot_be_current_human_actor(self):
        self.assert_status('RUNTIME_NOT_INBOUND', lambda: self.event({**self.env, 'HERMES_CRON_SESSION': '1'}))
        self.assert_status('RUNTIME_NOT_INBOUND', lambda: self.event({**self.env, 'HERMES_SESSION_SOURCE': 'cron'}))

    def test_missing_legacy_sender_not_rebuilt_from_session_key(self):
        env = {**self.env, 'HERMES_SESSION_USER_ID': '', 'HERMES_SESSION_KEY': 'group:' + GROUP + ':' + LID}
        self.assert_status('EVENT_CONTEXT_MISSING', lambda: self.event(env))

    def test_untyped_numeric_id_is_not_guessed_phone(self):
        self.assert_status('SENDER_INVALID', lambda: self.event({**self.env, 'HERMES_SESSION_USER_ID': '131684267765907'}))

    def test_unknown_or_invalid_source_does_not_enable_fallback(self):
        self.write_sources(context='not valid python !')
        self.assert_status('RUNTIME_ADAPTER_UNSUPPORTED', self.event)

    def test_global_environment_assignment_is_not_per_task_binding(self):
        self.write_sources(context=LEGACY_CONTEXT.replace('_SESSION_USER_ID.set(user_id)', 'os.environ.update({"HERMES_SESSION_USER_ID": user_id})'))
        self.assert_status('LEGACY_BINDING_UNCONFIRMED', self.event)

    def test_saved_owner_is_not_accepted_as_source(self):
        self.write_sources(run=LEGACY_RUN.replace('source = event.source', 'source = session_entry.origin'))
        self.assert_status('LEGACY_BINDING_UNCONFIRMED', self.event)

    def test_fallback_to_previous_owner_is_not_accepted(self):
        self.write_sources(run=LEGACY_RUN.replace('context.source.user_id or ""', 'context.source.user_id or previous_owner'))
        self.assert_status('LEGACY_BINDING_UNCONFIRMED', self.event)

    def test_other_context_export_is_not_accepted(self):
        self.write_sources(run=LEGACY_RUN.replace('context.source.user_id or ""', 'stored_source.user_id or ""'))
        self.assert_status('LEGACY_BINDING_UNCONFIRMED', self.event)

    def test_two_tool_contexts_do_not_share_actor(self):
        identifiers = [str(131684267765000 + i) + '@lid' for i in range(16)]
        def read(sender):
            return self.event({**self.env, 'HERMES_SESSION_USER_ID': sender})['sender_id']
        with ThreadPoolExecutor(max_workers=4) as pool:
            self.assertEqual(list(pool.map(read, identifiers)), identifiers)

    def test_checker_passes_exported_lid_and_resolved_phone_to_psql(self):
        session = self.root / 'session'
        session.mkdir()
        (session / ('lid-mapping-' + LID.split('@')[0] + '_reverse.json')).write_text(json.dumps(PHONE))
        completed = subprocess.CompletedProcess([], 0, json.dumps({'status': 'VERIFIED', 'boleh_menyetujui': True}), '')
        with mock.patch.object(checker.subprocess, 'run', return_value=completed) as execute:
            result = checker.check_runtime(self.env, self.root, session)
        argv = execute.call_args.args[0]
        self.assertIn('event_sender_id=' + LID, argv)
        self.assertIn('normalized_phone=' + PHONE, argv)
        self.assertIn('event_message_id=', argv)
        self.assertIn('PGOPTIONS=-c default_transaction_read_only=on', argv)
        self.assertTrue(result['backend_checked'])
        self.assertTrue(result['runtime_context_checked'])
        self.assertNotIn(LID, json.dumps(result))
        self.assertNotIn(PHONE, json.dumps(result))
        self.assertFalse(result['approval_changed'])

    def test_unconfirmed_binding_never_reaches_database(self):
        self.write_sources(run=LEGACY_RUN.replace('context.source.user_id or ""', 'old_owner'))
        with mock.patch.object(checker.subprocess, 'run') as execute:
            result = checker.check_runtime(self.env, self.root)
        self.assertEqual(result['status'], 'LEGACY_BINDING_UNCONFIRMED')
        self.assertFalse(result['backend_checked'])
        execute.assert_not_called()

    def test_cli_default_reads_runtime_without_model_identity_arguments(self):
        output = io.StringIO()
        result = {'status': 'VERIFIED', 'boleh_menyetujui': True, 'runtime_context_checked': True}
        with mock.patch.object(sys, 'argv', ['check_km_approval.py']), mock.patch.object(checker, 'check_runtime', return_value=result) as read, contextlib.redirect_stdout(output):
            self.assertEqual(checker.main(), 0)
        read.assert_called_once()
        self.assertEqual(json.loads(output.getvalue()), result)

    def test_runtime_and_explicit_metadata_cannot_be_mixed(self):
        with mock.patch.object(sys, 'argv', ['check_km_approval.py', '--from-runtime', '--sender-id', LID]), mock.patch.object(checker, 'check_runtime') as read, contextlib.redirect_stdout(io.StringIO()) as output:
            self.assertEqual(checker.main(), 1)
        self.assertEqual(json.loads(output.getvalue())['status'], 'CONTEXT_SOURCE_CONFLICT')
        read.assert_not_called()


class InstallerTests(unittest.TestCase):
    def test_upgrade_from_v1_preserves_old_skill_and_adds_v2_once(self):
        spec = importlib.util.spec_from_file_location('installer_v2', PACKAGE / 'install.py')
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        with tempfile.TemporaryDirectory(prefix='km-v2-upgrade-test-') as directory:
            root = Path(directory).resolve()
            skill = root / 'skill'
            skill.mkdir()
            old = '---\nname: spbu-kualitas-minyak\n---\nExisting custom rules\n<!-- km-approval-fix-v1 -->\nOld addendum\n'
            (skill / 'SKILL.md').write_text(old)
            with contextlib.redirect_stdout(io.StringIO()):
                backup = module.install(skill, PACKAGE, root / 'backups', True)
                rerun = module.install(skill, PACKAGE, root / 'backups', True)
            self.assertEqual((backup / 'SKILL.md').read_text(), old)
            updated = (skill / 'SKILL.md').read_text()
            self.assertTrue(updated.startswith(old))
            self.assertEqual(updated.count('<!-- km-approval-fix-v2 -->'), 1)
            self.assertIn('--from-runtime', updated)
            self.assertTrue((skill / 'scripts/km_runtime.py').is_file())
            self.assertIsNone(rerun)


class ForwardedRuntimeTests(RuntimeFixture, unittest.TestCase):
    def setUp(self):
        super().setUp()
        self.write_sources(run=FORWARDED_RUN)

    def test_reported_two_method_flow_uses_current_lid(self):
        self.assertEqual(self.event()['sender_id'], LID)

    def test_keyword_forwarding_uses_same_event_source(self):
        self.write_sources(run=FORWARDED_RUN.replace(
            'self._handle_message_with_agent(event, source, _quick_key, _run_generation)',
            'self._handle_message_with_agent(event=event, source=source, _quick_key=_quick_key, run_generation=_run_generation)'))
        self.assertEqual(self.event()['sender_id'], LID)

    def test_other_event_argument_is_rejected(self):
        self.write_sources(run=FORWARDED_RUN.replace(
            'self._handle_message_with_agent(event, source,', 'self._handle_message_with_agent(other_event, source,'))
        self.assert_status('LEGACY_BINDING_UNCONFIRMED', self.event)

    def test_other_source_argument_is_rejected(self):
        self.write_sources(run=FORWARDED_RUN.replace(
            'self._handle_message_with_agent(event, source,', 'self._handle_message_with_agent(event, stored_source,'))
        self.assert_status('LEGACY_BINDING_UNCONFIRMED', self.event)

    def test_source_overwritten_before_forwarding_is_rejected(self):
        self.write_sources(run=FORWARDED_RUN.replace(
            'source = event.source', 'source = event.source\n        source = stored_source'))
        self.assert_status('LEGACY_BINDING_UNCONFIRMED', self.event)

    def test_worker_cannot_replace_forwarded_source(self):
        self.write_sources(run=FORWARDED_RUN.replace(
            'context = build_session_context(source,', 'source = stored_source\n        context = build_session_context(source,'))
        self.assert_status('LEGACY_BINDING_UNCONFIRMED', self.event)

    def test_worker_cannot_replace_built_context(self):
        self.write_sources(run=FORWARDED_RUN.replace(
            'tokens = self._set_session_env(context)', 'context = saved_context\n        tokens = self._set_session_env(context)'))
        self.assert_status('LEGACY_BINDING_UNCONFIRMED', self.event)

    def test_unpacked_arguments_do_not_prove_correspondence(self):
        self.write_sources(run=FORWARDED_RUN.replace(
            'self._handle_message_with_agent(event, source, _quick_key, _run_generation)',
            'self._handle_message_with_agent(*saved_arguments)'))
        self.assert_status('LEGACY_BINDING_UNCONFIRMED', self.event)


class HotfixTests(RuntimeFixture, unittest.TestCase):
    def setUp(self):
        super().setUp()
        spec = importlib.util.spec_from_file_location('string_export_hotfix', PACKAGE.parent / 'patch_runtime_string_export.py')
        self.hotfix = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.hotfix)
        self.target = self.root / 'skill/km_runtime.py'
        self.target.parent.mkdir()
        self.backups = self.root / 'backups'
        self.write_sources(run=LEGACY_RUN.replace(
            'context.source.user_id or ""',
            'str(context.source.user_id) if context.source.user_id else ""'))

    def old_module(self, bool_guard=False):
        current = (PACKAGE / 'scripts/km_runtime.py').read_text()
        tree = ast.parse(current)
        value_fn = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == '_source_value')
        old = '''def _source_value(node, expected):
    if _path(node) == expected:
        return True
    if isinstance(node, ast.BoolOp) and isinstance(node.op, ast.Or) and len(node.values) == 2:
        return (_path(node.values[0]) == expected
                and isinstance(node.values[1], ast.Constant) and node.values[1].value == '')
    return False
'''
        lines = current.splitlines(keepends=True)
        current = ''.join(lines[:value_fn.lineno-1]) + old + ''.join(lines[value_fn.end_lineno:])
        # Recreate the pre-hotfix v2 guard, including its one-function assumption.
        current = current.replace('    event_bound = _event_context_bound(run_tree)\n', OLD_EVENT_LOOP)
        current_tree = ast.parse(current)
        helper = next(n for n in current_tree.body if isinstance(n, ast.FunctionDef) and n.name == '_event_context_bound')
        current_lines = current.splitlines(keepends=True)
        current = ''.join(current_lines[:helper.lineno-1]) + ''.join(current_lines[helper.end_lineno:])
        if bool_guard:
            tree = ast.parse(current)
            functions = [copy.deepcopy(n) for n in tree.body if isinstance(n, ast.FunctionDef)
                         and n.name in ('_path', '_source_value', '_legacy_contract_checks')]
            guard = next(n for n in functions if n.name == '_legacy_contract_checks')
            guard.name = '_legacy_contract'
            guard.body[-1] = ast.Return(value=ast.parse(
                'declaration and setter and len(bindings) == 1 and context_from_source and event_bound', mode='eval').body)
            functions.append(ast.parse('def runtime_event(*args):\n    pass').body[0])
            current = 'import ast\n' + ast.unparse(ast.fix_missing_locations(ast.Module(body=functions, type_ignores=[]))) + '\n'
        self.target.write_text(current)
        return current

    def test_hotfix_dry_run_checks_reported_server_source_without_writing(self):
        original = self.old_module()
        result = self.hotfix.patch(self.target, self.root, self.backups)
        self.assertEqual(result['status'], 'READY')
        self.assertFalse(result['adapter_checks_before']['exactly_one_export_binding_from_context_source'])
        self.assertTrue(all(result['adapter_checks_after'].values()))
        self.assertEqual(self.target.read_text(), original)
        self.assertFalse(self.backups.exists())

    def test_hotfix_original_bool_guard_is_supported(self):
        self.old_module(bool_guard=True)
        result = self.hotfix.patch(self.target, self.root, self.backups)
        self.assertEqual(result['status'], 'READY')
        self.assertTrue(all(result['adapter_checks_after'].values()))

    def test_hotfix_backup_exact_and_repeat_no_changes(self):
        original = self.old_module()
        result = self.hotfix.patch(self.target, self.root, self.backups, True)
        self.assertEqual(result['status'], 'PATCH_APPLIED')
        self.assertEqual(Path(result['backup']).read_text(), original)
        self.assertFalse(result['database_checked'])
        self.assertFalse(result['approval_changed'])
        again = self.hotfix.patch(self.target, self.root, self.backups, True)
        self.assertEqual(again['status'], 'ALREADY_PATCHED')
        self.assertEqual(len(list(self.backups.iterdir())), 1)

    def test_hotfix_stops_before_writing_if_another_binding_check_fails(self):
        original = self.old_module()
        self.write_sources(run=LEGACY_RUN.replace('source = event.source', 'source = saved_owner'))
        result = self.hotfix.patch(self.target, self.root, self.backups, True)
        self.assertEqual(result['status'], 'CONTRACT_STILL_UNRECOGNIZED')
        self.assertFalse(result['adapter_checks_after']['event_builds_and_binds_context'])
        self.assertEqual(self.target.read_text(), original)
        self.assertFalse(self.backups.exists())

    def test_hotfix_atomic_failure_leaves_original_and_backup(self):
        original = self.old_module()
        with mock.patch.object(self.hotfix.os, 'replace', side_effect=OSError('write failed')):
            with self.assertRaises(OSError):
                self.hotfix.patch(self.target, self.root, self.backups, True)
        self.assertEqual(self.target.read_text(), original)
        self.assertEqual(len(list(self.backups.glob('*/km_runtime.py'))), 1)


class ThreadRecoveryRuntimeTests(RuntimeFixture, unittest.TestCase):
    def setUp(self):
        super().setUp()
        self.write_sources(run=THREAD_RECOVERY_RUN)

    def test_reported_conditional_thread_recovery_preserves_actor_binding(self):
        self.assertEqual(self.event()['sender_id'], LID)

    def test_thread_recovery_in_handler_and_worker_preserves_same_event(self):
        self.write_sources(run=THREAD_RECOVERY_RUN.replace(
            'source = event.source', 'source = event.source\n        source = dataclasses.replace(source, thread_id=recovered)'))
        self.assertEqual(self.event()['sender_id'], LID)

    def test_inline_thread_recovery_is_supported(self):
        self.write_sources(run=LEGACY_RUN.replace(
            'source = event.source', 'source = event.source\n        source = dataclasses.replace(source, thread_id=recovered)'))
        self.assertEqual(self.event()['sender_id'], LID)

    def test_thread_copy_cannot_reestablish_lost_actor_provenance(self):
        self.write_sources(run=THREAD_RECOVERY_RUN.replace(
            '        if recovered:', '        source = stored_source\n        if recovered:'))
        self.assert_status('LEGACY_BINDING_UNCONFIRMED', self.event)

    def test_thread_copy_from_another_source_is_not_allowed(self):
        self.write_sources(run=THREAD_RECOVERY_RUN.replace(
            'dataclasses.replace(source, thread_id=recovered)', 'dataclasses.replace(stored_source, thread_id=recovered)'))
        self.assert_status('LEGACY_BINDING_UNCONFIRMED', self.event)

    def test_changing_identity_fields_is_not_thread_recovery(self):
        for keyword in ('user_id', 'chat_id', 'user_id_alt', 'platform'):
            with self.subTest(keyword=keyword):
                self.write_sources(run=THREAD_RECOVERY_RUN.replace(
                    'thread_id=recovered', keyword + '=stored_identity'))
                self.assert_status('LEGACY_BINDING_UNCONFIRMED', self.event)

    def test_thread_and_actor_changes_together_are_rejected(self):
        self.write_sources(run=THREAD_RECOVERY_RUN.replace(
            'thread_id=recovered', 'thread_id=recovered, user_id=stored_identity'))
        self.assert_status('LEGACY_BINDING_UNCONFIRMED', self.event)

    def test_unknown_keyword_expansion_is_not_proof_of_identity_preservation(self):
        self.write_sources(run=THREAD_RECOVERY_RUN.replace('thread_id=recovered', '**changes'))
        self.assert_status('LEGACY_BINDING_UNCONFIRMED', self.event)

    def test_annotated_source_replacement_before_thread_copy_is_rejected(self):
        self.write_sources(run=THREAD_RECOVERY_RUN.replace(
            '        if recovered:', '        source: SessionSource = stored_source\n        if recovered:'))
        self.assert_status('LEGACY_BINDING_UNCONFIRMED', self.event)

    def test_inline_parameter_is_not_trusted_before_original_event_assignment(self):
        run = LEGACY_RUN.replace('self, event):', 'self, event, source):').replace(
            '        source = event.source\n        context = build_session_context(source, self.config, session_entry)',
            '        context = build_session_context(source, self.config, session_entry)\n        source = event.source')
        self.write_sources(run=run)
        self.assert_status('LEGACY_BINDING_UNCONFIRMED', self.event)


class ThreadRecoveryHotfixTests(RuntimeFixture, unittest.TestCase):
    old_module = HotfixTests.old_module

    def setUp(self):
        super().setUp()
        spec = importlib.util.spec_from_file_location('thread_recovery_hotfix', PACKAGE.parent / 'patch_runtime_thread_recovery.py')
        self.hotfix = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.hotfix)
        self.target = self.root / 'skill/km_runtime.py'
        self.target.parent.mkdir()
        self.backups = self.root / 'backups'
        self.write_sources(run=THREAD_RECOVERY_RUN)

    def test_source_with_reported_thread_copy_is_validated_before_writing(self):
        original = self.old_module(bool_guard=True)
        result = self.hotfix.patch(self.target, self.root, self.backups)
        self.assertEqual(result['status'], 'READY')
        self.assertFalse(result['adapter_checks_before']['event_builds_and_binds_context'])
        self.assertTrue(all(result['adapter_checks_after'].values()))
        self.assertEqual(self.target.read_text(), original)
        self.assertFalse(self.backups.exists())

    def test_real_v2_upgrade_backups_original_and_reruns_without_changes(self):
        original = self.old_module(bool_guard=True)
        result = self.hotfix.patch(self.target, self.root, self.backups, True)
        self.assertEqual(result['status'], 'PATCH_APPLIED')
        self.assertEqual(Path(result['backup']).read_text(), original)
        self.assertEqual(result['hotfix'], 'KM_RUNTIME_THREAD_RECOVERY_20261118')
        self.assertEqual(self.hotfix.patch(self.target, self.root, self.backups, True)['status'], 'ALREADY_PATCHED')

    def test_patched_reader_can_query_backend_after_thread_recovery(self):
        self.old_module()
        self.hotfix.patch(self.target, self.root, self.backups, True)
        namespace = {'__name__': 'thread_fixture_reader', '__file__': str(self.target)}
        exec(compile(self.target.read_text(), str(self.target), 'exec'), namespace)
        session = self.root / 'session'
        session.mkdir()
        (session / ('lid-mapping-' + LID.split('@')[0] + '_reverse.json')).write_text(json.dumps(PHONE))
        backend = subprocess.CompletedProcess([], 0, json.dumps({'status': 'VERIFIED', 'boleh_menyetujui': True}), '')
        with mock.patch.object(checker, 'runtime_event', namespace['runtime_event']), mock.patch.object(checker.subprocess, 'run', return_value=backend) as execute:
            result = checker.check_runtime(self.env, self.root, session)
        self.assertTrue(result['backend_checked'])
        self.assertTrue(result['runtime_context_checked'])
        self.assertIn('event_sender_id=' + LID, execute.call_args.args[0])
        self.assertIn('PGOPTIONS=-c default_transaction_read_only=on', execute.call_args.args[0])
        self.assertFalse(result['approval_changed'])

    def test_attempt_to_change_actor_is_not_installed(self):
        original = self.old_module(bool_guard=True)
        self.write_sources(run=THREAD_RECOVERY_RUN.replace('thread_id=recovered', 'user_id=stored_identity'))
        result = self.hotfix.patch(self.target, self.root, self.backups, True)
        self.assertEqual(result['status'], 'CONTRACT_STILL_UNRECOGNIZED')
        self.assertEqual(self.target.read_text(), original)
        self.assertFalse(self.backups.exists())


class ForwardingHotfixTests(RuntimeFixture, unittest.TestCase):
    old_module = HotfixTests.old_module

    def setUp(self):
        super().setUp()
        spec = importlib.util.spec_from_file_location('forwarding_hotfix', PACKAGE.parent / 'patch_runtime_event_forwarding.py')
        self.hotfix = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.hotfix)
        self.target = self.root / 'skill/km_runtime.py'
        self.target.parent.mkdir()
        self.backups = self.root / 'backups'
        self.write_sources(run=FORWARDED_RUN)

    def test_reported_two_failed_checks_become_valid_before_write(self):
        original = self.old_module(bool_guard=True)
        result = self.hotfix.patch(self.target, self.root, self.backups)
        self.assertEqual(result['status'], 'READY')
        self.assertFalse(result['adapter_checks_before']['exactly_one_export_binding_from_context_source'])
        self.assertFalse(result['adapter_checks_before']['event_builds_and_binds_context'])
        self.assertTrue(all(result['adapter_checks_after'].values()))
        self.assertEqual(self.target.read_text(), original)
        self.assertFalse(self.backups.exists())

    def test_original_v2_reader_upgrades_with_exact_backup_and_no_repeat(self):
        original = self.old_module(bool_guard=True)
        result = self.hotfix.patch(self.target, self.root, self.backups, True)
        self.assertEqual(result['status'], 'PATCH_APPLIED')
        self.assertEqual(Path(result['backup']).read_text(), original)
        again = self.hotfix.patch(self.target, self.root, self.backups, True)
        self.assertEqual(again['status'], 'ALREADY_PATCHED')
        self.assertEqual(len(list(self.backups.iterdir())), 1)

    def test_new_diagnostic_reader_upgrades_too(self):
        self.old_module()
        self.assertEqual(self.hotfix.patch(self.target, self.root, self.backups, True)['status'], 'PATCH_APPLIED')

    def test_patched_reader_reaches_lookup_using_forwarded_runtime_identity(self):
        self.old_module()
        self.hotfix.patch(self.target, self.root, self.backups, True)
        namespace = {'__name__': 'patched_fixture_reader', '__file__': str(self.target)}
        exec(compile(self.target.read_text(), str(self.target), 'exec'), namespace)
        session = self.root / 'session'
        session.mkdir()
        (session / ('lid-mapping-' + LID.split('@')[0] + '_reverse.json')).write_text(json.dumps(PHONE))
        backend = subprocess.CompletedProcess([], 0, json.dumps({'status': 'VERIFIED', 'boleh_menyetujui': True}), '')
        with mock.patch.object(checker, 'runtime_event', namespace['runtime_event']), mock.patch.object(checker.subprocess, 'run', return_value=backend) as execute:
            result = checker.check_runtime(self.env, self.root, session)
        self.assertTrue(result['backend_checked'])
        self.assertTrue(result['runtime_context_checked'])
        self.assertEqual(result['runtime_sender_field'], 'HERMES_SESSION_USER_ID')
        self.assertIn('event_sender_id=' + LID, execute.call_args.args[0])
        self.assertIn('normalized_phone=' + PHONE, execute.call_args.args[0])
        self.assertFalse(result['approval_changed'])

    def test_wrong_forwarded_source_stops_without_writing(self):
        original = self.old_module(bool_guard=True)
        self.write_sources(run=FORWARDED_RUN.replace(
            'self._handle_message_with_agent(event, source,', 'self._handle_message_with_agent(event, stored_source,'))
        result = self.hotfix.patch(self.target, self.root, self.backups, True)
        self.assertEqual(result['status'], 'CONTRACT_STILL_UNRECOGNIZED')
        self.assertEqual(self.target.read_text(), original)
        self.assertFalse(self.backups.exists())


if __name__ == '__main__':
    unittest.main()
