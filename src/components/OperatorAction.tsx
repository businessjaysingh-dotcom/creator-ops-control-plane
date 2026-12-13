"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

export default function OperatorAction({
  endpoint,
  payload,
  children,
}: {
  endpoint: string;
  payload: Record<string, unknown>;
  children: ReactNode;
}) {
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <form
      className="flex flex-wrap items-center gap-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const fields = new FormData(
          event.currentTarget,
          (event.nativeEvent as SubmitEvent).submitter,
        );
        setBusy(true);
        setNotice("");
        try {
          const result = await fetch("/api/" + endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...payload, ...Object.fromEntries(fields) }),
          });
          if (result.redirected) return location.assign("/login");
          const data = await result.json();
          if (!result.ok || data.error)
            setNotice(data.error ?? "Unable to save.");
          else if (
            !data.ok ||
            data.newWebhookLogs?.some(
              (log: { status: string }) => log.status === "failed",
            )
          )
            setNotice(
              "Delivery failed. Check Connections & Rules for details.",
            );
          else setNotice("Saved.");
          router.refresh();
        } catch {
          setNotice("Could not confirm the result. Refresh before retrying.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <fieldset
        className="flex flex-wrap items-center gap-3 w-full"
        disabled={busy}
      >
        {children}
      </fieldset>
      <span role="status">{busy ? "Saving…" : notice}</span>
    </form>
  );
}
