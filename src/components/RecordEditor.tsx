"use client";

import { useActionState } from "react";
import { saveRecord } from "@/app/app/roster-actions";

type Creator = {
  id: string;
  handle: string;
  display_name: string;
  email: string;
  w9_status: string;
};
type Campaign = {
  id: string;
  client_name: string;
  monthly_retainer_cents: number;
  base_rate_cents: number;
  streak_bonus_cents: number;
};
type Props =
  | { kind: "creator"; record?: Creator }
  | { kind: "campaign"; record?: Campaign };

export default function RecordEditor(props: Props) {
  const [result, action, busy] = useActionState(saveRecord, {
    ok: false,
    message: "",
  });

  const creator = props.kind === "creator" ? props.record : undefined;
  const campaign = props.kind === "campaign" ? props.record : undefined;
  const item = props.kind === "creator" ? "creator" : "campaign";
  const label = creator
    ? creator.display_name + " · " + creator.handle
    : campaign?.client_name;
  return (
    <details className="border-t border-slate-200 py-3">
      <summary className="cursor-pointer text-sm font-semibold text-[#1D4ED8]">
        {label ? "Edit " + label : "+ Add " + item}
      </summary>
      <form action={action} className="mt-4">
        <input type="hidden" name="kind" value={props.kind} />
        {props.record && (
          <input type="hidden" name="id" value={props.record.id} />
        )}
        <fieldset
          disabled={busy}
          className="grid gap-4 sm:grid-cols-2 text-sm text-slate-700 [&_input]:mt-1 [&_input]:w-full [&_input]:rounded-lg [&_input]:border [&_input]:border-slate-300 [&_input]:p-2"
        >
          {props.kind === "creator" ? (
            <>
              <label>
                Display name
                <input
                  required
                  name="display_name"
                  maxLength={120}
                  defaultValue={creator?.display_name}
                />
              </label>
              <label>
                Creator handle
                <input
                  required
                  name="handle"
                  maxLength={80}
                  placeholder="@handle"
                  defaultValue={creator?.handle}
                />
              </label>
              <label>
                Portal email
                <input
                  required
                  name="email"
                  type="email"
                  maxLength={254}
                  defaultValue={creator?.email}
                />
              </label>
              <label>
                W-9 status
                <select
                  className="mt-1 block w-full rounded-lg border border-slate-300 p-2"
                  name="w9_status"
                  defaultValue={creator?.w9_status ?? "missing"}
                >
                  <option value="missing">Missing</option>
                  <option value="pending">Pending</option>
                  <option value="verified">Verified</option>
                </select>
              </label>
              <p className="sm:col-span-2 text-xs text-slate-600">
                The confirmed owner of this email can see this creator’s drafts
                and earnings. Verify the address before saving.
              </p>
            </>
          ) : (
            <>
              <label>
                Client name
                <input
                  required
                  name="client_name"
                  maxLength={120}
                  defaultValue={campaign?.client_name}
                />
              </label>
              {(
                [
                  ["monthly_retainer_cents", "Monthly retainer"],
                  ["base_rate_cents", "Base rate per clip"],
                  ["streak_bonus_cents", "Streak bonus"],
                ] as const
              ).map(([field, title]) => (
                <label key={field}>
                  {title} (¢)
                  <input
                    type="number"
                    required
                    min="0"
                    max="2147483647"
                    step="1"
                    name={field}
                    defaultValue={campaign?.[field]}
                  />
                </label>
              ))}
            </>
          )}
        </fieldset>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            disabled={busy}
            className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? "Saving…" : "Save " + item}
          </button>
          <span
            role="status"
            className={
              result.ok ? "text-sm text-green-800" : "text-sm text-red-700"
            }
          >
            {result.message}
          </span>
        </div>
      </form>
    </details>
  );
}
