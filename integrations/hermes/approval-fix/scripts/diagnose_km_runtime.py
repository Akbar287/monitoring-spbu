#!/usr/bin/env python3
"""Read-only probe of metadata exported to a Hermes tool's child process.

Run through Hermes's terminal tool during the WhatsApp turn being diagnosed.
This is not authentication: no raw identity is returned, no account is queried,
and no approval is performed. Empty exports do not prove an empty gateway event.
"""

import hashlib
import json
import os
import re
import secrets


EXPECTED_GROUP = "120363434468100096@g.us"
SESSION_FIELDS = (
    "PLATFORM", "CHAT_ID", "USER_ID", "USER_ID_ALT", "ACTOR_ID", "MESSAGE_ID",
)


def identifier_kind(value):
    if not value:
        return "empty"
    if re.fullmatch(r"[0-9]+(?::[0-9]+)?@lid", value):
        return "lid"
    if re.fullmatch(r"[0-9]+(?::[0-9]+)?@(s\.whatsapp\.net|c\.us)", value):
        return "phone_jid"
    if re.fullmatch(r"[0-9]+@g\.us", value):
        return "group_jid"
    if re.fullmatch(r"\+?[0-9]+", value):
        # A numeric identifier alone does not prove it is a phone number.
        return "numeric_untyped"
    return "opaque"


def snapshot(environ):
    values = {
        name: str(environ.get("HERMES_SESSION_" + name, "")).strip()
        for name in SESSION_FIELDS
    }
    platform = values["PLATFORM"].lower()
    return {
        "diagnostic": "KM_RUNTIME_V1",
        "probe_id": secrets.token_hex(4),
        "status": "PROBE_COMPLETE",
        "source": "child_process_environment_only",
        "platform": platform if platform in {"whatsapp", "local", "cli"}
        else ("other" if platform else None),
        "fields_present": {name: bool(value) for name, value in values.items()},
        "identifier_kinds": {
            name: identifier_kind(values[name])
            for name in ("CHAT_ID", "USER_ID", "USER_ID_ALT", "ACTOR_ID")
        },
        "recording_group_matches": (values["CHAT_ID"] == EXPECTED_GROUP)
        if values["CHAT_ID"] else None,
        "message_fingerprint": hashlib.sha256(values["MESSAGE_ID"].encode()).hexdigest()[:12]
        if values["MESSAGE_ID"] else None,
        "backend_checked": False,
        "role_checked": False,
        "approval_changed": False,
        "limitations": [
            "Ekspor kosong tidak membuktikan event gateway kosong.",
            "Metadata terlihat tidak membuktikan identitas atau izin backend.",
            "USER_ID dapat berupa rute sesi; pelaku pesan perlu dibuktikan adapter.",
        ],
    }


if __name__ == "__main__":
    print(json.dumps(snapshot(os.environ), ensure_ascii=False, indent=2))
