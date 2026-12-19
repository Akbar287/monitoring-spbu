-- Disertakan oleh skrip psql. Tidak menyimpan kata sandi atau data kontak.
SELECT jsonb_build_object(
    'db', current_database(),
    'spbu', (SELECT jsonb_agg(spbu_id ORDER BY spbu_id) FROM spbu WHERE deleted_at IS NULL),
    'divisi', (SELECT jsonb_agg(d ORDER BY divisi_id) FROM divisi d),
    'level', (SELECT jsonb_agg(l ORDER BY level_id) FROM level l),
    'jabatan', (SELECT jsonb_agg(j ORDER BY jabatan_id) FROM jabatan j),
    'penugasan', (SELECT jsonb_agg(jm ORDER BY member_id, jabatan_id) FROM jabatan_member jm),
    'akun', (SELECT jsonb_agg(jsonb_build_array(u.user_login_id, u.member_id, u.is_aktif,
                    u.username = 'superadmin', m.deleted_at IS NULL) ORDER BY u.user_login_id)
             FROM userlogin u JOIN member m USING (member_id) WHERE u.deleted_at IS NULL)
) AS kondisi
\gset
