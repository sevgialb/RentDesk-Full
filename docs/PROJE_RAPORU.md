# Veritabanı Lab 2627 — Proje Raporu
## RentDesk: Kiralık Daire ve Kiracı Yönetim Sistemi

**Ders:** Veritabanı Yönetimi / Veritabanı Lab 2627  
**Kullanılan VTYS:** PostgreSQL 16  
**Teknolojiler:** PostgreSQL (SQL & PL/pgSQL), Node.js (Express, `pg` — ORM kullanılmadan saf parametreli SQL), React (TypeScript, Vite, Tailwind CSS)

---

## 1. Proje Özeti

**RentDesk**, ev sahiplerinin dairelerini bina ve kira bedeli bilgileriyle sisteme kaydedebildiği, kiracılarla sözleşme yapılarak aylık kira ödemelerinin takip edildiği, geciken ödemeler için otomatik uyarı üretilen ve bölge/fiyat aralığına göre indeks destekli daire araması yapılabilen tam yığın bir veritabanı uygulamasıdır.

---

## 2. Veritabanı Tasarımı ve ER Diyagramı

Veritabanı **7 ilişkisel tablodan** oluşmaktadır (`owners`, `apartments`, `tenants`, `leases`, `payments`, `payment_alerts`, `users`). Tüm tablolarda başlangıçta **en az 10 gerçekçi kayıt** bulunmaktadır.

```mermaid
erDiagram
    owners ||--o{ apartments : "sahiptir (ON DELETE RESTRICT)"
    apartments ||--o{ leases : "kiralanir (ON DELETE RESTRICT)"
    tenants ||--o{ leases : "imzalar (ON DELETE RESTRICT)"
    leases ||--o{ payments : "olusturur (ON DELETE CASCADE)"
    payments ||--o{ payment_alerts : "uyari uretir (ON DELETE CASCADE)"

    owners {
        SERIAL owner_id PK
        VARCHAR full_name
        VARCHAR email UK
        VARCHAR phone
    }
    apartments {
        SERIAL apartment_id PK
        INT owner_id FK
        VARCHAR building_name
        VARCHAR unit_code
        VARCHAR district
        INT floor
        INT rooms
        INT area_sqm
        NUMERIC monthly_rent
        VARCHAR status
    }
    tenants {
        SERIAL tenant_id PK
        VARCHAR full_name
        VARCHAR email UK
        VARCHAR phone
        VARCHAR national_id_mask
    }
    leases {
        SERIAL lease_id PK
        VARCHAR lease_code UK
        INT apartment_id FK
        INT tenant_id FK
        DATE start_date
        DATE end_date
        NUMERIC monthly_rent
        NUMERIC deposit_amount
        BOOLEAN is_active
    }
    payments {
        SERIAL payment_id PK
        INT lease_id FK
        DATE due_date
        DATE paid_date
        NUMERIC amount
        VARCHAR status
    }
    payment_alerts {
        SERIAL alert_id PK
        INT payment_id FK
        TEXT alert_message
        TIMESTAMP created_at
    }
    users {
        SERIAL user_id PK
        VARCHAR username UK
        VARCHAR password_hash
        VARCHAR full_name
        VARCHAR role
    }
```

---

## 3. Tablo Ekran Görüntüleri

> **Teslim öncesi not:** PDF dışa aktarımından önce pgAdmin veya `psql` üzerinden aşağıdaki 7 tablonun ekran görüntülerini bu bölüme ekleyiniz:
> - `SELECT * FROM owners;` (10 kayıt)
> - `SELECT * FROM apartments;` (14 kayıt)
> - `SELECT * FROM tenants;` (10 kayıt)
> - `SELECT * FROM leases;` (12 kayıt)
> - `SELECT * FROM payments;` (16 kayıt)
> - `SELECT * FROM payment_alerts;` (10 kayıt)
> - `SELECT user_id, username, full_name, role FROM users;` (10 kayıt)

---

## 4. Gereksinim Maddelerinin SQL Kod Blokları ile Kanıtı

### Madde 1 & 2: En Az 4 Tablo (Her Tabloda ≥ 10 Kayıt), Primary Key ve Foreign Key
Toplam 7 tablo oluşturulmuştur (`database/schema.sql`) ve `database/seed.sql` ile her tabloya 10–16 kayıt eklenmiştir.

```sql
CREATE TABLE owners (
    owner_id    SERIAL PRIMARY KEY,
    full_name   VARCHAR(120) NOT NULL,
    email       VARCHAR(160) NOT NULL UNIQUE,
    phone       VARCHAR(30)  NOT NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE apartments (
    apartment_id  SERIAL PRIMARY KEY,
    owner_id      INTEGER        NOT NULL REFERENCES owners(owner_id) ON DELETE RESTRICT,
    building_name VARCHAR(120)   NOT NULL,
    unit_code     VARCHAR(30)    NOT NULL,
    district      VARCHAR(80)    NOT NULL,
    floor         INTEGER        NOT NULL CONSTRAINT chk_apartment_floor CHECK (floor BETWEEN -3 AND 60),
    rooms         INTEGER        NOT NULL CONSTRAINT chk_rooms CHECK (rooms >= 1 AND rooms <= 20),
    area_sqm      INTEGER        NOT NULL CONSTRAINT chk_area_sqm CHECK (area_sqm > 0),
    monthly_rent  NUMERIC(12, 2) NOT NULL CONSTRAINT chk_positive_rent CHECK (monthly_rent > 0),
    status        VARCHAR(20)    NOT NULL DEFAULT 'AVAILABLE'
                  CONSTRAINT chk_apartment_status CHECK (status IN ('AVAILABLE', 'OCCUPIED', 'MAINTENANCE')),
    CONSTRAINT uq_building_unit UNIQUE (building_name, unit_code)
);
```

### Madde 3: Silme Kısıtı (`ON DELETE RESTRICT`) ve Sayı Kısıtı (`CHECK`)
- **Silme Kısıtı:** `leases.apartment_id` ve `leases.tenant_id` sütunlarında `ON DELETE RESTRICT` tanımlıdır; sözleşmesi bulunan bir daire veya kiracı silinmeye çalışıldığında PostgreSQL `23503` hatasıyla işlemi reddeder.
- **Sayı Kısıtı:** `apartments` üzerinde `monthly_rent > 0`, `rooms >= 1`, `area_sqm > 0`, `floor BETWEEN -3 AND 60`; `leases` üzerinde `monthly_rent > 0`, `deposit_amount >= 0`, `end_date > start_date`; `payments` üzerinde `amount > 0` kısıtları tanımlıdır.

```sql
CREATE TABLE leases (
    lease_id       SERIAL PRIMARY KEY,
    lease_code     VARCHAR(20)    NOT NULL UNIQUE
                   DEFAULT ('RD-' || EXTRACT(YEAR FROM CURRENT_DATE)::TEXT || '-' || LPAD(nextval('seq_lease_code')::TEXT, 4, '0')),
    apartment_id   INTEGER        NOT NULL REFERENCES apartments(apartment_id) ON DELETE RESTRICT,
    tenant_id      INTEGER        NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
    start_date     DATE           NOT NULL,
    end_date       DATE           NOT NULL,
    monthly_rent   NUMERIC(12, 2) NOT NULL CONSTRAINT chk_lease_positive_rent CHECK (monthly_rent > 0),
    deposit_amount NUMERIC(12, 2) NOT NULL CONSTRAINT chk_lease_deposit CHECK (deposit_amount >= 0),
    is_active      BOOLEAN        NOT NULL DEFAULT TRUE,
    CONSTRAINT chk_lease_dates CHECK (end_date > start_date)
);
```

### Madde 4: Arayüzden `INSERT`, `UPDATE` ve `DELETE` İşlemleri
Yönetici (`admin`) rolüyle **Daireler** sekmesinden doğrudan çalıştırılan SQL sorguları (`backend/src/server.js`):

```sql
-- INSERT (Daire Ekle)
INSERT INTO apartments
    (owner_id, building_name, unit_code, district, floor, rooms, area_sqm, monthly_rent, status)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
RETURNING apartment_id, owner_id, building_name, unit_code, district,
          floor, rooms, area_sqm, monthly_rent, status;

-- UPDATE (Kirayı Güncelle)
UPDATE apartments
   SET monthly_rent = $1
 WHERE apartment_id = $2
RETURNING apartment_id, owner_id, building_name, unit_code, district,
          floor, rooms, area_sqm, monthly_rent, status;

-- DELETE (Daire Sil — sözleşmesi olan dairede ON DELETE RESTRICT tetiklenir)
DELETE FROM apartments
 WHERE apartment_id = $1
RETURNING apartment_id, unit_code;
```

### Madde 5 & 7: Parametreli Arama ve `INDEX` Üzerinden Çalışma
Daireler sekmesindeki bölge (ilçe) ve kira aralığı filtresi aşağıdaki bileşik indeks üzerinden çalışır:

```sql
CREATE INDEX idx_apartments_district_rent
    ON apartments (district, monthly_rent);

-- Arayüzden gelen parametrelerle çalışan sorgu:
SELECT apartment_id, owner_id, building_name, unit_code, district,
       floor, rooms, area_sqm, monthly_rent, status
FROM apartments
WHERE district = $1
  AND monthly_rent >= $2
  AND monthly_rent <= $3
ORDER BY district ASC, monthly_rent ASC, apartment_id ASC;
```

`EXPLAIN` doğrulama çıktısı:
```text
Index Scan using idx_apartments_district_rent on apartments
  Index Cond: ((district = 'Kadıköy') AND (monthly_rent >= 25000) AND (monthly_rent <= 50000))
```

### Madde 6: `VIEW` Tanımı ve Arayüzden Çağrılması
**SQL Lab** sekmesinde canlı listelenen görünüm:

```sql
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
GROUP BY l.lease_id, l.lease_code, a.unit_code, a.district, t.full_name, l.monthly_rent, l.end_date
ORDER BY l.lease_code;

-- Arayüzden çağrı:
SELECT * FROM v_active_lease_overview;
```

### Madde 8: `SEQUENCE` ile `INSERT` Sırasında Otomatik Değer Atama
**Sözleşmeler** sekmesinden yeni sözleşme eklendiğinde `lease_code` sütunu `seq_lease_code` üzerinden otomatik üretilir (`RD-2026-0013`, `RD-2026-0014`, ...):

```sql
CREATE SEQUENCE seq_lease_code START WITH 1 INCREMENT BY 1;

-- leases tablosunda DEFAULT:
-- DEFAULT ('RD-' || EXTRACT(YEAR FROM CURRENT_DATE)::TEXT || '-' || LPAD(nextval('seq_lease_code')::TEXT, 4, '0'))

INSERT INTO leases (apartment_id, tenant_id, start_date, end_date, monthly_rent, deposit_amount, is_active)
VALUES ($1, $2, $3, $4, $5, $6, TRUE)
RETURNING lease_id, lease_code, apartment_id, tenant_id, start_date, end_date, monthly_rent, deposit_amount, is_active;
```

### Madde 9: `UNION` / `INTERSECT` / `EXCEPT` Küme Operatörleri
**SQL Lab** sekmesinde üç operatörün tamamı canlı çalıştırılabilir:

```sql
-- UNION: Tüm ev sahipleri ve kiracılar ortak rehberi
SELECT full_name AS label, ('EV SAHİBİ · ' || email) AS detail FROM owners
UNION
SELECT full_name AS label, ('KİRACI · ' || email) AS detail FROM tenants
ORDER BY label ASC;

-- INTERSECT: Hem müsait hem dolu dairesi olan ilçeler
SELECT district FROM apartments WHERE status = 'AVAILABLE'
INTERSECT
SELECT district FROM apartments WHERE status = 'OCCUPIED';

-- EXCEPT: Gecikmiş ödemesi bulunmayan düzenli kiracılar
SELECT tenant_id FROM tenants
EXCEPT
SELECT l.tenant_id
FROM leases l
INNER JOIN payments p ON p.lease_id = l.lease_id
WHERE p.status = 'OVERDUE';
```

### Madde 10: Aggregate Fonksiyonlar + `HAVING`
**SQL Lab** sekmesinde kullanıcının girdiği minimum daire sayısına (`$1`) göre ilçe analizi:

```sql
SELECT
    district,
    COUNT(*)::INT AS unit_count,
    ROUND(AVG(monthly_rent))::NUMERIC AS avg_rent,
    SUM(monthly_rent)::NUMERIC AS total_potential_rent
FROM apartments
GROUP BY district
HAVING COUNT(*) >= $1
ORDER BY total_potential_rent DESC, district ASC;
```

### Madde 11: 3 Farklı SQL Fonksiyonu (1'inde `RECORD` ve `CURSOR` Kullanımı)

#### Fonksiyon 1 (`RECORD` + `CURSOR`): `fn_calculate_overdue_summary`
```sql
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
        SELECT t.full_name AS t_name, a.unit_code AS u_code,
               COUNT(p.payment_id)::INT AS ov_count, SUM(p.amount)::NUMERIC(12,2) AS ov_total
        FROM payments p
        INNER JOIN leases l ON l.lease_id = p.lease_id
        INNER JOIN apartments a ON a.apartment_id = l.apartment_id
        INNER JOIN tenants t ON t.tenant_id = l.tenant_id
        WHERE p.status = 'OVERDUE'
        GROUP BY l.lease_id, t.full_name, a.unit_code
        ORDER BY ov_total DESC;
    rec       RECORD;
    v_scanned INT := 0;
BEGIN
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
```

#### Fonksiyon 2: `fn_search_apartments_by_budget`
```sql
SELECT * FROM fn_search_apartments_by_budget($1, $2);
```

#### Fonksiyon 3: `fn_tenant_payment_score`
```sql
SELECT * FROM fn_tenant_payment_score($1);
```

### Madde 12: 2 Adet `TRIGGER` ve Arayüze Bilgilendirme Mesajı
1. **`trg_lease_apartment_status` (`AFTER INSERT OR UPDATE OF is_active ON leases`):**
   - Yeni sözleşme oluşturulduğunda daireyi `OCCUPIED` yapar, ilk ay `PENDING` ödemeyi ekler ve `RAISE NOTICE` üretir.
   - Sözleşme sonlandırıldığında daireyi `AVAILABLE` yapar ve `RAISE NOTICE` üretir.
2. **`trg_payment_overdue_alert` (`AFTER UPDATE OF status ON payments`):**
   - Ödeme `OVERDUE` işaretlendiğinde `payment_alerts` tablosuna uyarı satırı ekler ve `RAISE NOTICE` üretir.

Backend (`backend/src/db.js`), `pg` istemcisinin `client.on('notice', ...)` olay dinleyicisiyle PostgreSQL'in ürettiği gerçek `RAISE NOTICE` mesajlarını yakalayıp JSON yanıtındaki `notices` dizisiyle arayüzün üstündeki bildirim bandında gösterir.

### Madde 13: En Az 2 Farklı Kullanıcı Rolü ve Yetkisi (`admin`, `user`)
- `users` tablosunda `role CHECK (role IN ('admin', 'user'))` kısıtı ve `bcryptjs` ile hash'lenmiş şifreler saklanır.
- `POST /api/auth/login` ile JWT oturumu açılır; `requireAuth` ve `requireRole('admin')` middleware'leri ile yazma (`POST`, `PATCH`, `DELETE`) endpoint'leri yalnızca `admin` rolüne açıktır (`user` rolünde HTTP `403 Forbidden` döner ve arayüz salt okunur çalışır).
