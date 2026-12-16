"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import IntegrationMark from "@/components/IntegrationMark";
import type { ConnectionSummary } from "@/lib/org-connections";
import { changeConnection } from "../connection-actions";

function SlackMark() {
  return (
    <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
      {[0, 90, 180, 270].map(angle => (
        <g key={angle} transform={`rotate(${angle} 12 12)`}>
          <rect x="1" y="6.5" width="10.5" height="5" rx="2.5" />
          <path d="M11.5 5.5H9A2.5 2.5 0 1 1 11.5 3Z" />
        </g>
      ))}
    </svg>
  );
}

const services = {
  slack: ["Slack", "Post QA decisions and Friday payout summaries to a channel."],
  discord: ["Discord", "Share approvals and revision notes in your creator channel."],
  airtable: ["Airtable", "Create or update a record for each reviewed clip."],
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
    <section aria-label={label} className="cr-card flex min-w-0 flex-col p-4 text-sm">
      <div className="flex items-center gap-2">
        {provider === "slack" ? <SlackMark /> : <IntegrationMark name={provider} />}
        <h2 className="font-semibold">{label}</h2>
        <span className="ml-auto text-xs text-[var(--text-2)]">
          {connected ? "Connected" : current.enabled ? "Update required" : "Not connected"}
        </span>
      </div>
      <p className="mt-3 grow text-[13px] text-[var(--text-2)]">{description}</p>
      {connected && <p className="mt-2 font-mono text-xs">{table ? "Token" : "Webhook"} {maskedHint}</p>}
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
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
          {connected && (
            <button className="cr-btn-secondary w-full" disabled={busy} onClick={test}>
              {table ? "Create test record" : "Send test message"}
            </button>
          )}
          <button className={connected ? "font-medium" : "cr-btn w-full"} disabled={!available || busy}
            onClick={() => { setMode("save"); setNotice(""); }}>
            {connected ? "Update" : "Connect " + label}
          </button>
          {connected && <button className="text-[var(--text-2)]" disabled={!available || busy}
            onClick={() => { setMode("disconnect"); setNotice(""); }}>Disconnect</button>}
        </div>
      )}
      <p className="mt-2 text-xs empty:mt-0" role="status">{notice}</p>
    </section>
  );
}
