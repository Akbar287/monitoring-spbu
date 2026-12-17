"""Read the current tool process's gateway export, with a checked legacy adapter.

Never parse a session key or a saved conversation owner. The v0.20.4 path is
accepted only when installed source shows the per-task USER_ID export comes
from context.source.user_id. No installed Hermes code is imported or executed.
"""

import ast
import hashlib
from pathlib import Path

from resolve_km_approval_sender import GROUP, JID, ResolutionError


HERMES_DIR = Path('/usr/local/lib/hermes-agent')


def _path(node):
    if isinstance(node, ast.Name):
        return node.id
    if isinstance(node, ast.Attribute):
        parent = _path(node.value)
        return parent + '.' + node.attr if parent else None
    return None


def _source_value(node, expected):
    if _path(node) == expected:
        return True
    if isinstance(node, ast.BoolOp) and isinstance(node.op, ast.Or) and len(node.values) == 2:
        return (_source_value(node.values[0], expected)
                and isinstance(node.values[1], ast.Constant) and node.values[1].value == '')
    if (isinstance(node, ast.Call) and _path(node.func) == 'str'
            and len(node.args) == 1 and not node.keywords):
        return _source_value(node.args[0], expected)
    if isinstance(node, ast.IfExp):
        return (_path(node.test) == expected and _source_value(node.body, expected)
                and isinstance(node.orelse, ast.Constant) and node.orelse.value == '')
    return False


def _event_context_bound(run_tree):
    """Recognize inline binding or the observed handle_message -> worker flow."""
    function_types = (ast.FunctionDef, ast.AsyncFunctionDef)

    def scoped_nodes(fn):
        stack = list(ast.iter_child_nodes(fn))
        while stack:
            node = stack.pop()
            if isinstance(node, (*function_types, ast.Lambda, ast.ClassDef)):
                continue
            yield node
            stack.extend(ast.iter_child_nodes(node))

    def parameters(fn):
        return [arg.arg for arg in (*fn.args.posonlyargs, *fn.args.args, *fn.args.kwonlyargs)]

    def source_chain_is_event(fn, variable, before, trusted_parameter=False):
        valid = trusted_parameter and variable in parameters(fn)
        assignments = []
        for node in scoped_nodes(fn):
            if not isinstance(node, (ast.Assign, ast.AnnAssign, ast.AugAssign)) or node.lineno >= before:
                continue
            if isinstance(node, ast.Assign) and any(_path(target) == variable for target in node.targets):
                assignments.append(node)
            elif isinstance(node, (ast.AnnAssign, ast.AugAssign)) and _path(node.target) == variable:
                if not isinstance(node, ast.AnnAssign) or node.value is not None:
                    assignments.append(node)
        for node in sorted(assignments, key=lambda item: (item.lineno, item.col_offset)):
            value = node.value
            if isinstance(node, ast.AugAssign):
                valid = False
            elif _path(value) == 'event.source':
                valid = True
            elif _path(value) == variable:
                pass
            elif (isinstance(value, ast.Call) and _path(value.func) == 'dataclasses.replace'
                  and len(value.args) == 1 and _path(value.args[0]) == variable
                  and len(value.keywords) == 1 and value.keywords[0].arg == 'thread_id'):
                # The observed recovery copies the same actor/group; never
                # restore trust lost by an earlier identity-changing assignment.
                pass
            else:
                valid = False
        return valid

    def builds_and_binds(fn, source_name, trusted_parameter=False):
        nodes = list(scoped_nodes(fn))
        for node in nodes:
            if not isinstance(node, ast.Assign) or len(node.targets) != 1 or not isinstance(node.targets[0], ast.Name):
                continue
            call = node.value
            if not isinstance(call, ast.Call) or _path(call.func) != 'build_session_context':
                continue
            supplied_source = call.args[0] if call.args else next(
                (kw.value for kw in call.keywords if kw.arg == 'source'), None)
            if _path(supplied_source) != source_name:
                continue
            if not source_chain_is_event(fn, source_name, node.lineno, trusted_parameter=trusted_parameter):
                continue
            context_name = node.targets[0].id
            for item in nodes:
                if not (isinstance(item, ast.Call) and item.lineno >= node.lineno
                        and _path(item.func) == 'self._set_session_env'
                        and _path(item.args[0] if item.args else next(
                            (kw.value for kw in item.keywords if kw.arg == 'context'), None)) == context_name):
                    continue
                overwritten = any(isinstance(assignment, ast.Assign)
                                  and node.lineno < assignment.lineno < item.lineno
                                  and any(_path(target) in (context_name, context_name + '.source')
                                          for target in assignment.targets) for assignment in nodes)
                if not overwritten:
                    return True
        return False

    # Original inline layout. Do not mix assignments from separate closures.
    for fn in ast.walk(run_tree):
        if not isinstance(fn, function_types) or 'event' not in parameters(fn):
            continue
        for node in scoped_nodes(fn):
            if isinstance(node, ast.Assign) and _path(node.value) == 'event.source':
                for target in node.targets:
                    if isinstance(target, ast.Name) and builds_and_binds(fn, target.id):
                        return True

    # Confirmed v0.20.4 layout: same event and its source are explicit arguments.
    for cls in ast.walk(run_tree):
        if not isinstance(cls, ast.ClassDef):
            continue
        methods = [node for node in cls.body if isinstance(node, function_types)]
        handlers = [fn for fn in methods if fn.name == '_handle_message']
        workers = [fn for fn in methods if fn.name == '_handle_message_with_agent']
        if len(handlers) != 1 or len(workers) != 1:
            continue
        handler, worker = handlers[0], workers[0]
        if 'event' not in parameters(handler) or not builds_and_binds(worker, 'source', trusted_parameter=True):
            continue
        positional = [arg.arg for arg in (*worker.args.posonlyargs, *worker.args.args) if arg.arg != 'self']
        if not {'event', 'source'}.issubset(positional):
            continue
        for node in scoped_nodes(handler):
            if not isinstance(node, ast.Call) or _path(node.func) != 'self._handle_message_with_agent':
                continue
            if any(isinstance(arg, ast.Starred) for arg in node.args) or any(kw.arg is None for kw in node.keywords):
                continue
            if len(node.args) > len(positional):
                continue
            supplied = dict(zip(positional, node.args))
            if any(kw.arg in supplied for kw in node.keywords):
                continue
            supplied.update({kw.arg: kw.value for kw in node.keywords})
            source = supplied.get('source')
            if (_path(supplied.get('event')) == 'event' and isinstance(source, ast.Name)
                    and source_chain_is_event(handler, source.id, node.lineno)):
                return True
    return False


def _legacy_contract_checks(run_tree, context_tree, session_tree):
    # Check the declaration and setter, not words in comments/docstrings.
    declaration = any(
        isinstance(node, ast.AnnAssign) and _path(node.target) == '_SESSION_USER_ID'
        and isinstance(node.value, ast.Call) and _path(node.value.func) == 'ContextVar'
        and node.value.args and isinstance(node.value.args[0], ast.Constant)
        and node.value.args[0].value == 'HERMES_SESSION_USER_ID'
        for node in ast.walk(context_tree)
    )
    setter = any(
        isinstance(fn, (ast.FunctionDef, ast.AsyncFunctionDef)) and fn.name == 'set_session_vars'
        and any(isinstance(node, ast.Call) and _path(node.func) == '_SESSION_USER_ID.set'
                and len(node.args) == 1 and _path(node.args[0]) == 'user_id'
                for node in ast.walk(fn))
        for fn in ast.walk(context_tree)
    )
    bindings = []
    for fn in ast.walk(run_tree):
        if not isinstance(fn, (ast.FunctionDef, ast.AsyncFunctionDef)) or fn.name != '_set_session_env':
            continue
        for node in ast.walk(fn):
            if not isinstance(node, ast.Call) or _path(node.func) != 'set_session_vars':
                continue
            args = {kw.arg: kw.value for kw in node.keywords}
            if all(key in args and _source_value(args[key], expected) for key, expected in (
                ('user_id', 'context.source.user_id'),
                ('chat_id', 'context.source.chat_id'),
                ('platform', 'context.source.platform.value'),
            )):
                bindings.append(node)
    context_from_source = any(
        isinstance(fn, (ast.FunctionDef, ast.AsyncFunctionDef)) and fn.name == 'build_session_context'
        and any(isinstance(node, ast.Call) and _path(node.func) == 'SessionContext'
                and any(kw.arg == 'source' and _path(kw.value) == 'source' for kw in node.keywords)
                for node in ast.walk(fn))
        for fn in ast.walk(session_tree)
    )
    event_bound = _event_context_bound(run_tree)
    return {
        'user_id_contextvar_declared': bool(declaration),
        'user_id_set_in_task_context': bool(setter),
        'exactly_one_export_binding_from_context_source': len(bindings) == 1,
        'session_context_uses_supplied_source': bool(context_from_source),
        'event_builds_and_binds_context': bool(event_bound),
    }


def _legacy_contract(run_tree, context_tree, session_tree):
    return all(_legacy_contract_checks(run_tree, context_tree, session_tree).values())


def _has_actor_context(tree):
    # Ignore prose, including old comments referring to a newer field.
    for node in ast.walk(tree):
        if isinstance(node, ast.Call) and _path(node.func) == 'ContextVar':
            if node.args and isinstance(node.args[0], ast.Constant) and node.args[0].value == 'HERMES_SESSION_ACTOR_ID':
                return True
    # Newer versions build ContextVars from a tuple of names.
    return any(isinstance(node, (ast.Tuple, ast.List)) and any(
        isinstance(item, ast.Constant) and item.value == 'HERMES_SESSION_ACTOR_ID'
        for item in node.elts
    ) for node in ast.walk(tree))


def runtime_event(environ, hermes_dir=HERMES_DIR):
    def value(name):
        return str(environ.get('HERMES_SESSION_' + name, '')).strip()
    platform, chat_id = value('PLATFORM').lower(), value('CHAT_ID')
    if not platform or not chat_id:
        raise ResolutionError('EVENT_CONTEXT_MISSING', 'Metadata platform/grup belum diteruskan ke tool.')
    if platform != 'whatsapp':
        raise ResolutionError('RUNTIME_NOT_WHATSAPP', 'Checker runtime harus dijalankan dari giliran WhatsApp.')
    if chat_id != GROUP:
        raise ResolutionError('GROUP_NOT_ALLOWED', 'Runtime bukan grup pencatatan yang dikonfigurasi.')
    if value('CHAT_TYPE') and value('CHAT_TYPE') != 'group':
        raise ResolutionError('RUNTIME_NOT_GROUP', 'Tipe percakapan runtime bukan grup.')
    if (str(environ.get('HERMES_CRON_SESSION', '')).strip() == '1'
            or value('SOURCE').lower() in {'cron', 'cli', 'local', 'api_server', 'kanban', 'webhook', 'tool', 'tui'}):
        raise ResolutionError('RUNTIME_NOT_INBOUND', 'Konteks tugas otomatis/lokal bukan bukti pelaku pesan WhatsApp.')
    root = Path(hermes_dir)
    try:
        context_text = (root / 'gateway/session_context.py').read_text()
        context_tree = ast.parse(context_text)
    except (OSError, UnicodeError, SyntaxError):
        raise ResolutionError('RUNTIME_ADAPTER_UNSUPPORTED', 'Source konteks Hermes tidak dapat diperiksa.') from None
    if _has_actor_context(context_tree):
        sender = value('ACTOR_ID')
        if not sender:
            raise ResolutionError('ACTOR_CONTEXT_MISSING', 'Adapter mendukung ACTOR_ID tetapi pelaku giliran kosong; tidak memakai pemilik sesi.')
        field, mode = 'HERMES_SESSION_ACTOR_ID', 'actor_context'
        digest = hashlib.sha256(context_text.encode()).hexdigest()[:16]
    else:
        try:
            run_text = (root / 'gateway/run.py').read_text()
            session_text = (root / 'gateway/session.py').read_text()
            run_tree, session_tree = ast.parse(run_text), ast.parse(session_text)
        except (OSError, UnicodeError, SyntaxError):
            raise ResolutionError('RUNTIME_ADAPTER_UNSUPPORTED', 'Source adapter legacy Hermes tidak dapat diperiksa.') from None
        checks = _legacy_contract_checks(run_tree, context_tree, session_tree)
        if not all(checks.values()):
            raise ResolutionError('LEGACY_BINDING_UNCONFIRMED',
                                  'Bentuk source belum sesuai kontrak adapter legacy yang dikenali.',
                                  details={'adapter_checks': checks})
        if value('ACTOR_ID'):
            raise ResolutionError('RUNTIME_FIELD_CONFLICT', 'Ada ACTOR_ID pada runtime tetapi source legacy tidak mendefinisikannya.')
        sender = value('USER_ID')
        field, mode = 'HERMES_SESSION_USER_ID', 'legacy_user_id_contextvar'
        digest = hashlib.sha256((run_text + '\0' + context_text + '\0' + session_text).encode()).hexdigest()[:16]
    if not sender:
        raise ResolutionError('EVENT_CONTEXT_MISSING', 'Field pengirim runtime kosong.')
    if not JID.fullmatch(sender):
        raise ResolutionError('SENDER_INVALID', 'Pengirim runtime harus berupa JID/LID individu; tidak menebak ID numerik.')
    return {
        'sender_id': sender, 'chat_id': chat_id, 'message_id': value('MESSAGE_ID') or None,
        'runtime_sender_field': field, 'runtime_adapter': mode,
        'runtime_adapter_fingerprint': digest, 'runtime_context_checked': True,
    }
