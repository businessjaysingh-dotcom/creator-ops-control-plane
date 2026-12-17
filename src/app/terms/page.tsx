import React from "react";
import LegalPage, { ContactEmail } from "@/components/LegalPage";

export const metadata = {
  title: "Terms of Service",
  description: "The terms for using Cadence Ops to manage creator submissions, review clips and prepare payout CSV files.",
  robots: { index: true },
};

const sections = [
  ["Who these terms are with",
    "These terms are between you and Jasmeet (Jay) Singh, operating Cadence Ops in Ontario, Canada. By using Cadence Ops, you agree to these terms. If you act for an agency, you must have authority to agree on its behalf."],
  ["Accounts",
    "Use accurate account information and an email address you control. Keep your sign-in details private. Tell us promptly if you suspect someone else has accessed your account.",
    "Agencies must check portal email addresses before saving them because they determine which creator records a signed-in user can see."],
  ["Agency responsibilities",
    "Agencies retain ownership of their content and are responsible for their creator agreements and payouts. You must have the rights and permissions to use the content and personal information you share, including in any connected services.",
    "Your agency sets campaign rates and targets, reviews submissions, resolves disputes, verifies tax forms and handles tax reporting. A W-9 status in Cadence Ops reflects what the agency records."],
  ["Creator submissions",
    "Submit only content you have permission to share. Check that your handle, clip link and notes are accurate and intended for the receiving agency.",
    "You keep the rights you hold in your submissions. You allow Cadence Ops to store, display and process them for review and to share review information through the agency’s chosen connections. Your agreement with the agency determines how it may publish or reuse your work."],
  ["Acceptable use",
    "Use Cadence Ops only for lawful creator work. Do not impersonate others, falsify views or payout records, upload harmful or infringing material, send spam or expose someone else’s private information without permission.",
    "Do not try to enter another workspace, bypass access controls, disrupt the service or misuse a connected account."],
  ["Payments and exports",
    "Cadence Ops prepares review records and payout CSV files only. It does not send money, hold funds or provide tax or legal advice. Approving a batch or marking it paid does not transfer money.",
    "The agency must verify recipients, amounts, holds and exported files before paying creators through its own payment provider. The agency remains responsible for making payments on time."],
  ["Ending your account",
    <>You can stop using Cadence Ops at any time. To close your account, email <ContactEmail />. Save any records you need before closure. Once the account closes, you lose access through that account.</>,
    "We may suspend or terminate access if you break these terms, put others or the service at risk, or if required by law. Closing an account does not cancel an agency’s existing obligations to creators."],
  ["Disclaimers, liability and governing law",
    "Cadence Ops is provided “as is” and as available. We do not guarantee uninterrupted access, error-free calculations or successful delivery to third-party services. Review automated checks and estimates before relying on them.",
    "To the extent permitted by law, our liability is limited to direct, reasonably foreseeable losses caused by our breach of these terms or negligence. We exclude indirect and consequential losses. These limits do not affect rights or liabilities that the law does not allow anyone to exclude or limit.",
    "The laws of Ontario, Canada and the federal laws of Canada applicable in Ontario govern these terms."],
  ["Changes to these terms",
    "We will post changes on this page and update the date above. Review the revised terms before continuing to use Cadence Ops. If you disagree with them, stop using the service."],
  ["Contact",
    <>For questions about these terms, email Jasmeet (Jay) Singh at <ContactEmail />.</>],
] as const;

export default function Page() {
  return <LegalPage title="Terms of Service" sections={sections} />;
}
