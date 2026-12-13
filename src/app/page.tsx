import Link from "next/link";
import BeforeAfterMorphLedger from "@/components/BeforeAfterMorphLedger";
import { ArrowRightIcon, CheckIcon } from "@/components/Icons";
import LandingHeroShowcase from "@/components/LandingHeroShowcase";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0F172A]">
      {/* Clean 60-30-10 Header: Clear Identity, Scannable Links, One Primary CTA */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1160px] items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5" translate="no">
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1D4ED8] font-mono text-[13px] font-bold text-white"
              aria-hidden="true"
            >
              CO
            </span>
            <span className="text-[15px] font-bold tracking-[-0.02em] text-[#0F172A]">
              Cadence&nbsp;Ops
            </span>
            <span className="hidden border-l border-[#E2E8F0] pl-2.5 text-[12px] font-medium text-[#475569] sm:inline">
              by Jay Singh
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-[14px] font-medium text-[#475569] md:flex">
            <a href="#before-after" className="hover:text-[#0F172A]">
              Before &amp; After
            </a>
            <a href="#chapters" className="hover:text-[#0F172A]">
              How It Works
            </a>
            <a href="#stack" className="hover:text-[#0F172A]">
              Integrations
            </a>
            <Link href="/submit" className="hover:text-[#0F172A]">
              Submit Clip
            </Link>
            <Link href="/portal" className="hover:text-[#0F172A]">
              Creator Portal
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-[14px] font-medium text-[#475569] hover:text-[#0F172A]"
            >
              Sign in
            </Link>
            <Link
              href="/app"
              className="press-btn inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[#1E40AF]"
            >
              <span>Open Workspace</span>
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* ============================================================ */}
        {/* BAND 1: CONVERSION-FIRST HERO (H1 -> P -> PRIMARY CTA)       */}
        {/* ============================================================ */}
        <section className="border-b border-[#E2E8F0] bg-[#FFFFFF] pt-14 pb-16 sm:pt-20 sm:pb-20">
          <div className="mx-auto max-w-[1160px] px-4 sm:px-6">
            <div className="mx-auto max-w-[820px] text-center">
              {/* H1: Biggest, clearest text on the page — zero decorative italics */}
              <h1 className="text-[40px] font-bold leading-[1.08] tracking-[-0.03em] text-[#0F172A] sm:text-[56px]">
                Creator video QA and Friday payouts, without spreadsheet chaos.
              </h1>

              {/* P: High-contrast (#334155 = 10.1:1), plain English, instant stranger clarity */}
              <p className="mx-auto mt-5 max-w-[60ch] text-[17px] leading-[1.6] text-[#334155] sm:text-[18px]">
                Custom internal ops software built for UGC studios and TikTok Shop agencies running
                25 to 300+ creators. Plugs directly into your existing Discord, Airtable, and Dots
                or Wise accounts.
              </p>

              {/* Single Clear Conversion CTA + Low-Friction Secondary */}
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/signup"
                  className="press-btn inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-6 py-3 text-[15px] font-semibold text-white shadow-sm hover:bg-[#1E40AF]"
                >
                  <span>Create Agency Workspace</span>
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
                <a
                  href="#book-walkthrough"
                  className="press-btn inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-6 py-3 text-[15px] font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                  <span>Book 15-Min Walkthrough</span>
                </a>
              </div>

              {/* Scannable 3-Fact Trust Bar */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13px] font-medium text-[#475569]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckIcon className="h-4 w-4 text-[#15803D]" />
                  <span>Private R2 video archive</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckIcon className="h-4 w-4 text-[#15803D]" />
                  <span>Org-isolated Postgres + RLS</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckIcon className="h-4 w-4 text-[#15803D]" />
                  <span>Wise &amp; Dots CSV payout close</span>
                </span>
              </div>
            </div>

            <LandingHeroShowcase />
          </div>
        </section>

        {/* ============================================================ */}
        {/* BAND 2: INTERACTIVE MORPHING LEDGER (30% SLATE-50 SURFACE)   */}
        {/* ============================================================ */}
        <section
          id="before-after"
          className="scroll-mt-20 border-b border-[#E2E8F0] bg-[#F8FAFC] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-[1160px] px-4 sm:px-6">
            <div className="mx-auto max-w-[680px] text-center">
              <h2 className="text-[30px] font-bold leading-[1.15] tracking-[-0.025em] text-[#0F172A] sm:text-[38px]">
                Watch Cadence Ops clean a broken Friday sheet in one click.
              </h2>
              <p className="mt-3 text-[16px] leading-[1.6] text-[#334155]">
                Switch between a typical Friday spreadsheet and your automated control plane below.
              </p>
            </div>

            <BeforeAfterMorphLedger />
          </div>
        </section>

        {/* ============================================================ */}
        {/* BAND 3: SCANNABLE 3-CHAPTER WORKFLOW (PURE WHITE 60%)        */}
        {/* ============================================================ */}
        <section id="chapters" className="scroll-mt-20 bg-[#FFFFFF] py-16 sm:py-20">
          <div className="mx-auto max-w-[1160px] space-y-16 px-4 sm:px-6">
            {/* Chapter 1 */}
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <div className="font-mono text-[12px] font-semibold uppercase tracking-[0.06em] text-[#1D4ED8]">
                  01 · Daily Morning QA
                </div>
                <h2 className="mt-2 text-[28px] font-bold leading-[1.15] tracking-[-0.02em] text-[#0F172A]">
                  Review 40 draft clips in minutes, not hours.
                </h2>
                <ul className="mt-4 space-y-2.5 text-[15px] leading-[1.55] text-[#334155]">
                  <li className="flex items-start gap-2.5">
                    <CheckIcon className="mt-1 h-4 w-4 shrink-0 text-[#15803D]" />
                    <span>
                      <strong className="text-[#0F172A]">Permanent video archive:</strong> saves
                      clips before Discord&apos;s 24-hour links expire.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckIcon className="mt-1 h-4 w-4 shrink-0 text-[#15803D]" />
                    <span>
                      <strong className="text-[#0F172A]">Keyboard triage:</strong> press A to
                      approve, R to send a timestamped Discord fix, X to reject duplicates.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckIcon className="mt-1 h-4 w-4 shrink-0 text-[#15803D]" />
                    <span>
                      <strong className="text-[#0F172A]">Spark Ads radar:</strong> warns 7 days
                      before winning paid ad codes expire silently.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="lg:col-span-7">
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 sm:p-6">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[12px] font-semibold text-[#0F172A]">
                          @sofia.macros
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-[#B45309]">
                          0:14 Flag
                        </span>
                      </div>
                      <p className="mt-2 text-[13px] leading-[1.5] text-[#334155]">
                        &ldquo;Hey @sofia.ugc: hook looks great. Swap the 0:14 claim and you are
                        locked for Friday.&rdquo;
                      </p>
                      <div className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] px-3 py-1 text-[12px] font-semibold text-white">
                        <span>Sent to #submissions</span>
                        <CheckIcon className="h-3.5 w-3.5" />
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#FECACA] bg-white p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-semibold text-[#0F172A]">
                          Spark Code Expiring
                        </span>
                        <span className="rounded-full bg-[#FEF2F2] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#B91C1C]">
                          2 days left
                        </span>
                      </div>
                      <div className="mt-2 text-[13px] font-medium text-[#0F172A]">
                        CalAI · Macro Scanner #14
                      </div>
                      <p className="mt-1 text-[13px] text-[#334155]">
                        $1,450/day active ad spend. 1-click renewal ping keeps your winning ad
                        live.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Chapter 2 */}
            <div className="grid grid-cols-1 items-center gap-10 border-t border-[#E2E8F0] pt-16 lg:grid-cols-12">
              <div className="order-2 lg:order-1 lg:col-span-7">
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 sm:p-6">
                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3.5">
                      <div>
                        <div className="text-[12px] font-medium text-[#475569]">
                          Friday Batch · Week 49
                        </div>
                        <div className="font-mono text-[24px] font-bold text-[#0F172A]">
                          $13,330.00 ready
                        </div>
                      </div>
                      <span className="rounded-full bg-[#F0FDF4] px-3 py-1 font-mono text-[12px] font-semibold text-[#15803D]">
                        $1,490.00 protected
                      </span>
                    </div>

                    <div className="mt-3.5 space-y-2 text-[13px]">
                      <div className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-3.5 py-2.5">
                        <span className="font-medium text-[#0F172A]">
                          Sofia Alvarez LLC{" "}
                          <span className="text-[#475569]">(3 TikTok accounts)</span>
                        </span>
                        <span className="font-mono font-semibold text-[#15803D]">$1,420.00</span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg bg-[#FEF2F2] px-3.5 py-2.5">
                        <span className="font-medium text-[#0F172A]">
                          Maya Brooks{" "}
                          <span className="text-[#B91C1C]">(+138k spike · 15s proof asked)</span>
                        </span>
                        <span className="font-mono font-semibold text-[#B91C1C]">-$850.00</span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg bg-[#FFFBEB] px-3.5 py-2.5">
                        <span className="font-medium text-[#0F172A]">
                          Devon Morales <span className="text-[#B45309]">(W-9 link sent)</span>
                        </span>
                        <span className="font-mono font-semibold text-[#B45309]">-$640.00</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="order-1 lg:order-2 lg:col-span-5">
                <div className="font-mono text-[12px] font-semibold uppercase tracking-[0.06em] text-[#1D4ED8]">
                  02 · Friday Payout Close
                </div>
                <h2 className="mt-2 text-[28px] font-bold leading-[1.15] tracking-[-0.02em] text-[#0F172A]">
                  Every dollar verified before it leaves your bank.
                </h2>
                <ul className="mt-4 space-y-2.5 text-[15px] leading-[1.55] text-[#334155]">
                  <li className="flex items-start gap-2.5">
                    <CheckIcon className="mt-1 h-4 w-4 shrink-0 text-[#15803D]" />
                    <span>
                      <strong className="text-[#0F172A]">Burner account rollups:</strong> collapse
                      3 to 10 accounts into 1 bank transfer per creator.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckIcon className="mt-1 h-4 w-4 shrink-0 text-[#15803D]" />
                    <span>
                      <strong className="text-[#0F172A]">2-signal bot check:</strong> pauses fake
                      spikes and requests a 15s live analytics video politely.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckIcon className="mt-1 h-4 w-4 shrink-0 text-[#15803D]" />
                    <span>
                      <strong className="text-[#0F172A]">2026 tax compliance:</strong> automated
                      W-9 and W-8BEN gating before Payout #1.
                    </span>
                  </li>
                </ul>
                <div className="mt-5">
                  <Link
                    href="/app?view=payouts"
                    className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#1D4ED8] hover:underline"
                  >
                    <span>Explore Friday Payout Close</span>
                    <ArrowRightIcon className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Chapter 3 */}
            <div className="grid grid-cols-1 items-center gap-10 border-t border-[#E2E8F0] pt-16 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <div className="font-mono text-[12px] font-semibold uppercase tracking-[0.06em] text-[#1D4ED8]">
                  03 · Monday Client Margin
                </div>
                <h2 className="mt-2 text-[28px] font-bold leading-[1.15] tracking-[-0.02em] text-[#0F172A]">
                  Know which clients make money and which accounts need rotation.
                </h2>
                <ul className="mt-4 space-y-2.5 text-[15px] leading-[1.55] text-[#334155]">
                  <li className="flex items-start gap-2.5">
                    <CheckIcon className="mt-1 h-4 w-4 shrink-0 text-[#15803D]" />
                    <span>
                      <strong className="text-[#0F172A]">Real-time client P&amp;L:</strong> monthly
                      retainer minus creator pay = exact gross margin.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckIcon className="mt-1 h-4 w-4 shrink-0 text-[#15803D]" />
                    <span>
                      <strong className="text-[#0F172A]">Burner fleet health:</strong> spot
                      shadowbanned accounts before monthly SLAs slip.
                    </span>
                  </li>
                </ul>
                <div className="mt-5">
                  <Link
                    href="/app?view=clients"
                    className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#1D4ED8] hover:underline"
                  >
                    <span>Inspect Client Margin &amp; Fleet</span>
                    <ArrowRightIcon className="h-4 w-4" />
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 sm:p-6">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
                      <div className="text-[12px] font-medium text-[#475569]">Active Fleet</div>
                      <div className="mt-1 font-mono text-[26px] font-bold text-[#15803D]">92</div>
                    </div>
                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
                      <div className="text-[12px] font-medium text-[#475569]">Warming</div>
                      <div className="mt-1 font-mono text-[26px] font-bold text-[#1D4ED8]">20</div>
                    </div>
                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
                      <div className="text-[12px] font-medium text-[#475569]">Shadowbanned</div>
                      <div className="mt-1 font-mono text-[26px] font-bold text-[#B91C1C]">6</div>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3.5 text-[14px]">
                    <div>
                      <span className="font-semibold text-[#0F172A]">CalAI Retainer</span>
                      <span className="ml-2 text-[#475569]">$36,000/mo · 7.59M views</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-[13px]">
                      <span className="font-semibold text-[#15803D]">28.2% margin</span>
                      <span className="text-[#475569]">$1.19 eCPM</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================ */}
        {/* BAND 4: STACK FLOW DIAGRAM (30% DARK SLATE-900 ANCHOR)       */}
        {/* ============================================================ */}
        <section id="stack" className="scroll-mt-20 mx-auto max-w-[1160px] px-4 py-12 sm:px-6">
          <div className="rounded-2xl bg-[#0F172A] px-6 py-12 text-white sm:px-10 sm:py-14">
            <div className="mx-auto max-w-[640px] text-center">
              <h2 className="text-[28px] font-bold leading-[1.15] tracking-[-0.02em] text-white sm:text-[36px]">
                Plugs straight into the tools your team already pays for.
              </h2>
              <p className="mt-3 text-[16px] leading-[1.6] text-[#CBD5E1]">
                Zero migration. Four live webhooks feed Cadence Ops and power both your internal
                workspace and every creator&apos;s payout link.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 items-center gap-4 lg:grid-cols-[minmax(0,1fr)_84px_210px_84px_minmax(0,1fr)] lg:gap-0">
              <div className="space-y-3">
                {[
                  { name: "Discord #submissions", sub: "Draft clips & 1-click fixes" },
                  { name: "Airtable or Notion", sub: "Briefs & creator roster" },
                  { name: "viral.app / Shortimize", sub: "Live view & engagement sync" },
                  { name: "Dots or Wise Business", sub: "Friday payouts & W-9 / W-8BEN" },
                ].map((tool) => (
                  <div
                    key={tool.name}
                    className="flex h-[68px] items-center justify-between rounded-xl border border-slate-700 bg-slate-800/75 px-4"
                  >
                    <div>
                      <div className="text-[14px] font-semibold text-white">{tool.name}</div>
                      <div className="text-[12px] text-[#CBD5E1]">{tool.sub}</div>
                    </div>
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#4ADE80]" />
                  </div>
                ))}
              </div>

              <div className="hidden h-[308px] items-center justify-center lg:flex" aria-hidden="true">
                <svg viewBox="0 0 84 308" className="h-[308px] w-[84px]" fill="none">
                  <path d="M0 34 C42 34, 42 142, 78 142" stroke="#334155" strokeWidth="1.75" />
                  <path d="M0 114 C42 114, 42 150, 78 150" stroke="#334155" strokeWidth="1.75" />
                  <path d="M0 194 C42 194, 42 158, 78 158" stroke="#334155" strokeWidth="1.75" />
                  <path d="M0 274 C42 274, 42 166, 78 166" stroke="#334155" strokeWidth="1.75" />
                  <path d="M0 34 C42 34, 42 142, 78 142" stroke="#60A5FA" strokeWidth="1.75" className="flow-line" />
                  <path d="M0 114 C42 114, 42 150, 78 150" stroke="#60A5FA" strokeWidth="1.75" className="flow-line" />
                  <path d="M0 194 C42 194, 42 158, 78 158" stroke="#60A5FA" strokeWidth="1.75" className="flow-line" />
                  <path d="M0 274 C42 274, 42 166, 78 166" stroke="#60A5FA" strokeWidth="1.75" className="flow-line" />
                  <path d="M72 137 L79 142 L72 147" stroke="#60A5FA" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M72 161 L79 166 L72 171" stroke="#60A5FA" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>

              <div className="flex flex-col items-center justify-center">
                <div className="w-full rounded-2xl border border-[#3B82F6]/60 bg-[#1E293B] p-5 text-center shadow-lg">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#1D4ED8] font-mono text-[16px] font-bold text-white">
                    CO
                  </div>
                  <div className="mt-3 text-[15px] font-bold text-white">Cadence Ops</div>
                  <div className="mt-1 text-[12px] text-[#CBD5E1]">
                    QA gate, fraud audit &amp; idempotent ledger
                  </div>
                </div>
              </div>

              <div className="hidden h-[240px] items-center justify-center lg:flex" aria-hidden="true">
                <svg viewBox="0 0 84 240" className="h-[240px] w-[84px]" fill="none">
                  <path d="M4 112 C42 112, 42 54, 78 54" stroke="#334155" strokeWidth="1.75" />
                  <path d="M4 128 C42 128, 42 186, 78 186" stroke="#334155" strokeWidth="1.75" />
                  <path d="M4 112 C42 112, 42 54, 78 54" stroke="#60A5FA" strokeWidth="2" className="flow-line" />
                  <path d="M4 128 C42 128, 42 186, 78 186" stroke="#4ADE80" strokeWidth="2" className="flow-line" />
                  <path d="M72 49 L79 54 L72 59" stroke="#60A5FA" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M72 181 L79 186 L72 191" stroke="#4ADE80" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>

              <div className="space-y-4">
                <Link
                  href="/app"
                  className="block rounded-xl bg-white p-4 text-[#0F172A] transition-transform hover:-translate-y-0.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-semibold text-[#1D4ED8]">
                      For Your Ops Team
                    </span>
                    <ArrowRightIcon className="h-4 w-4 text-[#1D4ED8]" />
                  </div>
                  <div className="mt-1.5 text-[15px] font-bold">Operator Workspace (/app)</div>
                  <p className="mt-1 text-[13px] text-[#334155]">
                    Daily QA, Spark Radar, Friday Payout Close, Client Margins, and Rules.
                  </p>
                </Link>

                <Link
                  href="/portal"
                  className="block rounded-xl bg-[#F8FAFC] p-4 text-[#0F172A] transition-transform hover:-translate-y-0.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-semibold text-[#15803D]">
                      For Your Creators
                    </span>
                    <ArrowRightIcon className="h-4 w-4 text-[#15803D]" />
                  </div>
                  <div className="mt-1.5 text-[15px] font-bold">Creator Portal (/portal)</div>
                  <p className="mt-1 text-[13px] text-[#334155]">
                    Sign in to review earnings, track posting streaks, and share analytics proof.
                  </p>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================ */}
        {/* BAND 5: CONVERSION CLARITY — WHO OWNS THIS & CLEAR NEXT STEP */}
        {/* ============================================================ */}
        <section id="book-walkthrough" className="scroll-mt-20 mx-auto max-w-[1160px] px-4 py-14 sm:px-6">
          <div className="editorial-card flex flex-col justify-between gap-8 bg-[#F8FAFC] p-8 sm:flex-row sm:items-center sm:p-10">
            <div className="max-w-[620px]">
              <div className="font-mono text-[12px] font-semibold uppercase tracking-[0.06em] text-[#1D4ED8]">
                Built &amp; Deployed by Jay Singh
              </div>
              <h2 className="mt-2 text-[26px] font-bold tracking-[-0.02em] text-[#0F172A] sm:text-[32px]">
                Test it on last Friday&apos;s real payout sheet in 14 days.
              </h2>
              <p className="mt-2.5 text-[16px] leading-[1.6] text-[#334155]">
                No SaaS migration or per-seat bill. I deploy a dedicated Postgres workspace wired
                into your Discord, Airtable, and Dots or Wise accounts, and shadow-test it side by
                side against your real roster.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:shrink-0">
              <a
                href="mailto:businessjaysingh@gmail.com?subject=Cadence%20Ops%2015-Min%20Walkthrough"
                className="press-btn inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-6 py-3 text-[15px] font-semibold text-white hover:bg-[#1E40AF]"
              >
                <span>Request 15-Min Walkthrough</span>
                <ArrowRightIcon className="h-4 w-4" />
              </a>
              <Link
                href="/app"
                className="press-btn inline-flex items-center justify-center rounded-lg border border-[#CBD5E1] bg-white px-6 py-2.5 text-[14px] font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
              >
                Explore Live Workspace Demo
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
