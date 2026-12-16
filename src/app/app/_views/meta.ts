export const viewMeta = {
  qa: {
    title: "Daily QA & Spark Radar",
    subtitle:
      "Review submitted creator drafts, assign creators and campaigns, and send feedback.",
    group: "qa" as const,
  },
  spark: {
    title: "Daily QA & Spark Radar",
    subtitle:
      "Track active TikTok Spark Ads codes before expiration silently pauses paid spend.",
    group: "qa" as const,
  },
  watch: {
    title: "Daily QA & Spark Radar",
    subtitle:
      "Monitor approved clips waiting to go live, held posts, and missing or privated links.",
    group: "qa" as const,
  },
  payouts: {
    title: "Friday Payout Close",
    subtitle:
      "Verify weekly creator earnings, resolve missing assignments or holds, and save draft batches.",
    group: "payouts" as const,
  },
  clients: {
    title: "Client Margin",
    subtitle:
      "Compare monthly client retainers against linked creator ledger costs recorded this month.",
    group: "clients" as const,
  },
  roster: {title:"Creators & campaigns",subtitle:"Manage creator profiles, portal access and campaign rates.", group:"roster" as const},
  connections: {
    title: "Connections & Rules",
    subtitle:
      "Check Discord and Airtable delivery health, retry failed events, and edit campaign payout rates.",
    group: "connections" as const,
  },
};

export type ViewKey = keyof typeof viewMeta;

export function viewKey(value?: string | string[] | null): ViewKey {
  return typeof value === "string" && Object.hasOwn(viewMeta, value) ? value as ViewKey : "qa";
}
