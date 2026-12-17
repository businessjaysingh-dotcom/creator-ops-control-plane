import React from "react";
import LegalPage, { ContactEmail } from "@/components/LegalPage";

export const metadata = {
  title: "Privacy Policy",
  description: "How Cadence Ops handles creator clips, account details and payout records, and how to access, correct or delete your information.",
  robots: { index: true },
};

const sections = [
  ["Who runs Cadence Ops",
    "Jasmeet (Jay) Singh operates Cadence Ops in Ontario, Canada. This policy covers the information we handle when you manage an agency workspace, submit a clip or use the creator portal.",
    "Your agency decides which creators and campaigns to include. It is responsible for getting permission to share creator information and content, and for collecting and protecting tax forms."],
  ["What we collect",
    "Account and roster information includes account emails, agency names, creator names and handles, portal emails, campaign assignments and weekly pacing targets.",
    "Submissions include uploaded clips and thumbnails or shared video links, clip titles, scripts, creator notes and campaign details. We also store review decisions, feedback, file or link fingerprints for duplicate checks, and any post links, performance figures or analytics proof you provide.",
    "Payout records include rates, bonuses, payout methods, W-9 status, amounts, holds and payment status. The W-9 field records verification status only. Keep completed tax forms and tax identification numbers out of clips and notes."],
  ["Why we use this information",
    "We use account details and session cookies to sign you in and match a confirmed email to creator portal records. Your browser can also remember when you dismiss the setup checklist.",
    "We use submissions to check for duplicates, review clips and share feedback. We count approvals against weekly targets and use campaign rates and payout records to prepare earnings summaries and CSV files.",
    "When an agency connects a service, we store connection settings and delivery records, including message contents and results, so the agency can check deliveries and retry failures."],
  ["Who stores or receives your data",
    "Vercel hosts Cadence Ops. Supabase provides authentication and the database. Cloudflare R2 stores private video uploads and thumbnails. Transactional email delivery handles account sign-in and password reset messages.",
    "The agency receiving a submission can review its contents. Creators can see their linked reviews and earnings in the portal.",
    "Only when an agency connects them, Slack and Discord can receive clip details and feedback. Slack can also receive payout summaries. Airtable can receive creator handles, campaign details, video links and review records. The agency controls who can access its channels and tables."],
  ["How long we keep information",
    "We keep account and workspace records while they are needed for access, clip reviews, payout history and delivery troubleshooting. You can request deletion at any time. If a law requires us to keep a particular record longer, we will explain what we must keep and why."],
  ["Access, correction and deletion",
    <>Email <ContactEmail /> to request a copy, correct an error or delete your data. Include the account or portal email and agency name so we can find your records. We may need to verify your identity.</>,
    "We provide access, make corrections or delete your data within 30 days of your request, subject to legal requirements. For copies already downloaded or sent to a connected service, contact the agency that controls those copies."],
  ["Contact",
    <>For privacy questions or concerns, contact Jasmeet (Jay) Singh at <ContactEmail />.</>],
] as const;

export default function Page() {
  return <LegalPage title="Privacy Policy" sections={sections} />;
}
