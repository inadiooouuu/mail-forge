INSERT INTO public.setting (title)
SELECT 'Cloud Mail'
WHERE NOT EXISTS (SELECT 1 FROM public.setting);

INSERT INTO public.role (role_id, name, key, description, is_default, sort)
VALUES (1, 'user', 'user', 'Default user', 1, 1)
ON CONFLICT (role_id) DO NOTHING;

SELECT setval(pg_get_serial_sequence('public.role', 'role_id'), COALESCE((SELECT MAX(role_id) FROM public.role), 1));

INSERT INTO public.perm (perm_id, name, perm_key, pid, type, sort) VALUES
  (1, 'Emails', NULL, 0, 1, 1),
  (2, 'Send email', 'email:send', 1, 2, 1),
  (3, 'Delete email', 'email:delete', 1, 2, 2),
  (4, 'Email address', NULL, 0, 1, 2),
  (5, 'View email', 'account:query', 4, 2, 1),
  (6, 'Add email', 'account:add', 4, 2, 2),
  (7, 'Delete email', 'account:delete', 4, 2, 3),
  (8, 'Settings', NULL, 0, 1, 3),
  (9, 'Delete user', 'my:delete', 8, 2, 1),
  (10, 'Dashboard', NULL, 0, 1, 4),
  (11, 'View Data', 'analysis:query', 10, 2, 1),
  (12, 'All users', NULL, 0, 1, 5),
  (13, 'View user', 'user:query', 12, 2, 1),
  (14, 'Add user', 'user:add', 12, 2, 2),
  (15, 'Change password', 'user:set-pwd', 12, 2, 3),
  (16, 'Change status', 'user:set-status', 12, 2, 4),
  (17, 'Change role', 'user:set-type', 12, 2, 5),
  (18, 'Delete user', 'user:delete', 12, 2, 6),
  (19, 'Reset Send Count', 'user:reset-send', 12, 2, 7),
  (20, 'All mail', NULL, 0, 1, 6),
  (21, 'View email', 'all-email:query', 20, 2, 1),
  (22, 'Delete email', 'all-email:delete', 20, 2, 2),
  (23, 'Role', NULL, 0, 1, 7),
  (24, 'View Role', 'role:query', 23, 2, 1),
  (25, 'Add Role', 'role:add', 23, 2, 2),
  (26, 'Change Role', 'role:set', 23, 2, 3),
  (27, 'Delete Role', 'role:delete', 23, 2, 4),
  (28, 'System Settings', NULL, 0, 1, 8),
  (29, 'View Settings', 'setting:query', 28, 2, 1),
  (30, 'Change Settings', 'setting:set', 28, 2, 2),
  (31, 'Invite Code', NULL, 0, 1, 9),
  (32, 'View Code', 'reg-key:query', 31, 2, 1),
  (33, 'Add Code', 'reg-key:add', 31, 2, 2),
  (34, 'Delete Code', 'reg-key:delete', 31, 2, 3)
ON CONFLICT (perm_id) DO UPDATE SET name = EXCLUDED.name;

SELECT setval(pg_get_serial_sequence('public.perm', 'perm_id'), COALESCE((SELECT MAX(perm_id) FROM public.perm), 1));

-- Default role must have baseline mail permissions. Covers send/delete mail,
-- view/add/delete own addresses, delete own account.
INSERT INTO public.role_perm (role_id, perm_id)
SELECT 1, v.perm_id
FROM (VALUES (2), (3), (5), (6), (7), (9)) AS v(perm_id)
WHERE NOT EXISTS (
  SELECT 1 FROM public.role_perm rp
  WHERE rp.role_id = 1 AND rp.perm_id = v.perm_id
);

-- Local demo users so view-as-user has more than the logged-in account.
-- Password for both: password123
INSERT INTO public."user" (email, type, password, salt)
SELECT v.email, 1, '87of4CRlJcRnFz+kn70mfSIXVJ6iOcCaNlyDzpeT/Js=', 'bWFpbGZvcmdlLXNlZWQtMQ=='
FROM (VALUES ('alice@example.com'), ('bob@example.com')) AS v(email)
WHERE NOT EXISTS (
  SELECT 1 FROM public."user" u WHERE u.email = v.email
);

INSERT INTO public.account (user_id, email, name)
SELECT u.user_id, u.email, split_part(u.email, '@', 1)
FROM public."user" u
WHERE u.email IN ('alice@example.com', 'bob@example.com')
  AND NOT EXISTS (
    SELECT 1 FROM public.account a WHERE a.email = u.email
  );

