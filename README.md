# RentDesk — Veritabanı Lab 2627

Kiralık Daire ve Kiracı Yönetim Sistemi (**RentDesk**) için **PostgreSQL 16**, **Node.js (Express + `pg` raw SQL)** ve **React (Vite + TypeScript + Tailwind CSS)** kullanılarak geliştirilmiş tam yığın veritabanı uygulaması.

## Teknoloji Yığını
- **Veritabanı:** PostgreSQL 16 (SQL & PL/pgSQL, Docker Compose ile tek komut kurulum)
- **Backend:** Node.js, Express, `pg` (ORM yok, saf parametreli SQL), `jsonwebtoken`, `bcryptjs`
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS (`rentdesk-ui/`)

## Proje Gereksinimleri Kontrol Listesi (13 / 13)
| # | Gereksinim | Gerçekleme |
|---|---|---|
| 1 | ≥ 4 tablo, her tabloda ≥ 10 kayıt | 7 tablo (`owners`, `apartments`, `tenants`, `leases`, `payments`, `payment_alerts`, `users`) — `database/schema.sql` & `database/seed.sql` |
| 2 | Primary Key ve Foreign Key kısıtları | Tüm ilişkili tablolarda PK & FK |
| 3 | Silme kısıtı ve sayı kısıtı (`CHECK`) | `ON DELETE RESTRICT` (`leases → apartments, tenants`) ve `CHECK (monthly_rent > 0, rooms >= 1, ...)` |
| 4 | Arayüzden `INSERT`, `UPDATE`, `DELETE` | **Daireler** sekmesinde ekle, kira güncelle, sil (+ sözleşme & ödeme işlemleri) |
| 5 | Arayüzden parametreli arama sorgusu | İlçe, min kira ve maks kira filtresi (`$1, $2, $3`) |
| 6 | En az 1 `VIEW` | `v_active_lease_overview` (**SQL Lab** sekmesi) |
| 7 | `INDEX` üzerinden arama | `idx_apartments_district_rent` (`EXPLAIN` doğrulamalı) |
| 8 | `SEQUENCE` ile otomatik `INSERT` değeri | `seq_lease_code` (`RD-2026-0013` formatında otomatik sözleşme kodu) |
| 9 | `UNION` / `INTERSECT` / `EXCEPT` | **SQL Lab** sekmesinde 3 küme operatörünün tamamı |
| 10 | Aggregate fonksiyonlar + `HAVING` | İlçe bazlı `COUNT`, `AVG`, `SUM` + `HAVING COUNT(*) >= $1` |
| 11 | 3 SQL Fonksiyonu (1'i `RECORD` + `CURSOR`) | `fn_calculate_overdue_summary` (**RECORD + CURSOR**), `fn_search_apartments_by_budget`, `fn_tenant_payment_score` |
| 12 | 2 Trigger + arayüze bildirim mesajı | `trg_lease_apartment_status` & `trg_payment_overdue_alert` → gerçek PostgreSQL `RAISE NOTICE` mesajları arayüzde gösterilir |
| 13 | ≥ 2 kullanıcı rolü (`admin`, `user`) | `users` tablosu + JWT giriş ekranı + `requireRole('admin')` koruması |

---

## Hızlı Kurulum ve Çalıştırma

### Ön Koşullar
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (veya yerel PostgreSQL 14+)
- [Node.js](https://nodejs.org/) (v18+)

### 1. Veritabanını Başlatma (Docker Compose — Önerilen)
Tek komutla PostgreSQL 16 ayağa kalkar, `database/schema.sql` ve `database/seed.sql` otomatik çalıştırılır:

```bash
docker compose up -d
```

*(Alternatif: Yerel PostgreSQL kullanıyorsanız)*
```bash
createdb rentdesk_db
psql -d rentdesk_db -f database/schema.sql
psql -d rentdesk_db -f database/seed.sql
```

### 2. Backend API'yi Başlatma
```bash
cd backend
npm install
cp .env.example .env
npm run dev
```
Backend `http://localhost:4000` adresinde çalışacaktır (`GET /api/health` ile kontrol edilebilir).

### 3. Frontend Arayüzünü Başlatma
```bash
cd rentdesk-ui
npm install
npm run dev
```
Tarayıcıda Vite'ın verdiği adresi açın (varsayılan: `http://localhost:5173`).

---

## Demo Hesapları (Madde #13)
| Rol | Kullanıcı Adı | Şifre | Yetkiler |
|---|---|---|---|
| `admin` | `admin` | `admin123` | Tüm CRUD işlemleri, sözleşme oluşturma/sonlandırma, ödeme güncelleme (Trigger), SQL Lab |
| `user` | `user` | `user123` | Görüntüleme, indeksli arama, VIEW/küme/HAVING/fonksiyon sorguları (salt okunur — yazma istekleri HTTP 403 ile engellenir) |

> **Not:** Giriş ekranında sunum kolaylığı için tek tıkla demo giriş butonları da bulunmaktadır.

---

## Klasör Yapısı
```text
RentDesk-Full/
├── docker-compose.yml        # PostgreSQL 16 + otomatik şema/seed yükleme
├── database/
│   ├── schema.sql            # Tablolar, kısıtlar, indeksler, sequence, view, 3 fonksiyon, 2 trigger
│   └── seed.sql              # 7 tablo için 10-16'şar gerçekçi Türkçe kayıt
├── backend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── db.js             # pg Pool + PostgreSQL RAISE NOTICE yakalama
│       ├── middleware/auth.js# JWT doğrulama ve rol kontrolü (admin/user)
│       └── server.js         # Saf SQL kullanan Express REST API
├── rentdesk-ui/              # React + TypeScript + Vite arayüzü
└── docs/
    ├── ER_DIAGRAM.md         # ER diyagramı ve veri sözlüğü
    └── PROJE_RAPORU.md       # 13 maddenin SQL kodlarıyla PDF'e hazır proje raporu
```