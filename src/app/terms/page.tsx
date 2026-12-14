import LegalPage from "@/components/LegalPage";

export const metadata = { title: "Terms of service", robots: { index: true } };

const sections = [
  ["Who these terms are with", "Identify the contracting party."],
  ["Accounts", "Describe account requirements."],
  ["Agency responsibilities", "Cover content rights, paying creators and tax forms."],
  ["Creator submissions", "Explain submission permissions and responsibilities."],
  ["Acceptable use", "Define permitted and prohibited uses."],
  ["Payments and exports", "Clarify that Cadence exports files and does not send money."],
  ["Ending your account", "Describe account closure and its effects."],
  ["Disclaimers and liability", "Insert reviewed disclaimers and liability terms."],
  ["Changes", "Describe how changes will be communicated."],
  ["Contact", "Provide a contact for terms questions."],
] as const;

export default function Page() {
  return <LegalPage title="Terms of service" sections={sections} />;
}
