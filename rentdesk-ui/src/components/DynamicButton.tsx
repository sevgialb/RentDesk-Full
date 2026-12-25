import {
  AnimatePresence,
  type HTMLMotionProps,
  motion,
  useReducedMotion,
} from "motion/react";
import {
  forwardRef,
  type Key,
  type ReactNode,
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/helpers/classname-helper";

type DynamicButtonVariant = "primary" | "secondary";
const uiEaseOut = [0.23, 1, 0.32, 1] as const;

export type DynamicButtonProps = Omit<
  HTMLMotionProps<"button">,
  "animate" | "children" | "initial" | "ref" | "transition"
> & {
  children: string;
  icon?: ReactNode;
  stateKey?: Key;
  variant?: DynamicButtonVariant;
  width?: "content" | "full";
};

const variantClasses: Record<DynamicButtonVariant, string> = {
  primary:
    "border-[#151513] bg-[#181816] text-white shadow-[inset_0_1px_0_rgb(255_255_255/18%),0_1px_0_#0d0d0c] hover:bg-[#2a2a26]",
  secondary:
    "border-[#d5d2c9] bg-white text-[#181816] shadow-[inset_0_1px_0_#fff,0_1px_2px_rgb(24_24_22/6%)] hover:border-[#b9b5aa] hover:bg-[#faf9f6]",
};

export const DynamicButton = forwardRef<HTMLButtonElement, DynamicButtonProps>(
  function DynamicButton(
    {
      children,
      className,
      icon,
      stateKey,
      type = "button",
      variant = "primary",
      width = "content",
      ...props
    },
    forwardedRef,
  ) {
    const shouldReduceMotion = useReducedMotion();
    const buttonRef = useRef<HTMLButtonElement>(null);
    const measureRef = useRef<HTMLSpanElement>(null);
    const [measuredWidth, setMeasuredWidth] = useState<number | null>(null);
    const iconKey = stateKey ?? children;
    const shouldMeasureWidth = width === "content";

    const widthTransition = shouldReduceMotion
      ? { duration: 0 }
      : { bounce: 0, duration: 0.24, type: "spring" as const };
    const contentTransition = {
      duration: shouldReduceMotion ? 0.14 : 0.18,
      ease: uiEaseOut,
    };
    const visible = { opacity: 1, transform: "translateY(0px)" };
    const initial = shouldReduceMotion
      ? { opacity: 0, transform: "translateY(0px)" }
      : { opacity: 0, transform: "translateY(7px)" };
    const exit = shouldReduceMotion
      ? { opacity: 0, transform: "translateY(0px)" }
      : { opacity: 0, transform: "translateY(-7px)" };

    useImperativeHandle(
      forwardedRef,
      () => buttonRef.current as HTMLButtonElement,
    );

    const syncWidth = useCallback(() => {
      const button = buttonRef.current;
      const measure = measureRef.current;
      if (!button || !measure || !shouldMeasureWidth) {
        return;
      }

      const styles = window.getComputedStyle(button);
      const pad =
        Number.parseFloat(styles.paddingLeft) +
        Number.parseFloat(styles.paddingRight) +
        Number.parseFloat(styles.borderLeftWidth) +
        Number.parseFloat(styles.borderRightWidth);
      const nextWidth = Math.ceil(measure.scrollWidth + pad);

      setMeasuredWidth((curr) => (curr === nextWidth ? curr : nextWidth));
    }, [shouldMeasureWidth]);

    useLayoutEffect(() => {
      const measure = measureRef.current;
      if (!measure || !shouldMeasureWidth) {
        return;
      }

      const observer = new ResizeObserver(syncWidth);
      observer.observe(measure);
      window.addEventListener("resize", syncWidth);
      return () => {
        observer.disconnect();
        window.removeEventListener("resize", syncWidth);
      };
    }, [shouldMeasureWidth, syncWidth]);

    return (
      <motion.button
        {...props}
        animate={
          shouldMeasureWidth ? { width: measuredWidth ?? "auto" } : undefined
        }
        className={cn(
          "relative inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 overflow-hidden whitespace-nowrap rounded-[10px] border px-3 font-medium text-xs transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45",
          width === "full" && "w-full",
          variantClasses[variant],
          className,
        )}
        initial={false}
        ref={buttonRef}
        transition={shouldMeasureWidth ? { width: widthTransition } : undefined}
        type={type}
      >
        <span className="relative inline-flex items-center gap-1.5">
          {icon ? (
            <span className="relative inline-grid size-[14px] shrink-0 overflow-hidden">
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span
                  animate={visible}
                  className="col-start-1 row-start-1 flex size-[14px] items-center justify-center"
                  exit={exit}
                  initial={initial}
                  key={iconKey}
                  transition={contentTransition}
                >
                  {icon}
                </motion.span>
              </AnimatePresence>
            </span>
          ) : null}

          <span className="relative inline-grid overflow-hidden">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                animate={visible}
                className="col-start-1 row-start-1 block"
                exit={exit}
                initial={initial}
                key={children}
                transition={contentTransition}
              >
                {children}
              </motion.span>
            </AnimatePresence>
          </span>
        </span>

        <span
          aria-hidden="true"
          className="pointer-events-none absolute inline-flex items-center gap-1.5 opacity-0"
          ref={measureRef}
        >
          {icon ? (
            <span className="flex size-[14px] shrink-0 items-center justify-center">
              {icon}
            </span>
          ) : null}
          <span>{children}</span>
        </span>
      </motion.button>
    );
  },
);