import {
  initialApartments,
  initialLeases,
  initialOwners,
  initialPayments,
  initialTenants,
} from "@/data/mockDb";
import type {
  ActiveLeaseViewRow,
  Apartment,
  ApiResponse,
  AuthUser,
  DistrictHavingRow,
  Lease,
  OverdueSummaryRow,
  Owner,
  Payment,
  PaymentAlert,
  PaymentStatus,
  Tenant,
  TenantScoreResult,
  TriggerNotice,
} from "@/types/rentdesk";

export const API_BASE_URL =
  import.meta.env.VITE_API_URL ?? "/api";

// Gerçek PostgreSQL + Express backend varsayılan olarak aktiftir.
// Sadece VITE_USE_MOCK_DB=true verilirse mock moda döner.
export const USE_MOCK_DB = import.meta.env.VITE_USE_MOCK_DB === "true";

const TOKEN_STORAGE_KEY = "rentdesk_auth_token";

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string) {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // ignore storage errors
  }
}

export function clearAuthToken() {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

// In-memory placeholder store (yalnızca VITE_USE_MOCK_DB=true ise kullanılır)
let apartments = [...initialApartments];
const owners = [...initialOwners];
const tenants = [...initialTenants];
let leases = [...initialLeases];
let payments = [...initialPayments];
let leaseSequence = 13;
let aptSeq = 13;
let paySeq = 15;

function makeNotice(
  triggerName: string,
  severity: TriggerNotice["severity"],
  message: string,
): TriggerNotice {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    triggerName,
    severity,
    message,
    timestamp: new Date().toLocaleTimeString("tr-TR", { hour12: false }),
  };
}

async function fetchJson<T>(
  path: string,
  init?: RequestInit,
): Promise<ApiResponse<T>> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: { ...headers, ...(init?.headers as Record<string, string> | undefined) },
  });

  let body: { error?: string } & Partial<ApiResponse<T>> = {};
  try {
    body = await res.json();
  } catch {
    // non-JSON response
  }

  if (res.status === 401 && path !== "/auth/login") {
    clearAuthToken();
  }

  if (!res.ok) {
    throw new Error(body.error ?? "Veritabanı isteği başarısız oldu.");
  }
  return body as ApiResponse<T>;
}

export const rentdeskApi = {
  // Madde #13: Rol bazlı kullanıcı girişi
  async login(
    username: string,
    password: string,
  ): Promise<ApiResponse<{ token: string; user: AuthUser }>> {
    if (!USE_MOCK_DB) {
      const res = await fetchJson<{ token: string; user: AuthUser }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      setAuthToken(res.data.token);
      return res;
    }

    if (username === "admin" && password === "admin123") {
      const user: AuthUser = {
        userId: 1,
        username: "admin",
        fullName: "Sistem Yöneticisi",
        role: "admin",
      };
      setAuthToken("mock-admin-token");
      return { data: { token: "mock-admin-token", user }, notices: [] };
    }
    if (username === "user" && password === "user123") {
      const user: AuthUser = {
        userId: 2,
        username: "user",
        fullName: "Standart Kullanıcı",
        role: "user",
      };
      setAuthToken("mock-user-token");
      return { data: { token: "mock-user-token", user }, notices: [] };
    }
    throw new Error("Kullanıcı adı veya şifre hatalı.");
  },

  async getMe(): Promise<ApiResponse<AuthUser>> {
    if (!USE_MOCK_DB) {
      return fetchJson<AuthUser>("/auth/me");
    }
    const token = getAuthToken();
    if (token === "mock-admin-token") {
      return {
        data: { userId: 1, username: "admin", fullName: "Sistem Yöneticisi", role: "admin" },
        notices: [],
      };
    }
    if (token === "mock-user-token") {
      return {
        data: { userId: 2, username: "user", fullName: "Standart Kullanıcı", role: "user" },
        notices: [],
      };
    }
    throw new Error("Oturum bulunamadı.");
  },

  logout() {
    clearAuthToken();
  },

  // Req #1, #5, #7: Parameterized search via INDEX idx_apartments_district_rent
  async listApartments(filters?: {
    district?: string;
    minRent?: number;
    maxRent?: number;
  }): Promise<ApiResponse<Apartment[]>> {
    if (!USE_MOCK_DB) {
      const params = new URLSearchParams();
      if (filters?.district) params.set("district", filters.district);
      if (filters?.minRent !== undefined) params.set("minRent", String(filters.minRent));
      if (filters?.maxRent !== undefined) params.set("maxRent", String(filters.maxRent));
      return fetchJson<Apartment[]>(`/apartments?${params.toString()}`);
    }

    const filtered = apartments.filter((a) => {
      if (filters?.district && filters.district !== "ALL" && a.district !== filters.district) {
        return false;
      }
      if (filters?.minRent !== undefined && a.monthlyRent < filters.minRent) return false;
      if (filters?.maxRent !== undefined && a.monthlyRent > filters.maxRent) return false;
      return true;
    });

    return {
      data: filtered,
      notices: [],
      meta: {
        sqlRef: "idx_apartments_district_rent",
        scanMode: "INDEX SCAN",
      },
    };
  },

  async listBootstrap(): Promise<
    ApiResponse<{
      owners: Owner[];
      tenants: Tenant[];
      leases: Lease[];
      payments: Payment[];
      alerts: PaymentAlert[];
    }>
  > {
    if (!USE_MOCK_DB) {
      return fetchJson("/bootstrap");
    }
    return {
      data: {
        owners: [...owners],
        tenants: [...tenants],
        leases: [...leases],
        payments: [...payments],
        alerts: [],
      },
      notices: [],
      meta: { sqlRef: "SELECT * FROM owners, tenants, leases, payments" },
    };
  },

  // Req #3 (CHECK) & #4 (INSERT)
  async createApartment(
    input: Omit<Apartment, "apartmentId">,
  ): Promise<ApiResponse<Apartment>> {
    if (!USE_MOCK_DB) {
      return fetchJson<Apartment>("/apartments", {
        method: "POST",
        body: JSON.stringify(input),
      });
    }
    if (input.monthlyRent <= 0) {
      throw new Error("CHECK constraint chk_positive_rent failed: monthly_rent must be > 0.");
    }
    if (input.rooms < 1) {
      throw new Error("CHECK constraint chk_rooms failed: rooms must be >= 1.");
    }
    const created: Apartment = { ...input, apartmentId: aptSeq++ };
    apartments = [created, ...apartments];
    return {
      data: created,
      notices: [
        makeNotice(
          "INSERT apartments",
          "success",
          `${created.unitCode} dairesi ${created.district} bölgesine eklendi.`,
        ),
      ],
      meta: { sqlRef: "INSERT INTO apartments (...) VALUES (...)" },
    };
  },

  // Req #4 (UPDATE)
  async updateApartmentRent(
    apartmentId: number,
    monthlyRent: number,
  ): Promise<ApiResponse<Apartment>> {
    if (!USE_MOCK_DB) {
      return fetchJson<Apartment>(`/apartments/${apartmentId}`, {
        method: "PATCH",
        body: JSON.stringify({ monthlyRent }),
      });
    }
    if (monthlyRent <= 0) {
      throw new Error("CHECK constraint chk_positive_rent failed: monthly_rent must be > 0.");
    }
    const target = apartments.find((a) => a.apartmentId === apartmentId);
    if (!target) throw new Error("Daire bulunamadı.");
    const updated = { ...target, monthlyRent };
    apartments = apartments.map((a) => (a.apartmentId === apartmentId ? updated : a));
    return {
      data: updated,
      notices: [
        makeNotice(
          "UPDATE apartments",
          "info",
          `${updated.unitCode} kirası ₺${monthlyRent.toLocaleString("tr-TR")} olarak güncellendi.`,
        ),
      ],
      meta: { sqlRef: "UPDATE apartments SET monthly_rent = $1 WHERE apartment_id = $2" },
    };
  },

  // Req #3 (ON DELETE RESTRICT) & #4 (DELETE)
  async deleteApartment(apartmentId: number): Promise<ApiResponse<{ deletedId: number }>> {
    if (!USE_MOCK_DB) {
      return fetchJson<{ deletedId: number }>(`/apartments/${apartmentId}`, {
        method: "DELETE",
      });
    }
    const hasLease = leases.some((l) => l.apartmentId === apartmentId);
    if (hasLease) {
      throw new Error(
        "ON DELETE RESTRICT ihlali: Bu daireye bağlı sözleşme kaydı bulunduğu için silinemez.",
      );
    }
    const removed = apartments.find((a) => a.apartmentId === apartmentId);
    apartments = apartments.filter((a) => a.apartmentId !== apartmentId);
    return {
      data: { deletedId: apartmentId },
      notices: [
        makeNotice(
          "DELETE apartments",
          "warning",
          `${removed?.unitCode ?? apartmentId} dairesi kalıcı olarak silindi.`,
        ),
      ],
      meta: { sqlRef: "DELETE FROM apartments WHERE apartment_id = $1" },
    };
  },

  // Req #8 (SEQUENCE) & #12 (Trigger 1: auto-flip apartment status to OCCUPIED)
  async createLease(input: {
    apartmentId: number;
    tenantId: number;
    startDate: string;
    endDate: string;
    monthlyRent: number;
    depositAmount: number;
  }): Promise<ApiResponse<Lease>> {
    if (!USE_MOCK_DB) {
      return fetchJson<Lease>("/leases", {
        method: "POST",
        body: JSON.stringify(input),
      });
    }
    const apt = apartments.find((a) => a.apartmentId === input.apartmentId);
    if (!apt) throw new Error("Daire bulunamadı.");
    if (apt.status === "OCCUPIED") {
      throw new Error(`${apt.unitCode} dairesinin zaten aktif sözleşmesi var.`);
    }

    const code = `RD-2026-${String(leaseSequence++).padStart(4, "0")}`;
    const lease: Lease = {
      leaseId: leases.length + 1,
      leaseCode: code,
      ...input,
      isActive: true,
    };
    leases = [lease, ...leases];
    apartments = apartments.map((a) =>
      a.apartmentId === input.apartmentId ? { ...a, status: "OCCUPIED" } : a,
    );

    const newPayment: Payment = {
      paymentId: paySeq++,
      leaseId: lease.leaseId,
      dueDate: input.startDate,
      paidDate: null,
      amount: input.monthlyRent,
      status: "PENDING",
    };
    payments = [newPayment, ...payments];

    return {
      data: lease,
      notices: [
        makeNotice(
          "trg_lease_apartment_status",
          "success",
          `Sequence ile ${code} kodu atandı. ${apt.unitCode} dairesi DOLU yapıldı.`,
        ),
      ],
      meta: { sqlRef: "nextval('seq_lease_code') + TRIGGER trg_lease_apartment_status" },
    };
  },

  async terminateLease(leaseId: number): Promise<ApiResponse<Lease>> {
    if (!USE_MOCK_DB) {
      return fetchJson<Lease>(`/leases/${leaseId}/terminate`, { method: "POST" });
    }
    const target = leases.find((l) => l.leaseId === leaseId);
    if (!target) throw new Error("Sözleşme bulunamadı.");
    const updated = { ...target, isActive: false };
    leases = leases.map((l) => (l.leaseId === leaseId ? updated : l));
    apartments = apartments.map((a) =>
      a.apartmentId === target.apartmentId ? { ...a, status: "AVAILABLE" } : a,
    );
    const apt = apartments.find((a) => a.apartmentId === target.apartmentId);
    return {
      data: updated,
      notices: [
        makeNotice(
          "trg_lease_apartment_status",
          "warning",
          `${target.leaseCode} sözleşmesi sonlandırıldı. ${apt?.unitCode ?? ""} MÜSAİT yapıldı.`,
        ),
      ],
      meta: { sqlRef: "TRIGGER trg_lease_apartment_status (AFTER UPDATE)" },
    };
  },

  // Req #12 (Trigger 2: Overdue Payment Alert)
  async updatePaymentStatus(
    paymentId: number,
    status: PaymentStatus,
  ): Promise<ApiResponse<Payment>> {
    if (!USE_MOCK_DB) {
      return fetchJson<Payment>(`/payments/${paymentId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
    }
    const target = payments.find((p) => p.paymentId === paymentId);
    if (!target) throw new Error("Ödeme bulunamadı.");
    const updated: Payment = {
      ...target,
      status,
      paidDate: status === "PAID" ? new Date().toISOString().slice(0, 10) : null,
    };
    payments = payments.map((p) => (p.paymentId === paymentId ? updated : p));
    const lease = leases.find((l) => l.leaseId === target.leaseId);

    const notices: TriggerNotice[] =
      status === "OVERDUE"
        ? [
            makeNotice(
              "trg_payment_overdue_alert",
              "error",
              `Uyarı kaydedildi! #${paymentId} (${lease?.leaseCode ?? ""}) GECİKMİŞ işaretlendi.`,
            ),
          ]
        : [
            makeNotice(
              "trg_payment_overdue_alert",
              "success",
              `#${paymentId} (${lease?.leaseCode ?? ""}) ${status} olarak güncellendi.`,
            ),
          ];

    return {
      data: updated,
      notices,
      meta: { sqlRef: "TRIGGER trg_payment_overdue_alert (AFTER UPDATE)" },
    };
  },

  // Req #6: VIEW v_active_lease_overview
  async getActiveLeaseView(): Promise<ApiResponse<ActiveLeaseViewRow[]>> {
    if (!USE_MOCK_DB) {
      return fetchJson<ActiveLeaseViewRow[]>("/views/active-leases");
    }
    const rows: ActiveLeaseViewRow[] = leases
      .filter((l) => l.isActive)
      .map((l) => {
        const apt = apartments.find((a) => a.apartmentId === l.apartmentId);
        const tenant = tenants.find((t) => t.tenantId === l.tenantId);
        const overdueCount = payments.filter(
          (p) => p.leaseId === l.leaseId && p.status === "OVERDUE",
        ).length;
        return {
          leaseCode: l.leaseCode,
          unitCode: apt?.unitCode ?? "-",
          district: apt?.district ?? "-",
          tenantName: tenant?.fullName ?? "-",
          monthlyRent: l.monthlyRent,
          endDate: l.endDate,
          overdueCount,
        };
      });
    return {
      data: rows,
      notices: [],
      meta: { sqlRef: "SELECT * FROM v_active_lease_overview" },
    };
  },

  // Req #9: Set operators (UNION / INTERSECT / EXCEPT)
  async runSetOperator(
    mode: "UNION" | "INTERSECT" | "EXCEPT",
  ): Promise<ApiResponse<Array<{ label: string; detail: string }>>> {
    if (!USE_MOCK_DB) {
      return fetchJson(`/reports/set-operator?mode=${mode}`);
    }
    if (mode === "UNION") {
      return {
        data: [
          ...owners.slice(0, 6).map((o) => ({ label: o.fullName, detail: `EV SAHİBİ · ${o.email}` })),
          ...tenants.slice(0, 6).map((t) => ({ label: t.fullName, detail: `KİRACI · ${t.email}` })),
        ],
        notices: [],
        meta: { sqlRef: "SELECT full_name FROM owners UNION SELECT full_name FROM tenants" },
      };
    }
    if (mode === "INTERSECT") {
      const available = new Set(apartments.filter((a) => a.status === "AVAILABLE").map((a) => a.district));
      const occupied = new Set(apartments.filter((a) => a.status === "OCCUPIED").map((a) => a.district));
      const shared = [...available].filter((d) => occupied.has(d));
      return {
        data: shared.map((d) => ({
          label: d,
          detail: "Hem MÜSAİT hem DOLU daire mevcut",
        })),
        notices: [],
        meta: { sqlRef: "district(AVAILABLE) INTERSECT district(OCCUPIED)" },
      };
    }
    const overdueTenantIds = new Set(
      payments
        .filter((p) => p.status === "OVERDUE")
        .map((p) => leases.find((l) => l.leaseId === p.leaseId)?.tenantId)
        .filter(Boolean),
    );
    const clean = tenants.filter((t) => !overdueTenantIds.has(t.tenantId));
    return {
      data: clean.map((t) => ({ label: t.fullName, detail: `GECİKME YOK · ${t.phone}` })),
      notices: [],
      meta: { sqlRef: "tenants EXCEPT tenants_with_overdue_payments" },
    };
  },

  // Req #10: Aggregate + HAVING
  async getDistrictHaving(minUnits: number): Promise<ApiResponse<DistrictHavingRow[]>> {
    if (!USE_MOCK_DB) {
      return fetchJson(`/reports/district-having?minUnits=${minUnits}`);
    }
    const grouped = new Map<string, Apartment[]>();
    for (const a of apartments) {
      const list = grouped.get(a.district) ?? [];
      list.push(a);
      grouped.set(a.district, list);
    }
    const rows: DistrictHavingRow[] = [...grouped.entries()]
      .filter(([, list]) => list.length >= minUnits)
      .map(([district, list]) => {
        const total = list.reduce((sum, x) => sum + x.monthlyRent, 0);
        return {
          district,
          unitCount: list.length,
          avgRent: Math.round(total / list.length),
          totalPotentialRent: total,
        };
      })
      .sort((a, b) => b.totalPotentialRent - a.totalPotentialRent);
    return {
      data: rows,
      notices: [],
      meta: { sqlRef: `GROUP BY district HAVING COUNT(*) >= ${minUnits}` },
    };
  },

  // Req #11 (Function 1 — uses RECORD + CURSOR in PostgreSQL!)
  async fnOverdueSummary(
    lateFeeRatePct: number,
  ): Promise<ApiResponse<OverdueSummaryRow[]>> {
    if (!USE_MOCK_DB) {
      return fetchJson(`/functions/overdue-summary?rate=${lateFeeRatePct}`);
    }
    const byLease = new Map<number, { count: number; owed: number }>();
    for (const p of payments.filter((x) => x.status === "OVERDUE")) {
      const entry = byLease.get(p.leaseId) ?? { count: 0, owed: 0 };
      entry.count += 1;
      entry.owed += p.amount;
      byLease.set(p.leaseId, entry);
    }
    const rows: OverdueSummaryRow[] = [...byLease.entries()].map(([leaseId, info]) => {
      const lease = leases.find((l) => l.leaseId === leaseId);
      const apt = apartments.find((a) => a.apartmentId === lease?.apartmentId);
      const tenant = tenants.find((t) => t.tenantId === lease?.tenantId);
      return {
        tenantName: tenant?.fullName ?? "-",
        unitCode: apt?.unitCode ?? "-",
        overduePayments: info.count,
        totalOwed: info.owed,
        lateFee: Math.round(info.owed * (lateFeeRatePct / 100)),
      };
    });
    return {
      data: rows,
      notices: [
        makeNotice(
          "fn_calculate_overdue_summary",
          "info",
          `Cursor ${rows.length} gecikmiş sözleşmeyi %${lateFeeRatePct} oranıyla taradı.`,
        ),
      ],
      meta: { sqlRef: `fn_calculate_overdue_summary(${lateFeeRatePct}) [RECORD + CURSOR]` },
    };
  },

  // Req #11 (Function 2)
  async fnBudgetSearch(
    maxBudget: number,
    district: string,
  ): Promise<ApiResponse<Apartment[]>> {
    if (!USE_MOCK_DB) {
      return fetchJson(
        `/functions/budget-search?maxBudget=${maxBudget}&district=${encodeURIComponent(district)}`,
      );
    }
    const rows = apartments.filter(
      (a) =>
        a.monthlyRent <= maxBudget &&
        (district === "ALL" || a.district === district),
    );
    return {
      data: rows,
      notices: [],
      meta: { sqlRef: `fn_search_apartments_by_budget('${district}', ${maxBudget})` },
    };
  },

  // Req #11 (Function 3)
  async fnTenantPaymentScore(
    tenantId: number,
  ): Promise<ApiResponse<TenantScoreResult>> {
    if (!USE_MOCK_DB) {
      return fetchJson(`/functions/tenant-score/${tenantId}`);
    }
    const tenant = tenants.find((t) => t.tenantId === tenantId);
    const tenantLeaseIds = new Set(
      leases.filter((l) => l.tenantId === tenantId).map((l) => l.leaseId),
    );
    const tenantPayments = payments.filter((p) => tenantLeaseIds.has(p.leaseId));
    const paidCount = tenantPayments.filter((p) => p.status === "PAID").length;
    const overdueCount = tenantPayments.filter((p) => p.status === "OVERDUE").length;
    const score = Math.max(0, Math.min(100, 82 + paidCount * 6 - overdueCount * 22));
    const tier = score >= 85 ? "EXCELLENT" : score >= 60 ? "GOOD" : "WATCH";
    return {
      data: {
        tenantName: tenant?.fullName ?? "Bilinmiyor",
        paidCount,
        overdueCount,
        score,
        tier,
      },
      notices: [],
      meta: { sqlRef: `fn_tenant_payment_score(${tenantId})` },
    };
  },
};