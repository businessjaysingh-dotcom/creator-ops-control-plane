import type { ReactNode, Ref } from "react";
import s from "./DeviceFrame.module.css";

type DeviceProps = {
  size: "full" | "mini";
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
};

export default function DeviceFrame({ children, size, ref }: DeviceProps) {
  if (size === "mini") {
    return (
      <div className={s.bezel} data-device={size} ref={ref}>
        {children}
        <i aria-hidden className={s.island} />
      </div>
    );
  }

  return (
    <div className={s.bezel} data-device={size} ref={ref}>
      {children}
      <div aria-hidden="true" className={s.statusBar}>
        <span>9:41</span>
        <i />
        <svg width="44" height="12" viewBox="0 0 44 12" fill="currentColor">
          <path d="M0 10V8h2v2zm3 0V6h2v4zm3 0V4h2v6zm3 0V2h2v8z" />
          <path d="M14 4q5.5-5 11 0m-9 2q3.5-3 7 0m-5 2q1.5-1.3 3 0" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="19.5" cy="9.5" r=".9" />
          <rect x="28.5" y="2" width="13" height="8" rx="2" fill="none" stroke="currentColor" />
          <rect x="30" y="3.5" width="10" height="5" rx="1" />
          <rect x="42.5" y="4.5" width="1.5" height="3" rx=".7" />
        </svg>
      </div>
      <i aria-hidden="true" className={s.home} />
    </div>
  );
}
