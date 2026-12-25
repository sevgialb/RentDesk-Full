import { type ReactNode, useEffect, useRef } from "react";
import { cn } from "@/helpers/classname-helper";

type ScrollFadeListProps<TItem> = {
  getKey: (item: TItem) => string;
  items: readonly TItem[];
  renderItem: (item: TItem) => ReactNode;
  className?: string;
  emptyState?: ReactNode;
  maxFadeHeight?: number;
  scrollClassName?: string;
};

export function ScrollFadeList<TItem>({
  className,
  emptyState,
  getKey,
  items,
  maxFadeHeight = 48,
  renderItem,
  scrollClassName = "max-h-96 overflow-y-auto overscroll-contain [scrollbar-gutter:stable]",
}: ScrollFadeListProps<TItem>) {
  const frameRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const frameEl = frameRef.current;
    const scrollEl = scrollRef.current;
    let raf = 0;

    if (!frameEl || !scrollEl) {
      return;
    }

    const updateFades = () => {
      const maxTop = Math.max(0, scrollEl.scrollHeight - scrollEl.clientHeight);
      frameEl.style.setProperty(
        "--top-fade-height",
        `${Math.min(maxFadeHeight, Math.max(0, scrollEl.scrollTop))}px`,
      );
      frameEl.style.setProperty(
        "--bottom-fade-height",
        `${Math.min(maxFadeHeight, Math.max(0, maxTop - scrollEl.scrollTop))}px`,
      );
    };

    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(updateFades);
    };

    updateFades();
    scrollEl.addEventListener("scroll", schedule, { passive: true });
    const observer = new ResizeObserver(schedule);
    observer.observe(scrollEl);
    if (scrollEl.firstElementChild) {
      observer.observe(scrollEl.firstElementChild);
    }

    return () => {
      cancelAnimationFrame(raf);
      scrollEl.removeEventListener("scroll", schedule);
      observer.disconnect();
    };
  }, [items.length, maxFadeHeight]);

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[14px] border border-[#dddbd3] bg-white [--bottom-fade-height:0px] [--scroll-fade-list-bg:#ffffff] [--scrollbar-gutter-width:8px] [--top-fade-height:0px]",
        "before:pointer-events-none before:absolute before:top-0 before:right-[var(--scrollbar-gutter-width)] before:left-0 before:z-10 before:h-[var(--top-fade-height)] before:bg-linear-to-b before:from-[var(--scroll-fade-list-bg)] before:to-transparent before:content-['']",
        "after:pointer-events-none after:absolute after:right-[var(--scrollbar-gutter-width)] after:bottom-0 after:left-0 after:z-10 after:h-[var(--bottom-fade-height)] after:bg-linear-to-b after:from-transparent after:to-[var(--scroll-fade-list-bg)] after:content-['']",
        className,
      )}
      ref={frameRef}
    >
      <div className={scrollClassName} ref={scrollRef}>
        {items.length === 0 ? (
          <div className="p-8 text-center text-[#68665f] text-sm">
            {emptyState ?? "Kayıt bulunamadı."}
          </div>
        ) : (
          <ul className="divide-y divide-[#efede7] p-1.5">
            {items.map((item) => (
              <li className="rounded-[10px] px-2 py-2" key={getKey(item)}>
                {renderItem(item)}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}