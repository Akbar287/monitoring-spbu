#!/usr/bin/env python3
"""Read-only resolution + backend lookup; never approves or sends a report.

Default: read current gateway runtime exports and check the installed adapter.
Explicit event identifiers remain supported; never take them from chat text.
"""

import argparse
import json
import os
import re
import subprocess
from pathlib import Path

from resolve_km_approval_sender import GROUP, SESSION_DIR, ResolutionError, resolve_sender
from km_runtime import runtime_event


def check(sender_id, chat_id, message_id=None, session_dir=SESSION_DIR,
          container='pgsql-main', database='spbu'):
    try:
        sender = resolve_sender(sender_id, chat_id, message_id, session_dir)
    except ResolutionError as error:
        return {'status': error.status, 'error': str(error), 'backend_checked': False,
                'approval_changed': False, **error.details}
    sql = Path(__file__).resolve().parent.parent / 'references/spbu_approval_authorization.sql'
    command = [
        'docker', 'exec', '-i', '-u', 'postgres', '-e',
        'PGOPTIONS=-c default_transaction_read_only=on', container,
        'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-d', database,
    ]
    for name, value in (
        ('event_message_id', sender['message_id'] or ''),
        ('event_sender_id', sender['sender_id']), ('event_chat_id', sender['chat_id']),
        ('normalized_phone', sender['normalized_phone']),
    ):
        command.extend(['-v', name + '=' + value])
    try:
        completed = subprocess.run(command, input=sql.read_text(), text=True,
                                   capture_output=True, timeout=25, check=False)
    except (OSError, subprocess.TimeoutExpired) as error:
        return {'status': 'DB_TOOL_UNAVAILABLE' if isinstance(error, OSError) else 'DB_LOOKUP_TIMEOUT',
                'backend_checked': False, 'approval_changed': False,
                'resolver_status': 'RESOLVED', 'normalized_phone_masked': sender['normalized_phone_masked']}
    if completed.returncode:
        return {'status': 'DB_LOOKUP_FAILED', 'backend_checked': False,
                'approval_changed': False, 'resolver_status': 'RESOLVED',
                'normalized_phone_masked': sender['normalized_phone_masked'],
                'error': re.sub(r'[0-9]{8,}', '[redacted]', completed.stderr[-1200:])}
    try:
        result = json.loads(completed.stdout)
        if (not isinstance(result, dict) or not isinstance(result.get('status'), str)
                or not isinstance(result.get('boleh_menyetujui'), bool)):
            raise ValueError('Unexpected backend result')
    except (ValueError, TypeError):
        return {'status': 'DB_RESULT_INVALID', 'backend_checked': False,
                'approval_changed': False, 'resolver_status': 'RESOLVED'}
    result.update({
        'backend_checked': True, 'approval_changed': False,
        'resolver_status': 'RESOLVED', 'sender_type': sender['sender_type'],
        'normalized_phone_masked': sender['normalized_phone_masked'],
        'mapping_source_count': len(sender['mapping_sources']),
    })
    return result


def check_runtime(environ=None, hermes_dir=None, session_dir=SESSION_DIR,
                  container='pgsql-main', database='spbu'):
    try:
        options = {} if hermes_dir is None else {'hermes_dir': hermes_dir}
        event = runtime_event(os.environ if environ is None else environ, **options)
    except ResolutionError as error:
        return {'status': error.status, 'error': str(error), 'backend_checked': False,
                'approval_changed': False, **error.details}
    result = check(event['sender_id'], event['chat_id'], event['message_id'],
                   session_dir, container, database)
    result.update({key: value for key, value in event.items() if key.startswith('runtime_')})
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--from-runtime', action='store_true', help='Baca identitas runtime; otomatis jika tidak ada argumen identitas.')
    parser.add_argument('--sender-id')
    parser.add_argument('--chat-id')
    parser.add_argument('--message-id')
    parser.add_argument('--session-dir', type=Path, default=SESSION_DIR)
    parser.add_argument('--container', default='pgsql-main')
    parser.add_argument('--database', default='spbu')
    args = parser.parse_args()
    explicit = any(value is not None for value in (args.sender_id, args.chat_id, args.message_id))
    if args.from_runtime and explicit:
        result = {'status': 'CONTEXT_SOURCE_CONFLICT', 'error': 'Jangan mencampur runtime dan argumen identitas.',
                  'backend_checked': False, 'approval_changed': False}
    elif args.from_runtime or not explicit:
        result = check_runtime(session_dir=args.session_dir, container=args.container, database=args.database)
    else:
        result = check(args.sender_id or '', args.chat_id or '', args.message_id, args.session_dir,
                       args.container, args.database)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result.get('status') == 'VERIFIED' and result.get('boleh_menyetujui') is True else 1


if __name__ == '__main__':
    raise SystemExit(main())
