export const status = {
  ready: "Ready", held: "Held", blocked: "Blocked", approved: "Approved",
  pending: "Pending QA", paid: "Paid", review: "Needs review", fix: "Fix requested",
  verified: "W-9 verified", missing: "Missing W-9", audit: "Audit hold",
  awaiting: "Approved to post", unavailable: "Missing or private", auditHeld: "Held for audit",
} as const;

export const creator = {
  kai: "@kai.creates", maya: "@maya.ugc", ari: "@ari.ugc",
  devon: "@devon.ugc", tessa: "@tessa.ugc", lena: "@lena.films",
} as const;
export const campaign = "Q4 Launch";
export const hook = { handle: creator.kai, file: "Hook.mp4", title: "Creator hook, take 2", poster: "/demo/clips/hook.jpg" };
export const renamed = "Renamed.mp4";
export const intro = "Intro.mp4";
export const phone = { handle: creator.maya, title: "Phone shoot" };
export const packing = { handle: creator.ari, title: "Packing demo" };
export const codes = [
  { handle: hook.handle, title: "Hook", days: 3 },
  { handle: phone.handle, title: phone.title, days: 9 },
  { handle: packing.handle, title: "Packing", days: 14 },
  { handle: creator.tessa, title: "Launch teaser", days: 21 },
] as const;

export const money = (value: number) => "$" + value.toLocaleString("en-US");
export const retainer = 2000;
export const costs = 1200;
export const margin = retainer - costs;
export const streak = { day: 14, length: 21 };
const kaiPay = 1240;
const ariPay = 900;
export const demoLines = [
  { handle: hook.handle, name: "Kai", amount: kaiPay, rail: "Wise", clip: "hook", title: hook.title },
  { handle: packing.handle, name: "Ari", amount: ariPay, rail: "Dots", clip: "packing", title: packing.title },
  { handle: creator.devon, name: "Devon", amount: 1490, rail: "Wise", clip: "phoneshoot", title: phone.title },
] as const;
export const portal = { pending: money(kaiPay), paid: money(1500) };
export const totals = { ready: money(kaiPay + ariPay), held: money(demoLines[2].amount) };

const readyReason = "QA approved · W-9 verified";
export const rows = [
  { handle: hook.handle, item: "base video", status: status.ready, reason: readyReason, detail: portal.pending },
  { handle: creator.devon, item: "2 videos", status: status.held, reason: "Missing W-9. Stays out of the CSV", detail: status.missing },
  { handle: creator.tessa, item: "view milestone", status: status.held, reason: "Hold for audit before bonus pays", detail: status.audit },
  { handle: phone.handle, item: "post", status: status.held, reason: "On watchlist · No live post link yet" },
  { handle: creator.lena, item: renamed, status: status.blocked, reason: "Blocked at upload · Same file, renamed" },
  { handle: packing.handle, item: "base video", status: status.ready, reason: readyReason, detail: money(ariPay) },
] as const;
export const payoutRows = rows.filter(row => "detail" in row);
export const readyCount = rows.filter(row => row.status === status.ready).length;
export const heldCount = rows.filter(row => row.status === status.held).length;
