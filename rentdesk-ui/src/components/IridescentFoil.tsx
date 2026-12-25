import {
  type ComponentPropsWithoutRef,
  type CSSProperties,
  useEffect,
  useRef,
} from "react";
import { cn } from "@/helpers/classname-helper";
import styles from "./IridescentFoil.module.css";

type ScrollProgressMode = "element" | "document";

type FoilProp =
  | "--foil-shift"
  | "--foil-y-shift"
  | "--glare-x"
  | "--glare-y"
  | "--pointer-x"
  | "--pointer-y"
  | "--shine-angle"
  | "--shine-opacity";

type IridescentFoilStyle = CSSProperties & Record<FoilProp, string>;

type IridescentFoilProps = ComponentPropsWithoutRef<"div"> & {
  scrollProgressMode?: ScrollProgressMode;
};

const initialStyle: IridescentFoilStyle = {
  "--foil-shift": "0%",
  "--foil-y-shift": "0%",
  "--glare-x": "50%",
  "--glare-y": "50%",
  "--pointer-x": "50%",
  "--pointer-y": "50%",
  "--shine-angle": "135deg",
  "--shine-opacity": "0.52",
};

const clamp = (v: number, min: number, max: number) =>
  Math.min(Math.max(v, min), max);
const pct = (v: number) => `${Number((v * 100).toFixed(3))}%`;

export function IridescentFoil({
  children,
  className,
  scrollProgressMode = "element",
  style,
  ...props
}: IridescentFoilProps) {
  const foilRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<number | null>(null);
  const pointerRef = useRef({ x: 0.5, y: 0.5 });

  useEffect(() => {
    const foil = foilRef.current;
    if (!foil) {
      return;
    }

    const applyEffect = () => {
      const { x, y } = pointerRef.current;
      const rect = foil.getBoundingClientRect();
      const scrollProgress =
        scrollProgressMode === "document"
          ? (() => {
              const el = document.scrollingElement ?? document.documentElement;
              const max = el.scrollHeight - window.innerHeight;
              return max > 0 ? clamp(el.scrollTop / max, 0, 1) : 0;
            })()
          : (() => {
              const range = window.innerHeight + rect.height;
              return range > 0
                ? clamp((window.innerHeight - rect.top) / range, 0, 1)
                : 0;
            })();

      const s = foil.style;
      s.setProperty("--foil-shift", pct(scrollProgress * 0.72 + (x - 0.5) * 0.28));
      s.setProperty("--foil-y-shift", pct(scrollProgress * 0.25 + (y - 0.5) * 0.15));
      s.setProperty("--glare-x", pct(x));
      s.setProperty("--glare-y", pct(y));
      s.setProperty("--pointer-x", pct(x));
      s.setProperty("--pointer-y", pct(y));
      s.setProperty(
        "--shine-angle",
        `${Number((105 + scrollProgress * 70 + (x - 0.5) * 32).toFixed(2))}deg`,
      );
      s.setProperty(
        "--shine-opacity",
        `${Number((0.46 + Math.abs(x - 0.5) * 0.28 + scrollProgress * 0.1).toFixed(3))}`,
      );
      frameRef.current = null;
    };

    const schedule = () => {
      if (frameRef.current === null) {
        frameRef.current = window.requestAnimationFrame(applyEffect);
      }
    };

    const onMove = (e: PointerEvent) => {
      const r = foil.getBoundingClientRect();
      pointerRef.current = {
        x: r.width > 0 ? clamp((e.clientX - r.left) / r.width, 0.08, 0.92) : 0.5,
        y: r.height > 0 ? clamp((e.clientY - r.top) / r.height, 0.08, 0.92) : 0.5,
      };
      schedule();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    schedule();

    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
      }
    };
  }, [scrollProgressMode]);

  return (
    <div
      {...props}
      className={cn(styles.surface, className)}
      ref={foilRef}
      style={{ ...initialStyle, ...style }}
    >
      <span aria-hidden="true" className={styles.foil} />
      <span aria-hidden="true" className={styles.film} />
      <span aria-hidden="true" className={styles.pearl} />
      <div className={styles.content}>{children}</div>
      <span aria-hidden="true" className={styles.shine} />
      <span aria-hidden="true" className={styles.glare} />
    </div>
  );
}