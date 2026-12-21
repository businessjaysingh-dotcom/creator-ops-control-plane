import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "./cn";

const badge = cva("inline-flex items-center gap-1 tabular-nums", {
  variants: {
    variant: {
      ok: "cr-pill-ok",
      held: "cr-pill-held",
      danger: "cr-pill-danger",
      neutral: "cr-pill-neutral",
    },
  },
  defaultVariants: { variant: "neutral" },
});

export function Badge({ variant, className, ...props }: ComponentProps<"span"> & VariantProps<typeof badge>) {
  return <span className={cn(badge({ variant }), className)} {...props} />;
}

export { Badge as StatusPill };
