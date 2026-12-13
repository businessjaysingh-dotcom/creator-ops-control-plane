"use client";

import styles from "./ui.module.css";

export default function Tabs({ id, label, items, active, onChange }: {
  id: string;
  label: string;
  items: string[];
  active: number;
  onChange: (index: number) => void;
}) {
  return (
    <div role="tablist" aria-label={label} className={styles.tabs}>
      {items.map((item, index) => (
        <button key={item} type="button" role="tab" id={`${id}-tab-${index}`}
          aria-controls={`${id}-panel-${index}`} aria-selected={index === active}
          tabIndex={index === active ? 0 : -1}
          onClick={() => onChange(index)}
          onKeyDown={(event) => {
            const next = new Map([
              ["ArrowRight", (index + 1) % items.length],
              ["ArrowLeft", (index + items.length - 1) % items.length],
              ["Home", 0], ["End", items.length - 1],
            ]).get(event.key);
            if (next === undefined) return;
            event.preventDefault();
            onChange(next);
            document.getElementById(`${id}-tab-${next}`)?.focus();
          }}>
          {item}
        </button>
      ))}
    </div>
  );
}
