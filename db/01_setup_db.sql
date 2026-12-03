
-- 1) Cek izin pembuatan login
SELECT
    SYSTEM_USER AS login_sekarang,
    IS_SRVROLEMEMBER('sysadmin') AS is_sysadmin,
    HAS_PERMS_BY_NAME(NULL, NULL, 'ALTER ANY LOGIN')
        AS bisa_buat_login;

-- 2) Membuat Login
USE master;
GO

CREATE LOGIN dev_mazaya
WITH PASSWORD = 'Mazaya2026';
GO

-- 3) create db
USE master;
GO

IF DB_ID('MazayaDB') IS NULL
BEGIN
    CREATE DATABASE MazayaDB;
END
GO

-- 4) Membuat user untuk database kelompok
USE MazayaDB;
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.database_principals
    WHERE name = 'dev_mazaya'
)
BEGIN
    CREATE USER dev_mazaya
    FOR LOGIN dev_mazaya;
END
GO

-- 5) Memberikan hak akses baca dan tulis
ALTER ROLE db_datareader
ADD MEMBER dev_mazaya;

ALTER ROLE db_datawriter
ADD MEMBER dev_mazaya;
GO