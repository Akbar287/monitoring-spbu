#!/usr/bin/env python3
"""Hotfix v2's string-export recognizer after validating installed Hermes source.

Only km_runtime.py's _source_value function is changed. No database connection,
gateway restart, role change, or WhatsApp message is performed.
"""

import argparse
import ast
import json
import os
import secrets
import shutil
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path


NEW_FUNCTION = '''\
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
'''
DEFAULT_TARGET = Path('/root/.hermes/skills/spbu/spbu-kualitas-minyak/scripts/km_runtime.py')
DEFAULT_HERMES = Path('/usr/local/lib/hermes-agent')
DEFAULT_BACKUP = Path('/root/.hermes/backups/spbu-kualitas-minyak/runtime-string-export')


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
    node = matches[0]
    lines = original.splitlines(keepends=True)
    updated = ''.join(lines[:node.lineno - 1]) + NEW_FUNCTION.rstrip() + '\n' + ''.join(lines[node.end_lineno:])
    compile(updated, str(target), 'exec')
    before = contract_checks(original, target, hermes_dir)
    after = contract_checks(updated, target, hermes_dir)
    result = {'status': 'READY', 'adapter_checks_before': before, 'adapter_checks_after': after,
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
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result['status'] in {'READY', 'PATCH_APPLIED', 'ALREADY_PATCHED'} else 1


if __name__ == '__main__':
    raise SystemExit(main())
