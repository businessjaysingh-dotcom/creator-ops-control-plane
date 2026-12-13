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
      <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#B45309]">
        <span>
          To finish disconnecting, remove{" "}
          <code className="rounded bg-[#FFFBEB] px-1.5 py-0.5 font-mono text-[11px]">
            {envVarNames}
          </code>{" "}
          in Vercel and redeploy.
        </span>
        <button
          type="button"
          onClick={() => setConfirmed(false)}
          className="font-semibold text-[#1D4ED8] hover:underline"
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
        className="text-[12px] font-medium text-[#475569] hover:text-[#B91C1C] hover:underline"
      >
        Disconnect
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`disconnect-${providerName}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="modal-enter w-full max-w-[440px] rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-semibold text-[#B91C1C]">
              <AlertIcon className="h-3.5 w-3.5" />
              <span>Confirm integration disconnect</span>
            </div>

            <h2
              id={`disconnect-${providerName}`}
              className="mt-3 text-[18px] font-bold tracking-[-0.02em] text-[#0F172A]"
            >
              Disconnect {providerName}?
            </h2>

            <p className="mt-2 text-[13px] leading-[1.55] text-[#334155]">
              {consequence}
            </p>

            <div className="mt-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[12px] text-[#475569]">
              Because credentials are stored server-side for security, confirming shows the exact
              environment variable to remove in Vercel (<code className="font-mono text-[#0F172A]">{envVarNames}</code>).
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="press-btn rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-[13px] font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                Keep connected
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmed(true);
                  setOpen(false);
                }}
                className="press-btn rounded-lg bg-[#B91C1C] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#991B1B]"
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
