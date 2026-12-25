-- ============================================================================
-- RentDesk — Örnek Veri (Seed Data)
-- Madde #1: 7 tablo, her tabloda en az 10 gerçekçi Türkçe kayıt
-- ============================================================================

-- Toplu başlangıç yüklemesi sırasında otomatik ödeme/uyarı tekrarını önlemek için trigger'ları geçici devre dışı bırak
ALTER TABLE leases DISABLE TRIGGER trg_lease_apartment_status;
ALTER TABLE payments DISABLE TRIGGER trg_payment_overdue_alert;

-- 1. Ev Sahipleri (10 kayıt)
INSERT INTO owners (owner_id, full_name, email, phone) VALUES
    (1,  'Kemal Aydın',   'kemal@rentdesk.test',  '+90 532 101 1101'),
    (2,  'Nihal Demir',   'nihal@rentdesk.test',  '+90 532 101 1102'),
    (3,  'Sarp Kaya',     'sarp@rentdesk.test',   '+90 532 101 1103'),
    (4,  'Deniz Yılmaz',  'deniz@rentdesk.test',  '+90 532 101 1104'),
    (5,  'Ozan Arslan',   'ozan@rentdesk.test',   '+90 532 101 1105'),
    (6,  'İpek Çetin',    'ipek@rentdesk.test',   '+90 532 101 1106'),
    (7,  'Mert Şahin',    'mert@rentdesk.test',   '+90 532 101 1107'),
    (8,  'Bora Kurt',     'bora@rentdesk.test',   '+90 532 101 1108'),
    (9,  'Ece Koç',       'ece@rentdesk.test',    '+90 532 101 1109'),
    (10, 'Hakan Aksoy',   'hakan@rentdesk.test',  '+90 532 101 1110');

-- 2. Daireler (14 kayıt; 13 ve 14 numaralı dairelerin henüz sözleşmesi yok — DELETE testi için hazır)
INSERT INTO apartments (apartment_id, owner_id, building_name, unit_code, district, floor, rooms, area_sqm, monthly_rent, status) VALUES
    (1,  1,  'Moda Terrace',       'MD-101', 'Kadıköy',   2,  3, 105, 38000.00, 'OCCUPIED'),
    (2,  1,  'Moda Terrace',       'MD-204', 'Kadıköy',   4,  2,  82, 29500.00, 'AVAILABLE'),
    (3,  2,  'Akaretler Block',    'AK-03',  'Beşiktaş',  1,  2,  78, 44000.00, 'OCCUPIED'),
    (4,  3,  'Ihlamur Court',      'IH-12',  'Beşiktaş',  5,  4, 140, 62000.00, 'AVAILABLE'),
    (5,  4,  'Nişantaşı House',    'NS-07',  'Şişli',     3,  3, 118, 51000.00, 'OCCUPIED'),
    (6,  5,  'Bomonti Loft',       'BM-09',  'Şişli',     8,  1,  58, 26500.00, 'OCCUPIED'),
    (7,  6,  'Çengelköy Pine',     'CK-02',  'Üsküdar',   1,  3, 110, 32000.00, 'OCCUPIED'),
    (8,  7,  'Kuzguncuk Row',      'KZ-05',  'Üsküdar',   2,  2,  74, 27000.00, 'MAINTENANCE'),
    (9,  8,  'Cihangir Studio',    'CH-14',  'Beyoğlu',   4,  2,  70, 35500.00, 'OCCUPIED'),
    (10, 9,  'Suadiye Park',       'SD-08',  'Kadıköy',   6,  4, 150, 54000.00, 'OCCUPIED'),
    (11, 10, 'Tarabya Residence',  'TB-11',  'Sarıyer',   3,  3, 126, 59000.00, 'AVAILABLE'),
    (12, 2,  'Ataşehir Line',      'AT-22',  'Ataşehir', 10,  2,  88, 31000.00, 'OCCUPIED'),
    (13, 3,  'Fenerbahçe Marina',  'FB-305', 'Kadıköy',   3,  2,  90, 41500.00, 'AVAILABLE'),
    (14, 5,  'Levent Vista',       'LV-402', 'Beşiktaş',  4,  3, 112, 48500.00, 'AVAILABLE');

-- 3. Kiracılar (10 kayıt)
INSERT INTO tenants (tenant_id, full_name, email, phone, national_id_mask) VALUES
    (1,  'Selin Karahan', 'selin@mail.test',  '+90 541 200 1001', '••• ••• 4812'),
    (2,  'Caner Özkan',   'caner@mail.test',  '+90 541 200 1002', '••• ••• 9021'),
    (3,  'Zeynep Erdem',  'zeynep@mail.test', '+90 541 200 1003', '••• ••• 3174'),
    (4,  'Kaan Bulut',    'kaan@mail.test',   '+90 541 200 1004', '••• ••• 6519'),
    (5,  'Duru Yalçın',   'duru@mail.test',   '+90 541 200 1005', '••• ••• 7740'),
    (6,  'Emre Taş',      'emre@mail.test',   '+90 541 200 1006', '••• ••• 1208'),
    (7,  'Aslı Polat',    'asli@mail.test',   '+90 541 200 1007', '••• ••• 5523'),
    (8,  'Tuna Gür',      'tuna@mail.test',   '+90 541 200 1008', '••• ••• 8405'),
    (9,  'Melis Uçar',    'melis@mail.test',  '+90 541 200 1009', '••• ••• 2399'),
    (10, 'Arda Doğan',    'arda@mail.test',   '+90 541 200 1010', '••• ••• 6188');

-- 4. Kira Sözleşmeleri (12 kayıt: 8 aktif, 4 kapanmış)
INSERT INTO leases (lease_id, lease_code, apartment_id, tenant_id, start_date, end_date, monthly_rent, deposit_amount, is_active) VALUES
    (1,  'RD-2026-0001', 1,  1,  '2026-01-01', '2026-12-31', 38000.00,  76000.00, TRUE),
    (2,  'RD-2026-0002', 3,  2,  '2026-02-01', '2027-01-31', 44000.00,  88000.00, TRUE),
    (3,  'RD-2026-0003', 5,  3,  '2026-03-01', '2027-02-28', 51000.00, 102000.00, TRUE),
    (4,  'RD-2026-0004', 6,  4,  '2026-03-15', '2027-03-14', 26500.00,  53000.00, TRUE),
    (5,  'RD-2026-0005', 7,  5,  '2026-04-01', '2027-03-31', 32000.00,  64000.00, TRUE),
    (6,  'RD-2026-0006', 9,  6,  '2026-05-01', '2027-04-30', 35500.00,  71000.00, TRUE),
    (7,  'RD-2026-0007', 10, 7,  '2026-05-15', '2027-05-14', 54000.00, 108000.00, TRUE),
    (8,  'RD-2026-0008', 12, 8,  '2026-06-01', '2027-05-31', 31000.00,  62000.00, TRUE),
    (9,  'RD-2025-0009', 2,  9,  '2025-01-01', '2025-12-31', 24000.00,  48000.00, FALSE),
    (10, 'RD-2025-0010', 4,  10, '2025-02-01', '2026-01-31', 52000.00, 104000.00, FALSE),
    (11, 'RD-2025-0011', 8,  9,  '2025-06-01', '2026-05-31', 22500.00,  45000.00, FALSE),
    (12, 'RD-2025-0012', 11, 10, '2025-07-01', '2026-06-30', 49500.00,  99000.00, FALSE);

-- 5. Aylık Kira Ödemeleri (16 kayıt)
INSERT INTO payments (payment_id, lease_id, due_date, paid_date, amount, status) VALUES
    (1,  1,  '2026-11-01', '2026-10-30', 38000.00, 'PAID'),
    (2,  1,  '2026-12-01', '2026-12-01', 38000.00, 'PAID'),
    (3,  2,  '2026-11-01', NULL,         44000.00, 'OVERDUE'),
    (4,  2,  '2026-12-01', NULL,         44000.00, 'OVERDUE'),
    (5,  3,  '2026-12-01', '2026-12-02', 51000.00, 'PAID'),
    (6,  4,  '2026-12-01', NULL,         26500.00, 'OVERDUE'),
    (7,  5,  '2026-12-01', '2026-12-01', 32000.00, 'PAID'),
    (8,  6,  '2026-12-01', NULL,         35500.00, 'PENDING'),
    (9,  7,  '2026-12-01', '2026-12-01', 54000.00, 'PAID'),
    (10, 8,  '2026-11-01', NULL,         31000.00, 'OVERDUE'),
    (11, 8,  '2026-12-01', NULL,         31000.00, 'PENDING'),
    (12, 3,  '2026-11-01', '2026-11-01', 51000.00, 'PAID'),
    (13, 5,  '2026-11-01', '2026-11-02', 32000.00, 'PAID'),
    (14, 7,  '2026-11-01', '2026-11-01', 54000.00, 'PAID'),
    (15, 9,  '2025-12-01', '2025-12-08', 24000.00, 'PAID'),
    (16, 10, '2026-01-01', '2026-01-09', 52000.00, 'PAID');

-- 6. Geciken Ödeme Uyarıları (10 kayıt — aktif ve geçmiş hatırlatma/gecikme kayıtları)
INSERT INTO payment_alerts (alert_id, payment_id, alert_message, created_at) VALUES
    (1,  3,  'Uyarı kaydedildi! #3 ödemesi (RD-2026-0002) ₺44.000 tutarıyla GECİKMİŞ işaretlendi.',  '2026-11-05 09:00:00'),
    (2,  3,  '2. hatırlatma: #3 ödemesi (RD-2026-0002) için kiracıya SMS gönderildi.',               '2026-11-15 10:30:00'),
    (3,  4,  'Uyarı kaydedildi! #4 ödemesi (RD-2026-0002) ₺44.000 tutarıyla GECİKMİŞ işaretlendi.',  '2026-12-05 09:00:00'),
    (4,  6,  'Uyarı kaydedildi! #6 ödemesi (RD-2026-0004) ₺26.500 tutarıyla GECİKMİŞ işaretlendi.',  '2026-12-06 11:15:00'),
    (5,  10, 'Uyarı kaydedildi! #10 ödemesi (RD-2026-0008) ₺31.000 tutarıyla GECİKMİŞ işaretlendi.', '2026-11-07 09:45:00'),
    (6,  10, '2. hatırlatma: #10 ödemesi (RD-2026-0008) gecikme faizi bilgilendirmesi yapıldı.',     '2026-11-20 14:00:00'),
    (7,  15, 'Geçmiş uyarı (kapandı): #15 ödemesi (RD-2025-0009) vadesinde 7 gün gecikti.',          '2025-12-05 09:00:00'),
    (8,  16, 'Geçmiş uyarı (kapandı): #16 ödemesi (RD-2026-0010) vadesinde 8 gün gecikti.',          '2026-01-05 09:00:00'),
    (9,  8,  'Vade yaklaşma hatırlatması: #8 ödemesi (RD-2026-0006) beklemede.',                     '2026-12-01 08:30:00'),
    (10, 11, 'Vade yaklaşma hatırlatması: #11 ödemesi (RD-2026-0008) beklemede.',                    '2026-12-01 08:30:00');

-- 7. Kullanıcı Profilleri (10 kayıt — Madde #13: admin ve user rolleri)
-- Demo hesaplar:
--   admin / admin123  (role = 'admin')
--   user  / user123   (role = 'user')
INSERT INTO users (user_id, username, password_hash, full_name, role) VALUES
    (1,  'admin',       '$2a$10$OaEM9O1H8y4K3zzTvqQUtuA6KZ3bHqecKvtzovCCMfsPpRbTXV.Lm', 'Sistem Yöneticisi',  'admin'),
    (2,  'user',        '$2a$10$bm.sl/EQUUj7IPVytz8.Uup09U.tlsF4bKvX4d46b32UOgHeF4JBa', 'Standart Kullanıcı', 'user'),
    (3,  'sevgi.admin', '$2a$10$OaEM9O1H8y4K3zzTvqQUtuA6KZ3bHqecKvtzovCCMfsPpRbTXV.Lm', 'Sevgi Albayrak',     'admin'),
    (4,  'rafiq.admin', '$2a$10$OaEM9O1H8y4K3zzTvqQUtuA6KZ3bHqecKvtzovCCMfsPpRbTXV.Lm', 'Rafiq Abbaslı',      'admin'),
    (5,  'omer.admin',  '$2a$10$OaEM9O1H8y4K3zzTvqQUtuA6KZ3bHqecKvtzovCCMfsPpRbTXV.Lm', 'Ömer Yılmaz',        'admin'),
    (6,  'selin.k',     '$2a$10$bm.sl/EQUUj7IPVytz8.Uup09U.tlsF4bKvX4d46b32UOgHeF4JBa', 'Selin Karahan',      'user'),
    (7,  'caner.o',     '$2a$10$bm.sl/EQUUj7IPVytz8.Uup09U.tlsF4bKvX4d46b32UOgHeF4JBa', 'Caner Özkan',        'user'),
    (8,  'zeynep.e',    '$2a$10$bm.sl/EQUUj7IPVytz8.Uup09U.tlsF4bKvX4d46b32UOgHeF4JBa', 'Zeynep Erdem',       'user'),
    (9,  'kaan.b',      '$2a$10$bm.sl/EQUUj7IPVytz8.Uup09U.tlsF4bKvX4d46b32UOgHeF4JBa', 'Kaan Bulut',         'user'),
    (10, 'duru.y',      '$2a$10$bm.sl/EQUUj7IPVytz8.Uup09U.tlsF4bKvX4d46b32UOgHeF4JBa', 'Duru Yalçın',        'user');

-- Trigger'ları yeniden etkinleştir
ALTER TABLE leases ENABLE TRIGGER trg_lease_apartment_status;
ALTER TABLE payments ENABLE TRIGGER trg_payment_overdue_alert;

-- Tüm SERIAL ve özel SEQUENCE sayaçlarını mevcut en yüksek değerlere eşitle
SELECT setval(pg_get_serial_sequence('owners', 'owner_id'), (SELECT COALESCE(MAX(owner_id), 1) FROM owners), true);
SELECT setval(pg_get_serial_sequence('apartments', 'apartment_id'), (SELECT COALESCE(MAX(apartment_id), 1) FROM apartments), true);
SELECT setval(pg_get_serial_sequence('tenants', 'tenant_id'), (SELECT COALESCE(MAX(tenant_id), 1) FROM tenants), true);
SELECT setval(pg_get_serial_sequence('leases', 'lease_id'), (SELECT COALESCE(MAX(lease_id), 1) FROM leases), true);
SELECT setval(pg_get_serial_sequence('payments', 'payment_id'), (SELECT COALESCE(MAX(payment_id), 1) FROM payments), true);
SELECT setval(pg_get_serial_sequence('payment_alerts', 'alert_id'), (SELECT COALESCE(MAX(alert_id), 1) FROM payment_alerts), true);
SELECT setval(pg_get_serial_sequence('users', 'user_id'), (SELECT COALESCE(MAX(user_id), 1) FROM users), true);
SELECT setval('seq_lease_code', 12, true);
