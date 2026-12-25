import { useEffect, useRef, useState } from "react";

export type LogoTraceLoaderProps = {
  loading?: boolean;
  isComplete?: boolean;
  size?: number;
  strokeWidth?: number;
  loopDurationSeconds?: number;
  fillFadeSeconds?: number;
  className?: string;
  ariaLabel?: string;
  onDone?: () => void;
};

type LoaderPhase = "loop" | "closingOutline" | "fadingFill" | "done";

// RentDesk geometric architectural monogram (Dieter Rams-style house + keyhole window)
const LOGO_VIEW_BOX = "0 0 64 64";

const TRACE_PATH = "M 14 53 V 27 L 32 11 L 50 27 V 53 Z";

const FILL_PATHS = [
  "M 14 53 V 27 L 32 11 L 50 27 V 53 Z M 32 26 A 5 5 0 1 0 32 36 A 5 5 0 1 0 32 26 Z M 27 42 H 37 V 53 H 27 Z",
] as const;

export function LogoTraceLoader({
  ariaLabel = "Loading RentDesk",
  className,
  fillFadeSeconds = 0.28,
  isComplete = false,
  loading = true,
  loopDurationSeconds = 1.25,
  onDone,
  size = 44,
  strokeWidth = 3,
}: LogoTraceLoaderProps) {
  const [phase, setPhase] = useState<LoaderPhase>("loop");
  const calledDoneRef = useRef(false);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  const finishOnce = () => {
    if (!calledDoneRef.current) {
      calledDoneRef.current = true;
      onDoneRef.current?.();
    }
  };

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced && (isComplete || !loading)) {
      const t = window.setTimeout(() => {
        setPhase("done");
        finishOnce();
      }, 0);
      return () => window.clearTimeout(t);
    }

    if (!isComplete && loading) {
      return;
    }

    const t1 = window.setTimeout(() => setPhase("closingOutline"), 0);
    const t2 = window.setTimeout(() => setPhase("fadingFill"), 240);
    const t3 = window.setTimeout(
      () => {
        setPhase("done");
        finishOnce();
      },
      240 + Math.round(fillFadeSeconds * 1000) + 60,
    );

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [fillFadeSeconds, isComplete, loading]);

  return (
    <svg
      aria-label={ariaLabel}
      className={className}
      height={size}
      role="status"
      style={{ flexShrink: 0 }}
      viewBox={LOGO_VIEW_BOX}
      width={size}
    >
      <g opacity="0.18">
        <path
          d={TRACE_PATH}
          fill="none"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth={Math.max(1, strokeWidth / 2)}
        />
      </g>

      {phase === "loop" ? (
        <path
          d={TRACE_PATH}
          fill="none"
          pathLength={1}
          stroke="currentColor"
          strokeDasharray="0.18 0.82"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
          style={{
            animation: `logo-trace-loader-loop ${loopDurationSeconds}s linear infinite`,
          }}
        />
      ) : null}

      {phase === "closingOutline" ? (
        <path
          d={TRACE_PATH}
          fill="none"
          pathLength={1}
          stroke="currentColor"
          strokeDasharray="1 0"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
          style={{ transition: "stroke-dashoffset 220ms ease-out" }}
        />
      ) : null}

      {phase === "fadingFill" || phase === "done"
        ? FILL_PATHS.map((d) => (
            <path
              d={d}
              fill="currentColor"
              fillRule="evenodd"
              key={d}
              style={{
                opacity: phase === "done" ? 1 : 0.92,
                transition: `opacity ${fillFadeSeconds}s ease-out`,
              }}
            />
          ))
        : null}
    </svg>
  );
}