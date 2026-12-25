# Kiralık Daire ve Kiracı Yönetim Sistemi

Lisans düzeyi "Veritabanı ve Yönetimi" dersi projesi.

## 1. Amaç ve kapsam

Kiralık dairelerin, ev sahiplerinin, kiracıların, sözleşmelerin, kira borçlarının, ödemelerin ve bakım taleplerinin yönetildiği ilişkisel bir veritabanı tasarlanacak ve SQL ile uygulanacaktır.

- **VTYS:** PostgreSQL 16 (Docker Compose ile)
- **Dil:** SQL ve PL/pgSQL
- **Kapsam dışı:** Web/mobil arayüz, backend, ORM, ödeme entegrasyonu
- **İsimlendirme:** Türkçe, ASCII, `snake_case` (ör. `kiraci`, `bitis_tarihi`)
- **Para:** `NUMERIC(12,2)`, TL. `FLOAT` kullanılmaz.

## 2. İş kuralları

1. Bir ev sahibinin birden fazla dairesi olabilir. Her dairenin tek ev sahibi vardır.
2. Bir binada birden fazla daire bulunur. Aynı binada daire numarası tekrar edemez.
3. Bir dairenin zaman içinde çok sözleşmesi olabilir, ancak **tarihleri çakışan iki sözleşmesi olamaz**.
4. Bir kiracı farklı dairelerde birden fazla sözleşme yapabilir.
5. Her sözleşme için ay bazında kira tahakkuku (borç kaydı) oluşur. Aynı sözleşmede aynı dönem iki kez tahakkuk edemez.
6. Bir tahakkuk parça parça ödenebilir. **Ödemelerin toplamı tahakkuk tutarını aşamaz.**
7. Vadesi geçmiş ve tamamı ödenmemiş tahakkuk "gecikmiş" sayılır.
8. Erken fesihte fesih tarihi kaydedilir ve daire o tarihten sonra yeniden kiralanabilir.
9. Bakım talebi bir daireye açılır, bir personele atanabilir ve durumu takip edilir.
10. Sözleşmelerdeki kira ve durum değişiklikleri loglanır.
11. Geçmişi olan kayıtlar (sözleşmesi olan kiracı, ödemesi olan tahakkuk) silinemez.

## 3. Varlıklar

| Tablo | Açıklama | Temel alanlar |
|---|---|---|
| `ev_sahibi` | Mülk sahibi | id, ad, soyad, telefon, eposta |
| `bina` | Apartman/site bloğu | id, ad, il, ilce, adres |
| `daire` | Kiralanabilir birim | id, bina_id, ev_sahibi_id, daire_no, kat, oda_sayisi, brut_m2 |
| `kiraci` | Kiracı | id, ad, soyad, telefon, eposta, kayit_tarihi |
| `sozlesme` | Kira sözleşmesi | id, daire_id, kiraci_id, baslangic_tarihi, bitis_tarihi, fesih_tarihi, aylik_kira, depozito, odeme_gunu |
| `kira_tahakkuk` | Aylık borç | id, sozlesme_id, donem, vade_tarihi, tutar |
| `odeme` | Tahsilat | id, tahakkuk_id, odeme_tarihi, tutar, yontem |
| `personel` | Bakım çalışanı | id, ad, soyad, uzmanlik, telefon |
| `bakim_talebi` | Arıza/bakım | id, daire_id, personel_id, aciklama, oncelik, durum, acilis_tarihi, kapanis_tarihi, maliyet |
| `sozlesme_log` | Değişiklik geçmişi | id, sozlesme_id, alan, eski_deger, yeni_deger, degisim_zamani, kullanici |

## 4. ER diyagramı

```mermaid
erDiagram
    ev_sahibi ||--o{ daire : sahiptir
    bina ||--o{ daire : icerir
    daire ||--o{ sozlesme : kiralanir
    kiraci ||--o{ sozlesme : imzalar
    sozlesme ||--o{ kira_tahakkuk : uretir
    kira_tahakkuk ||--o{ odeme : odenir
    daire ||--o{ bakim_talebi : alir
    personel |o--o{ bakim_talebi : ilgilenir
    sozlesme ||--o{ sozlesme_log : loglanir
```

## 5. Teknik gereksinimler

### 5.1 Bütünlük
- Her tabloda PK: `BIGINT GENERATED ALWAYS AS IDENTITY`
- Tüm ilişkilerde FK, `ON DELETE` davranışı bilinçli seçilmiş ve gerekçesi yazılmış
- `UNIQUE`: `(bina_id, daire_no)`, `(sozlesme_id, donem)`, e-postalar
- `CHECK`: tutarlar > 0, depozito >= 0, `bitis_tarihi > baslangic_tarihi`, `odeme_gunu` 1-28, geçerli durum/öncelik/yöntem değerleri
- Sözleşme çakışması: `btree_gist` + `EXCLUDE` constraint (`daterange` üzerinde, fesih tarihi dikkate alınarak)

### 5.2 Normalizasyon
- Şema 3NF olmalı. 1NF, 2NF, 3NF projeden örneklerle açıklanmalı.
- Türetilebilen bilgiler (daire dolu mu, kalan borç) tabloda tutulmaz, view ile hesaplanır.

### 5.3 View'lar
- `v_bos_daireler`: bugün aktif sözleşmesi olmayan daireler
- `v_aktif_sozlesmeler`: daire ve kiracı bilgisiyle aktif sözleşmeler
- `v_gecikmis_odemeler`: kiracı, kalan borç, gecikme günü
- `v_aylik_gelir`: ay bazında tahakkuk, tahsilat, tahsilat oranı

### 5.4 Fonksiyon ve prosedürler
- `fn_kiraci_toplam_borc(kiraci_id)`
- `sp_sozlesme_olustur(...)`: sözleşmeyi ve tüm aylık tahakkuklarını birlikte oluşturur
- `sp_odeme_al(tahakkuk_id, tutar, yontem)`: kalan borcu kontrol eder, satırı kilitler (`FOR UPDATE`), ödemeyi yazar
- `sp_sozlesme_feshet(sozlesme_id, tarih)`: feshi işler, ileri tarihli ödenmemiş tahakkukları temizler

### 5.5 Trigger'lar
- Fazla ödemeyi engelleyen trigger (INSERT ve UPDATE)
- Sözleşme değişikliklerini `sozlesme_log`'a yazan trigger
- Bakım talebi kapanınca `kapanis_tarihi`'ni dolduran trigger

### 5.6 Index'ler
- FK kolonları ve sık filtrelenen kolonlar
- En az bir composite ve bir partial index
- En az 2 sorgu için index öncesi/sonrası `EXPLAIN ANALYZE` karşılaştırması (anlamlı olması için ayrı bir script ile büyük veri üretilir)

### 5.7 Transaction ve eşzamanlılık
- Başarılı `COMMIT` ve hata sonucu `ROLLBACK` örneği
- İki oturumla aynı borca aynı anda ödeme senaryosu ve kilitlemenin bunu nasıl çözdüğü

### 5.8 Güvenlik
- Roller: `yonetici` (tam yetki), `muhasebe` (tahakkuk ve ödeme), `bakim_personeli` (yalnızca bakım talepleri)
- `GRANT` / `REVOKE` ve her rol için izinli + reddedilen işlem örneği

### 5.9 Yedekleme
- `pg_dump` ile yedek alma ve geri yükleme adımları

## 6. Örnek veri

5 bina, 15 ev sahibi, 50 daire, 60 kiracı, 70 sözleşme (aktif, bitmiş, feshedilmiş), bunlara bağlı tahakkuklar, tam/kısmi/gecikmiş ödemeler, 8 personel, 80 bakım talebi. Veriler Türkçe ve tutarlı olmalı.

## 7. Örnek sorgular

En az 20 sorgu. Her birinin üstünde yanıtladığı soru yazmalı.

- **Temel (5):** filtreleme, sıralama, `LIKE`, `BETWEEN`
- **JOIN ve gruplama (6):** `INNER`, `LEFT`, `GROUP BY`, `HAVING`
- **Alt sorgu ve küme işlemleri (4):** `EXISTS`, `IN`, `UNION`, `EXCEPT`
- **İleri (5):** CTE, window function (en çok gelir getiren daireler, kümülatif tahsilat), `CASE`

## 8. Klasör yapısı

```
kiralik-yonetim/
├── README.md
├── docker-compose.yml
├── sql/
│   ├── 01_schema.sql
│   ├── 02_indexes.sql
│   ├── 03_views.sql
│   ├── 04_functions_procedures.sql
│   ├── 05_triggers.sql
│   ├── 06_roles.sql
│   ├── 07_seed.sql
│   ├── 08_queries.sql
│   ├── 09_transactions.sql
│   └── 10_performance.sql
├── tests/
│   └── kural_testleri.sql
└── docs/
    ├── er_diyagrami.md
    ├── veri_sozlugu.md
    ├── rapor.md
    └── sunum_notlari.md
```

## 9. Aşamalar

1. Docker ortamı ve şema
2. Index, view, fonksiyon, prosedür, trigger
3. Roller ve örnek veri
4. Sorgular, transaction ve performans çalışmaları
5. İş kuralı testleri
6. Dokümantasyon, rapor, sunum notları

## 10. Rapor içeriği

Problem tanımı, gereksinim analizi, ER diyagramı, ilişkisel şema, normalizasyon, veri sözlüğü, önemli SQL örnekleri ve çıktıları, performans sonuçları, güvenlik, sonuç ve geliştirme önerileri.

## 11. Bitti sayılma kriterleri

- [ ] Temiz bir veritabanında tüm scriptler sırayla hatasız çalışıyor
- [ ] Çakışan sözleşme eklenemiyor
- [ ] Borçtan fazla ödeme yapılamıyor
- [ ] Aynı döneme ikinci tahakkuk oluşturulamıyor
- [ ] Fesihten sonra daire yeniden kiralanabiliyor
- [ ] Rol kısıtları çalışıyor
- [ ] Tüm sorgular sonuç döndürüyor
- [ ] README'deki adımlarla proje 5 dakikada ayağa kalkıyor
