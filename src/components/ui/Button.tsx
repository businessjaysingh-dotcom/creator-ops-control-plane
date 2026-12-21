import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "./cn";

const button = cva("text-sm", {
  variants: {
    variant: {
      primary: "cr-btn",
      secondary: "cr-btn-secondary",
      quiet: "cr-press inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 font-medium text-[var(--text-2)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] disabled:cursor-not-allowed",
    },
  },
  defaultVariants: { variant: "primary" },
});

type Props = ComponentProps<"button"> & VariantProps<typeof button>;

export function Button({ variant, className, type = "button", ...props }: Props) {
  return <button type={type} className={cn(button({ variant }), className)} {...props} />;
}
