import LegalPage from "@/components/LegalPage";

export const metadata = { title: "Privacy policy", robots: { index: true } };

const sections = [
  ["Who runs Cadence Ops", "Identify the operator and legal entity."],
  ["What we collect", "Confirm account email, creator handles, uploaded videos, scripts, tax form status and payout details."],
  ["Why we collect it", "Explain the purpose of each data category."],
  ["Where it is stored and who processes it", "Confirm locations and processors, including Vercel, Supabase, Cloudflare R2, plus Discord and Airtable when an agency connects them."],
  ["How long we keep it", "Specify retention periods and deletion practices."],
  ["Your choices and how to delete your data", "Explain access, correction and deletion options."],
  ["Contact", "Provide a privacy contact."],
] as const;

export default function Page() {
  return <LegalPage title="Privacy policy" sections={sections} />;
}
