#!/usr/bin/env python3
"""Hotfix audited Hermes runtime recognition with identity-preserving thread recovery.

Only runtime recognition helpers in km_runtime.py are changed. No database connection,
gateway restart, role change, or WhatsApp message is performed.
"""

import argparse
import ast
import hashlib
import json
import os
import secrets
import shutil
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path


NEW_FUNCTIONS = '''\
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
'''
HOTFIX_ID = 'KM_RUNTIME_THREAD_RECOVERY_20261118'
DEFAULT_TARGET = Path('/root/.hermes/skills/spbu/spbu-kualitas-minyak/scripts/km_runtime.py')
DEFAULT_HERMES = Path('/usr/local/lib/hermes-agent')
DEFAULT_BACKUP = Path('/root/.hermes/backups/spbu-kualitas-minyak/runtime-thread-recovery')


def contract_checks(text, target, hermes_dir):
    # Execute this integration's pure inspection helpers only, never Hermes code.
    tree = ast.parse(text)
    names = {'_path', '_source_value', '_event_context_bound', '_legacy_contract', '_legacy_contract_checks'}
    selected = [node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name in names]
    if {'_path', '_source_value', '_legacy_contract'} - {node.name for node in selected}:
        raise ValueError('Target bukan km_runtime v2 yang dikenali.')
    namespace = {'ast': ast}
    exec(compile(ast.Module(body=selected, type_ignores=[]), str(target), 'exec'), namespace)
    trees = [ast.parse((hermes_dir / 'gateway' / name).read_text())
             for name in ('run.py', 'session_context.py', 'session.py')]
    if '_legacy_contract_checks' in namespace:
        checks = namespace['_legacy_contract_checks'](*trees)
        return {name: bool(value) for name, value in checks.items()}
    # The original v2 has only a bool return. Capture its existing local checks.
    captured = {}
    def trace(frame, event, arg):
        if event == 'return' and frame.f_code.co_name == '_legacy_contract':
            values = frame.f_locals
            if all(name in values for name in ('declaration', 'setter', 'bindings', 'context_from_source', 'event_bound')):
                captured.update({
                    'user_id_contextvar_declared': bool(values['declaration']),
                    'user_id_set_in_task_context': bool(values['setter']),
                    'exactly_one_export_binding_from_context_source': len(values['bindings']) == 1,
                    'session_context_uses_supplied_source': bool(values['context_from_source']),
                    'event_builds_and_binds_context': bool(values['event_bound']),
                })
        return trace
    previous = sys.gettrace()
    try:
        sys.settrace(trace)
        verified = namespace['_legacy_contract'](*trees)
    finally:
        sys.settrace(previous)
    if len(captured) != 5 or bool(verified) != all(captured.values()):
        raise ValueError('Bentuk hasil guard v2 tidak dikenali; tidak ada file diubah.')
    return captured


def patch(target, hermes_dir, backup_dir, apply=False):
    target, hermes_dir, backup_dir = Path(target), Path(hermes_dir), Path(backup_dir)
    if not target.is_file() or target.is_symlink():
        raise ValueError('km_runtime.py tidak ditemukan atau berupa symlink.')
    original = target.read_text()
    tree = ast.parse(original)
    matches = [node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == '_source_value']
    if len(matches) != 1 or not any(isinstance(node, ast.FunctionDef) and node.name == 'runtime_event' for node in tree.body):
        raise ValueError('Target bukan reader runtime v2 yang dikenali.')
    replacements = {node.name: ast.get_source_segment(NEW_FUNCTIONS, node)
                    for node in ast.parse(NEW_FUNCTIONS).body if isinstance(node, ast.FunctionDef)}
    selected = [node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name in replacements]
    if len({node.name for node in selected}) != len(selected):
        raise ValueError('Definisi helper ganda; tidak ada file diubah.')
    lines = original.splitlines(keepends=True)
    for node in sorted(selected, key=lambda item: item.lineno, reverse=True):
        lines[node.lineno-1:node.end_lineno] = [replacements[node.name].rstrip() + '\n']
    updated = ''.join(lines)
    present = {node.name for node in selected}
    for name, text in replacements.items():
        if name not in present:
            updated = updated.rstrip() + '\n\n\n' + text.rstrip() + '\n'
    compile(updated, str(target), 'exec')
    before = contract_checks(original, target, hermes_dir)
    after = contract_checks(updated, target, hermes_dir)
    result = {'hotfix': HOTFIX_ID, 'status': 'READY', 'adapter_checks_before': before, 'adapter_checks_after': after,
              'file_changed': False, 'database_checked': False, 'approval_changed': False}
    if not after or not all(after.values()):
        result['status'] = 'CONTRACT_STILL_UNRECOGNIZED'
        return result
    if updated == original:
        result['status'] = 'ALREADY_PATCHED'
        return result
    if not apply:
        return result
    backup = backup_dir / (datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ') + '-' + secrets.token_hex(3))
    backup.mkdir(parents=True, mode=0o700)
    shutil.copy2(target, backup / 'km_runtime.py')
    with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as temporary:
        temporary.write(updated.encode())
        temporary_path = Path(temporary.name)
    try:
        os.chmod(temporary_path, target.stat().st_mode & 0o777)
        os.replace(temporary_path, target)
    finally:
        temporary_path.unlink(missing_ok=True)
    result.update({'status': 'PATCH_APPLIED', 'file_changed': True, 'backup': str(backup / 'km_runtime.py')})
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--target', type=Path, default=DEFAULT_TARGET)
    parser.add_argument('--hermes-dir', type=Path, default=DEFAULT_HERMES)
    parser.add_argument('--backup-dir', type=Path, default=DEFAULT_BACKUP)
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    try:
        result = patch(args.target, args.hermes_dir, args.backup_dir, args.apply)
    except (OSError, ValueError, SyntaxError) as error:
        result = {'status': 'PATCH_ERROR', 'error': str(error), 'file_changed': False,
                  'database_checked': False, 'approval_changed': False}
    result.update({'hotfix': HOTFIX_ID, 'hotfix_file': str(Path(__file__).resolve()),
                   'hotfix_sha256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest()})
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result['status'] in {'READY', 'PATCH_APPLIED', 'ALREADY_PATCHED'} else 1


if __name__ == '__main__':
    raise SystemExit(main())
