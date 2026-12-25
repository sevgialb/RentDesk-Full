
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/helpers/classname-helper";

const stampShadow =
  "drop-shadow(0 1px 1px rgb(15 15 15 / 12%)) drop-shadow(0 10px 18px rgb(15 15 15 / 8%))";

const stampBackground =
  "linear-gradient(145deg, rgb(255 255 255 / 42%), transparent 45%), var(--stamp-paper)";

type StampRootStyle = CSSProperties & {
  "--stamp-ink"?: string;
  "--stamp-padding"?: string;
  "--stamp-paper"?: string;
};

export type StampProps = {
  children: ReactNode;
  "aria-hidden"?: boolean;
  "aria-label"?: string;
  className?: string;
  contentClassName?: string;
  horizontalPerforations?: number;
  ink?: string;
  padding?: number | string;
  paper?: string;
  perforationDepth?: number;
  stampClassName?: string;
  style?: CSSProperties;
  verticalPerforations?: number;
};

function clamp(v: number, min: number, max: number) {
  return Math.min(Math.max(v, min), max);
}

function createStampClipPath(depth: number, hCount: number, vCount: number) {
  const d = clamp(depth, 0, 10);
  const h = clamp(Math.round(hCount), 4, 32);
  const v = clamp(Math.round(vCount), 4, 40);
  const hs = 100 / h;
  const vs = 100 / v;
  const pts: Array<[number, number]> = [[0, 0]];

  for (let i = 0; i < h; i++) {
    const s = i * hs;
    pts.push([s + hs * 0.25, 0], [s + hs * 0.5, d], [s + hs * 0.75, 0], [s + hs, 0]);
  }
  for (let i = 0; i < v; i++) {
    const s = i * vs;
    pts.push([100, s + vs * 0.25], [100 - d, s + vs * 0.5], [100, s + vs * 0.75], [100, s + vs]);
  }
  for (let i = 0; i < h; i++) {
    const s = 100 - i * hs;
    pts.push([s - hs * 0.25, 100], [s - hs * 0.5, 100 - d], [s - hs * 0.75, 100], [s - hs, 100]);
  }
  for (let i = 0; i < v; i++) {
    const s = 100 - i * vs;
    pts.push([0, s - vs * 0.25], [d, s - vs * 0.5], [0, s - vs * 0.75], [0, s - vs]);
  }

  return `polygon(${pts.map(([x, y]) => `${x.toFixed(3)}% ${y.toFixed(3)}%`).join(", ")})`;
}

export function Stamp({
  "aria-hidden": ariaHidden,
  "aria-label": ariaLabel,
  children,
  className,
  contentClassName,
  horizontalPerforations = 12,
  ink = "#181816",
  padding = 12,
  paper = "#fbfaf6",
  perforationDepth = 2.1,
  stampClassName,
  style,
  verticalPerforations = 14,
}: StampProps) {
  const clipPath = createStampClipPath(
    perforationDepth,
    horizontalPerforations,
    verticalPerforations,
  );
  const rootStyle: StampRootStyle = {
    "--stamp-ink": ink,
    "--stamp-padding": typeof padding === "number" ? `${padding}px` : padding,
    "--stamp-paper": paper,
    filter: stampShadow,
    ...style,
  };

  return (
    <div className={cn("relative w-full", className)} style={rootStyle}>
      <article
        aria-hidden={ariaHidden}
        aria-label={ariaHidden ? undefined : ariaLabel}
        className={cn(
          "relative size-full overflow-hidden p-[var(--stamp-padding)] text-[var(--stamp-ink)]",
          stampClassName,
        )}
        style={{ background: stampBackground, clipPath }}
      >
        <div className={cn("relative size-full min-h-0 min-w-0", contentClassName)}>
          {children}
        </div>
      </article>
    </div>
  );
}