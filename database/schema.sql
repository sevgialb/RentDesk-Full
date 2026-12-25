-- ============================================================================
-- RentDesk — Kiralık Daire ve Kiracı Yönetim Sistemi
-- Veritabanı Lab 2627 — PostgreSQL Şema, Kısıt, İndeks, Sequence,
-- View, Fonksiyon (RECORD + CURSOR) ve Trigger Tanımları
-- ============================================================================

-- Temiz kurulum için mevcut nesneleri bağımlılık sırasına göre kaldır
DROP VIEW IF EXISTS v_active_lease_overview CASCADE;

DROP FUNCTION IF EXISTS fn_calculate_overdue_summary(NUMERIC) CASCADE;
DROP FUNCTION IF EXISTS fn_search_apartments_by_budget(VARCHAR, NUMERIC) CASCADE;
DROP FUNCTION IF EXISTS fn_tenant_payment_score(INT) CASCADE;
DROP FUNCTION IF EXISTS fn_trg_lease_apartment_status() CASCADE;
DROP FUNCTION IF EXISTS fn_trg_payment_overdue_alert() CASCADE;

DROP TABLE IF EXISTS payment_alerts CASCADE;
DROP TABLE IF EXISTS payments CASCADE;
DROP TABLE IF EXISTS leases CASCADE;
DROP TABLE IF EXISTS apartments CASCADE;
DROP TABLE IF EXISTS tenants CASCADE;
DROP TABLE IF EXISTS owners CASCADE;
DROP TABLE IF EXISTS users CASCADE;

DROP SEQUENCE IF EXISTS seq_lease_code CASCADE;

-- ============================================================================
-- MADDE #8: SEQUENCE — Sözleşme kodu otomatik üretimi
-- ============================================================================
CREATE SEQUENCE seq_lease_code
    START WITH 1
    INCREMENT BY 1
    MINVALUE 1
    NO MAXVALUE
    CACHE 1;

-- ============================================================================
-- MADDE #1, #2, #3: TABLOLAR, PRIMARY KEY, FOREIGN KEY,
--                   SİLME KISITI (ON DELETE RESTRICT) VE SAYI KISITLARI (CHECK)
-- ============================================================================

-- 1. Ev Sahipleri Tablosu
CREATE TABLE owners (
    owner_id    SERIAL PRIMARY KEY,
    full_name   VARCHAR(120) NOT NULL,
    email       VARCHAR(160) NOT NULL UNIQUE,
    phone       VARCHAR(30)  NOT NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Daireler Tablosu (Sayı kısıtları: monthly_rent > 0, rooms >= 1, area_sqm > 0, floor aralığı)
CREATE TABLE apartments (
    apartment_id  SERIAL PRIMARY KEY,
    owner_id      INTEGER        NOT NULL
                  REFERENCES owners(owner_id) ON DELETE RESTRICT,
    building_name VARCHAR(120)   NOT NULL,
    unit_code     VARCHAR(30)    NOT NULL,
    district      VARCHAR(80)    NOT NULL,
    floor         INTEGER        NOT NULL
                  CONSTRAINT chk_apartment_floor CHECK (floor BETWEEN -3 AND 60),
    rooms         INTEGER        NOT NULL
                  CONSTRAINT chk_rooms CHECK (rooms >= 1 AND rooms <= 20),
    area_sqm      INTEGER        NOT NULL
                  CONSTRAINT chk_area_sqm CHECK (area_sqm > 0),
    monthly_rent  NUMERIC(12, 2) NOT NULL
                  CONSTRAINT chk_positive_rent CHECK (monthly_rent > 0),
    status        VARCHAR(20)    NOT NULL DEFAULT 'AVAILABLE'
                  CONSTRAINT chk_apartment_status CHECK (status IN ('AVAILABLE', 'OCCUPIED', 'MAINTENANCE')),
    CONSTRAINT uq_building_unit UNIQUE (building_name, unit_code)
);

-- 3. Kiracılar Tablosu
CREATE TABLE tenants (
    tenant_id        SERIAL PRIMARY KEY,
    full_name        VARCHAR(120) NOT NULL,
    email            VARCHAR(160) NOT NULL UNIQUE,
    phone            VARCHAR(30)  NOT NULL,
    national_id_mask VARCHAR(30)  NOT NULL,
    created_at       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. Kira Sözleşmeleri Tablosu
--    - lease_code sütunu seq_lease_code SEQUENCE üzerinden otomatik atanır (Madde #8)
--    - apartment_id ve tenant_id ON DELETE RESTRICT ile korunur (Madde #3 silme kısıtı)
CREATE TABLE leases (
    lease_id       SERIAL PRIMARY KEY,
    lease_code     VARCHAR(20)    NOT NULL UNIQUE
                   DEFAULT (
                       'RD-' || EXTRACT(YEAR FROM CURRENT_DATE)::TEXT || '-' ||
                       LPAD(nextval('seq_lease_code')::TEXT, 4, '0')
                   ),
    apartment_id   INTEGER        NOT NULL
                   REFERENCES apartments(apartment_id) ON DELETE RESTRICT,
    tenant_id      INTEGER        NOT NULL
                   REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
    start_date     DATE           NOT NULL,
    end_date       DATE           NOT NULL,
    monthly_rent   NUMERIC(12, 2) NOT NULL
                   CONSTRAINT chk_lease_positive_rent CHECK (monthly_rent > 0),
    deposit_amount NUMERIC(12, 2) NOT NULL
                   CONSTRAINT chk_lease_deposit CHECK (deposit_amount >= 0),
    is_active      BOOLEAN        NOT NULL DEFAULT TRUE,
    CONSTRAINT chk_lease_dates CHECK (end_date > start_date)
);

-- 5. Aylık Kira Ödemeleri Tablosu
CREATE TABLE payments (
    payment_id  SERIAL PRIMARY KEY,
    lease_id    INTEGER        NOT NULL
                REFERENCES leases(lease_id) ON DELETE CASCADE,
    due_date    DATE           NOT NULL,
    paid_date   DATE,
    amount      NUMERIC(12, 2) NOT NULL
                CONSTRAINT chk_payment_positive_amount CHECK (amount > 0),
    status      VARCHAR(20)    NOT NULL DEFAULT 'PENDING'
                CONSTRAINT chk_payment_status CHECK (status IN ('PAID', 'PENDING', 'OVERDUE'))
);

-- 6. Geciken Ödeme Uyarıları Tablosu (Trigger #2 tarafından otomatik doldurulur)
CREATE TABLE payment_alerts (
    alert_id      SERIAL PRIMARY KEY,
    payment_id    INTEGER   NOT NULL
                  REFERENCES payments(payment_id) ON DELETE CASCADE,
    alert_message TEXT      NOT NULL,
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 7. Kullanıcı Profilleri Tablosu (Madde #13: admin ve user rolleri)
CREATE TABLE users (
    user_id       SERIAL PRIMARY KEY,
    username      VARCHAR(60)  NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name     VARCHAR(120) NOT NULL,
    role          VARCHAR(20)  NOT NULL
                  CONSTRAINT chk_user_role CHECK (role IN ('admin', 'user')),
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- MADDE #7: INDEX — Bölge ve fiyat aralığına göre daire araması için bileşik indeks
-- ============================================================================
CREATE INDEX idx_apartments_district_rent
    ON apartments (district, monthly_rent);

-- Bir dairenin aynı anda yalnızca bir aktif sözleşmesi olabilmesini garanti eden kısmi benzersiz indeks
CREATE UNIQUE INDEX uq_active_lease_per_apartment
    ON leases (apartment_id)
    WHERE is_active = TRUE;

-- Sık kullanılan FK ve durum filtreleri için yardımcı indeksler
CREATE INDEX idx_leases_tenant_id ON leases (tenant_id);
CREATE INDEX idx_payments_lease_status ON payments (lease_id, status);

-- ============================================================================
-- MADDE #6: VIEW — Aktif sözleşme özeti görünümü
-- ============================================================================
CREATE VIEW v_active_lease_overview AS
SELECT
    l.lease_code,
    a.unit_code,
    a.district,
    t.full_name AS tenant_name,
    l.monthly_rent,
    l.end_date,
    COUNT(p.payment_id) FILTER (WHERE p.status = 'OVERDUE')::INT AS overdue_count
FROM leases l
INNER JOIN apartments a ON a.apartment_id = l.apartment_id
INNER JOIN tenants t ON t.tenant_id = l.tenant_id
LEFT JOIN payments p ON p.lease_id = l.lease_id
WHERE l.is_active = TRUE
GROUP BY
    l.lease_id,
    l.lease_code,
    a.unit_code,
    a.district,
    t.full_name,
    l.monthly_rent,
    l.end_date
ORDER BY l.lease_code;

-- ============================================================================
-- MADDE #11: 3 FARKLI SQL FONKSİYONU (1. Fonksiyonda RECORD + CURSOR kullanımı)
-- ============================================================================

-- Fonksiyon 1 (RECORD + CURSOR): Gecikmiş ödemeleri cursor ile tarayıp gecikme faizi hesaplar
CREATE OR REPLACE FUNCTION fn_calculate_overdue_summary(p_late_fee_rate NUMERIC)
RETURNS TABLE (
    tenant_name      VARCHAR(120),
    unit_code        VARCHAR(30),
    overdue_payments INT,
    total_owed       NUMERIC(12, 2),
    late_fee         NUMERIC(12, 2)
)
LANGUAGE plpgsql
AS $$
DECLARE
    cur_overdue CURSOR FOR
        SELECT
            t.full_name                  AS t_name,
            a.unit_code                  AS u_code,
            COUNT(p.payment_id)::INT     AS ov_count,
            SUM(p.amount)::NUMERIC(12,2) AS ov_total
        FROM payments p
        INNER JOIN leases l ON l.lease_id = p.lease_id
        INNER JOIN apartments a ON a.apartment_id = l.apartment_id
        INNER JOIN tenants t ON t.tenant_id = l.tenant_id
        WHERE p.status = 'OVERDUE'
        GROUP BY l.lease_id, t.full_name, a.unit_code
        ORDER BY ov_total DESC, a.unit_code ASC;
    rec       RECORD;
    v_scanned INT := 0;
BEGIN
    IF p_late_fee_rate < 0 THEN
        RAISE EXCEPTION 'Gecikme faizi oranı negatif olamaz: %', p_late_fee_rate;
    END IF;

    OPEN cur_overdue;
    LOOP
        FETCH cur_overdue INTO rec;
        EXIT WHEN NOT FOUND;

        v_scanned        := v_scanned + 1;
        tenant_name      := rec.t_name;
        unit_code        := rec.u_code;
        overdue_payments := rec.ov_count;
        total_owed       := rec.ov_total;
        late_fee         := ROUND(rec.ov_total * (p_late_fee_rate / 100.0), 2);
        RETURN NEXT;
    END LOOP;
    CLOSE cur_overdue;

    RAISE NOTICE '[fn_calculate_overdue_summary] Cursor % adet gecikmiş sözleşmeyi %%% faiz oranıyla taradı.',
        v_scanned, p_late_fee_rate;
END;
$$;

-- Fonksiyon 2: İlçe ve maksimum bütçeye göre daire araması
CREATE OR REPLACE FUNCTION fn_search_apartments_by_budget(
    p_district   VARCHAR,
    p_max_budget NUMERIC
)
RETURNS TABLE (
    apartment_id  INT,
    owner_id      INT,
    building_name VARCHAR(120),
    unit_code     VARCHAR(30),
    district      VARCHAR(80),
    floor         INT,
    rooms         INT,
    area_sqm      INT,
    monthly_rent  NUMERIC(12, 2),
    status        VARCHAR(20)
)
LANGUAGE plpgsql
AS $$
BEGIN
    IF p_max_budget <= 0 THEN
        RAISE EXCEPTION 'Maksimum bütçe 0''dan büyük olmalıdır.';
    END IF;

    RETURN QUERY
    SELECT
        a.apartment_id,
        a.owner_id,
        a.building_name,
        a.unit_code,
        a.district,
        a.floor,
        a.rooms,
        a.area_sqm,
        a.monthly_rent,
        a.status
    FROM apartments a
    WHERE a.monthly_rent <= p_max_budget
      AND (p_district IS NULL OR p_district = 'ALL' OR a.district = p_district)
    ORDER BY a.monthly_rent ASC, a.unit_code ASC;
END;
$$;

-- Fonksiyon 3: Kiracının ödeme geçmişine göre güven skoru (0-100) ve seviye hesaplar
CREATE OR REPLACE FUNCTION fn_tenant_payment_score(p_tenant_id INT)
RETURNS TABLE (
    tenant_name   VARCHAR(120),
    paid_count    INT,
    overdue_count INT,
    score         INT,
    tier          VARCHAR(20)
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_name    VARCHAR(120);
    v_paid    INT;
    v_overdue INT;
    v_score   INT;
    v_tier    VARCHAR(20);
BEGIN
    SELECT t.full_name
      INTO v_name
      FROM tenants t
     WHERE t.tenant_id = p_tenant_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Kiracı bulunamadı (tenant_id=%).', p_tenant_id;
    END IF;

    SELECT
        COALESCE(COUNT(p.payment_id) FILTER (WHERE p.status = 'PAID'), 0)::INT,
        COALESCE(COUNT(p.payment_id) FILTER (WHERE p.status = 'OVERDUE'), 0)::INT
      INTO v_paid, v_overdue
      FROM leases l
      LEFT JOIN payments p ON p.lease_id = l.lease_id
     WHERE l.tenant_id = p_tenant_id;

    v_score := GREATEST(0, LEAST(100, 82 + (v_paid * 6) - (v_overdue * 22)));
    v_tier  := CASE
        WHEN v_score >= 85 THEN 'EXCELLENT'
        WHEN v_score >= 60 THEN 'GOOD'
        ELSE 'WATCH'
    END;

    RETURN QUERY SELECT v_name, v_paid, v_overdue, v_score, v_tier;
END;
$$;

-- ============================================================================
-- MADDE #12: 2 ADET TRIGGER VE ARAYÜZE DÖNDÜRÜLEN RAISE NOTICE BİLDİRİMLERİ
-- ============================================================================

-- Trigger 1: Sözleşme eklendiğinde/sonlandırıldığında daire durumunu günceller ve ilk ödemeyi oluşturur
CREATE OR REPLACE FUNCTION fn_trg_lease_apartment_status()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_unit_code VARCHAR(30);
BEGIN
    SELECT a.unit_code
      INTO v_unit_code
      FROM apartments a
     WHERE a.apartment_id = NEW.apartment_id;

    IF TG_OP = 'INSERT' AND NEW.is_active = TRUE THEN
        UPDATE apartments
           SET status = 'OCCUPIED'
         WHERE apartment_id = NEW.apartment_id;

        INSERT INTO payments (lease_id, due_date, paid_date, amount, status)
        VALUES (NEW.lease_id, NEW.start_date, NULL, NEW.monthly_rent, 'PENDING');

        RAISE NOTICE '[trg_lease_apartment_status] Sequence ile % kodu atandı. % dairesi DOLU yapıldı ve ilk ödeme kaydı oluşturuldu.',
            NEW.lease_code, v_unit_code;

    ELSIF TG_OP = 'UPDATE' AND OLD.is_active = TRUE AND NEW.is_active = FALSE THEN
        UPDATE apartments
           SET status = 'AVAILABLE'
         WHERE apartment_id = NEW.apartment_id;

        RAISE NOTICE '[trg_lease_apartment_status] % sözleşmesi sonlandırıldı. % dairesi MÜSAİT durumuna alındı.',
            NEW.lease_code, v_unit_code;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_lease_apartment_status
    AFTER INSERT OR UPDATE OF is_active ON leases
    FOR EACH ROW
    EXECUTE FUNCTION fn_trg_lease_apartment_status();

-- Trigger 2: Ödeme durumu değiştiğinde gecikme uyarısı üretir ve payment_alerts tablosuna yazar
CREATE OR REPLACE FUNCTION fn_trg_payment_overdue_alert()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_lease_code VARCHAR(20);
    v_msg        TEXT;
BEGIN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
        SELECT l.lease_code
          INTO v_lease_code
          FROM leases l
         WHERE l.lease_id = NEW.lease_id;

        IF NEW.status = 'OVERDUE' THEN
            v_msg := FORMAT(
                'Uyarı kaydedildi! #%s ödemesi (%s) ₺%s tutarıyla GECİKMİŞ işaretlendi.',
                NEW.payment_id,
                COALESCE(v_lease_code, '-'),
                TO_CHAR(NEW.amount, 'FM999G999G990')
            );

            INSERT INTO payment_alerts (payment_id, alert_message)
            VALUES (NEW.payment_id, v_msg);

            RAISE NOTICE '[trg_payment_overdue_alert] %', v_msg;

        ELSIF NEW.status = 'PAID' THEN
            RAISE NOTICE '[trg_payment_overdue_alert] #% ödemesi (%) ₺% tutarıyla ÖDENDİ olarak güncellendi.',
                NEW.payment_id,
                COALESCE(v_lease_code, '-'),
                TO_CHAR(NEW.amount, 'FM999G999G990');

        ELSE
            RAISE NOTICE '[trg_payment_overdue_alert] #% ödemesi (%) % durumuna alındı.',
                NEW.payment_id,
                COALESCE(v_lease_code, '-'),
                NEW.status;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_payment_overdue_alert
    AFTER UPDATE OF status ON payments
    FOR EACH ROW
    EXECUTE FUNCTION fn_trg_payment_overdue_alert();
