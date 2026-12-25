import {
  ArrowCounterClockwiseIcon,
  BellIcon,
  BuildingsIcon,
  CheckIcon,
  CreditCardIcon,
  DatabaseIcon,
  FileTextIcon,
  MagnifyingGlassIcon,
  PencilSimpleIcon,
  PlusIcon,
  ShieldCheckIcon,
  SignOutIcon,
  TerminalWindowIcon,
  TrashIcon,
  UserIcon,
  WarningCircleIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { HoldToConfirmButton } from "@/components/HoldToConfirmButton";
import { KeycardObject } from "@/components/KeycardObject";
import { LoginScreen } from "@/components/LoginScreen";
import { LogoTraceLoader } from "@/components/LogoTraceLoader";
import { ScrollFadeList } from "@/components/ScrollFadeList";
import { TactileButton } from "@/components/TactileButton";
import { cn } from "@/helpers/classname-helper";
import { getAuthToken, rentdeskApi, USE_MOCK_DB } from "@/services/rentdeskApi";
import type {
  ActiveLeaseViewRow,
  Apartment,
  AuthUser,
  DistrictHavingRow,
  Lease,
  OverdueSummaryRow,
  Owner,
  Payment,
  PaymentAlert,
  Tenant,
  TenantScoreResult,
  TriggerNotice,
} from "@/types/rentdesk";

type TabId = "units" | "leases" | "payments" | "lab";

const TABS: Array<{ id: TabId; label: string; icon: typeof BuildingsIcon }> = [
  { id: "units", label: "Daireler", icon: BuildingsIcon },
  { id: "leases", label: "Sözleşmeler", icon: FileTextIcon },
  { id: "payments", label: "Ödemeler", icon: CreditCardIcon },
  { id: "lab", label: "SQL Lab", icon: TerminalWindowIcon },
];

const PAYMENT_STATUS_LABELS: Record<Payment["status"], string> = {
  PAID: "Ödendi",
  PENDING: "Bekliyor",
  OVERDUE: "Gecikmiş",
};

const TIER_LABELS: Record<TenantScoreResult["tier"], string> = {
  EXCELLENT: "Mükemmel",
  GOOD: "İyi",
  WATCH: "Takipte",
};

export default function App() {
  const [authChecked, setAuthChecked] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [bootDone, setBootDone] = useState(false);
  const [ready, setReady] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>("units");

  const [apartments, setApartments] = useState<Apartment[]>([]);
  const [owners, setOwners] = useState<Owner[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [leases, setLeases] = useState<Lease[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [alerts, setAlerts] = useState<PaymentAlert[]>([]);

  const [selectedUnitId, setSelectedUnitId] = useState<number>(1);
  const [districtFilter, setDistrictFilter] = useState("ALL");
  const [minRent, setMinRent] = useState("");
  const [maxRent, setMaxRent] = useState("");
  const [searchMeta, setSearchMeta] = useState("INDEX SCAN · idx_apartments_district_rent");

  const [notices, setNotices] = useState<TriggerNotice[]>([]);
  const [showAddUnit, setShowAddUnit] = useState(false);
  const [showAddLease, setShowAddLease] = useState(false);
  const [editRentValue, setEditRentValue] = useState("");
  const [editingUnitId, setEditingUnitId] = useState<number | null>(null);

  const [unitForm, setUnitForm] = useState({
    buildingName: "",
    unitCode: "",
    district: "Kadıköy",
    floor: "2",
    rooms: "2",
    areaSqm: "85",
    monthlyRent: "34000",
    ownerId: "1",
  });

  const [leaseForm, setLeaseForm] = useState({
    apartmentId: "",
    tenantId: "1",
    startDate: "2026-12-25",
    endDate: "2027-12-24",
    depositMonths: "2",
  });

  const [viewRows, setViewRows] = useState<ActiveLeaseViewRow[]>([]);
  const [setOpMode, setSetOpMode] = useState<"UNION" | "INTERSECT" | "EXCEPT">("EXCEPT");
  const [setOpRows, setSetOpRows] = useState<Array<{ label: string; detail: string }>>([]);
  const [setOpSql, setSetOpSql] = useState("");
  const [minUnitsHaving, setMinUnitsHaving] = useState(2);
  const [havingRows, setHavingRows] = useState<DistrictHavingRow[]>([]);
  const [lateFeeRate, setLateFeeRate] = useState(8);
  const [overdueRows, setOverdueRows] = useState<OverdueSummaryRow[]>([]);
  const [budgetMax, setBudgetMax] = useState(40000);
  const [budgetDistrict, setBudgetDistrict] = useState("ALL");
  const [budgetRows, setBudgetRows] = useState<Apartment[]>([]);
  const [scoreTenantId, setScoreTenantId] = useState(2);
  const [scoreResult, setScoreResult] = useState<TenantScoreResult | null>(null);

  const pushNotices = useCallback((incoming: TriggerNotice[]) => {
    if (incoming.length === 0) return;
    setNotices((prev) => [...incoming, ...prev].slice(0, 4));
  }, []);

  const pushError = useCallback((message: string) => {
    setNotices((prev) =>
      [
        {
          id: `${Date.now()}`,
          triggerName: "PG KISIT HATASI",
          severity: "error" as const,
          message,
          timestamp: new Date().toLocaleTimeString("tr-TR", { hour12: false }),
        },
        ...prev,
      ].slice(0, 4),
    );
  }, []);

  const fetchAll = useCallback(
    async (filters: { district: string; min: string; max: string }) => {
      const [aptRes, bootRes, viewRes] = await Promise.all([
        rentdeskApi.listApartments({
          district: filters.district,
          minRent: filters.min ? Number(filters.min) : undefined,
          maxRent: filters.max ? Number(filters.max) : undefined,
        }),
        rentdeskApi.listBootstrap(),
        rentdeskApi.getActiveLeaseView(),
      ]);

      setApartments(aptRes.data);
      if (aptRes.meta) {
        setSearchMeta(`${aptRes.meta.scanMode ?? "SCAN"} · ${aptRes.meta.sqlRef}`);
      }
      setOwners(bootRes.data.owners);
      setTenants(bootRes.data.tenants);
      setLeases(bootRes.data.leases);
      setPayments(bootRes.data.payments);
      setAlerts(bootRes.data.alerts ?? []);
      setViewRows(viewRes.data);
    },
    [],
  );

  const fetchLabData = useCallback(async () => {
    const [sRes, hRes, oRes, bRes, tRes] = await Promise.all([
      rentdeskApi.runSetOperator(setOpMode),
      rentdeskApi.getDistrictHaving(minUnitsHaving),
      rentdeskApi.fnOverdueSummary(lateFeeRate),
      rentdeskApi.fnBudgetSearch(budgetMax, budgetDistrict),
      rentdeskApi.fnTenantPaymentScore(scoreTenantId),
    ]);
    setSetOpRows(sRes.data);
    setSetOpSql(sRes.meta?.sqlRef ?? "");
    setHavingRows(hRes.data);
    setOverdueRows(oRes.data);
    setBudgetRows(bRes.data);
    setScoreResult(tRes.data);
  }, [budgetDistrict, budgetMax, lateFeeRate, minUnitsHaving, scoreTenantId, setOpMode]);

  const reloadCurrent = useCallback(async () => {
    await fetchAll({ district: districtFilter, min: minRent, max: maxRent });
    await fetchLabData();
  }, [districtFilter, fetchAll, fetchLabData, maxRent, minRent]);

  // Mevcut JWT oturumunu kontrol et
  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!getAuthToken()) {
        if (mounted) setAuthChecked(true);
        return;
      }
      try {
        const me = await rentdeskApi.getMe();
        if (mounted) {
          setCurrentUser(me.data);
        }
      } catch {
        rentdeskApi.logout();
      } finally {
        if (mounted) setAuthChecked(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Kullanıcı giriş yaptığında tüm veritabanı verilerini yükle
  useEffect(() => {
    if (!currentUser) return;
    let mounted = true;
    setReady(false);
    (async () => {
      try {
        await fetchAll({ district: "ALL", min: "", max: "" });
        const [sRes, hRes, oRes, bRes, tRes] = await Promise.all([
          rentdeskApi.runSetOperator("EXCEPT"),
          rentdeskApi.getDistrictHaving(2),
          rentdeskApi.fnOverdueSummary(8),
          rentdeskApi.fnBudgetSearch(40000, "ALL"),
          rentdeskApi.fnTenantPaymentScore(2),
        ]);
        if (!mounted) return;
        setSetOpRows(sRes.data);
        setSetOpSql(sRes.meta?.sqlRef ?? "");
        setHavingRows(hRes.data);
        setOverdueRows(oRes.data);
        setBudgetRows(bRes.data);
        setScoreResult(tRes.data);
        setReady(true);
      } catch (err) {
        if (!mounted) return;
        pushError(err instanceof Error ? err.message : "Veritabanı verileri yüklenemedi.");
        setReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [currentUser, fetchAll, pushError]);

  const districts = useMemo(
    () => ["ALL", "Kadıköy", "Beşiktaş", "Şişli", "Üsküdar", "Beyoğlu", "Sarıyer", "Ataşehir"],
    [],
  );

  const selectedUnit = useMemo(
    () => apartments.find((a) => a.apartmentId === selectedUnitId) ?? apartments[0] ?? null,
    [apartments, selectedUnitId],
  );

  const selectedLease = useMemo(
    () =>
      selectedUnit
        ? leases.find((l) => l.apartmentId === selectedUnit.apartmentId && l.isActive) ?? null
        : null,
    [leases, selectedUnit],
  );

  const selectedTenantName = useMemo(
    () =>
      selectedLease
        ? tenants.find((t) => t.tenantId === selectedLease.tenantId)?.fullName ?? null
        : null,
    [selectedLease, tenants],
  );

  const overduePayments = useMemo(
    () => payments.filter((p) => p.status === "OVERDUE"),
    [payments],
  );

  const availableUnits = useMemo(
    () => apartments.filter((a) => a.status === "AVAILABLE"),
    [apartments],
  );

  const isAdmin = currentUser?.role === "admin";

  function handleLogout() {
    rentdeskApi.logout();
    setCurrentUser(null);
    setBootDone(false);
    setReady(false);
    setNotices([]);
    setShowAddUnit(false);
    setShowAddLease(false);
  }

  async function handleSearchUnits(e: React.FormEvent) {
    e.preventDefault();
    await reloadCurrent();
  }

  async function handleResetFilters() {
    setDistrictFilter("ALL");
    setMinRent("");
    setMaxRent("");
    await fetchAll({ district: "ALL", min: "", max: "" });
  }

  async function handleCreateUnit() {
    try {
      const res = await rentdeskApi.createApartment({
        ownerId: Number(unitForm.ownerId),
        buildingName: unitForm.buildingName.trim() || "Yeni Rezidans",
        unitCode: unitForm.unitCode.trim() || `RD-${Math.floor(100 + Math.random() * 899)}`,
        district: unitForm.district,
        floor: Number(unitForm.floor),
        rooms: Number(unitForm.rooms),
        areaSqm: Number(unitForm.areaSqm),
        monthlyRent: Number(unitForm.monthlyRent),
        status: "AVAILABLE",
      });
      pushNotices(res.notices);
      setShowAddUnit(false);
      setSelectedUnitId(res.data.apartmentId);
      setUnitForm({ ...unitForm, buildingName: "", unitCode: "" });
      await reloadCurrent();
    } catch (err) {
      pushError(err instanceof Error ? err.message : "Daire eklenemedi.");
    }
  }

  async function handleSaveRent(apartmentId: number) {
    try {
      const res = await rentdeskApi.updateApartmentRent(apartmentId, Number(editRentValue));
      pushNotices(res.notices);
      setEditingUnitId(null);
      await reloadCurrent();
    } catch (err) {
      pushError(err instanceof Error ? err.message : "Kira güncellenemedi.");
    }
  }

  async function handleDeleteUnit(apartmentId: number) {
    try {
      const res = await rentdeskApi.deleteApartment(apartmentId);
      pushNotices(res.notices);
      await reloadCurrent();
    } catch (err) {
      pushError(err instanceof Error ? err.message : "Silme kısıtı nedeniyle işlem engellendi.");
    }
  }

  async function handleCreateLease(e: React.FormEvent) {
    e.preventDefault();
    try {
      const aptId = Number(leaseForm.apartmentId || availableUnits[0]?.apartmentId);
      const apt = apartments.find((a) => a.apartmentId === aptId);
      if (!apt) throw new Error("Lütfen müsait bir daire seçin.");
      const res = await rentdeskApi.createLease({
        apartmentId: aptId,
        tenantId: Number(leaseForm.tenantId),
        startDate: leaseForm.startDate,
        endDate: leaseForm.endDate,
        monthlyRent: apt.monthlyRent,
        depositAmount: apt.monthlyRent * Number(leaseForm.depositMonths),
      });
      pushNotices(res.notices);
      setShowAddLease(false);
      await reloadCurrent();
    } catch (err) {
      pushError(err instanceof Error ? err.message : "Sözleşme oluşturulamadı.");
    }
  }

  async function handleTerminateLease(leaseId: number) {
    try {
      const res = await rentdeskApi.terminateLease(leaseId);
      pushNotices(res.notices);
      await reloadCurrent();
    } catch (err) {
      pushError(err instanceof Error ? err.message : "Sözleşme sonlandırılamadı.");
    }
  }

  async function handlePaymentToggle(paymentId: number, status: Payment["status"]) {
    try {
      const res = await rentdeskApi.updatePaymentStatus(paymentId, status);
      pushNotices(res.notices);
      await reloadCurrent();
    } catch (err) {
      pushError(err instanceof Error ? err.message : "Ödeme durumu güncellenemedi.");
    }
  }

  if (!authChecked) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#f3f2ee] px-6 text-[#181816]">
        <LogoTraceLoader
          ariaLabel="RentDesk oturum kontrolü"
          isComplete={false}
          loading
          size={54}
          strokeWidth={3}
        />
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginScreen
        onSuccess={(user, incomingNotices) => {
          setCurrentUser(user);
          setBootDone(true);
          pushNotices(incomingNotices);
        }}
      />
    );
  }

  if (!bootDone) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#f3f2ee] px-6 text-[#181816]">
        <LogoTraceLoader
          ariaLabel="RentDesk yükleniyor"
          isComplete={ready}
          loading={!ready}
          onDone={() => setBootDone(true)}
          size={62}
          strokeWidth={3}
        />
        <p className="mt-5 font-mono text-[11px] text-[#68665f] uppercase tracking-[0.2em]">
          RentDesk · PostgreSQL Bağlanıyor
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-dvh pb-24 md:pb-14">
      {/* Üst Donanım Çubuğu */}
      <header className="sticky top-0 z-30 border-[#dddbd3] border-b bg-[#f3f2ee]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-[11px] border border-[#d4d1c8] bg-white shadow-[inset_0_1px_0_#fff,0_1px_3px_rgb(24_24_22/6%)]">
              <LogoTraceLoader ariaLabel="RentDesk" isComplete loading={false} size={24} strokeWidth={2.5} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[15px] tracking-[-0.025em]">
                  RentDesk
                </span>
                <span
                  className={cn(
                    "hidden rounded-md border px-1.5 py-0.5 font-mono text-[9px] uppercase sm:inline",
                    USE_MOCK_DB
                      ? "border-[#dddbd3] bg-white text-[#68665f]"
                      : "border-[#b5dac5] bg-[#f1faf4] text-[#185d37]",
                  )}
                >
                  {USE_MOCK_DB ? "Örnek Mod" : "PostgreSQL · Bağlı"}
                </span>
              </div>
              <p className="font-mono text-[10px] text-[#68665f] uppercase tracking-[0.12em]">
                Daire ve Kiracı Yönetimi
              </p>
            </div>
          </div>

          {/* Masaüstü Sekmeler */}
          <nav className="hidden items-center gap-1 rounded-[12px] border border-[#d5d2c9] bg-[#e9e7e0] p-1 md:flex">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  className={cn(
                    "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] px-3 font-medium text-xs transition-all",
                    active
                      ? "bg-white text-[#181816] shadow-[0_1px_2px_rgb(24_24_22/10%)]"
                      : "text-[#68665f] hover:text-[#181816]",
                  )}
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  type="button"
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full transition-colors",
                      active ? "bg-[#eb4f17]" : "bg-transparent",
                    )}
                  />
                  <Icon size={14} weight={active ? "fill" : "regular"} />
                  {t.label}
                </button>
              );
            })}
          </nav>

          {/* Aktif Kullanıcı & Çıkış (Madde #13: admin / user) */}
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3 font-mono text-xs font-medium",
                isAdmin
                  ? "border-[#e7b5a1] bg-[#fdf1ec] text-[#b4390e]"
                  : "border-[#d4d1c8] bg-white text-[#4d4b45]",
              )}
            >
              {isAdmin ? (
                <ShieldCheckIcon size={14} weight="bold" />
              ) : (
                <UserIcon size={14} weight="bold" />
              )}
              <span className="hidden sm:inline">{currentUser.username}</span>
              <span className="opacity-50">·</span>
              <span>{isAdmin ? "Admin" : "User"}</span>
            </span>
            <TactileButton
              aria-label="Çıkış yap"
              onClick={handleLogout}
              size="sm"
              variant="surface"
            >
              <SignOutIcon size={14} weight="bold" />
              <span className="hidden sm:inline">Çıkış</span>
            </TactileButton>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 pt-6 sm:px-6 sm:pt-8">
        {/* Canlı Trigger Bildirim Bandı (Madde #12) */}
        {notices.length > 0 ? (
          <div className="space-y-2">
            {notices.map((n) => (
              <div
                className={cn(
                  "flex items-start justify-between gap-3 rounded-[12px] border px-4 py-3 font-mono text-xs shadow-sm",
                  n.severity === "error" && "border-[#e2b4b0] bg-[#fcf2f1] text-[#8f211b]",
                  n.severity === "warning" && "border-[#e6cda2] bg-[#fdf7ec] text-[#7e4b08]",
                  n.severity === "success" && "border-[#b5dac5] bg-[#f1faf4] text-[#185d37]",
                  n.severity === "info" && "border-[#d3d1c8] bg-white text-[#181816]",
                )}
                key={n.id}
                role="status"
              >
                <div className="flex items-start gap-2.5">
                  <BellIcon className="mt-0.5 shrink-0" size={15} weight="fill" />
                  <div>
                    <span className="font-semibold uppercase tracking-[0.06em]">
                      {n.triggerName}
                    </span>
                    <span className="mx-2 opacity-40">·</span>
                    <span>{n.message}</span>
                  </div>
                </div>
                <button
                  aria-label="Bildirimi kapat"
                  className="shrink-0 cursor-pointer opacity-60 hover:opacity-100"
                  onClick={() => setNotices((prev) => prev.filter((x) => x.id !== n.id))}
                  type="button"
                >
                  <XIcon size={14} weight="bold" />
                </button>
              </div>
            ))}
          </div>
        ) : null}

        {/* Minimal LCD Gösterge Paneli */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: "Toplam Daire", value: String(apartments.length).padStart(2, "0"), accent: false },
            { label: "Müsait", value: String(availableUnits.length).padStart(2, "0"), accent: false },
            { label: "Aktif Sözleşme", value: String(leases.filter((l) => l.isActive).length).padStart(2, "0"), accent: false },
            { label: "Geciken Ödeme", value: String(overduePayments.length).padStart(2, "0"), accent: overduePayments.length > 0 },
          ].map((stat) => (
            <div className="hardware-panel rounded-[16px] p-4 sm:p-5" key={stat.label}>
              <p className="font-mono text-[10px] text-[#68665f] uppercase tracking-[0.14em]">
                {stat.label}
              </p>
              <div className="hardware-recess mt-2.5 flex items-baseline justify-between rounded-[10px] px-3 py-2">
                <span
                  className={cn(
                    "font-mono font-semibold text-2xl tabular-nums tracking-[-0.03em]",
                    stat.accent && "text-[#c43028]",
                  )}
                >
                  {stat.value}
                </span>
                <span
                  className={cn(
                    "size-2 rounded-full",
                    stat.accent ? "bg-[#c43028]" : "bg-[#24844f]/70",
                  )}
                />
              </div>
            </div>
          ))}
        </section>

        {/* ================= DAİRELER SEKMESİ ================= */}
        {activeTab === "units" ? (
          <section className="space-y-6">
            <form
              className="hardware-panel rounded-[18px] p-4 sm:p-6"
              onSubmit={handleSearchUnits}
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-semibold text-base tracking-[-0.02em]">
                    Daire Dizini ve İndeksli Arama
                  </h2>
                  <p className="mt-0.5 font-mono text-[10px] text-[#68665f] uppercase tracking-[0.1em]">
                    {searchMeta}
                  </p>
                </div>
                {isAdmin ? (
                  <TactileButton
                    onClick={() => setShowAddUnit((s) => !s)}
                    size="sm"
                    variant="accent"
                  >
                    <PlusIcon size={14} weight="bold" />
                    Daire Ekle
                  </TactileButton>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <label className="block">
                  <span className="mb-1 block font-mono text-[10px] text-[#68665f] uppercase tracking-[0.1em]">
                    İlçe
                  </span>
                  <select
                    className="h-10 w-full rounded-[10px] border border-[#d4d1c8] bg-[#faf9f6] px-3 text-sm outline-none focus:border-[#181816]"
                    onChange={(e) => setDistrictFilter(e.target.value)}
                    value={districtFilter}
                  >
                    {districts.map((d) => (
                      <option key={d} value={d}>
                        {d === "ALL" ? "Tüm İlçeler" : d}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="mb-1 block font-mono text-[10px] text-[#68665f] uppercase tracking-[0.1em]">
                    Min Kira (₺)
                  </span>
                  <input
                    className="h-10 w-full rounded-[10px] border border-[#d4d1c8] bg-[#faf9f6] px-3 font-mono text-sm tabular-nums outline-none focus:border-[#181816]"
                    inputMode="numeric"
                    onChange={(e) => setMinRent(e.target.value)}
                    placeholder="20000"
                    type="number"
                    value={minRent}
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block font-mono text-[10px] text-[#68665f] uppercase tracking-[0.1em]">
                    Maks Kira (₺)
                  </span>
                  <input
                    className="h-10 w-full rounded-[10px] border border-[#d4d1c8] bg-[#faf9f6] px-3 font-mono text-sm tabular-nums outline-none focus:border-[#181816]"
                    inputMode="numeric"
                    onChange={(e) => setMaxRent(e.target.value)}
                    placeholder="65000"
                    type="number"
                    value={maxRent}
                  />
                </label>

                <div className="flex items-end gap-2">
                  <TactileButton className="flex-1" size="sm" type="submit" variant="dark">
                    <MagnifyingGlassIcon size={14} weight="bold" />
                    Ara
                  </TactileButton>
                  <TactileButton
                    aria-label="Filtreleri sıfırla"
                    onClick={handleResetFilters}
                    size="sm"
                    variant="surface"
                  >
                    <ArrowCounterClockwiseIcon size={14} weight="bold" />
                  </TactileButton>
                </div>
              </div>

              {/* Satır içi Ekleme Formu (Madde #4 INSERT) */}
              {showAddUnit && isAdmin ? (
                <div className="mt-5 grid grid-cols-1 gap-3 border-[#e7e4dc] border-t pt-5 sm:grid-cols-4">
                  <input
                    className="h-10 rounded-[10px] border border-[#d4d1c8] bg-white px-3 text-sm"
                    onChange={(e) => setUnitForm({ ...unitForm, buildingName: e.target.value })}
                    placeholder="Bina adı"
                    value={unitForm.buildingName}
                  />
                  <input
                    className="h-10 rounded-[10px] border border-[#d4d1c8] bg-white px-3 font-mono text-sm"
                    onChange={(e) => setUnitForm({ ...unitForm, unitCode: e.target.value })}
                    placeholder="Daire kodu (örn. MD-302)"
                    value={unitForm.unitCode}
                  />
                  <select
                    className="h-10 rounded-[10px] border border-[#d4d1c8] bg-white px-3 text-sm"
                    onChange={(e) => setUnitForm({ ...unitForm, district: e.target.value })}
                    value={unitForm.district}
                  >
                    {districts
                      .filter((d) => d !== "ALL")
                      .map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                  </select>
                  <input
                    className="h-10 rounded-[10px] border border-[#d4d1c8] bg-white px-3 font-mono text-sm"
                    onChange={(e) => setUnitForm({ ...unitForm, monthlyRent: e.target.value })}
                    placeholder="Kira ₺ (CHECK için -5 dene)"
                    type="number"
                    value={unitForm.monthlyRent}
                  />
                  <select
                    className="h-10 rounded-[10px] border border-[#d4d1c8] bg-white px-3 text-sm"
                    onChange={(e) => setUnitForm({ ...unitForm, ownerId: e.target.value })}
                    value={unitForm.ownerId}
                  >
                    {owners.map((o) => (
                      <option key={o.ownerId} value={o.ownerId}>
                        Ev Sahibi: {o.fullName}
                      </option>
                    ))}
                  </select>
                  <input
                    className="h-10 rounded-[10px] border border-[#d4d1c8] bg-white px-3 font-mono text-sm"
                    onChange={(e) => setUnitForm({ ...unitForm, floor: e.target.value })}
                    placeholder="Kat"
                    type="number"
                    value={unitForm.floor}
                  />
                  <input
                    className="h-10 rounded-[10px] border border-[#d4d1c8] bg-white px-3 font-mono text-sm"
                    onChange={(e) => setUnitForm({ ...unitForm, rooms: e.target.value })}
                    placeholder="Oda sayısı"
                    type="number"
                    value={unitForm.rooms}
                  />
                  <input
                    className="h-10 rounded-[10px] border border-[#d4d1c8] bg-white px-3 font-mono text-sm"
                    onChange={(e) => setUnitForm({ ...unitForm, areaSqm: e.target.value })}
                    placeholder="Alan (m²)"
                    type="number"
                    value={unitForm.areaSqm}
                  />
                  <TactileButton
                    className="sm:col-span-4 justify-center"
                    onClick={handleCreateUnit}
                    size="sm"
                    variant="accent"
                  >
                    <CheckIcon size={14} weight="bold" />
                    Daireyi Kaydet
                  </TactileButton>
                </div>
              ) : null}
            </form>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="mb-2.5 px-1 font-mono text-[10px] text-[#68665f] uppercase tracking-[0.14em]">
                  Daireler ({apartments.length}) — incelemek için dokunun
                </p>
                <ScrollFadeList
                  getKey={(a) => String(a.apartmentId)}
                  items={apartments}
                  renderItem={(a) => {
                    const active = selectedUnit?.apartmentId === a.apartmentId;
                    return (
                      <button
                        className={cn(
                          "flex w-full cursor-pointer items-center justify-between gap-3 rounded-[10px] px-2.5 py-2 text-left transition-colors",
                          active ? "bg-[#f3f2ee]" : "hover:bg-[#f8f7f3]",
                        )}
                        onClick={() => setSelectedUnitId(a.apartmentId)}
                        type="button"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                "size-2 shrink-0 rounded-full",
                                a.status === "OCCUPIED"
                                  ? "bg-[#24844f]"
                                  : a.status === "MAINTENANCE"
                                    ? "bg-[#c07410]"
                                    : "bg-[#eb4f17]",
                              )}
                            />
                            <span className="font-semibold text-sm">{a.unitCode}</span>
                            <span className="truncate text-[#68665f] text-xs">
                              {a.district}
                            </span>
                          </div>
                          <p className="mt-0.5 pl-4 text-[#68665f] text-xs">
                            {a.buildingName} · {a.rooms} oda · {a.areaSqm} m²
                          </p>
                        </div>
                        <span className="shrink-0 font-mono font-medium text-xs tabular-nums">
                          ₺{a.monthlyRent.toLocaleString("tr-TR")}
                        </span>
                      </button>
                    );
                  }}
                />
              </div>

              <div className="space-y-4 lg:col-span-7">
                <p className="px-1 font-mono text-[10px] text-[#68665f] uppercase tracking-[0.14em]">
                  Fiziksel Daire Kartı
                </p>
                {selectedUnit ? (
                  <>
                    <KeycardObject
                      activeLease={selectedLease}
                      apartment={selectedUnit}
                      tenantName={selectedTenantName}
                    />

                    {isAdmin ? (
                      <div className="hardware-panel flex flex-col gap-3 rounded-[16px] p-4 sm:flex-row sm:items-center sm:justify-between">
                        {editingUnitId === selectedUnit.apartmentId ? (
                          <div className="flex flex-1 items-center gap-2">
                            <input
                              className="h-10 w-36 rounded-[10px] border border-[#d4d1c8] px-3 font-mono text-sm tabular-nums"
                              onChange={(e) => setEditRentValue(e.target.value)}
                              type="number"
                              value={editRentValue}
                            />
                            <TactileButton
                              onClick={() => handleSaveRent(selectedUnit.apartmentId)}
                              size="sm"
                              variant="dark"
                            >
                              Kaydet
                            </TactileButton>
                            <TactileButton
                              onClick={() => setEditingUnitId(null)}
                              size="sm"
                              variant="surface"
                            >
                              İptal
                            </TactileButton>
                          </div>
                        ) : (
                          <TactileButton
                            onClick={() => {
                              setEditingUnitId(selectedUnit.apartmentId);
                              setEditRentValue(String(selectedUnit.monthlyRent));
                            }}
                            size="sm"
                            variant="surface"
                          >
                            <PencilSimpleIcon size={14} weight="bold" />
                            Kirayı Güncelle
                          </TactileButton>
                        )}

                        <HoldToConfirmButton
                          duration={1100}
                          onConfirm={() => handleDeleteUnit(selectedUnit.apartmentId)}
                        >
                          <TrashIcon size={14} weight="bold" />
                          Silmek için basılı tut
                        </HoldToConfirmButton>
                      </div>
                    ) : (
                      <div className="hardware-recess rounded-[12px] px-4 py-3 font-mono text-[11px] text-[#68665f]">
                        Kullanıcı (user) profilinde salt okunur. Ekleme, güncelleme ve silme için çıkış yapıp yönetici (admin) hesabıyla giriş yapın.
                      </div>
                    )}
                  </>
                ) : null}
              </div>
            </div>
          </section>
        ) : null}

        {/* ================= SÖZLEŞMELER SEKMESİ ================= */}
        {activeTab === "leases" ? (
          <section className="space-y-6">
            <div className="hardware-panel rounded-[18px] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-base tracking-[-0.02em]">
                    Kira Sözleşmeleri
                  </h2>
                  <p className="mt-0.5 font-mono text-[10px] text-[#68665f] uppercase tracking-[0.1em]">
                    SEQUENCE nextval(&apos;seq_lease_code&apos;) · TRIGGER trg_lease_apartment_status
                  </p>
                </div>
                {isAdmin ? (
                  <TactileButton
                    disabled={availableUnits.length === 0}
                    onClick={() => setShowAddLease((s) => !s)}
                    size="sm"
                    variant="accent"
                  >
                    <PlusIcon size={14} weight="bold" />
                    Yeni Sözleşme
                  </TactileButton>
                ) : null}
              </div>

              {showAddLease && isAdmin ? (
                <form
                  className="mt-5 grid grid-cols-1 gap-3 border-[#e7e4dc] border-t pt-5 sm:grid-cols-5"
                  onSubmit={handleCreateLease}
                >
                  <select
                    className="h-10 rounded-[10px] border border-[#d4d1c8] bg-white px-3 text-sm sm:col-span-2"
                    onChange={(e) => setLeaseForm({ ...leaseForm, apartmentId: e.target.value })}
                    value={leaseForm.apartmentId || String(availableUnits[0]?.apartmentId ?? "")}
                  >
                    {availableUnits.map((u) => (
                      <option key={u.apartmentId} value={u.apartmentId}>
                        {u.unitCode} — {u.district} (₺{u.monthlyRent.toLocaleString("tr-TR")})
                      </option>
                    ))}
                  </select>
                  <select
                    className="h-10 rounded-[10px] border border-[#d4d1c8] bg-white px-3 text-sm"
                    onChange={(e) => setLeaseForm({ ...leaseForm, tenantId: e.target.value })}
                    value={leaseForm.tenantId}
                  >
                    {tenants.map((t) => (
                      <option key={t.tenantId} value={t.tenantId}>
                        {t.fullName}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="Başlangıç tarihi"
                    className="h-10 rounded-[10px] border border-[#d4d1c8] bg-white px-3 font-mono text-xs"
                    onChange={(e) => setLeaseForm({ ...leaseForm, startDate: e.target.value })}
                    title="Başlangıç tarihi"
                    type="date"
                    value={leaseForm.startDate}
                  />
                  <input
                    aria-label="Bitiş tarihi"
                    className="h-10 rounded-[10px] border border-[#d4d1c8] bg-white px-3 font-mono text-xs"
                    onChange={(e) => setLeaseForm({ ...leaseForm, endDate: e.target.value })}
                    title="Bitiş tarihi"
                    type="date"
                    value={leaseForm.endDate}
                  />
                  <div className="flex items-center gap-2 sm:col-span-5">
                    <label className="flex items-center gap-2 font-mono text-xs text-[#68665f]">
                      <span>Depozito (ay):</span>
                      <input
                        className="h-9 w-20 rounded-[10px] border border-[#d4d1c8] bg-white px-2.5 font-mono text-xs text-[#181816]"
                        min={0}
                        onChange={(e) =>
                          setLeaseForm({ ...leaseForm, depositMonths: e.target.value })
                        }
                        type="number"
                        value={leaseForm.depositMonths}
                      />
                    </label>
                    <TactileButton className="ml-auto" size="sm" type="submit" variant="dark">
                      Sözleşmeyi Oluştur
                    </TactileButton>
                  </div>
                </form>
              ) : null}

              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-[#e7e4dc] border-b font-mono text-[10px] text-[#68665f] uppercase tracking-[0.12em]">
                      <th className="py-2.5 pr-3">Kod</th>
                      <th className="py-2.5 pr-3">Daire</th>
                      <th className="py-2.5 pr-3">Kiracı</th>
                      <th className="py-2.5 pr-3">Süre</th>
                      <th className="py-2.5 pr-3 text-right">Kira</th>
                      <th className="py-2.5 text-right">Durum</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f0eee8]">
                    {leases.map((l) => {
                      const apt = apartments.find((a) => a.apartmentId === l.apartmentId);
                      const tenant = tenants.find((t) => t.tenantId === l.tenantId);
                      return (
                        <tr key={l.leaseId}>
                          <td className="py-3 pr-3 font-mono font-medium text-xs">
                            {l.leaseCode}
                          </td>
                          <td className="py-3 pr-3 font-medium">
                            {apt?.unitCode ?? `#${l.apartmentId}`}
                          </td>
                          <td className="py-3 pr-3 text-[#4d4b45]">{tenant?.fullName ?? "-"}</td>
                          <td className="py-3 pr-3 font-mono text-xs text-[#68665f] tabular-nums">
                            {l.startDate} → {l.endDate}
                          </td>
                          <td className="py-3 pr-3 text-right font-mono text-xs tabular-nums">
                            ₺{l.monthlyRent.toLocaleString("tr-TR")}
                          </td>
                          <td className="py-3 text-right">
                            {l.isActive && isAdmin ? (
                              <TactileButton
                                onClick={() => handleTerminateLease(l.leaseId)}
                                size="sm"
                                variant="surface"
                              >
                                Sonlandır
                              </TactileButton>
                            ) : (
                              <span
                                className={cn(
                                  "rounded-full px-2.5 py-1 font-mono text-[10px] uppercase",
                                  l.isActive
                                    ? "bg-[#e9f5ee] text-[#1f7545]"
                                    : "bg-[#f1efe9] text-[#68665f]",
                                )}
                              >
                                {l.isActive ? "Aktif" : "Kapandı"}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        ) : null}

        {/* ================= ÖDEMELER SEKMESİ ================= */}
        {activeTab === "payments" ? (
          <section className="space-y-6">
            <div className="hardware-panel rounded-[18px] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-semibold text-base tracking-[-0.02em]">
                    Kira Ödeme Defteri
                  </h2>
                  <p className="mt-0.5 font-mono text-[10px] text-[#68665f] uppercase tracking-[0.1em]">
                    Gecikti işaretlendiğinde TRIGGER trg_payment_overdue_alert çalışır
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#faeae8] px-3 py-1 font-mono text-[11px] text-[#9e221b]">
                  <WarningCircleIcon size={14} weight="fill" />
                  {overduePayments.length} Gecikmiş
                </span>
              </div>

              <div className="mt-5 space-y-2.5">
                {payments.map((p) => {
                  const lease = leases.find((l) => l.leaseId === p.leaseId);
                  const tenant = tenants.find((t) => t.tenantId === lease?.tenantId);
                  return (
                    <div
                      className="flex flex-col gap-3 rounded-[13px] border border-[#e7e4dc] bg-[#fcfbf8] p-4 sm:flex-row sm:items-center sm:justify-between"
                      key={p.paymentId}
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-semibold text-xs">
                            #{String(p.paymentId).padStart(2, "0")} · {lease?.leaseCode ?? "-"}
                          </span>
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 font-mono text-[10px] uppercase",
                              p.status === "PAID" && "bg-[#e9f5ee] text-[#1f7545]",
                              p.status === "PENDING" && "bg-[#f2ede2] text-[#7a6128]",
                              p.status === "OVERDUE" && "bg-[#faeae8] text-[#9e221b]",
                            )}
                          >
                            {PAYMENT_STATUS_LABELS[p.status]}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#68665f]">
                          {tenant?.fullName ?? "-"} · Vade {p.dueDate}
                          {p.paidDate ? ` · Ödeme ${p.paidDate}` : ""}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono font-semibold text-sm tabular-nums">
                          ₺{p.amount.toLocaleString("tr-TR")}
                        </span>
                        {isAdmin ? (
                          <>
                            {p.status !== "PAID" ? (
                              <TactileButton
                                onClick={() => handlePaymentToggle(p.paymentId, "PAID")}
                                size="sm"
                                variant="dark"
                              >
                                Ödendi İşaretle
                              </TactileButton>
                            ) : null}
                            {p.status !== "OVERDUE" ? (
                              <TactileButton
                                onClick={() => handlePaymentToggle(p.paymentId, "OVERDUE")}
                                size="sm"
                                variant="surface"
                              >
                                Gecikti İşaretle
                              </TactileButton>
                            ) : null}
                          </>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {alerts.length > 0 ? (
              <div className="hardware-panel rounded-[18px] p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] text-[#eb4f17] uppercase tracking-[0.12em]">
                      payment_alerts · Trigger Kayıtları
                    </span>
                    <h3 className="font-semibold text-sm">Gecikme Uyarı Geçmişi</h3>
                  </div>
                  <span className="font-mono text-[11px] text-[#68665f]">
                    {alerts.length} kayıt
                  </span>
                </div>
                <div className="mt-4 space-y-2">
                  {alerts.slice(0, 8).map((a) => (
                    <div
                      className="flex flex-col justify-between gap-1 rounded-[10px] border border-[#ece9e0] bg-[#faf9f5] px-3.5 py-2.5 text-xs sm:flex-row sm:items-center"
                      key={a.alertId}
                    >
                      <span className="text-[#2f2e2a]">{a.alertMessage}</span>
                      <span className="shrink-0 font-mono text-[10px] text-[#68665f] tabular-nums">
                        #{a.alertId} · {a.createdAt}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        {/* ================= SQL LAB SEKMESİ (Madde #6, #9, #10, #11) ================= */}
        {activeTab === "lab" ? (
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Madde #6: VIEW */}
            <div className="hardware-panel rounded-[18px] p-5 sm:p-6 lg:col-span-2">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <span className="font-mono text-[10px] text-[#eb4f17] uppercase tracking-[0.12em]">
                    Madde #6 · SQL VIEW
                  </span>
                  <h3 className="font-semibold text-base">v_active_lease_overview</h3>
                </div>
                <DatabaseIcon className="text-[#68665f]" size={18} />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-xs">
                  <thead>
                    <tr className="border-[#e7e4dc] border-b font-mono text-[10px] text-[#68665f] uppercase">
                      <th className="py-2 pr-3">Sözleşme</th>
                      <th className="py-2 pr-3">Daire</th>
                      <th className="py-2 pr-3">İlçe</th>
                      <th className="py-2 pr-3">Kiracı</th>
                      <th className="py-2 pr-3 text-right">Kira</th>
                      <th className="py-2 text-right">Gecikmiş</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f0eee8] font-mono tabular-nums">
                    {viewRows.map((r) => (
                      <tr key={r.leaseCode}>
                        <td className="py-2 pr-3">{r.leaseCode}</td>
                        <td className="py-2 pr-3">{r.unitCode}</td>
                        <td className="py-2 pr-3 font-sans">{r.district}</td>
                        <td className="py-2 pr-3 font-sans">{r.tenantName}</td>
                        <td className="py-2 pr-3 text-right">₺{r.monthlyRent.toLocaleString("tr-TR")}</td>
                        <td className={cn("py-2 text-right", r.overdueCount > 0 && "text-[#c43028] font-semibold")}>
                          {r.overdueCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Madde #9: UNION / INTERSECT / EXCEPT */}
            <div className="hardware-panel rounded-[18px] p-5 sm:p-6">
              <span className="font-mono text-[10px] text-[#eb4f17] uppercase tracking-[0.12em]">
                Madde #9 · Küme Operatörleri
              </span>
              <div className="mt-2 flex gap-2">
                {(["UNION", "INTERSECT", "EXCEPT"] as const).map((m) => (
                  <TactileButton
                    key={m}
                    onClick={async () => {
                      setSetOpMode(m);
                      const res = await rentdeskApi.runSetOperator(m);
                      setSetOpRows(res.data);
                      setSetOpSql(res.meta?.sqlRef ?? "");
                    }}
                    size="sm"
                    variant={setOpMode === m ? "dark" : "surface"}
                  >
                    {m}
                  </TactileButton>
                ))}
              </div>
              <p className="mt-3 font-mono text-[10px] text-[#68665f]">{setOpSql}</p>
              <div className="mt-3 space-y-1.5">
                {setOpRows.map((r, i) => (
                  <div
                    className="flex items-center justify-between rounded-[9px] bg-[#f8f7f3] px-3 py-2 text-xs"
                    key={`${r.label}-${i}`}
                  >
                    <span className="font-medium">{r.label}</span>
                    <span className="font-mono text-[10px] text-[#68665f]">{r.detail}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Madde #10: Aggregate + HAVING */}
            <div className="hardware-panel rounded-[18px] p-5 sm:p-6">
              <span className="font-mono text-[10px] text-[#eb4f17] uppercase tracking-[0.12em]">
                Madde #10 · Aggregate + HAVING
              </span>
              <div className="mt-2 flex items-center gap-3">
                <label className="font-mono text-xs text-[#68665f]">
                  HAVING COUNT(*) &gt;=
                </label>
                <input
                  className="h-9 w-16 rounded-[9px] border border-[#d4d1c8] px-2 font-mono text-xs tabular-nums"
                  min={1}
                  onChange={(e) => setMinUnitsHaving(Number(e.target.value))}
                  type="number"
                  value={minUnitsHaving}
                />
                <TactileButton
                  onClick={async () => {
                    const res = await rentdeskApi.getDistrictHaving(minUnitsHaving);
                    setHavingRows(res.data);
                  }}
                  size="sm"
                  variant="dark"
                >
                  Çalıştır
                </TactileButton>
              </div>
              <div className="mt-4 space-y-2">
                {havingRows.map((r) => (
                  <div
                    className="flex items-center justify-between rounded-[10px] bg-[#f8f7f3] px-3 py-2.5 font-mono text-xs tabular-nums"
                    key={r.district}
                  >
                    <span className="font-sans font-medium">{r.district}</span>
                    <span>{r.unitCount} daire</span>
                    <span>ort. ₺{r.avgRent.toLocaleString("tr-TR")}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Madde #11 Fonksiyon 1: RECORD + CURSOR */}
            <div className="hardware-panel rounded-[18px] p-5 sm:p-6 lg:col-span-2">
              <span className="font-mono text-[10px] text-[#eb4f17] uppercase tracking-[0.12em]">
                Madde #11 · Fonksiyon 1 (RECORD + CURSOR)
              </span>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <span className="font-semibold text-sm">fn_calculate_overdue_summary</span>
                <input
                  className="h-9 w-20 rounded-[9px] border border-[#d4d1c8] px-2 font-mono text-xs tabular-nums"
                  onChange={(e) => setLateFeeRate(Number(e.target.value))}
                  type="number"
                  value={lateFeeRate}
                />
                <span className="font-mono text-xs text-[#68665f]">% gecikme faizi</span>
                <TactileButton
                  onClick={async () => {
                    const res = await rentdeskApi.fnOverdueSummary(lateFeeRate);
                    setOverdueRows(res.data);
                    pushNotices(res.notices);
                  }}
                  size="sm"
                  variant="accent"
                >
                  Cursor Çalıştır
                </TactileButton>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {overdueRows.map((r) => (
                  <div className="hardware-recess rounded-[12px] p-3.5" key={r.unitCode}>
                    <p className="font-semibold text-sm">{r.tenantName}</p>
                    <p className="font-mono text-[11px] text-[#68665f]">
                      {r.unitCode} · {r.overduePayments} gecikmiş
                    </p>
                    <p className="mt-2 font-mono font-semibold text-sm tabular-nums">
                      ₺{r.totalOwed.toLocaleString("tr-TR")}
                      <span className="ml-2 text-[#c43028] text-xs">
                        +₺{r.lateFee.toLocaleString("tr-TR")} faiz
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Madde #11 Fonksiyon 2: Bütçe Araması */}
            <div className="hardware-panel rounded-[18px] p-5 sm:p-6">
              <span className="font-mono text-[10px] text-[#eb4f17] uppercase tracking-[0.12em]">
                Madde #11 · Fonksiyon 2
              </span>
              <h3 className="mt-1 font-semibold text-sm">fn_search_apartments_by_budget</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                <select
                  className="h-9 rounded-[9px] border border-[#d4d1c8] px-2.5 text-xs"
                  onChange={(e) => setBudgetDistrict(e.target.value)}
                  value={budgetDistrict}
                >
                  {districts.map((d) => (
                    <option key={d} value={d}>
                      {d === "ALL" ? "Tümü" : d}
                    </option>
                  ))}
                </select>
                <input
                  className="h-9 w-28 rounded-[9px] border border-[#d4d1c8] px-2.5 font-mono text-xs tabular-nums"
                  onChange={(e) => setBudgetMax(Number(e.target.value))}
                  type="number"
                  value={budgetMax}
                />
                <TactileButton
                  onClick={async () => {
                    const res = await rentdeskApi.fnBudgetSearch(budgetMax, budgetDistrict);
                    setBudgetRows(res.data);
                  }}
                  size="sm"
                  variant="dark"
                >
                  Sorgula
                </TactileButton>
              </div>
              <div className="mt-3 space-y-1.5">
                {budgetRows.map((u) => (
                  <div
                    className="flex justify-between rounded-[9px] bg-[#f8f7f3] px-3 py-2 text-xs"
                    key={u.apartmentId}
                  >
                    <span>
                      <strong>{u.unitCode}</strong> · {u.district}
                    </span>
                    <span className="font-mono tabular-nums">
                      ₺{u.monthlyRent.toLocaleString("tr-TR")}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Madde #11 Fonksiyon 3: Kiracı Güven Skoru */}
            <div className="hardware-panel rounded-[18px] p-5 sm:p-6">
              <span className="font-mono text-[10px] text-[#eb4f17] uppercase tracking-[0.12em]">
                Madde #11 · Fonksiyon 3
              </span>
              <h3 className="mt-1 font-semibold text-sm">fn_tenant_payment_score</h3>
              <div className="mt-3 flex gap-2">
                <select
                  className="h-9 flex-1 rounded-[9px] border border-[#d4d1c8] px-2.5 text-xs"
                  onChange={(e) => setScoreTenantId(Number(e.target.value))}
                  value={scoreTenantId}
                >
                  {tenants.map((t) => (
                    <option key={t.tenantId} value={t.tenantId}>
                      {t.fullName}
                    </option>
                  ))}
                </select>
                <TactileButton
                  onClick={async () => {
                    const res = await rentdeskApi.fnTenantPaymentScore(scoreTenantId);
                    setScoreResult(res.data);
                  }}
                  size="sm"
                  variant="dark"
                >
                  Hesapla
                </TactileButton>
              </div>
              {scoreResult ? (
                <div className="hardware-recess mt-4 flex items-center justify-between rounded-[12px] p-4">
                  <div>
                    <p className="font-semibold text-sm">{scoreResult.tenantName}</p>
                    <p className="font-mono text-[11px] text-[#68665f]">
                      {scoreResult.paidCount} ödendi · {scoreResult.overdueCount} gecikmiş
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-semibold text-2xl tabular-nums">
                      {scoreResult.score}
                    </p>
                    <p className="font-mono text-[10px] text-[#eb4f17] uppercase">
                      {TIER_LABELS[scoreResult.tier]}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>
          </section>
        ) : null}
      </main>

      {/* Mobil Alt Donanım Navigasyon Çubuğu */}
      <nav className="fixed right-0 bottom-0 left-0 z-30 border-[#d4d1c8] border-t bg-[#f3f2ee]/94 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1.5">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                className={cn(
                  "flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-[12px] border text-[10px] font-medium transition-all",
                  active
                    ? "border-[#cfccc2] bg-white text-[#181816] shadow-sm"
                    : "border-transparent text-[#68665f]",
                )}
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                type="button"
              >
                <Icon
                  className={active ? "text-[#eb4f17]" : undefined}
                  size={18}
                  weight={active ? "fill" : "regular"}
                />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}