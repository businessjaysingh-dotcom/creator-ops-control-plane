type Phrase = string | { strong: string } | { code: string } | { em: string };
export type Paragraph = Phrase[];
export type Block = Paragraph | { bullets: Paragraph[] } | { steps: Paragraph[] };

export type Guide = {
  slug: string;
  title: string;
  description: string;
  category: string;
  sources: { label: string; url: string }[];
  disclaimer?: string;
  introduction: Block[];
  sections: { heading: string; body: Block[] }[];
  closing: Paragraph;
};

export const guides: Guide[] = [
  {
    slug: "1099-nec-2026-creator-payouts",
    title: "2026 1099-NEC rules for UGC agencies: the $2,000 threshold, W-9s and backup withholding",
    description: "What changed for 2026 US creator payouts under IRS Form 1099-NEC, when W-8BEN applies to foreign creators, and how agencies hold unpaid paperwork before Friday export.",
    category: "Payouts & Compliance",
    sources: [
      { label: "IRS Instructions for Forms 1099-MISC and 1099-NEC", url: "https://irs.gov/instructions/i1099mec" },
      { label: "IRS Form W-9 Instructions", url: "https://irs.gov/instructions/iw9" },
      { label: "IRS Backup Withholding", url: "https://irs.gov/businesses/small-businesses-self-employed/backup-withholding" },
      { label: "IRS Form W-8BEN Instructions", url: "https://irs.gov/instructions/iw8ben" },
    ],
    disclaimer: "(General operational information only, not tax or legal advice. Confirm filing rules and deadlines for your business with a qualified accountant.)",
    introduction: [
      ["Every January, creator agencies lose days chasing missing tax forms from creators they already paid months earlier. For 2026 payments, the US reporting rule changed in a big way, but the operational habit that protects your agency did not change at all: collect tax paperwork before money leaves your account."],
    ],
    sections: [
      {
        heading: "What changed for 2026 payments: $600 moved to $2,000",
        body: [
          ["Per the IRS Instructions for Forms 1099-MISC and 1099-NEC, the reporting threshold for nonemployee compensation increased from ", { strong: "$600" }, " (for 2025 payments) to ", { strong: "$2,000" }, " for payments made in 2026, with inflation adjustments scheduled for later years starting in 2027."],
          ["That reduces forms for one-off test creators, but active retainer creators on weekly or monthly schedules cross $2,000 quickly. Payee statements and IRS filings are due by ", { strong: "January 31" }, " (or the next business day when January 31 falls on a weekend)."],
        ],
      },
      {
        heading: "Why waiting until January backfires: 24% backup withholding",
        body: [
          ["Waiting until year-end to ask for a Form W-9 puts all the leverage on the wrong side of the calendar. Per IRS W-9 and Backup Withholding guidance, if a US contractor does not furnish a valid taxpayer identification number (TIN), the payer can be required to apply ", { strong: "24% backup withholding" }, " on reportable payments."],
          ["Once a creator has stopped working with your agency, getting a signed W-9 in January is slow and unreliable. Collecting and verifying it before their first payout removes the January scramble completely."],
        ],
      },
      {
        heading: "US creators vs. non-US creators: W-9 vs. W-8BEN",
        body: [
          ["Many UGC and TikTok Shop agencies work with both US and international creators:"],
          { bullets: [
            [{ strong: "US creators:" }, " Provide ", { strong: "Form W-9" }, " so you have their legal name, tax classification, and TIN on file."],
            [{ strong: "Non-US creators (nonresident alien individuals or foreign entities):" }, " Per IRS Form W-8BEN instructions, foreign individuals provide ", { strong: "Form W-8BEN" }, " (and foreign entities provide ", { strong: "Form W-8BEN-E" }, ") rather than a W-9."],
          ] },
          ["Do not lump both into one unverified spreadsheet column. Keep a clear tax form type and verification check before any weekly transfer goes out, and never store raw tax PDFs or SSNs inside shared creative folders or chat threads."],
        ],
      },
      {
        heading: "The Friday payout guardrail",
        body: [
          ["Wise, Dots, and bank transfers pay whatever rows sit in your batch file. The cleanest operational rule is simple:"],
          { steps: [
            ["Keep creator clips approved and earnings tracked so creators know their work counted."],
            ["Record each creator's tax form type (", { code: "W-9" }, ", ", { code: "W-8BEN" }, ", or ", { code: "W-8BEN-E" }, ") and verification status (", { code: "Verified" }, ", ", { code: "Pending" }, ", or ", { code: "Missing" }, ") on their roster profile."],
            ["Automatically hold creators without verified paperwork out of the Friday Wise or Dots CSV export, with the plain reason shown next to their line, while everyone else gets paid on time."],
          ] },
        ],
      },
    ],
    closing: ["Cadence Ops tracks ", { code: "W-9" }, ", ", { code: "W-8BEN" }, ", and ", { code: "W-8BEN-E" }, " verification status per creator, keeps unverified creators out of your Friday Wise or Dots CSV export with a plain hold reason, and lets creators check their status in their own portal while your agency handles tax form collection and payments."],
  },
  {
    slug: "weekly-ugc-creator-payouts",
    title: "Paying 50+ UGC creators every week without batch errors or double payments",
    description: "How high-volume UGC agencies move off ad-hoc PayPal transfers onto weekly Wise or Dots batch CSVs with preflight checks and duplicate file blocking.",
    category: "Payouts",
    sources: [
      { label: "Wise Help: Guide to Batch Payments", url: "https://wise.com/help/articles/2663240/guide-to-batch-payments" },
      { label: "Wise Batch Template Guide", url: "https://wise.com/help/articles/2663302/how-do-i-fill-in-my-batch-template" },
      { label: "Dots Payouts", url: "https://usedots.com/platform/payouts-api" },
      { label: "Playkit Substack", url: "https://playkit.substack.com/p/you-asked-how-playkit-does-it" },
    ],
    introduction: [
      ["Sending one-off PayPal or bank transfers works when you manage five creators. Once an agency crosses 30 to 50+ active creators submitting clips every week, ad-hoc payouts turn Friday into manual firefighting."],
      ["High-volume agencies (including working UGC shops like Playkit) move to a fixed ", { strong: "weekly payout cycle" }, " paired with batch payout tools like Wise or Dots. Wise supports up to ", { strong: "1,000 payments in a single CSV or XLSX batch" }, " on the web using saved recipient templates, and Dots also accepts batch CSV uploads across payout rails."],
      ["The catch is simple: Wise and Dots move money reliably, but they pay whatever lines you upload. They cannot tell whether a clip was approved, whether the same file was uploaded twice under a new name, or whether a creator still has an open hold."],
    ],
    sections: [
      {
        heading: "Step 1: Block exact repeat uploads at intake, not on Friday night",
        body: [
          ["Filenames change constantly (", { code: "IMG_4821.MOV" }, ", ", { code: "final_final.mp4" }, ", ", { code: "hook_v2.mp4" }, "). Relying on reviewers to recognize a renamed file across dozens of clips does not scale."],
          ["Calculate a unique file fingerprint on upload:"],
          { bullets: [
            ["A repeat upload of the exact same file is blocked at intake with \"This clip was already submitted,\" so a reviewer does not waste time watching it again."],
            ["Reviewers get an explicit ", { strong: "Reject duplicate" }, " button (with a required note explaining why) right beside ", { strong: "Approve" }, " and ", { strong: "Request fix" }, "."],
          ] },
        ],
      },
      {
        heading: "Step 2: Run one Friday preflight checklist before creating the draft batch",
        body: [
          ["Before locking weekly payout totals, check every exception in one place instead of auditing rows by hand:"],
          { bullets: [
            [{ strong: "Conflicting campaign rates:" }, " If a creator has clips across campaigns with different streak bonus amounts, match the rates in Roster before saving the draft."],
            [{ strong: "Unlinked approvals:" }, " Any approved clip missing a linked creator or client campaign gets flagged so nothing drops silently from the batch."],
            [{ strong: "Possible duplicate clips:" }, " Hides the Save draft batch button while a possible duplicate is listed, so you resolve it in Daily QA first."],
            [{ strong: "Missing W-9 verification:" }, " Keeps creators without verified paperwork out of the CSV export automatically, with the reason shown."],
            [{ strong: "Audit hold:" }, " If a clip's earnings are on an audit hold, that creator's line stays out of the CSV with the reason shown, while the rest of the batch continues."],
            [{ strong: "Odd amounts:" }, " Preflight flags approved clips that pay $0.00 and weekly totals more than twice a creator's average from earlier saved weeks as an advisory check before approving."],
          ] },
        ],
      },
      {
        heading: "Step 3: Export once, pay outside, and mark paid once",
        body: [
          { steps: [
            ["Approve the clean weekly batch to lock every included line in the ledger."],
            ["Download one CSV row per eligible creator for Wise or Dots."],
            ["Upload the file and send transfers in Wise or Dots (fixing any recipient formatting errors Wise highlights before confirming)."],
            ["Click ", { strong: "Mark as paid" }, " once transfers are sent. Keep the CSV downloadable for your records without re-importing it."],
          ] },
        ],
      },
      {
        heading: "Step 4: Close the loop in the Creator Portal",
        body: [
          ["Most ", { code: "\"where is my money?\"" }, " DMs happen when creators cannot tell whether a clip is waiting on QA, held for paperwork, or already paid. When marking a batch paid moves each creator's earnings from ", { strong: "Pending" }, " to ", { strong: "Paid" }, " in their own portal, and fix notes appear right next to clips needing revision, your ops team stops answering the same payout DMs every weekend."],
        ],
      },
    ],
    closing: ["Cadence Ops runs Friday preflight, blocks renamed repeat files at intake, exports clean Wise and Dots CSVs, and updates the Creator Portal when you mark a batch paid."],
  },
  {
    slug: "ugc-creator-ghosting-weekly-pacing",
    title: "Why UGC creators go quiet mid-week (and how agencies catch missed clips before Friday)",
    description: "How UGC and TikTok Shop agencies replace Thursday-night scrambling with Monday-to-Thursday weekly pacing, fast Daily QA, and automated Slack, Discord, and Airtable sync.",
    category: "Daily Ops",
    sources: [
      { label: "TikTok Shop Seller University: Sample Integrity Policy", url: "https://seller-us.tiktok.com/university/essay?knowledge_id=6118437723506474&lang=en" },
      { label: "App Leaders Podcast with EVO (Nov 13, 2026)", url: "https://youtube.com/watch?v=kxAZVAyVDwA" },
      { label: "EVO Beyond Views (Nov 11, 2026)", url: "https://youtube.com/watch?v=K6vqWGaPpLg" },
    ],
    introduction: [
      ["Every creator agency operator sees the same pattern: a creator signs on excited, receives product samples or an initial brief, and then goes quiet. On TikTok Shop, official sample policy sets a ", { strong: "14-day fulfillment window" }, " after sample delivery, yet brands and agencies still regularly chase creators weeks later. Agency operators like EVO have noted publicly that early creator churn spikes around the ", { strong: "two-week mark" }, " when creators lose momentum or do not get fast, clear feedback on their first drafts."],
      ["When you manage dozens of creators across multiple brands, ghosting turns into a margin problem because nobody notices until Thursday night."],
    ],
    sections: [
      {
        heading: "Separate creative chat from operational pacing",
        body: [
          ["Creators already live in Discord. Internal teams live in Slack. Client trackers live in Airtable. You do not need to rip those tools out, because the real failure point is asking a coordinator to track weekly deliverables across chat threads and spreadsheets by hand."],
          ["Keep brainstorming and quick coaching in Slack and Discord, and run clip review and pacing from one structured desk:"],
          { bullets: [
            [{ strong: "Set weekly targets per campaign:" }, " Give each active client campaign one weekly clip target (for example, ", { code: "4" }, " clips per week)."],
            [{ strong: "Use creator overrides only when needed:" }, " Leave the override blank for most creators so they use their campaign target, and set a custom number only when a creator has a special agreement (or ", { code: "0" }, " for no target)."],
            [{ strong: "Count approved clips, not raw chat links:" }, " Track approved clips against target (", { code: "1 / 4" }, ") alongside pending drafts so you see what is actually ready for the client before Friday payout close."],
          ] },
        ],
      },
      {
        heading: "Make one \"Behind pace\" check your Monday-to-Thursday routine",
        body: [
          ["Every morning Monday through Thursday, open one filtered view: ", { strong: "Behind pace" }, "."],
          ["It surfaces only the creators whose intake-approved clips for the week sit below their weekly target:"],
          { bullets: [
            ["If a creator already uploaded drafts, clear them in ", { strong: "Daily QA" }, " first so their progress updates right away."],
            ["If a creator has zero uploads by mid-week, follow up while there is still time to save the week instead of finding out on Friday."],
            ["Open the creator's detail page to check their full clip history, past fix notes, and unpaid balance in one click."],
          ] },
        ],
      },
      {
        heading: "Give fast, unambiguous review feedback without copy-pasting",
        body: [
          ["Slow feedback kills creator momentum. When a reviewer clicks ", { strong: "Approve" }, " or ", { strong: "Request fix" }, " in Daily QA:"],
          { steps: [
            [{ strong: "Slack and Discord receive the update" }, " automatically in the channels your team and creators already watch."],
            [{ strong: "Airtable logs the decision." }, " The first review decision adds a row to your connected Airtable table, and later decisions on the same clip update that row."],
            [{ strong: "The Creator Portal shows the status immediately" }, ", including the exact fix note whenever a revision is needed."],
          ] },
          ["When intake, Daily QA, and Roster pacing run on the same records, there is no separate pacing spreadsheet to keep in sync, and Friday close reflects work you already verified all week."],
        ],
      },
    ],
    closing: ["Cadence Ops gives UGC and TikTok Shop agencies weekly creator pacing, a fast Daily QA desk with Slack, Discord, and Airtable sync, and Friday payout preflight in one workspace."],
  },
  {
    slug: "tiktok-spark-code-expiry-usage-rights",
    title: "TikTok Spark code expiry and ad usage rights: stopping winning ads from going dark",
    description: "Official TikTok Spark Ad authorization windows (7, 30, 60, or 365 days), the exact errors that stop live ad spend, and how agencies track expiring codes before ads pause.",
    category: "Paid Media & Ops",
    sources: [
      { label: "TikTok Ads Manager Help: Create Spark Ads for Smart Campaigns", url: "https://ads.tiktok.com/help/article/how-to-create-spark-ads-for-smart-campaigns-on-tiktok-ads-manager" },
      { label: "TikTok Content Suite Help", url: "https://ads.tiktok.com/help/article/how-to-use-content-suite-to-create-and-launch-spark-ads" },
      { label: "TikTok Spark Ads Code Error Notifications", url: "https://ads.tiktok.com/help/article/about-spark-ads-code-error-notifications-in-tiktok-ads-manager?lang=en" },
    ],
    introduction: [
      ["Nothing hurts a paid social account faster than a winning UGC creative stopping mid-week because nobody noticed the Spark Ad authorization expired."],
    ],
    sections: [
      {
        heading: "Know the official authorization windows up front",
        body: [
          ["Per TikTok Ads Manager documentation, when a creator generates a Spark Ad code on an organic post, they pick an authorization window of ", { strong: "7, 30, 60, or 365 days" }, " (and authorization requests sent through TikTok Content Suite default to ", { strong: "365 days" }, ")."],
          ["Many creators pick 7 or 30 days by default simply because nobody told them what the brand's media buying schedule requires, or because usage rights were never spelled out clearly in the brief."],
        ],
      },
      {
        heading: "The two TikTok errors that kill live spend",
        body: [
          ["TikTok Ads Manager documents two specific authorization errors that directly interrupt campaigns:"],
          { bullets: [
            [{ strong: "auth_code_expired (\"Authorization expired\"):" }, " The code window ended; the advertiser must contact the creator to extend authorization before the ad can run again."],
            [{ strong: "\"Authorization ends before the ad's end time\":" }, " The campaign schedule runs past the creator's authorization window; the creator must adjust authorization or delivery cuts off early."],
          ] },
          ["If your media buyer only finds out when TikTok Ads Manager throws an error notification, you lose momentum while waiting on a creator to open TikTok, extend the code, and send back the update."],
        ],
      },
      {
        heading: "Build a 7-day expiry check into weekly ops",
        body: [
          ["Treating Spark codes as one-off text strings buried in Slack messages guarantees missed renewals. A clean agency process covers three basics:"],
          { steps: [
            [{ strong: "Agree on duration before the first upload:" }, " State the required authorization window (for example, 30, 60, or 365 days) and usage terms clearly in the creator brief so creators are never surprised when a brand asks to whitelist a post."],
            [{ strong: "Record the code and expiry date next to the clip:" }, " Keep the Spark code and expiration date tied to the creator and campaign rather than scattered across DMs."],
            [{ strong: "Flag codes expiring within 7 days:" }, " Review a dedicated expiry list each week so ops can message the creator for an extension ", { em: "before" }, " the code lapses and live ad spend stalls."],
          ] },
        ],
      },
    ],
    closing: ["Cadence Ops includes a Spark Expiry Radar right beside Daily QA so agencies spot expiring Spark codes within 7 days and follow up before winning ads go dark."],
  },
];
