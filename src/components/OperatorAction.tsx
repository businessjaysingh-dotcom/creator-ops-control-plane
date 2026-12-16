"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { AlertIcon, CheckIcon } from "@/components/Icons";

export default function OperatorAction({
  endpoint,
  payload,
  children,
}: {
  endpoint: string;
  payload: Record<string, unknown>;
  children: ReactNode;
}) {
  const [notice, setNotice] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  return (
    <form
      className="flex flex-col gap-2.5"
      onSubmit={async (event) => {
        event.preventDefault();
        const fields = new FormData(
          event.currentTarget,
          (event.nativeEvent as SubmitEvent).submitter,
        );
        setBusy(true);
        setNotice(null);
        try {
          const result = await fetch("/api/" + endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...payload, ...Object.fromEntries(fields) }),
          });
          if (result.redirected) return location.assign("/login");
          const data = await result.json();
          if (!result.ok || data.error) {
            setNotice({
              tone: "error",
              text: data.error ?? "Unable to save changes.",
            });
          } else if (data.deliveryWarning) {
            setNotice({ tone: "error", text: data.deliveryWarning });
          } else if (
            !data.ok ||
            data.newWebhookLogs?.some(
              (log: { status: string }) => log.status === "failed",
            )
          ) {
            setNotice({
              tone: "error",
              text: "Delivery failed. Open Connections & Rules to inspect the HTTP error and retry.",
            });
          } else {
            setNotice({ tone: "ok", text: "Saved and synced." });
          }
          router.refresh();
        } catch {
          setNotice({
            tone: "error",
            text: "Could not confirm the result. Refresh before retrying.",
          });
        } finally {
          setBusy(false);
        }
      }}
    >
      <fieldset
        className="flex w-full flex-wrap items-center gap-2.5 border-0 p-0"
        disabled={busy}
      >
        {children}
      </fieldset>
      {(busy || notice) && (
        <div
          role={notice?.tone === "error" ? "alert" : "status"}
          className={`inline-flex items-center gap-1.5 text-[12px] font-medium ${
            busy
              ? "text-[var(--text-2)]"
              : notice?.tone === "error"
              ? "text-[var(--danger)]"
              : "text-[var(--text)]"
          }`}
        >
          {!busy && notice?.tone === "error" && (
            <AlertIcon className="h-3.5 w-3.5 shrink-0" />
          )}
          {!busy && notice?.tone === "ok" && (
            <CheckIcon className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>{busy ? "Saving…" : notice?.text}</span>
        </div>
      )}
    </form>
  );
}
