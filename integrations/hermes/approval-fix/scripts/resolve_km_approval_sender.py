#!/usr/bin/env python3
"""Resolve explicit original-event identifiers; this helper does not attest their origin.

The caller must bind --sender-id/--chat-id to the real current gateway event.
No session-owner, session-key, caption, or static administrator fallback exists.
"""

import argparse
import json
import re
import sys
from pathlib import Path


SESSION_DIR = Path('/root/.hermes/whatsapp/session')
GROUP = '120363434468100096@g.us'
MAPPING_NAME = re.compile(r'lid-mapping-([0-9]+)(_reverse)?\.json')
JID = re.compile(r'(\+?[0-9]+)(?::[0-9]+)?@(lid|s\.whatsapp\.net|c\.us)')


class ResolutionError(ValueError):
    def __init__(self, status, message, details=None):
        self.status = status
        self.details = details or {}
        super().__init__(message)


def phone_number(value):
    value = str(value).strip()
    match = JID.fullmatch(value)
    if match:
        if match[2] == 'lid':
            return None
        value = match[1]
    elif not re.fullmatch(r'\+?[0-9]+', value):
        return None
    value = value.lstrip('+')
    if value.startswith('0'):
        value = '62' + value[1:]
    return value if re.fullmatch(r'62[0-9]{8,13}', value) else None


def lid_number(value):
    value = str(value).strip()
    match = JID.fullmatch(value)
    if match:
        return match[1] if match[2] == 'lid' and not match[1].startswith('+') else None
    return value if re.fullmatch(r'[0-9]+', value) else None


def resolve_sender(sender_id, chat_id, message_id=None, session_dir=SESSION_DIR):
    sender_id, chat_id = sender_id.strip(), chat_id.strip()
    if not sender_id or not chat_id:
        raise ResolutionError('EVENT_CONTEXT_MISSING', 'Event asli harus memuat sender_id dan chat_id.')
    if chat_id != GROUP:
        raise ResolutionError('GROUP_NOT_ALLOWED', 'Grup event bukan grup pencatatan yang dikonfigurasi.')
    match = JID.fullmatch(sender_id)
    if not match or (match[2] == 'lid' and match[1].startswith('+')):
        raise ResolutionError('SENDER_INVALID', 'Pengirim harus berupa JID telepon atau LID individu dari gateway.')
    sources = []
    if match[2] != 'lid':
        phone = phone_number(sender_id)
        if phone is None:
            raise ResolutionError('PHONE_INVALID', 'Nomor pengirim bukan nomor Indonesia yang valid.')
        sources.append('original_event_phone_jid')
        sender_type = 'JID telepon'
    else:
        lid, sender_type = match[1], 'LID'
        directory = Path(session_dir)
        if not directory.is_dir():
            raise ResolutionError('LID_MAPPING_UNAVAILABLE', 'Direktori sesi gateway tidak tersedia.')
        candidates = {}
        unreadable = False
        for path in sorted(directory.glob('lid-mapping-*.json')):
            name = MAPPING_NAME.fullmatch(path.name)
            if not name:
                continue
            try:
                mapped = json.loads(path.read_text(encoding='utf-8-sig'))
            except (OSError, UnicodeError, json.JSONDecodeError):
                # A corrupted mapping may hide a conflicting candidate. Fail closed.
                unreadable = True
                continue
            if not isinstance(mapped, (str, int)) or isinstance(mapped, bool):
                unreadable = True
                continue
            mapped = str(mapped)
            key, reverse = name[1], bool(name[2])
            # Baileys forward: phone-key -> the exact original-event LID.
            if not reverse and lid_number(mapped) == lid:
                candidate = phone_number(key)
                if candidate and key != lid:
                    candidates.setdefault(candidate, []).append(path.name + ':phone_to_lid')
            # Reverse or direct: exact original-event LID-key -> phone.
            if key == lid:
                candidate = phone_number(mapped)
                if candidate and lid_number(mapped) != lid:
                    candidates.setdefault(candidate, []).append(path.name + ':lid_to_phone')
        if unreadable:
            raise ResolutionError('LID_MAPPING_UNREADABLE', 'Ada pemetaan gateway rusak/tidak dapat dibaca; periksa sebelum melanjutkan.')
        if not candidates:
            raise ResolutionError('LID_MAPPING_NOT_FOUND', 'Tidak ada pemetaan telepon untuk LID event asli.')
        if len(candidates) != 1:
            raise ResolutionError('LID_MAPPING_AMBIGUOUS', 'LID event asli mengarah ke beberapa nomor telepon.')
        phone, sources = next(iter(candidates.items()))
    return {
        'status': 'RESOLVED',
        'message_id': message_id.strip() if message_id and message_id.strip() else None,
        'sender_id': sender_id, 'chat_id': chat_id, 'sender_type': sender_type,
        'normalized_phone': phone,
        'normalized_phone_masked': phone[:3] + '****' + phone[-4:],
        'mapping_sources': sources,
        'event_origin_attested_by_this_helper': False,
        'backend_checked': False,
        'note': 'Caller wajib membuktikan parameter berasal dari satu event asli; resolver tidak mengautentikasi argumen CLI.',
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sender-id')
    parser.add_argument('--chat-id')
    parser.add_argument('--message-id')
    parser.add_argument('--session-dir', type=Path, default=SESSION_DIR,
                        help='Konfigurasi pengelola untuk sesi gateway; bukan dari caption.')
    parser.add_argument('--redact', action='store_true', help='Sembunyikan nomor/ID mentah pada hasil diagnosis.')
    args = parser.parse_args()
    try:
        result = resolve_sender(args.sender_id or '', args.chat_id or '', args.message_id, args.session_dir)
    except ResolutionError as error:
        print(json.dumps({'status': error.status, 'error': str(error), 'backend_checked': False}, ensure_ascii=False), file=sys.stderr)
        return 1
    if args.redact:
        result.pop('sender_id')
        result.pop('normalized_phone')
        result.pop('message_id')
        result['mapping_sources'] = ['verified_gateway_mapping'] if result['sender_type'] == 'LID' else ['original_event_phone_jid']
    print(json.dumps(result, ensure_ascii=False))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
