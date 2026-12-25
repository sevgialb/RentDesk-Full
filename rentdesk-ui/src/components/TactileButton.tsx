import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/helpers/classname-helper";

type TactileButtonProps = ComponentPropsWithoutRef<"button"> & {
  size?: "sm" | "md" | "lg";
  variant?: "accent" | "dark" | "surface";
};

const sizeMap = {
  sm: "h-9 px-3.5 text-xs rounded-[10px]",
  md: "h-11 px-4.5 text-sm rounded-[12px]",
  lg: "h-12 px-5 text-sm rounded-[13px]",
};

const variantMap = {
  accent:
    "border-[#bf3e10] bg-gradient-to-b from-[#ff662c] to-[#eb4f17] text-white shadow-[inset_0_1px_0_rgb(255_255_255/35%),0_2px_0_#a7360e,0_6px_12px_rgb(235_79_23/22%)] active:shadow-[inset_0_2px_4px_rgb(0_0_0/22%),0_0_0_#a7360e]",
  dark:
    "border-[#121210] bg-gradient-to-b from-[#2f2f2b] to-[#1a1a18] text-[#f5f4f0] shadow-[inset_0_1px_0_rgb(255_255_255/18%),0_2px_0_#0e0e0d,0_5px_10px_rgb(24_24_22/18%)] active:shadow-[inset_0_2px_5px_rgb(0_0_0/40%),0_0_0_#0e0e0d]",
  surface:
    "border-[#cbc8be] bg-gradient-to-b from-white to-[#f1efe9] text-[#181816] shadow-[inset_0_1px_0_#fff,0_2px_0_#c9c6bc,0_4px_10px_rgb(24_24_22/6%)] active:shadow-[inset_0_2px_4px_rgb(24_24_22/10%),0_0_0_#c9c6bc]",
};

export function TactileButton({
  children,
  className,
  size = "md",
  type = "button",
  variant = "surface",
  ...props
}: TactileButtonProps) {
  return (
    <button
      {...props}
      className={cn(
        "inline-flex cursor-pointer select-none items-center justify-center gap-2 border font-medium tracking-[-0.01em] transition-[transform,box-shadow,filter] duration-100 ease-out hover:brightness-[1.02] active:translate-y-[2px] disabled:pointer-events-none disabled:opacity-45",
        sizeMap[size],
        variantMap[variant],
        className,
      )}
      type={type}
    >
      {children}
    </button>
  );
}