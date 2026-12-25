# RentDesk — ER Diyagramı ve Veri Sözlüğü

## 1. Varlık-İlişki (ER) Diyagramı

```mermaid
erDiagram
    owners ||--o{ apartments : "sahiptir (FK, ON DELETE RESTRICT)"
    apartments ||--o{ leases : "kiralanir (FK, ON DELETE RESTRICT)"
    tenants ||--o{ leases : "imzalar (FK, ON DELETE RESTRICT)"
    leases ||--o{ payments : "olusturur (FK, ON DELETE CASCADE)"
    payments ||--o{ payment_alerts : "uyari uretir (FK, ON DELETE CASCADE)"

    owners {
        SERIAL owner_id PK
        VARCHAR full_name
        VARCHAR email UK
        VARCHAR phone
        TIMESTAMP created_at
    }

    apartments {
        SERIAL apartment_id PK
        INTEGER owner_id FK
        VARCHAR building_name
        VARCHAR unit_code
        VARCHAR district
        INTEGER floor
        INTEGER rooms
        INTEGER area_sqm
        NUMERIC monthly_rent
        VARCHAR status
    }

    tenants {
        SERIAL tenant_id PK
        VARCHAR full_name
        VARCHAR email UK
        VARCHAR phone
        VARCHAR national_id_mask
        TIMESTAMP created_at
    }

    leases {
        SERIAL lease_id PK
        VARCHAR lease_code UK
        INTEGER apartment_id FK
        INTEGER tenant_id FK
        DATE start_date
        DATE end_date
        NUMERIC monthly_rent
        NUMERIC deposit_amount
        BOOLEAN is_active
    }

    payments {
        SERIAL payment_id PK
        INTEGER lease_id FK
        DATE due_date
        DATE paid_date
        NUMERIC amount
        VARCHAR status
    }

    payment_alerts {
        SERIAL alert_id PK
        INTEGER payment_id FK
        TEXT alert_message
        TIMESTAMP created_at
    }

    users {
        SERIAL user_id PK
        VARCHAR username UK
        VARCHAR password_hash
        VARCHAR full_name
        VARCHAR role
        TIMESTAMP created_at
    }
```

---

## 2. Tablolar ve İlişki Kuralları

| Tablo | Satır Sayısı (Başlangıç) | Primary Key | Foreign Key / Silme Davranışı | Önemli Kısıtlar (`CHECK` / `UNIQUE`) |
|---|---:|---|---|---|
| `owners` | 10 | `owner_id` | — | `UNIQUE(email)` |
| `apartments` | 14 | `apartment_id` | `owner_id → owners` (`ON DELETE RESTRICT`) | `monthly_rent > 0`, `rooms BETWEEN 1 AND 20`, `area_sqm > 0`, `floor BETWEEN -3 AND 60`, `UNIQUE(building_name, unit_code)` |
| `tenants` | 10 | `tenant_id` | — | `UNIQUE(email)` |
| `leases` | 12 | `lease_id` | `apartment_id → apartments` (`ON DELETE RESTRICT`), `tenant_id → tenants` (`ON DELETE RESTRICT`) | `lease_code` otomatik `SEQUENCE seq_lease_code`, `end_date > start_date`, `monthly_rent > 0`, `deposit_amount >= 0`, kısmi benzersiz indeks `uq_active_lease_per_apartment` |
| `payments` | 16 | `payment_id` | `lease_id → leases` (`ON DELETE CASCADE`) | `amount > 0`, `status IN ('PAID','PENDING','OVERDUE')` |
| `payment_alerts` | 10 | `alert_id` | `payment_id → payments` (`ON DELETE CASCADE`) | Trigger `trg_payment_overdue_alert` tarafından otomatik doldurulur |
| `users` | 10 | `user_id` | — | `UNIQUE(username)`, `role IN ('admin','user')` |
