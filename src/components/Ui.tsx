import type { ReactNode } from "react";
import styles from "./ui.module.css";

export function buttonStyle(variant: "primary" | "secondary" = "primary") {
  return [styles.button, styles[variant]].join(" ");
}

export function Status({ tone, children }: {
  tone: "success" | "warning" | "neutral";
  children: ReactNode;
}) {
  return <span className={`${styles.pill} ${tone === "neutral" ? "" : styles[tone]}`}>{children}</span>;
}
