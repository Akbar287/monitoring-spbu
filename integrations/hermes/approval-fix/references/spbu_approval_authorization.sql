-- psql READ-ONLY lookup. All identifiers must come from the SAME original event.
-- Pass -v event_sender_id=... -v event_chat_id=... -v normalized_phone=...
-- Optional event_message_id defaults to SQL NULL. Quoted psql literals prevent injection.
-- Output: ONE JSON row; never pick a first job row. No approval is performed.
\if :{?event_message_id}
\else
\set event_message_id ''
\endif
\if :{?event_sender_id}
\else
\set event_sender_id ''
\endif
\if :{?event_chat_id}
\else
\set event_chat_id ''
\endif
\if :{?normalized_phone}
\else
\set normalized_phone ''
\endif
WITH supplied AS (
    SELECT true AS require_event,
           nullif(btrim(:'event_message_id'), '') AS message_id,
           btrim(:'event_sender_id') AS sender_id,
           btrim(:'event_chat_id') AS chat_id,
           btrim(:'normalized_phone') AS normalized_phone
), canonical AS (
    SELECT s.*,
           regexp_replace(split_part(split_part(s.sender_id, '@', 1), ':', 1), '[^0-9]', '', 'g') AS sender_digits,
           s.normalized_phone ~ '^62[0-9]{8,13}$' AS phone_valid
    FROM supplied s
), context AS (
    SELECT c.*,
           CASE
               WHEN NOT c.require_event THEN NULL
               WHEN c.sender_id = '' OR c.chat_id = '' THEN 'EVENT_CONTEXT_MISSING'
               WHEN c.chat_id <> '120363434468100096@g.us' THEN 'GROUP_NOT_ALLOWED'
               WHEN c.sender_id ~ '^[0-9]+(:[0-9]+)?@lid$' THEN NULL
               WHEN c.sender_id !~ '^\+?[0-9]+(:[0-9]+)?@(s\.whatsapp\.net|c\.us)$' THEN 'SENDER_INVALID'
               WHEN (CASE WHEN c.sender_digits LIKE '0%' THEN '62' || substr(c.sender_digits, 2)
                          ELSE c.sender_digits END) <> c.normalized_phone THEN 'SENDER_PHONE_MISMATCH'
               ELSE NULL
           END AS context_error
    FROM canonical c
), normalized_members AS (
    SELECT m.member_id,
           CASE WHEN n.digits LIKE '0%' THEN '62' || substr(n.digits, 2)
                ELSE n.digits END AS normalized_no_wa
    FROM public.member m
    CROSS JOIN LATERAL (SELECT regexp_replace(coalesce(m.no_wa, ''), '[^0-9]', '', 'g') AS digits) n
    WHERE m.deleted_at IS NULL
), member_matches AS (
    SELECT nm.member_id
    FROM normalized_members nm CROSS JOIN context c
    WHERE c.context_error IS NULL AND c.phone_valid
      AND nm.normalized_no_wa = c.normalized_phone
), accounts AS (
    SELECT ul.user_login_id, ul.member_id, ul.is_aktif::text AS is_aktif_raw,
           lower(btrim(coalesce(ul.is_aktif::text, ''))) IN ('1','true','t') AS aktif
    FROM public.userlogin ul
    JOIN member_matches mm ON mm.member_id = ul.member_id
    WHERE ul.deleted_at IS NULL
), jobs AS (
    SELECT j.jabatan_id::text AS jabatan_id, j.nama_jabatan,
           lower(btrim(j.nama_jabatan)) AS role,
           j.is_aktif::text AS is_aktif_raw,
           lower(btrim(coalesce(j.is_aktif::text, ''))) IN ('1','true','t') AS aktif
    FROM public.jabatan_member jm
    JOIN member_matches mm ON mm.member_id = jm.member_id
    JOIN public.jabatan j ON j.jabatan_id = jm.jabatan_id AND j.deleted_at IS NULL
), counts AS (
    SELECT (SELECT count(*) FROM member_matches) AS member_match_count,
           (SELECT count(*) FROM accounts) AS userlogin_match_count,
           (SELECT min(member_id::text) FROM member_matches) AS member_id,
           (SELECT min(user_login_id::text) FROM accounts) AS user_login_id,
           (SELECT min(is_aktif_raw) FROM accounts) AS userlogin_is_aktif_raw,
           coalesce((SELECT bool_or(aktif) FROM accounts), false) AS akun_aktif,
           coalesce((SELECT bool_or(aktif AND role IN ('operator','admin','manajer')) FROM jobs), false) AS recording_role,
           coalesce((SELECT bool_or(aktif AND role IN ('admin','manajer')) FROM jobs), false) AS approving_role,
           coalesce((SELECT jsonb_agg(jsonb_build_object(
               'jabatan_id', jabatan_id, 'nama_jabatan', nama_jabatan,
               'is_aktif_raw', is_aktif_raw, 'aktif', aktif
           ) ORDER BY jabatan_id) FROM jobs), '[]'::jsonb) AS daftar_jabatan
), decision AS (
    SELECT c.*, n.*,
           c.context_error IS NULL AND c.phone_valid
               AND n.member_match_count = 1 AND n.userlogin_match_count = 1
               AND n.akun_aktif AS account_valid
    FROM context c CROSS JOIN counts n
), result AS (
    SELECT d.*,
           CASE
               WHEN context_error IS NOT NULL THEN context_error
               WHEN NOT phone_valid THEN 'SENDER_UNRESOLVED'
               WHEN member_match_count = 0 THEN 'ACCOUNT_NOT_FOUND'
               WHEN member_match_count > 1 THEN 'MULTIPLE_MEMBERS'
               WHEN userlogin_match_count = 0 THEN 'USERLOGIN_NOT_FOUND'
               WHEN userlogin_match_count > 1 THEN 'MULTIPLE_ACCOUNTS'
               WHEN NOT akun_aktif THEN 'ACCOUNT_INACTIVE'
               WHEN require_event AND NOT approving_role THEN 'ROLE_NOT_ALLOWED'
               WHEN NOT require_event AND NOT recording_role THEN 'ROLE_NOT_ALLOWED'
               ELSE 'VERIFIED'
           END AS status
    FROM decision d
)
SELECT jsonb_build_object(
    'status', status,
    'database', current_database(),
    'message_id', message_id,
    'chat_id', nullif(chat_id, ''),
    'jenis_sender', CASE WHEN sender_id ~ '@lid$' THEN 'LID'
                         WHEN sender_id ~ '@(s\.whatsapp\.net|c\.us)$' THEN 'JID telepon'
                         ELSE NULL END,
    'member_match_count', member_match_count,
    'userlogin_match_count', userlogin_match_count,
    'akun_cocok', userlogin_match_count,
    'member_id', CASE WHEN member_match_count = 1 THEN member_id END,
    'user_login_id', CASE WHEN member_match_count = 1 AND userlogin_match_count = 1 THEN user_login_id END,
    'userlogin_is_aktif_raw', CASE WHEN userlogin_match_count = 1 THEN userlogin_is_aktif_raw END,
    'akun_aktif', akun_aktif,
    'daftar_jabatan', daftar_jabatan,
    'boleh_mencatat', account_valid AND recording_role,
    'boleh_menyetujui', account_valid AND approving_role,
    'event_origin_attested_by_this_helper', false,
    'note', 'Lookup akun/izin saja; asal event dan pemetaan LID harus dibuktikan adapter. Tidak ada UPDATE.'
) AS hasil
FROM result;

