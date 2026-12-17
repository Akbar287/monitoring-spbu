#!/usr/bin/env python3
"""Install reviewed KM helper replacements with backups; never changes SPBU data."""

import argparse
import os
import re
import secrets
import shutil
import tempfile
from datetime import datetime, timezone
from pathlib import Path


DEFAULT_SKILL = Path('/root/.hermes/skills/spbu/spbu-kualitas-minyak')
DEFAULT_BACKUP = Path('/root/.hermes/backups/spbu-kualitas-minyak')
MARKER = '<!-- km-approval-fix-v2 -->'
FILES = (
    'scripts/resolve_km_approval_sender.py',
    'scripts/check_km_approval.py',
    'scripts/diagnose_km_runtime.py',
    'scripts/km_runtime.py',
    'references/spbu_approval_authorization.sql',
    'references/spbu_whatsapp_authorization.sql',
)


def plan(skill, package):
    skill_file = skill / 'SKILL.md'
    if not skill_file.is_file() or skill_file.is_symlink():
        raise ValueError('SKILL.md asli tidak ditemukan atau berupa symlink.')
    original = skill_file.read_text()
    if not re.search(r'^name:\s*[\'"]?spbu-kualitas-minyak[\'"]?\s*$', original, re.M):
        raise ValueError('Target bukan skill spbu-kualitas-minyak.')
    updated = original.replace(
        'Hanya Operator yang boleh mencatat. Hanya Admin dan Manajer aplikasi yang boleh menyetujui.',
        'Operator, Admin, dan Manajer aplikasi boleh mencatat. Hanya Admin dan Manajer aplikasi yang boleh menyetujui.',
    ).replace('Verifikasi pengirim dan hak Operator.',
              'Verifikasi pengirim dan hak mencatat (Operator, Admin, atau Manajer).')
    updated = updated.replace(
        'Verifikasi identitas, peran Operator, kode pengukuran, dan status terbaru record.',
        'Verifikasi identitas, hak koreksi sesuai aplikasi, kode pengukuran, dan status terbaru record.',
    )
    if MARKER not in updated:
        updated = updated.rstrip() + '\n' + (package / 'skill-addendum.md').read_text()
    outputs = {'SKILL.md': updated.encode()}
    for relative in FILES:
        data = (package / relative).read_bytes()
        if relative.endswith('.py'):
            compile(data, relative, 'exec')
        outputs[relative] = data
    changes = {}
    for relative, data in outputs.items():
        target = skill / relative
        parents_inside_skill = (skill.joinpath(*Path(relative).parts[:i]) for i in range(len(Path(relative).parts)))
        if target.is_symlink() or any(p.is_symlink() for p in parents_inside_skill):
            raise ValueError('Symlink pada jalur target: ' + str(target))
        if not target.exists() or target.read_bytes() != data:
            changes[relative] = data
    return changes


def install(skill, package, backup_root, apply=False):
    changes = plan(skill, package)
    print(('APPLY' if apply else 'DRY_RUN') + ': ' + str(skill))
    for relative in changes:
        print('  ' + relative)
    if not changes:
        print('NO_CHANGES')
        return None
    if not apply:
        print('Belum ada berkas diubah. Gunakan --apply untuk memasang.')
        return None
    if backup_root.resolve() == skill.resolve() or skill.resolve() in backup_root.resolve().parents:
        raise ValueError('Direktori backup harus di luar direktori skill.')
    backup = backup_root / (datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ') + '-' + secrets.token_hex(3))
    backup.mkdir(parents=True, mode=0o700)
    created = []
    for relative in changes:
        target = skill / relative
        if target.exists():
            copy = backup / relative
            copy.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(target, copy)
        else:
            created.append(relative)
    (backup / 'CREATED_FILES.txt').write_text('\n'.join(created) + '\n')
    try:
        for relative, data in changes.items():
            target = skill / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            mode = target.stat().st_mode & 0o777 if target.exists() else 0o644
            with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as temporary:
                temp_path = Path(temporary.name)
                temporary.write(data)
            try:
                os.chmod(temp_path, mode)
                os.replace(temp_path, target)
            finally:
                temp_path.unlink(missing_ok=True)
    except BaseException:
        for relative in changes:
            target, copy = skill / relative, backup / relative
            if copy.exists():
                shutil.copy2(copy, target)
            elif relative in created:
                target.unlink(missing_ok=True)
        raise
    print('BACKUP=' + str(backup))
    print('Helper dan instruksi dipasang; database, konfigurasi gateway, dan layanan tidak diubah.')
    return backup


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--skill-dir', type=Path, default=DEFAULT_SKILL)
    parser.add_argument('--backup-dir', type=Path, default=DEFAULT_BACKUP)
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    try:
        install(args.skill_dir, Path(__file__).resolve().parent, args.backup_dir, args.apply)
    except (ValueError, OSError, SyntaxError) as error:
        parser.exit(1, str(error) + '\n')


if __name__ == '__main__':
    main()
