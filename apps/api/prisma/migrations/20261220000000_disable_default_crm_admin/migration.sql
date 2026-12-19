-- 20260904093300_crm_admin_user created an admin whose password is in git history.
-- Disable it wherever that password is still in place; a changed password is left alone.
-- CRM_ADMIN_EMAIL / CRM_ADMIN_PASSWORD restore an admin at API start.
-- The rows stay, so "first caller becomes admin" does not reopen on an empty UserRole.
UPDATE "UserRole" SET "isActive" = 0, "updatedBy" = 'migration', "updatedAt" = CURRENT_TIMESTAMP
WHERE "userId" IN (SELECT "id" FROM "User" WHERE "password" = '$2b$10$caPgaQMtL1Brhw1SkXF49uJQVSNwBEzYZjWREfwu6W51aBCDJpcte');

DELETE FROM "RefreshSession"
WHERE "userId" IN (SELECT "id" FROM "User" WHERE "password" = '$2b$10$caPgaQMtL1Brhw1SkXF49uJQVSNwBEzYZjWREfwu6W51aBCDJpcte');

UPDATE "User" SET "password" = '!disabled', "updatedBy" = 'migration', "updatedAt" = CURRENT_TIMESTAMP
WHERE "password" = '$2b$10$caPgaQMtL1Brhw1SkXF49uJQVSNwBEzYZjWREfwu6W51aBCDJpcte';
