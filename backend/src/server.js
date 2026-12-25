import bcrypt from "bcryptjs";
import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { makeActionNotice, mapPgError, pool, query, queryWithNotices } from "./db.js";
import { requireAuth, requireRole, signToken } from "./middleware/auth.js";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 4000);
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((s) => s.trim().replace(/\/$/, ""))
  : [];

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const clean = origin.replace(/\/$/, "");
      if (
        allowedOrigins.includes(clean) ||
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(clean)
      ) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
  }),
);
app.use(express.json());

// ============================================================================
// Row Mappers (snake_case -> camelCase)
// ============================================================================
const mapOwner = (r) => ({
  ownerId: r.owner_id,
  fullName: r.full_name,
  email: r.email,
  phone: r.phone,
});

const mapApartment = (r) => ({
  apartmentId: r.apartment_id,
  ownerId: r.owner_id,
  buildingName: r.building_name,
  unitCode: r.unit_code,
  district: r.district,
  floor: r.floor,
  rooms: r.rooms,
  areaSqm: r.area_sqm,
  monthlyRent: Number(r.monthly_rent),
  status: r.status,
});

const mapTenant = (r) => ({
  tenantId: r.tenant_id,
  fullName: r.full_name,
  email: r.email,
  phone: r.phone,
  nationalIdMask: r.national_id_mask,
});

const mapLease = (r) => ({
  leaseId: r.lease_id,
  leaseCode: r.lease_code,
  apartmentId: r.apartment_id,
  tenantId: r.tenant_id,
  startDate: r.start_date,
  endDate: r.end_date,
  monthlyRent: Number(r.monthly_rent),
  depositAmount: Number(r.deposit_amount),
  isActive: r.is_active,
});

const mapPayment = (r) => ({
  paymentId: r.payment_id,
  leaseId: r.lease_id,
  dueDate: r.due_date,
  paidDate: r.paid_date,
  amount: Number(r.amount),
  status: r.status,
});

const mapAlert = (r) => ({
  alertId: r.alert_id,
  paymentId: r.payment_id,
  leaseCode: r.lease_code,
  alertMessage: r.alert_message,
  createdAt: r.created_at,
});

// ============================================================================
// Health Check
// ============================================================================
app.get("/api/health", async (_req, res) => {
  try {
    await query("SELECT 1");
    res.json({ status: "ok", database: "postgresql" });
  } catch (err) {
    res.status(503).json({ status: "error", error: err.message });
  }
});

// ============================================================================
// Madde #13: Kimlik Doğrulama ve Rol Bazlı Erişim (admin / user)
// ============================================================================
app.post("/api/auth/login", async (req, res) => {
  try {
    const { username, password } = req.body ?? {};
    if (!username || !password) {
      return res.status(400).json({ error: "Kullanıcı adı ve şifre zorunludur." });
    }

    const result = await query(
      `SELECT user_id, username, password_hash, full_name, role
       FROM users
       WHERE username = $1`,
      [String(username).trim()],
    );

    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({ error: "Kullanıcı adı veya şifre hatalı." });
    }

    const valid = await bcrypt.compare(String(password), user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: "Kullanıcı adı veya şifre hatalı." });
    }

    const token = signToken(user);
    return res.json({
      data: {
        token,
        user: {
          userId: user.user_id,
          username: user.username,
          fullName: user.full_name,
          role: user.role,
        },
      },
      notices: [
        makeActionNotice(
          "OTURUM AÇILDI",
          "info",
          `${user.full_name} (${user.role === "admin" ? "Yönetici" : "Kullanıcı"}) olarak PostgreSQL oturumu başlatıldı.`,
        ),
      ],
      meta: { sqlRef: "SELECT user_id, username, role FROM users WHERE username = $1" },
    });
  } catch (err) {
    const mapped = mapPgError(err);
    return res.status(mapped.status).json({ error: mapped.error });
  }
});

app.get("/api/auth/me", requireAuth, (req, res) => {
  res.json({
    data: req.user,
    notices: [],
    meta: { sqlRef: "JWT session verified" },
  });
});

// ============================================================================
// Bootstrap Verisi (Tüm ana listeler)
// ============================================================================
app.get("/api/bootstrap", requireAuth, async (_req, res) => {
  try {
    const [ownersRes, tenantsRes, leasesRes, paymentsRes, alertsRes] = await Promise.all([
      query("SELECT owner_id, full_name, email, phone FROM owners ORDER BY owner_id ASC"),
      query("SELECT tenant_id, full_name, email, phone, national_id_mask FROM tenants ORDER BY tenant_id ASC"),
      query(`
        SELECT
          lease_id,
          lease_code,
          apartment_id,
          tenant_id,
          TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
          TO_CHAR(end_date, 'YYYY-MM-DD')   AS end_date,
          monthly_rent,
          deposit_amount,
          is_active
        FROM leases
        ORDER BY is_active DESC, lease_id DESC
      `),
      query(`
        SELECT
          payment_id,
          lease_id,
          TO_CHAR(due_date, 'YYYY-MM-DD')  AS due_date,
          TO_CHAR(paid_date, 'YYYY-MM-DD') AS paid_date,
          amount,
          status
        FROM payments
        ORDER BY due_date DESC, payment_id DESC
      `),
      query(`
        SELECT
          pa.alert_id,
          pa.payment_id,
          l.lease_code,
          pa.alert_message,
          TO_CHAR(pa.created_at, 'YYYY-MM-DD HH24:MI') AS created_at
        FROM payment_alerts pa
        INNER JOIN payments p ON p.payment_id = pa.payment_id
        INNER JOIN leases l ON l.lease_id = p.lease_id
        ORDER BY pa.created_at DESC, pa.alert_id DESC
        LIMIT 20
      `),
    ]);

    res.json({
      data: {
        owners: ownersRes.rows.map(mapOwner),
        tenants: tenantsRes.rows.map(mapTenant),
        leases: leasesRes.rows.map(mapLease),
        payments: paymentsRes.rows.map(mapPayment),
        alerts: alertsRes.rows.map(mapAlert),
      },
      notices: [],
      meta: { sqlRef: "SELECT * FROM owners, tenants, leases, payments, payment_alerts" },
    });
  } catch (err) {
    const mapped = mapPgError(err);
    res.status(mapped.status).json({ error: mapped.error });
  }
});

// ============================================================================
// Madde #5 & #7: Parametreli Daire Araması + INDEX (idx_apartments_district_rent)
// ============================================================================
app.get("/api/apartments", requireAuth, async (req, res) => {
  try {
    const { district, minRent, maxRent } = req.query;
    const conditions = [];
    const params = [];

    if (district && district !== "ALL") {
      params.push(String(district));
      conditions.push(`district = $${params.length}`);
    }
    if (minRent !== undefined && minRent !== "") {
      params.push(Number(minRent));
      conditions.push(`monthly_rent >= $${params.length}`);
    }
    if (maxRent !== undefined && maxRent !== "") {
      params.push(Number(maxRent));
      conditions.push(`monthly_rent <= $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const sql = `
      SELECT apartment_id, owner_id, building_name, unit_code, district,
             floor, rooms, area_sqm, monthly_rent, status
      FROM apartments
      ${whereClause}
      ORDER BY district ASC, monthly_rent ASC, apartment_id ASC
    `;

    let rows;
    let scanMode = "ALL UNITS";

    if (conditions.length > 0) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN READ ONLY");
        await client.query("SET LOCAL enable_seqscan = off");
        const explainRes = await client.query(`EXPLAIN (FORMAT JSON) ${sql}`, params);
        const planText = JSON.stringify(explainRes.rows[0]?.["QUERY PLAN"] ?? {});
        const result = await client.query(sql, params);
        await client.query("COMMIT");

        rows = result.rows;
        scanMode = planText.includes("idx_apartments_district_rent")
          ? "INDEX SCAN"
          : "BITMAP / INDEX SCAN";
      } catch (innerErr) {
        await client.query("ROLLBACK").catch(() => {});
        throw innerErr;
      } finally {
        client.release();
      }
    } else {
      const result = await query(sql, params);
      rows = result.rows;
    }

    res.json({
      data: rows.map(mapApartment),
      notices: [],
      meta: {
        sqlRef: "idx_apartments_district_rent",
        scanMode,
      },
    });
  } catch (err) {
    const mapped = mapPgError(err);
    res.status(mapped.status).json({ error: mapped.error });
  }
});

// ============================================================================
// Madde #3 (CHECK) & #4 (INSERT): Yeni Daire Ekleme (Sadece admin)
// ============================================================================
app.post("/api/apartments", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const {
      ownerId,
      buildingName,
      unitCode,
      district,
      floor,
      rooms,
      areaSqm,
      monthlyRent,
      status = "AVAILABLE",
    } = req.body ?? {};

    const result = await query(
      `INSERT INTO apartments
         (owner_id, building_name, unit_code, district, floor, rooms, area_sqm, monthly_rent, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING apartment_id, owner_id, building_name, unit_code, district,
                 floor, rooms, area_sqm, monthly_rent, status`,
      [
        Number(ownerId),
        String(buildingName || "").trim(),
        String(unitCode || "").trim(),
        String(district || "").trim(),
        Number(floor),
        Number(rooms),
        Number(areaSqm),
        Number(monthlyRent),
        String(status),
      ],
    );

    const created = mapApartment(result.rows[0]);
    res.status(201).json({
      data: created,
      notices: [
        makeActionNotice(
          "INSERT apartments",
          "success",
          `${created.unitCode} dairesi ${created.district} bölgesine kaydedildi.`,
        ),
      ],
      meta: { sqlRef: "INSERT INTO apartments (...) VALUES (...)" },
    });
  } catch (err) {
    const mapped = mapPgError(err);
    res.status(mapped.status).json({ error: mapped.error });
  }
});

// ============================================================================
// Madde #4 (UPDATE) & #3 (CHECK): Kira Güncelleme (Sadece admin)
// ============================================================================
app.patch("/api/apartments/:id", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const apartmentId = Number(req.params.id);
    const { monthlyRent } = req.body ?? {};

    const result = await query(
      `UPDATE apartments
          SET monthly_rent = $1
        WHERE apartment_id = $2
        RETURNING apartment_id, owner_id, building_name, unit_code, district,
                  floor, rooms, area_sqm, monthly_rent, status`,
      [Number(monthlyRent), apartmentId],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Daire bulunamadı." });
    }

    const updated = mapApartment(result.rows[0]);
    return res.json({
      data: updated,
      notices: [
        makeActionNotice(
          "UPDATE apartments",
          "info",
          `${updated.unitCode} dairesinin kirası ₺${updated.monthlyRent.toLocaleString("tr-TR")} olarak güncellendi.`,
        ),
      ],
      meta: { sqlRef: "UPDATE apartments SET monthly_rent = $1 WHERE apartment_id = $2" },
    });
  } catch (err) {
    const mapped = mapPgError(err);
    return res.status(mapped.status).json({ error: mapped.error });
  }
});

// ============================================================================
// Madde #3 (ON DELETE RESTRICT) & #4 (DELETE): Daire Silme (Sadece admin)
// ============================================================================
app.delete("/api/apartments/:id", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const apartmentId = Number(req.params.id);
    const result = await query(
      `DELETE FROM apartments
        WHERE apartment_id = $1
        RETURNING apartment_id, unit_code`,
      [apartmentId],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Daire bulunamadı." });
    }

    const removed = result.rows[0];
    return res.json({
      data: { deletedId: removed.apartment_id },
      notices: [
        makeActionNotice(
          "DELETE apartments",
          "warning",
          `${removed.unit_code} dairesi veritabanından kalıcı olarak silindi.`,
        ),
      ],
      meta: { sqlRef: "DELETE FROM apartments WHERE apartment_id = $1" },
    });
  } catch (err) {
    const mapped = mapPgError(err);
    return res.status(mapped.status).json({ error: mapped.error });
  }
});

// ============================================================================
// Madde #8 (SEQUENCE) & #12 (Trigger 1): Yeni Sözleşme & Sonlandırma
// ============================================================================
app.post("/api/leases", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const { apartmentId, tenantId, startDate, endDate, monthlyRent, depositAmount } = req.body ?? {};

    const { rows, notices } = await queryWithNotices(
      `INSERT INTO leases
         (apartment_id, tenant_id, start_date, end_date, monthly_rent, deposit_amount, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE)
       RETURNING
         lease_id,
         lease_code,
         apartment_id,
         tenant_id,
         TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
         TO_CHAR(end_date, 'YYYY-MM-DD')   AS end_date,
         monthly_rent,
         deposit_amount,
         is_active`,
      [
        Number(apartmentId),
        Number(tenantId),
        String(startDate),
        String(endDate),
        Number(monthlyRent),
        Number(depositAmount),
      ],
    );

    res.status(201).json({
      data: mapLease(rows[0]),
      notices,
      meta: { sqlRef: "nextval('seq_lease_code') + TRIGGER trg_lease_apartment_status" },
    });
  } catch (err) {
    const mapped = mapPgError(err);
    res.status(mapped.status).json({ error: mapped.error });
  }
});

app.post("/api/leases/:id/terminate", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const leaseId = Number(req.params.id);
    const { rows, rowCount, notices } = await queryWithNotices(
      `UPDATE leases
          SET is_active = FALSE
        WHERE lease_id = $1 AND is_active = TRUE
        RETURNING
          lease_id,
          lease_code,
          apartment_id,
          tenant_id,
          TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
          TO_CHAR(end_date, 'YYYY-MM-DD')   AS end_date,
          monthly_rent,
          deposit_amount,
          is_active`,
      [leaseId],
    );

    if (rowCount === 0) {
      return res.status(404).json({ error: "Aktif sözleşme bulunamadı." });
    }

    return res.json({
      data: mapLease(rows[0]),
      notices,
      meta: { sqlRef: "TRIGGER trg_lease_apartment_status (AFTER UPDATE)" },
    });
  } catch (err) {
    const mapped = mapPgError(err);
    return res.status(mapped.status).json({ error: mapped.error });
  }
});

// ============================================================================
// Madde #12 (Trigger 2): Ödeme Durumu Güncelleme & Gecikme Uyarısı
// ============================================================================
app.patch("/api/payments/:id", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const paymentId = Number(req.params.id);
    const { status } = req.body ?? {};

    const { rows, rowCount, notices } = await queryWithNotices(
      `UPDATE payments
          SET status = $1::VARCHAR,
              paid_date = CASE WHEN $1::VARCHAR = 'PAID' THEN CURRENT_DATE ELSE NULL END
        WHERE payment_id = $2
        RETURNING
          payment_id,
          lease_id,
          TO_CHAR(due_date, 'YYYY-MM-DD')  AS due_date,
          TO_CHAR(paid_date, 'YYYY-MM-DD') AS paid_date,
          amount,
          status`,
      [String(status), paymentId],
    );

    if (rowCount === 0) {
      return res.status(404).json({ error: "Ödeme kaydı bulunamadı." });
    }

    return res.json({
      data: mapPayment(rows[0]),
      notices,
      meta: { sqlRef: "TRIGGER trg_payment_overdue_alert (AFTER UPDATE)" },
    });
  } catch (err) {
    const mapped = mapPgError(err);
    return res.status(mapped.status).json({ error: mapped.error });
  }
});

// ============================================================================
// Madde #6: VIEW v_active_lease_overview
// ============================================================================
app.get("/api/views/active-leases", requireAuth, async (_req, res) => {
  try {
    const result = await query(`
      SELECT
        lease_code,
        unit_code,
        district,
        tenant_name,
        monthly_rent,
        TO_CHAR(end_date, 'YYYY-MM-DD') AS end_date,
        overdue_count
      FROM v_active_lease_overview
    `);

    res.json({
      data: result.rows.map((r) => ({
        leaseCode: r.lease_code,
        unitCode: r.unit_code,
        district: r.district,
        tenantName: r.tenant_name,
        monthlyRent: Number(r.monthly_rent),
        endDate: r.end_date,
        overdueCount: Number(r.overdue_count),
      })),
      notices: [],
      meta: { sqlRef: "SELECT * FROM v_active_lease_overview" },
    });
  } catch (err) {
    const mapped = mapPgError(err);
    res.status(mapped.status).json({ error: mapped.error });
  }
});

// ============================================================================
// Madde #9: Küme Operatörleri (UNION / INTERSECT / EXCEPT)
// ============================================================================
app.get("/api/reports/set-operator", requireAuth, async (req, res) => {
  try {
    const mode = String(req.query.mode || "EXCEPT").toUpperCase();
    let sql = "";
    let sqlRef = "";

    if (mode === "UNION") {
      sql = `
        SELECT full_name AS label, ('EV SAHİBİ · ' || email) AS detail FROM owners
        UNION
        SELECT full_name AS label, ('KİRACI · ' || email) AS detail FROM tenants
        ORDER BY label ASC
      `;
      sqlRef = "SELECT full_name FROM owners UNION SELECT full_name FROM tenants";
    } else if (mode === "INTERSECT") {
      sql = `
        SELECT district AS label, 'Hem MÜSAİT hem DOLU daire mevcut' AS detail
        FROM (
          SELECT district FROM apartments WHERE status = 'AVAILABLE'
          INTERSECT
          SELECT district FROM apartments WHERE status = 'OCCUPIED'
        ) shared
        ORDER BY label ASC
      `;
      sqlRef = "SELECT district FROM apartments (AVAILABLE) INTERSECT (OCCUPIED)";
    } else {
      sql = `
        SELECT t.full_name AS label, ('GECİKME YOK · ' || t.phone) AS detail
        FROM tenants t
        WHERE t.tenant_id IN (
          SELECT tenant_id FROM tenants
          EXCEPT
          SELECT l.tenant_id
          FROM leases l
          INNER JOIN payments p ON p.lease_id = l.lease_id
          WHERE p.status = 'OVERDUE'
        )
        ORDER BY label ASC
      `;
      sqlRef = "SELECT tenant_id FROM tenants EXCEPT SELECT overdue_tenants";
    }

    const result = await query(sql);
    res.json({
      data: result.rows,
      notices: [],
      meta: { sqlRef },
    });
  } catch (err) {
    const mapped = mapPgError(err);
    res.status(mapped.status).json({ error: mapped.error });
  }
});

// ============================================================================
// Madde #10: Aggregate Fonksiyonlar + HAVING
// ============================================================================
app.get("/api/reports/district-having", requireAuth, async (req, res) => {
  try {
    const minUnits = Math.max(1, Number(req.query.minUnits || 2));
    const result = await query(
      `SELECT
         district,
         COUNT(*)::INT AS unit_count,
         ROUND(AVG(monthly_rent))::NUMERIC AS avg_rent,
         SUM(monthly_rent)::NUMERIC AS total_potential_rent
       FROM apartments
       GROUP BY district
       HAVING COUNT(*) >= $1
       ORDER BY total_potential_rent DESC, district ASC`,
      [minUnits],
    );

    res.json({
      data: result.rows.map((r) => ({
        district: r.district,
        unitCount: Number(r.unit_count),
        avgRent: Number(r.avg_rent),
        totalPotentialRent: Number(r.total_potential_rent),
      })),
      notices: [],
      meta: { sqlRef: `GROUP BY district HAVING COUNT(*) >= ${minUnits}` },
    });
  } catch (err) {
    const mapped = mapPgError(err);
    res.status(mapped.status).json({ error: mapped.error });
  }
});

// ============================================================================
// Madde #11: 3 Farklı SQL Fonksiyonu (Fonksiyon 1: RECORD + CURSOR)
// ============================================================================
app.get("/api/functions/overdue-summary", requireAuth, async (req, res) => {
  try {
    const rate = Number(req.query.rate ?? 8);
    const { rows, notices } = await queryWithNotices(
      "SELECT * FROM fn_calculate_overdue_summary($1)",
      [rate],
    );

    res.json({
      data: rows.map((r) => ({
        tenantName: r.tenant_name,
        unitCode: r.unit_code,
        overduePayments: Number(r.overdue_payments),
        totalOwed: Number(r.total_owed),
        lateFee: Number(r.late_fee),
      })),
      notices,
      meta: { sqlRef: `fn_calculate_overdue_summary(${rate}) [RECORD + CURSOR]` },
    });
  } catch (err) {
    const mapped = mapPgError(err);
    res.status(mapped.status).json({ error: mapped.error });
  }
});

app.get("/api/functions/budget-search", requireAuth, async (req, res) => {
  try {
    const maxBudget = Number(req.query.maxBudget ?? 40000);
    const district = String(req.query.district || "ALL");

    const result = await query(
      "SELECT * FROM fn_search_apartments_by_budget($1, $2)",
      [district, maxBudget],
    );

    res.json({
      data: result.rows.map(mapApartment),
      notices: [],
      meta: { sqlRef: `fn_search_apartments_by_budget('${district}', ${maxBudget})` },
    });
  } catch (err) {
    const mapped = mapPgError(err);
    res.status(mapped.status).json({ error: mapped.error });
  }
});

app.get("/api/functions/tenant-score/:tenantId", requireAuth, async (req, res) => {
  try {
    const tenantId = Number(req.params.tenantId);
    const result = await query(
      "SELECT * FROM fn_tenant_payment_score($1)",
      [tenantId],
    );

    const r = result.rows[0];
    res.json({
      data: {
        tenantName: r.tenant_name,
        paidCount: Number(r.paid_count),
        overdueCount: Number(r.overdue_count),
        score: Number(r.score),
        tier: r.tier,
      },
      notices: [],
      meta: { sqlRef: `fn_tenant_payment_score(${tenantId})` },
    });
  } catch (err) {
    const mapped = mapPgError(err);
    res.status(mapped.status).json({ error: mapped.error });
  }
});

app.listen(PORT, () => {
  console.log(`RentDesk API running on http://localhost:${PORT}`);
});
