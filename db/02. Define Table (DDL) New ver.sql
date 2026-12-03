-- ============================================================================
-- MIGRASI & PEMBARUAN DDL SISTEM RESERVASI RESTORAN MAZAYA
-- DBMS: Microsoft SQL Server 2022 (T-SQL)
-- Dilengkapi pengaman IF NOT EXISTS (Idempotent)
-- ============================================================================

-- 1. ROLES (Tabel baru, dipisah dari [dbo].[USER] lama)
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[roles]') AND type = N'U')
BEGIN
    CREATE TABLE dbo.roles (
        role_id     INT IDENTITY(1,1) NOT NULL,
        role_name   NVARCHAR(30)      NOT NULL,
        CONSTRAINT PK_roles PRIMARY KEY (role_id),
        CONSTRAINT UQ_roles_name UNIQUE (role_name)
    );
END;
GO

-- Seed data awal role (aman dijalankan berulang kali)
INSERT INTO dbo.roles (role_name)
SELECT v.role_name
FROM (VALUES (N'Customer'), (N'Admin'), (N'Manajer'), (N'Petugas Inventaris')) AS v(role_name)
WHERE NOT EXISTS (SELECT 1 FROM dbo.roles r WHERE r.role_name = v.role_name);
GO

-- 2. USERS (Pengganti [dbo].[USER] lama: PK menjadi UNIQUEIDENTIFIER + FK role_id)
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[users]') AND type = N'U')
BEGIN
    CREATE TABLE dbo.users (
        user_id         UNIQUEIDENTIFIER  NOT NULL CONSTRAINT DF_users_id DEFAULT NEWSEQUENTIALID(),
        role_id         INT               NOT NULL,
        full_name       NVARCHAR(100)     NOT NULL,
        email           NVARCHAR(150)     NOT NULL,
        password_hash   NVARCHAR(255)     NOT NULL,
        phone_number    NVARCHAR(20)      NOT NULL,
        is_active       BIT               NOT NULL CONSTRAINT DF_users_active DEFAULT 1,
        last_login_at   DATETIMEOFFSET(0) NULL,
        created_at      DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_users_created DEFAULT SYSDATETIMEOFFSET(),
        updated_at      DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_users_updated DEFAULT SYSDATETIMEOFFSET(),
        CONSTRAINT PK_users PRIMARY KEY (user_id),
        CONSTRAINT UQ_users_email UNIQUE (email),
        CONSTRAINT FK_users_role FOREIGN KEY (role_id) REFERENCES dbo.roles (role_id) ON DELETE NO ACTION
    );
END;
GO

-- Migrasi data dari tabel lama [dbo].[USER] ke [dbo].[users] (jika tabel lama masih ada)
IF EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[USER]') AND type = N'U')
BEGIN
    -- Tambahkan role baru dari tabel lama jika belum ada di dbo.roles
    INSERT INTO dbo.roles (role_name)
    SELECT DISTINCT LEFT(LTRIM(RTRIM(u.Role)), 30)
    FROM [dbo].[USER] u
    WHERE u.Role IS NOT NULL
      AND NOT EXISTS (
          SELECT 1 FROM dbo.roles r WHERE r.role_name = LEFT(LTRIM(RTRIM(u.Role)), 30)
      );

    -- Pindahkan data user lama yang email-nya belum ada di dbo.users
    INSERT INTO dbo.users (
        role_id, full_name, email, password_hash, phone_number,
        is_active, last_login_at, created_at, updated_at
    )
    SELECT
        r.role_id,
        LEFT(u.FullName, 100),
        LEFT(u.Email, 150),
        u.PasswordHash,
        ISNULL(u.PhoneNumber, N'-'),
        ISNULL(u.IsActive, 1),
        CASE WHEN u.LastLogin IS NOT NULL THEN TODATETIMEOFFSET(u.LastLogin, '+07:00') ELSE NULL END,
        TODATETIMEOFFSET(ISNULL(u.CreatedAt, CURRENT_TIMESTAMP), '+07:00'),
        TODATETIMEOFFSET(ISNULL(u.UpdatedAt, CURRENT_TIMESTAMP), '+07:00')
    FROM [dbo].[USER] u
    INNER JOIN dbo.roles r ON r.role_name = LEFT(LTRIM(RTRIM(u.Role)), 30)
    WHERE NOT EXISTS (
        SELECT 1 FROM dbo.users nu WHERE nu.email = LEFT(u.Email, 150)
    );

    -- Hapus trigger lama & tabel [dbo].[USER] lama setelah migrasi selesai
    IF EXISTS (SELECT 1 FROM sys.triggers WHERE name = N'trg_Update_USER_UpdatedAt')
        DROP TRIGGER dbo.trg_Update_USER_UpdatedAt;

    DROP TABLE [dbo].[USER];
END;
GO

-- Trigger updated_at untuk dbo.users (pengganti trg_Update_USER_UpdatedAt)
CREATE OR ALTER TRIGGER dbo.trg_update_users_updated_at
ON dbo.users
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE u
    SET updated_at = SYSDATETIMEOFFSET()
    FROM dbo.users u
    INNER JOIN inserted i ON u.user_id = i.user_id;
END;
GO

-- 3. PROMOSI
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[promosi]') AND type = N'U')
BEGIN
    CREATE TABLE dbo.promosi (
        promosi_id      UNIQUEIDENTIFIER  NOT NULL CONSTRAINT DF_promosi_id DEFAULT NEWSEQUENTIALID(),
        judul           NVARCHAR(150)     NOT NULL,
        deskripsi       NVARCHAR(1000)    NOT NULL,
        link_foto       NVARCHAR(255)     NULL,
        periode_mulai   DATETIMEOFFSET(0) NOT NULL,
        periode_selesai DATETIMEOFFSET(0) NULL,
        is_active       BIT               NOT NULL CONSTRAINT DF_promosi_active DEFAULT 1,
        created_at      DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_promosi_created DEFAULT SYSDATETIMEOFFSET(),
        CONSTRAINT PK_promosi PRIMARY KEY (promosi_id),
        CONSTRAINT CK_promosi_periode CHECK (periode_selesai IS NULL OR periode_selesai >= periode_mulai)
    );
END;
GO

-- 4. STOK
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[stok]') AND type = N'U')
BEGIN
    CREATE TABLE dbo.stok (
        bahan_id        UNIQUEIDENTIFIER  NOT NULL CONSTRAINT DF_stok_id DEFAULT NEWSEQUENTIALID(),
        nama_bahan      NVARCHAR(100)     NOT NULL,
        jumlah_stok     DECIMAL(12,3)     NOT NULL CONSTRAINT DF_stok_jumlah DEFAULT 0,
        satuan          NVARCHAR(20)      NOT NULL,
        harga_satuan    DECIMAL(12,2)     NOT NULL,
        tanggal_masuk   DATE              NOT NULL,
        created_at      DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_stok_created DEFAULT SYSDATETIMEOFFSET(),
        updated_at      DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_stok_updated DEFAULT SYSDATETIMEOFFSET(),
        CONSTRAINT PK_stok PRIMARY KEY (bahan_id),
        CONSTRAINT UQ_stok_nama UNIQUE (nama_bahan),
        CONSTRAINT CK_stok_jumlah CHECK (jumlah_stok >= 0),
        CONSTRAINT CK_stok_harga CHECK (harga_satuan >= 0)
    );
END;
GO

-- 5. USER_STOK
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[user_stok]') AND type = N'U')
BEGIN
    CREATE TABLE dbo.user_stok (
        user_id     UNIQUEIDENTIFIER NOT NULL,
        bahan_id    UNIQUEIDENTIFIER NOT NULL,
        CONSTRAINT PK_user_stok PRIMARY KEY (user_id, bahan_id),
        CONSTRAINT FK_user_stok_user FOREIGN KEY (user_id) REFERENCES dbo.users (user_id) ON DELETE NO ACTION,
        CONSTRAINT FK_user_stok_bahan FOREIGN KEY (bahan_id) REFERENCES dbo.stok (bahan_id) ON DELETE CASCADE
    );
END;
GO

-- 6. BLOKMEJA
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[blokmeja]') AND type = N'U')
BEGIN
    CREATE TABLE dbo.blokmeja (
        blok_id             UNIQUEIDENTIFIER  NOT NULL CONSTRAINT DF_blokmeja_id DEFAULT NEWSEQUENTIALID(),
        nama_blok           NVARCHAR(100)     NOT NULL,
        kapasitas           INT               NOT NULL,
        nominal_dp          DECIMAL(12,2)     NOT NULL CONSTRAINT DF_blokmeja_dp DEFAULT 0,
        deskripsi           NVARCHAR(MAX)     NULL,
        link_foto           NVARCHAR(255)     NULL,
        status_ketersediaan NVARCHAR(15)      NOT NULL CONSTRAINT DF_blokmeja_status DEFAULT N'Tersedia',
        is_active           BIT               NOT NULL CONSTRAINT DF_blokmeja_active DEFAULT 1,
        created_at          DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_blokmeja_created DEFAULT SYSDATETIMEOFFSET(),
        updated_at          DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_blokmeja_updated DEFAULT SYSDATETIMEOFFSET(),
        CONSTRAINT PK_blokmeja PRIMARY KEY (blok_id),
        CONSTRAINT UQ_blokmeja_nama UNIQUE (nama_blok),
        CONSTRAINT CK_blokmeja_kapasitas CHECK (kapasitas > 0),
        CONSTRAINT CK_blokmeja_dp CHECK (nominal_dp >= 0),
        CONSTRAINT CK_blokmeja_status CHECK (status_ketersediaan IN (N'Tersedia', N'Terisi', N'Waiting'))
    );
END;
GO

-- 7. MENUS
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[menus]') AND type = N'U')
BEGIN
    CREATE TABLE dbo.menus (
        menu_id         UNIQUEIDENTIFIER  NOT NULL CONSTRAINT DF_menus_id DEFAULT NEWSEQUENTIALID(),
        nama_menu       NVARCHAR(100)     NOT NULL,
        kategori_menu   NVARCHAR(15)      NOT NULL CONSTRAINT DF_menus_kategori DEFAULT N'Reguler',
        harga           DECIMAL(12,2)     NOT NULL,
        is_available    BIT               NOT NULL CONSTRAINT DF_menus_available DEFAULT 1,
        minimal_porsi   INT               NOT NULL CONSTRAINT DF_menus_minporsi DEFAULT 1,
        deskripsi       NVARCHAR(MAX)     NULL,
        link_foto_menu  NVARCHAR(255)     NULL,
        is_active       BIT               NOT NULL CONSTRAINT DF_menus_active DEFAULT 1,
        created_at      DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_menus_created DEFAULT SYSDATETIMEOFFSET(),
        updated_at      DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_menus_updated DEFAULT SYSDATETIMEOFFSET(),
        CONSTRAINT PK_menus PRIMARY KEY (menu_id),
        CONSTRAINT UQ_menus_nama UNIQUE (nama_menu),
        CONSTRAINT CK_menus_kategori CHECK (kategori_menu IN (N'Reguler', N'Khusus', N'Request')),
        CONSTRAINT CK_menus_harga CHECK (harga >= 0),
        CONSTRAINT CK_menus_minporsi CHECK (minimal_porsi >= 1)
    );
END;
GO

-- 8. RESERVASI
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[reservasi]') AND type = N'U')
BEGIN
    CREATE TABLE dbo.reservasi (
        reservasi_id     UNIQUEIDENTIFIER  NOT NULL CONSTRAINT DF_reservasi_id DEFAULT NEWSEQUENTIALID(),
        user_id          UNIQUEIDENTIFIER  NOT NULL,
        dibuat_oleh      UNIQUEIDENTIFIER  NULL,
        jadwal_reservasi DATETIMEOFFSET(0) NOT NULL,
        jadwal_selesai   DATETIMEOFFSET(0) NOT NULL,
        jenis_layanan    NVARCHAR(10)      NOT NULL CONSTRAINT DF_reservasi_layanan DEFAULT N'Reguler',
        jenis_acara      NVARCHAR(100)     NOT NULL CONSTRAINT DF_reservasi_acara DEFAULT N'Basic',
        status_reservasi NVARCHAR(25)      NOT NULL CONSTRAINT DF_reservasi_status DEFAULT N'MenungguPembayaran',
        jumlah_tamu      INT               NOT NULL,
        batas_penahanan  DATETIMEOFFSET(0) NULL,
        created_at       DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_reservasi_created DEFAULT SYSDATETIMEOFFSET(),
        updated_at       DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_reservasi_updated DEFAULT SYSDATETIMEOFFSET(),
        CONSTRAINT PK_reservasi PRIMARY KEY (reservasi_id),
        CONSTRAINT FK_reservasi_user FOREIGN KEY (user_id) REFERENCES dbo.users (user_id) ON DELETE NO ACTION,
        CONSTRAINT FK_reservasi_dibuat FOREIGN KEY (dibuat_oleh) REFERENCES dbo.users (user_id) ON DELETE NO ACTION,
        CONSTRAINT CK_reservasi_jadwal CHECK (jadwal_selesai > jadwal_reservasi),
        CONSTRAINT CK_reservasi_tamu CHECK (jumlah_tamu > 0),
        CONSTRAINT CK_reservasi_layanan CHECK (jenis_layanan IN (N'Reguler', N'Khusus')),
        CONSTRAINT CK_reservasi_acara CHECK (
            (jenis_layanan = N'Reguler' AND jenis_acara = N'Basic') OR
            (jenis_layanan = N'Khusus'  AND LEN(LTRIM(RTRIM(jenis_acara))) > 0 AND jenis_acara <> N'Basic')
        ),
        CONSTRAINT CK_reservasi_status CHECK (
            status_reservasi IN (
                N'MenungguPembayaran', N'MenungguVerifikasi', N'Terkonfirmasi',
                N'Selesai', N'Ditolak', N'Dibatalkan', N'Kadaluarsa'
            )
        )
    );
END;
GO

-- 9. RESERVASI_BLOK
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[reservasi_blok]') AND type = N'U')
BEGIN
    CREATE TABLE dbo.reservasi_blok (
        reservasi_id     UNIQUEIDENTIFIER NOT NULL,
        blok_id          UNIQUEIDENTIFIER NOT NULL,
        status_penahanan NVARCHAR(10)     NOT NULL CONSTRAINT DF_resblok_status DEFAULT N'Ditahan',
        CONSTRAINT PK_reservasi_blok PRIMARY KEY (reservasi_id, blok_id),
        CONSTRAINT FK_resblok_reservasi FOREIGN KEY (reservasi_id) REFERENCES dbo.reservasi (reservasi_id) ON DELETE CASCADE,
        CONSTRAINT FK_resblok_blok FOREIGN KEY (blok_id) REFERENCES dbo.blokmeja (blok_id) ON DELETE NO ACTION,
        CONSTRAINT CK_resblok_status CHECK (status_penahanan IN (N'Ditahan', N'Terpakai', N'Dilepas'))
    );
END;
GO

-- 10. RESERVASI_STATUS_HISTORY
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[reservasi_status_history]') AND type = N'U')
BEGIN
    CREATE TABLE dbo.reservasi_status_history (
        history_id      UNIQUEIDENTIFIER  NOT NULL CONSTRAINT DF_reshist_id DEFAULT NEWSEQUENTIALID(),
        reservasi_id    UNIQUEIDENTIFIER  NOT NULL,
        status_lama     NVARCHAR(25)      NULL,
        status_baru     NVARCHAR(25)      NOT NULL,
        diubah_oleh     UNIQUEIDENTIFIER  NULL,
        created_at      DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_reshist_created DEFAULT SYSDATETIMEOFFSET(),
        CONSTRAINT PK_reservasi_status_history PRIMARY KEY (history_id),
        CONSTRAINT FK_reshist_reservasi FOREIGN KEY (reservasi_id) REFERENCES dbo.reservasi (reservasi_id) ON DELETE CASCADE,
        CONSTRAINT FK_reshist_user FOREIGN KEY (diubah_oleh) REFERENCES dbo.users (user_id) ON DELETE NO ACTION
    );
END;
GO

-- 11. PEMBAYARAN
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[pembayaran]') AND type = N'U')
BEGIN
    CREATE TABLE dbo.pembayaran (
        payment_id          UNIQUEIDENTIFIER  NOT NULL CONSTRAINT DF_pembayaran_id DEFAULT NEWSEQUENTIALID(),
        reservasi_id        UNIQUEIDENTIFIER  NOT NULL,
        verified_by         UNIQUEIDENTIFIER  NULL,
        jenis_pembayaran    NVARCHAR(15)      NOT NULL CONSTRAINT DF_pembayaran_jenis DEFAULT N'DP',
        metode_pembayaran   NVARCHAR(20)      NOT NULL CONSTRAINT DF_pembayaran_metode DEFAULT N'VirtualAccount',
        bank                NVARCHAR(20)      NULL,
        nominal             DECIMAL(12,2)     NOT NULL,
        kode_va             NVARCHAR(30)      NULL,
        referensi_transaksi NVARCHAR(100)     NULL,
        link_bukti_transfer NVARCHAR(255)     NULL,
        status              NVARCHAR(20)      NOT NULL CONSTRAINT DF_pembayaran_status DEFAULT N'Menunggu',
        waktu_kadaluarsa    DATETIMEOFFSET(0) NOT NULL,
        paid_at             DATETIMEOFFSET(0) NULL,
        catatan_verifikasi  NVARCHAR(500)     NULL,
        created_at          DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_pembayaran_created DEFAULT SYSDATETIMEOFFSET(),
        updated_at          DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_pembayaran_updated DEFAULT SYSDATETIMEOFFSET(),
        CONSTRAINT PK_pembayaran PRIMARY KEY (payment_id),
        CONSTRAINT FK_pembayaran_reservasi FOREIGN KEY (reservasi_id) REFERENCES dbo.reservasi (reservasi_id) ON DELETE NO ACTION,
        CONSTRAINT FK_pembayaran_verifier FOREIGN KEY (verified_by) REFERENCES dbo.users (user_id) ON DELETE NO ACTION,
        CONSTRAINT CK_pembayaran_jenis CHECK (jenis_pembayaran IN (N'DP', N'Pelunasan')),
        CONSTRAINT CK_pembayaran_metode CHECK (metode_pembayaran IN (N'VirtualAccount', N'ManualTransfer')),
        CONSTRAINT CK_pembayaran_bank CHECK (bank IS NULL OR bank IN (N'bca', N'bni', N'bri', N'permata')),
        CONSTRAINT CK_pembayaran_nominal CHECK (nominal >= 0),
        CONSTRAINT CK_pembayaran_status CHECK (
            status IN (N'Menunggu', N'MenungguVerifikasi', N'Terkonfirmasi', N'Ditolak', N'Kadaluarsa')
        )
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_pembayaran_referensi_transaksi' AND object_id = OBJECT_ID(N'[dbo].[pembayaran]'))
BEGIN
    CREATE UNIQUE INDEX UX_pembayaran_referensi_transaksi
        ON dbo.pembayaran (referensi_transaksi)
        WHERE referensi_transaksi IS NOT NULL;
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_pembayaran_aktif_per_jenis' AND object_id = OBJECT_ID(N'[dbo].[pembayaran]'))
BEGIN
    CREATE UNIQUE INDEX UX_pembayaran_aktif_per_jenis
        ON dbo.pembayaran (reservasi_id, jenis_pembayaran)
        WHERE status IN (N'Menunggu', N'MenungguVerifikasi', N'Terkonfirmasi');
END;
GO

-- 12. ULASAN
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[ulasan]') AND type = N'U')
BEGIN
    CREATE TABLE dbo.ulasan (
        reservasi_id    UNIQUEIDENTIFIER  NOT NULL,
        rating          TINYINT           NOT NULL,
        komentar        NVARCHAR(1000)    NULL,
        created_at      DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_ulasan_created DEFAULT SYSDATETIMEOFFSET(),
        CONSTRAINT PK_ulasan PRIMARY KEY (reservasi_id),
        CONSTRAINT FK_ulasan_reservasi FOREIGN KEY (reservasi_id) REFERENCES dbo.reservasi (reservasi_id) ON DELETE NO ACTION,
        CONSTRAINT CK_ulasan_rating CHECK (rating BETWEEN 1 AND 5)
    );
END;
GO

-- 13. DETAIL_PESANAN
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[detail_pesanan]') AND type = N'U')
BEGIN
    CREATE TABLE dbo.detail_pesanan (
        order_detail_id     UNIQUEIDENTIFIER  NOT NULL CONSTRAINT DF_detpes_id DEFAULT NEWSEQUENTIALID(),
        reservasi_id        UNIQUEIDENTIFIER  NOT NULL,
        menu_id             UNIQUEIDENTIFIER  NULL,
        decided_by          UNIQUEIDENTIFIER  NULL,
        nama_menu_request   NVARCHAR(100)     NULL,
        catatan_request     NVARCHAR(500)     NULL,
        jumlah_porsi        INT               NOT NULL,
        harga_satuan        DECIMAL(12,2)     NULL,
        subtotal            DECIMAL(12,2)     NULL,
        status_item         NVARCHAR(15)      NOT NULL CONSTRAINT DF_detpes_status DEFAULT N'Diterima',
        catatan_admin       NVARCHAR(500)     NULL,
        created_at          DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_detpes_created DEFAULT SYSDATETIMEOFFSET(),
        CONSTRAINT PK_detail_pesanan PRIMARY KEY (order_detail_id),
        CONSTRAINT FK_detpes_reservasi FOREIGN KEY (reservasi_id) REFERENCES dbo.reservasi (reservasi_id) ON DELETE CASCADE,
        CONSTRAINT FK_detpes_menu FOREIGN KEY (menu_id) REFERENCES dbo.menus (menu_id) ON DELETE NO ACTION,
        CONSTRAINT FK_detpes_decided FOREIGN KEY (decided_by) REFERENCES dbo.users (user_id) ON DELETE NO ACTION,
        CONSTRAINT CK_detpes_sumber CHECK (menu_id IS NOT NULL OR nama_menu_request IS NOT NULL),
        CONSTRAINT CK_detpes_porsi CHECK (jumlah_porsi > 0),
        CONSTRAINT CK_detpes_harga CHECK (harga_satuan IS NULL OR harga_satuan >= 0),
        CONSTRAINT CK_detpes_subtotal CHECK (subtotal IS NULL OR subtotal >= 0),
        CONSTRAINT CK_detpes_status CHECK (status_item IN (N'Diajukan', N'Diterima', N'Ditolak', N'Dibatalkan'))
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_detail_pesanan_reservasi_menu' AND object_id = OBJECT_ID(N'[dbo].[detail_pesanan]'))
BEGIN
    CREATE UNIQUE INDEX UX_detail_pesanan_reservasi_menu
        ON dbo.detail_pesanan (reservasi_id, menu_id)
        WHERE menu_id IS NOT NULL;
END;
GO

-- 14. NOTIFIKASI
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[notifikasi]') AND type = N'U')
BEGIN
    CREATE TABLE dbo.notifikasi (
        notif_id    UNIQUEIDENTIFIER  NOT NULL CONSTRAINT DF_notif_id DEFAULT NEWSEQUENTIALID(),
        user_id     UNIQUEIDENTIFIER  NOT NULL,
        judul       NVARCHAR(150)     NOT NULL,
        isi         NVARCHAR(MAX)     NOT NULL,
        is_read     BIT               NOT NULL CONSTRAINT DF_notif_read DEFAULT 0,
        created_at  DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_notif_created DEFAULT SYSDATETIMEOFFSET(),
        CONSTRAINT PK_notifikasi PRIMARY KEY (notif_id),
        CONSTRAINT FK_notif_user FOREIGN KEY (user_id) REFERENCES dbo.users (user_id) ON DELETE CASCADE
    );
END;
GO

-- 15. AUDIT_LOG (Append-Only)
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[audit_log]') AND type = N'U')
BEGIN
    CREATE TABLE dbo.audit_log (
        log_id          UNIQUEIDENTIFIER  NOT NULL CONSTRAINT DF_audit_id DEFAULT NEWSEQUENTIALID(),
        user_id         UNIQUEIDENTIFIER  NULL,
        user_email      NVARCHAR(150)     NOT NULL CONSTRAINT DF_audit_email DEFAULT N'system',
        action_type     NVARCHAR(50)      NOT NULL,
        resource_type   NVARCHAR(50)      NULL,
        resource_id     UNIQUEIDENTIFIER  NULL,
        old_values      NVARCHAR(MAX)     NULL,
        new_values      NVARCHAR(MAX)     NULL,
        ip_address      VARCHAR(45)       NOT NULL CONSTRAINT DF_audit_ip DEFAULT '0.0.0.0',
        created_at      DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_audit_created DEFAULT SYSDATETIMEOFFSET(),
        CONSTRAINT PK_audit_log PRIMARY KEY (log_id),
        CONSTRAINT FK_audit_user FOREIGN KEY (user_id) REFERENCES dbo.users (user_id) ON DELETE SET NULL,
        CONSTRAINT CK_audit_old_json CHECK (old_values IS NULL OR ISJSON(old_values) = 1),
        CONSTRAINT CK_audit_new_json CHECK (new_values IS NULL OR ISJSON(new_values) = 1)
    );
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_audit_log_block
ON dbo.audit_log
AFTER UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW 50403, N'ERR-AUD-02: Audit log bersifat append-only dan tidak dapat diubah atau dihapus.', 1;
END;
GO

-- ============================================================================
-- QUERY TAMBAHAN: TABEL PENDUKUNG (TSD v1.2)
-- ============================================================================

-- 16. SYSTEM_SETTINGS (Konfigurasi sistem untuk E09, E11, E22, E52, E53)
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[system_settings]') AND type = N'U')
BEGIN
    CREATE TABLE dbo.system_settings (
        setting_key     NVARCHAR(50)      NOT NULL,
        setting_value   NVARCHAR(MAX)     NOT NULL,
        updated_by      UNIQUEIDENTIFIER  NULL,
        updated_at      DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_settings_updated DEFAULT SYSDATETIMEOFFSET(),
        CONSTRAINT PK_system_settings PRIMARY KEY (setting_key),
        CONSTRAINT FK_settings_user FOREIGN KEY (updated_by) REFERENCES dbo.users (user_id) ON DELETE NO ACTION
    );
END;
GO

-- Seed nilai default konfigurasi sesuai TSD v1.2 (aman dijalankan berulang kali)
INSERT INTO dbo.system_settings (setting_key, setting_value)
SELECT v.setting_key, v.setting_value
FROM (VALUES
    (N'min_porsi_request',          N'20'),
    (N'batas_waktu_dp_menit',       N'10'),
    (N'batas_waktu_pelunasan_menit',N'10'),
    (N'durasi_slot_jam',            N'3'),
    (N'batas_submit_menu_hari',     N'1'),
    (N'jam_buka',                   N'10:00'),
    (N'jam_tutup',                  N'22:00'),
    (N'whatsapp_admin',             N'6281234567890')
) AS v(setting_key, setting_value)
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.system_settings s WHERE s.setting_key = v.setting_key
);
GO

-- 17. PASSWORD_RESET_TOKENS (Lupa & Reset Password untuk E04, E05)
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[password_reset_tokens]') AND type = N'U')
BEGIN
    CREATE TABLE dbo.password_reset_tokens (
        token_id    UNIQUEIDENTIFIER  NOT NULL CONSTRAINT DF_pwdreset_id DEFAULT NEWSEQUENTIALID(),
        user_id     UNIQUEIDENTIFIER  NOT NULL,
        token_hash  NVARCHAR(255)     NOT NULL,
        expires_at  DATETIMEOFFSET(0) NOT NULL,
        used_at     DATETIMEOFFSET(0) NULL,
        created_at  DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_pwdreset_created DEFAULT SYSDATETIMEOFFSET(),
        CONSTRAINT PK_password_reset_tokens PRIMARY KEY (token_id),
        CONSTRAINT UQ_pwdreset_hash UNIQUE (token_hash),
        CONSTRAINT FK_pwdreset_user FOREIGN KEY (user_id) REFERENCES dbo.users (user_id) ON DELETE CASCADE
    );
END;
GO

-- 18. FAILED_LOGIN_ATTEMPTS (Pembatasan & Lockout Login 3x gagal untuk E02)
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[failed_login_attempts]') AND type = N'U')
BEGIN
    CREATE TABLE dbo.failed_login_attempts (
        attempt_id  UNIQUEIDENTIFIER  NOT NULL CONSTRAINT DF_failedlogin_id DEFAULT NEWSEQUENTIALID(),
        email       NVARCHAR(150)     NOT NULL,
        ip_address  VARCHAR(45)       NOT NULL,
        created_at  DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_failedlogin_created DEFAULT SYSDATETIMEOFFSET(),
        CONSTRAINT PK_failed_login_attempts PRIMARY KEY (attempt_id)
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_failed_login_email_created' AND object_id = OBJECT_ID(N'[dbo].[failed_login_attempts]'))
BEGIN
    CREATE INDEX IX_failed_login_email_created
        ON dbo.failed_login_attempts (email, created_at DESC);
END;
GO