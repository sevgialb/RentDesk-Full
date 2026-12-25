import { IridescentFoil } from "@/components/IridescentFoil";
import { Stamp } from "@/components/Stamp";
import type { Apartment, Lease } from "@/types/rentdesk";

const STATUS_LABELS: Record<Apartment["status"], string> = {
  AVAILABLE: "Müsait",
  OCCUPIED: "Dolu",
  MAINTENANCE: "Bakımda",
};

export function KeycardObject({
  apartment,
  activeLease,
  tenantName,
}: {
  apartment: Apartment;
  activeLease?: Lease | null;
  tenantName?: string | null;
}) {
  const statusColor =
    apartment.status === "OCCUPIED"
      ? "#24844f"
      : apartment.status === "MAINTENANCE"
        ? "#c07410"
        : "#eb4f17";

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-stretch">
      <IridescentFoil className="flex-1 p-5 sm:p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono text-[10px] text-[#68665f] uppercase tracking-[0.14em]">
              Daire Kartı · {apartment.buildingName}
            </p>
            <h3 className="mt-1 font-semibold text-xl tracking-[-0.03em]">
              {apartment.unitCode}
            </h3>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white/70 px-2.5 py-1 font-mono text-[10px] font-medium uppercase">
            <span
              className="size-2 rounded-full"
              style={{
                backgroundColor: statusColor,
                boxShadow: `0 0 0 3px ${statusColor}25`,
              }}
            />
            {STATUS_LABELS[apartment.status]}
          </span>
        </div>

        <div className="my-5 flex items-center gap-4">
          <svg
            aria-hidden="true"
            className="h-9 w-12 shrink-0 rounded-[6px] border border-[#b09a63] shadow-[inset_0_1px_0_rgb(255_255_255/65%)]"
            viewBox="0 0 48 36"
          >
            <defs>
              <linearGradient id="chipGold" x1="0" x2="1" y1="0" y2="1">
                <stop offset="0%" stopColor="#efe0b0" />
                <stop offset="50%" stopColor="#cfb36f" />
                <stop offset="100%" stopColor="#e8d69e" />
              </linearGradient>
            </defs>
            <rect fill="url(#chipGold)" height="36" width="48" />
            <path
              d="M0 12H16M0 24H16M32 12H48M32 24H48M16 0V36M32 0V36M16 18H32"
              fill="none"
              stroke="#8c753f"
              strokeOpacity="0.65"
              strokeWidth="1.2"
            />
          </svg>
          <div>
            <p className="font-mono text-[#68665f] text-[10px] uppercase tracking-[0.12em]">
              {apartment.district}
            </p>
            <p className="mt-0.5 font-mono font-semibold text-2xl tabular-nums tracking-[-0.03em]">
              ₺{apartment.monthlyRent.toLocaleString("tr-TR")}
              <span className="ml-1 font-normal text-xs text-[#68665f]">/ay</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-black/8 border-t pt-3 font-mono text-[11px] text-[#55534d]">
          <span>{apartment.rooms} oda</span>
          <span>{apartment.floor}. kat</span>
          <span>{apartment.areaSqm} m²</span>
          <span className="truncate">
            {tenantName ? `Kiracı: ${tenantName}` : "Kiracı: Atanmamış"}
          </span>
        </div>
      </IridescentFoil>

      {activeLease ? (
        <Stamp
          aria-label={`Sözleşme mührü ${activeLease.leaseCode}`}
          className="mx-auto w-44 shrink-0 sm:mx-0"
          horizontalPerforations={10}
          paper="#faf8f2"
          verticalPerforations={12}
        >
          <div className="flex h-full flex-col justify-between border border-dashed border-[#c9c4b8] p-2.5 text-center">
            <p className="font-mono text-[9px] text-[#68665f] uppercase tracking-[0.14em]">
              Kayıtlı Sözleşme
            </p>
            <div className="my-2">
              <p className="font-mono font-semibold text-[#eb4f17] text-[11px]">
                {activeLease.leaseCode}
              </p>
              <p className="mt-1 font-mono text-[10px] text-[#181816] tabular-nums">
                {activeLease.startDate}
              </p>
              <p className="font-mono text-[10px] text-[#68665f]">→</p>
              <p className="font-mono text-[10px] text-[#181816] tabular-nums">
                {activeLease.endDate}
              </p>
            </div>
            <p className="font-mono text-[9px] text-[#24844f] uppercase tracking-[0.12em]">
              ● Aktif Mühür
            </p>
          </div>
        </Stamp>
      ) : null}
    </div>
  );
}