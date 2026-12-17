"use client";

import { useEffect, useState } from "react";
import { AlertIcon } from "@/components/Icons";

interface Props {
  providerName: string;
  envVarNames: string;
  consequence: string;
}

export default function ConnectionDisconnectButton({
  providerName,
  envVarNames,
  consequence,
}: Props) {
  const [open, setOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (confirmed) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--text-2)]">
        <span>
          To finish disconnecting, remove{" "}
          <code className="rounded bg-[var(--warning-soft)] px-1.5 py-0.5 font-mono text-[11px]">
            {envVarNames}
          </code>{" "}
          in Vercel and redeploy.
        </span>
        <button
          type="button"
          onClick={() => setConfirmed(false)}
          className="font-semibold text-[var(--text)] pointer-fine:hover:underline"
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-11 text-[12px] font-medium text-[var(--text-2)] pointer-fine:hover:text-[var(--danger)] pointer-fine:hover:underline"
      >
        Disconnect
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg)]/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`disconnect-${providerName}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="modal-enter max-h-[90dvh] w-full overflow-y-auto max-w-[440px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--danger-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--danger)]">
              <AlertIcon className="h-3.5 w-3.5" />
              <span>Confirm integration disconnect</span>
            </div>

            <h2
              id={`disconnect-${providerName}`}
              className="mt-3 text-[18px] font-bold tracking-[-0.02em] text-[var(--text)]"
            >
              Disconnect {providerName}?
            </h2>

            <p className="mt-2 text-[13px] leading-[1.55] text-[var(--text-2)]">
              {consequence}
            </p>

            <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3 text-[12px] text-[var(--text-2)]">
              Because credentials are stored server-side for security, confirming shows the exact
              environment variable to remove in Vercel (<code className="font-mono text-[var(--text)]">{envVarNames}</code>).
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="cr-btn-secondary text-sm"
              >
                Keep connected
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmed(true);
                  setOpen(false);
                }}
                className="cr-btn bg-[var(--danger)] text-sm pointer-fine:hover:brightness-110"
              >
                Yes, disconnect
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
