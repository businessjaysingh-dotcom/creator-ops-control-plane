"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import IntegrationMark from "@/components/IntegrationMark";
import type { ConnectionSummary } from "@/lib/org-connections";
import { changeConnection } from "../connection-actions";

const services = {
  slack: ["Slack", "Share reviews and Friday payouts."],
  discord: ["Discord", "Send approvals and fix requests."],
  airtable: ["Airtable", "Sync each reviewed clip to a record."],
} as const;

export default function ConnectionCard({ summary, available }: {
  summary: ConnectionSummary;
  available: boolean;
}) {
  // Use the acknowledged write immediately, even while a previous render is streaming.
  const [saved, setSaved] = useState<ConnectionSummary | null>(null);
  const current = saved && Date.parse(saved.updatedAt!) > (summary.updatedAt ? Date.parse(summary.updatedAt) : 0)
    ? saved : summary;
  const { provider, connected, maskedHint } = current;
  const [label, description] = services[provider];
  const [mode, setMode] = useState<"save" | "disconnect" | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const router = useRouter();
  const table = provider === "airtable";
  const quiet = "cr-press text-[var(--text-2)] pointer-fine:hover:text-[var(--text)] disabled:cursor-not-allowed disabled:text-[var(--text-muted)]";

  async function test() {
    setBusy(true);
    setNotice("Testing connection…");
    try {
      const response = await fetch("/api/webhooks/simulate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, action: "simulate" }),
      });
      const result = await response.json();
      setNotice(result.ok ? (table ? "Test record created." : "Test message sent.") :
        result.error ?? "Delivery failed. Check the log below.");
      router.refresh();
    } catch {
      setNotice("Could not confirm delivery. Check the log before retrying.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label={label} className="flex min-w-0 flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 text-sm">
      <div className="flex items-center gap-2">
        <IntegrationMark name={provider} />
        <h2 className="text-[15px] font-[510] text-[var(--text)]">{label}</h2>
        <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-[var(--text-2)]">
          <span aria-hidden className={"size-1.5 shrink-0 rounded-full " + (connected ? "bg-[var(--success)]" : "bg-[var(--text-muted)]")} />
          {connected ? "Connected" : current.enabled ? "Update required" : "Not connected"}
        </span>
      </div>
      <p className="mt-3 grow text-sm leading-[23.8px] text-[var(--text-muted)]">{description}</p>
      {connected && maskedHint && <p className="mt-2 text-xs text-[var(--text-muted)]">
        {table ? "Token" : "Webhook"} <span className="ml-1 tracking-wide text-[var(--text-2)]">{maskedHint}</span>
      </p>}
      {mode ? (
        <form className="mt-3 space-y-3" onSubmit={async event => {
          event.preventDefault();
          setBusy(true);
          const form = new FormData(event.currentTarget);
          form.set("provider", provider);
          form.set("intent", mode);
          try {
            const result = await changeConnection(form);
            if (!result.summary) return setNotice(result.error);
            setSaved(result.summary);
            setNotice(mode === "save" ? "Connection saved." : "Disconnected.");
            setMode(null);
          } catch {
            setNotice("Could not confirm the change. Refresh and try again.");
          } finally {
            setBusy(false);
          }
        }}>
          {mode === "disconnect" ? (
            <p>Disconnect {label}? Future deliveries will stop. Your existing log will stay here.</p>
          ) : table ? (
            <>
              <label className="block">Personal access token
                <input className="cr-input mt-1 w-full" name="token" type="password" required autoComplete="off" />
              </label>
              <label className="block">Base ID
                <input className="cr-input mt-1 w-full" name="baseId" required placeholder="app…" />
              </label>
              <label className="block">Table ID
                <input className="cr-input mt-1 w-full" name="tableId" required placeholder="tbl…" />
              </label>
            </>
          ) : (
            <label className="block">{label} webhook URL
              <input className="cr-input mt-1 w-full" name="webhook" type="password" required autoComplete="off" />
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <button disabled={busy} className="cr-btn">{mode === "save" ? "Save connection" : "Confirm disconnect"}</button>
            <button type="button" disabled={busy} className="min-w-11" onClick={() => { setMode(null); setNotice(""); }}>Cancel</button>
          </div>
        </form>
      ) : (
        <div className="connection-actions mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-medium">
          {connected && (
            <button className="cr-btn-secondary px-3" disabled={busy} onClick={test}
              aria-label={table ? "Test Airtable by creating a record" : "Test " + label + " by sending a message"}>
              Test
            </button>
          )}
          <button className={connected ? quiet : "cr-btn-secondary"} disabled={!available || busy}
            aria-label={(connected ? "Update " : "Connect ") + label}
            onClick={() => { setMode("save"); setNotice(""); }}>
            {connected ? "Update" : "Connect"}
          </button>
          {connected && <button className={quiet} aria-label={"Disconnect " + label} disabled={!available || busy}
            onClick={() => { setMode("disconnect"); setNotice(""); }}>Disconnect</button>}
        </div>
      )}
      <p className="mt-2 text-xs empty:mt-0" role="status">{notice}</p>
    </section>
  );
}
