"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Brain,
  CheckCircle2,
  Database,
  FileText,
  Layers,
  Mic,
  Quote,
  ScanText,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  CompoundPillButton,
  MarqueeStrip,
  PinwheelMark,
} from "@/components/shared/mathical-primitives";
import { PROTOTYPE_DISCLAIMER } from "@/lib/constants/cofoundx";
import { useWorkspace } from "@/hooks/use-workspace";
import { cn } from "@/lib/utils/cn";

/* ------------------------------------------------------------------ */
/*  Data (all figures below come from the CofoundX PRD v1.0)           */
/* ------------------------------------------------------------------ */

const NAV_LINKS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#metrics", label: "Targets" },
  { href: "#stack", label: "Stack" },
];

const HERO_CAPSULES = [
  { kind: "pill" as const, bg: "bg-[#504bef]", text: "text-white", label: "5 Lenses", sub: "CEO · CFO · CTO · CPO · CMO" },
  { kind: "circle" as const },
  { kind: "pill" as const, bg: "bg-[#e0ef4a]", text: "text-black", label: "8 Stages", sub: "Idea to Growth" },
  { kind: "pill" as const, bg: "bg-[#ffb249]", text: "text-black", label: "Multimodal", sub: "Text · Voice · OCR · Docs" },
  { kind: "pinwheel" as const },
  { kind: "pill" as const, bg: "bg-[#fff4c4]", text: "text-black", label: "Grounded", sub: "Founder confirmed" },
];

const TESTIMONIAL_ROWS = [
  {
    id: "row-1",
    align: "left" as const,
    ringBg: "bg-[#fff4c4]",
    bubbleBg: "bg-[#282828]",
    bubbleText: "text-[#fff4c4]",
    quoteColor: "#fff4c4",
    tag: "Context before advice",
    quote:
      "Every time I ask generic AI for startup advice, I get textbook fluff—because it forgets our runway, pilot debriefs, and what stalled last week.",
  },
  {
    id: "row-2",
    align: "right" as const,
    ringBg: "bg-[#f67adf]",
    bubbleBg: "bg-[#f67adf]",
    bubbleText: "text-black",
    quoteColor: "#000000",
    tag: "Five executive perspectives",
    quote:
      "I don't just want a single chatbot reply. I want a CFO watching burn, a CTO guarding scope, and a CPO diagnosing week-3 drop-off—reading one memory.",
  },
  {
    id: "row-3",
    align: "left" as const,
    ringBg: "bg-[#e0ef4a]",
    bubbleBg: "bg-[#e0ef4a]",
    bubbleText: "text-black",
    quoteColor: "#000000",
    tag: "Evidence before decisions",
    quote:
      "Before I commit the sprint, show me the exact customer voice note, funnel screenshot, or billing PDF behind it—and let me confirm before saving.",
  },
];

// PRD §2.3: Idea → Validation → MVP → Early Users → Revenue → PMF → Fundraising → Growth
const LIFECYCLE_PILL_BARS = [
  { label: "Idea", primary: 22, secondary: 14, accent: 0, total: "Stage 1" },
  { label: "Validation", primary: 32, secondary: 18, accent: 8, total: "Stage 2" },
  { label: "MVP", primary: 42, secondary: 22, accent: 12, total: "Stage 3" },
  { label: "Early users", primary: 54, secondary: 24, accent: 16, total: "184 WAU · you are here", active: true },
  { label: "Revenue", primary: 64, secondary: 26, accent: 18, total: "$4.5K MRR" },
  { label: "PMF", primary: 72, secondary: 28, accent: 20, total: "Target" },
  { label: "Fundraising", primary: 80, secondary: 28, accent: 22, total: "Readiness" },
  { label: "Growth", primary: 88, secondary: 30, accent: 24, total: "Scale" },
];

const EXECUTIVE_RANGE_BARS = [
  { role: "CEO", href: "/executives/ceo", focus: "Strategy & positioning", start: 8, width: 72, tag: "Grounded" },
  { role: "CFO", href: "/executives/cfo", focus: "11-month runway & pricing", start: 18, width: 66, tag: "Grounded" },
  { role: "CTO", href: "/executives/cto", focus: "CSV mapper & PWA cache", start: 12, width: 62, tag: "Grounded" },
  { role: "CPO", href: "/executives/cpo", focus: "Fix week-3 drop-off", start: 22, width: 74, tag: "High focus" },
  { role: "CMO", href: "/executives/cmo", focus: "Guild webinars under $250 CAC", start: 16, width: 58, tag: "Grounded" },
];

const EVAL_PILL_BARS = [
  { label: "Precision@5", baseline: 61, primary: 88, target: 85, targetLabel: "≥85%" },
  { label: "Recall", baseline: 54, primary: 84, target: 0, targetLabel: "Benchmark" },
  { label: "Grounded", baseline: 68, primary: 92, target: 90, targetLabel: "≥90%" },
  { label: "Stage sync", baseline: 64, primary: 85, target: 80, targetLabel: "≥80%" },
  { label: "OCR / STT", baseline: 0, primary: 91, target: 90, targetLabel: "≥90%" },
];

// PRD §3.1 request flow, condensed
const PIPELINE_STEPS = [
  { icon: Upload, title: "Send an update", body: "Type, record a voice note, or drop in a screenshot, PDF or URL. Files are checked for type and size first.", bg: "bg-[#fff4c4]", fg: "text-black" },
  { icon: ScanText, title: "Turn it into text", body: "PaddleOCR and PyMuPDF read documents and screenshots. Whisper transcribes voice. You review the result before it is saved.", bg: "bg-[#e0ef4a]", fg: "text-black" },
  { icon: Search, title: "Find what matters", body: "pgvector searches your company memory for the decisions, metrics and customer notes that relate to the question.", bg: "bg-[#ffb249]", fg: "text-black" },
  { icon: Brain, title: "Ask the right executive", body: "LangGraph routes to the CEO, CFO, CTO, CPO or CMO view—or you call one with @CFO. All of them read the same memory.", bg: "bg-[#504bef]", fg: "text-white" },
  { icon: Quote, title: "Show the evidence", body: "Every answer links to the memory entries behind it. If memory is thin, you see a low-confidence flag instead of a confident guess.", bg: "bg-[#f67adf]", fg: "text-black" },
];

// PRD §2.3 success metrics
const METRICS = [
  { value: 85, prefix: "≥", suffix: "%", label: "Precision@5", note: "Retrieval on a hand-labelled validation set", bg: "bg-[#e0ef4a]", fg: "text-black" },
  { value: 90, prefix: "≥", suffix: "%", label: "Groundedness", note: "Reviewed answers that cite company memory", bg: "bg-[#f67adf]", fg: "text-black" },
  { value: 90, prefix: "≥", suffix: "%", label: "OCR + speech accuracy", note: "Word-level, on founder-style samples", bg: "bg-[#ffb249]", fg: "text-black" },
  { value: 80, prefix: "≥", suffix: "%", label: "Stage agreement", note: "Lifecycle stage vs. human labels", bg: "bg-[#504bef]", fg: "text-white" },
  { value: 5, prefix: "<", suffix: "s", label: "Chat latency", note: "End to end, standard chat turns", bg: "bg-[#fff4c4]", fg: "text-black" },
];

const STACK_GROUPS = [
  { title: "Frontend", items: ["Next.js", "React", "TypeScript", "Tailwind CSS"] },
  { title: "Backend", items: ["FastAPI", "REST / JSON", "OpenAPI docs"] },
  { title: "AI layer", items: ["LangGraph", "LangChain", "OpenAI SDK", "Hugging Face", "Whisper", "PaddleOCR", "PyMuPDF"] },
  { title: "Data", items: ["PostgreSQL", "pgvector", "Redis", "Object storage"] },
  { title: "Ship", items: ["Docker", "GitHub Actions", "Vercel"] },
];

// PRD §2.5 MoSCoW
const SCOPE = [
  { title: "Must have", bg: "bg-[#e0ef4a]", fg: "text-black", items: ["Text, voice, image and document input", "Company memory with RAG", "Lifecycle stage tracker", "Evaluation report"] },
  { title: "Should have", bg: "bg-[#f67adf]", fg: "text-black", items: ["Five executive perspectives", "Fundraising readiness", "Customer & competitor workspace", "Redis job queue"] },
  { title: "Could have", bg: "bg-[#ffb249]", fg: "text-black", items: ["Investor matching", "CRO and COO lenses", "Provider routing", "Calendar / CRM connectors"] },
  { title: "Not in this MVP", bg: "bg-[#282828]", fg: "text-white", items: ["Native mobile app", "Team accounts & RBAC", "Bank integrations", "Actions without founder approval"] },
];

const SOLID_PILL_WORDS = [
  { word: "Ground", bg: "bg-[#e0ef4a]", text: "text-black" },
  { word: "every", bg: "bg-black", text: "text-white" },
  { word: "decision", bg: "bg-[#fff4c4]", text: "text-black" },
  { word: "__pinwheel__", bg: "bg-[#f67adf]", text: "text-black" },
  { word: "in", bg: "bg-[#f67adf]", text: "text-black" },
  { word: "real", bg: "bg-black", text: "text-white" },
  { word: "company", bg: "bg-[#fff4c4]", text: "text-black" },
  { word: "memory", bg: "bg-[#ffb249]", text: "text-black" },
  { word: "today", bg: "bg-[#f67adf]", text: "text-black" },
];

/* ------------------------------------------------------------------ */
/*  Small helpers                                                      */
/* ------------------------------------------------------------------ */

function useInView<T extends HTMLElement>(threshold = 0.3) {
  const ref = React.useRef<T | null>(null);
  const [seen, setSeen] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [seen, threshold]);
  return { ref, seen };
}

/** Counts up once when scrolled into view. Jumps straight to the value if the user prefers reduced motion. */
function CountUp({ to, prefix = "", suffix = "" }: { to: number; prefix?: string; suffix?: string }) {
  const { ref, seen } = useInView<HTMLSpanElement>();
  const [n, setN] = React.useState(0);

  React.useEffect(() => {
    if (!seen) return;
    let raf = 0;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      raf = requestAnimationFrame(() => setN(to));
      return () => cancelAnimationFrame(raf);
    }
    const start = performance.now();
    const duration = 1100;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setN(Math.round(to * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [seen, to]);

  return (
    <span ref={ref} aria-label={`${prefix}${to}${suffix}`}>
      {prefix}
      {n}
      {suffix}
    </span>
  );
}

function SectionHeading({ chip, chipColor = "text-[#f67adf]", title, className }: { chip: string; chipColor?: string; title: string; className?: string }) {
  return (
    <div className={className}>
      <span className={cn("rounded-full bg-[#191919] px-3 py-1 text-xs font-bold", chipColor)}>{chip}</span>
      <h2 className="mt-3 max-w-3xl text-3xl font-black tracking-tight text-white sm:text-5xl">{title}</h2>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export function CofoundXLandingPage() {
  const [scrollRatio, setScrollRatio] = React.useState(0);
  const [progress, setProgress] = React.useState(0);
  const [hoveredBar, setHoveredBar] = React.useState<number | null>(3);
  const [hoveredEval, setHoveredEval] = React.useState<number | null>(2);
  const trackRef = React.useRef<HTMLDivElement | null>(null);
  const { hydrated, authToken } = useWorkspace();

  React.useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrollRatio(Math.min(1, Math.max(0, y / 340)));
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? Math.min(1, y / max) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollGallery = (dir: -1 | 1) => {
    trackRef.current?.scrollBy({ left: dir * 560, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen scroll-smooth bg-black text-white selection:bg-[#f67adf] selection:text-black">
      {/* Skip link */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#e0ef4a] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-black"
      >
        Skip to content
      </a>

      {/* Sticky navbar with reading-progress line */}
      <nav className="sticky top-0 z-40 h-[72px] w-full bg-black/80 backdrop-blur-md" aria-label="Primary">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Link href="/" aria-label="CofoundX home" className="rounded-full focus-visible:outline-2 focus-visible:outline-[#f67adf]">
              <PinwheelMark className="h-9 w-9" color="#f67adf" />
            </Link>
            <Link
              href="/dashboard"
              className={cn(
                "text-xl font-black tracking-tighter text-[#f67adf] transition-all duration-300 sm:text-2xl",
                scrollRatio > 0.25 ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-2 opacity-0"
              )}
            >
              cofoundx
            </Link>
          </div>

          <ul className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  className="rounded-full px-4 py-2 text-sm font-medium text-white/80 transition-colors hover:bg-[#191919] hover:text-white focus-visible:outline-2 focus-visible:outline-[#f67adf]"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2">
            {!hydrated ? (
              // Auth session is still being restored: reserve the space instead
              // of flashing the wrong set of buttons.
              <span aria-hidden="true" className="h-10 w-40 sm:w-56" />
            ) : authToken ? (
              <Link
                href="/dashboard"
                className="inline-flex h-10 items-center justify-center rounded-full bg-[#f67adf] px-4 text-xs font-bold uppercase tracking-wide text-black transition-colors hover:bg-[#c756b6] sm:px-5 sm:text-sm"
              >
                Workspace
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex h-10 items-center justify-center rounded-full border border-[#3a3a3a] bg-[#191919] px-4 text-xs font-bold uppercase tracking-wide text-[#fff4c4] transition-colors hover:bg-[#282828] sm:px-5 sm:text-sm"
                >
                  Sign In
                </Link>
                <Link
                  href="/onboarding"
                  className="inline-flex h-10 items-center justify-center rounded-full bg-[#504bef] px-4 text-xs font-bold uppercase tracking-wide text-white transition-colors hover:bg-[#302e90] sm:px-5 sm:text-sm"
                >
                  Onboarding
                </Link>
              </>
            )}
          </div>
        </div>
        <div className="absolute bottom-0 left-0 h-[3px] w-full bg-transparent" aria-hidden="true">
          <div className="h-full origin-left bg-[#e0ef4a]" style={{ transform: `scaleX(${progress})` }} />
        </div>
      </nav>

      <main id="main" className="mx-auto max-w-[1440px] space-y-12 px-3 pb-10 sm:space-y-16 sm:px-6">
        {/* 1. Hero */}
        <section className="space-y-8 pt-2 sm:space-y-10 sm:pt-4">
          <div className="overflow-hidden">
            <h1
              className="select-none text-center font-black lowercase leading-[0.82] tracking-[-0.05em] text-[#f67adf] transition-transform duration-300"
              style={{ fontSize: "clamp(3.6rem, 17vw, 13.5rem)", transform: `scale(${1 - scrollRatio * 0.04})` }}
            >
              cofoundx
            </h1>
          </div>

          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-5">
              <p className="max-w-lg text-lg leading-7 text-white">
                The AI co-founder that remembers your startup. Send it text, voice notes, screenshots and
                documents, then get advice from five executive perspectives that cite your own history.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/onboarding"
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-[#e0ef4a] px-6 text-sm font-black uppercase tracking-wide text-black transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Start guided onboarding
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-[#191919] px-6 text-sm font-bold text-[#fff4c4] transition-colors hover:bg-[#282828] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Explore the demo workspace
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-[#191919] px-3.5 py-1.5 text-xs font-medium text-[#fff4c4]">
                Research &amp; decision-support prototype
              </span>
              <span className="rounded-full bg-[#191919] px-3.5 py-1.5 text-xs font-medium text-[#e0ef4a]">
                Demo workspace included
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {HERO_CAPSULES.map((item, idx) => {
              if (item.kind === "circle") {
                return (
                  <div key={idx} className="flex h-44 items-center justify-center rounded-full bg-[#fff4c4] p-4 text-black sm:h-52">
                    <div className="relative flex h-36 w-36 items-center justify-center">
                      <svg viewBox="0 0 140 140" className="absolute inset-0 h-full w-full animate-spin-slow motion-reduce:animate-none" aria-hidden="true">
                        <defs>
                          <path id="cofoundxCircleText" d="M 70, 70 m -50, 0 a 50,50 0 1,1 100,0 a 50,50 0 1,1 -100,0" />
                        </defs>
                        <text fill="#000000" fontSize="11.5" fontWeight="700" letterSpacing="1.4">
                          <textPath href="#cofoundxCircleText">CONTEXT FIRST · EVIDENCE DRIVEN ·</textPath>
                        </text>
                      </svg>
                      <PinwheelMark className="h-12 w-12" color="#f67adf" />
                    </div>
                  </div>
                );
              }
              if (item.kind === "pinwheel") {
                return (
                  <div key={idx} className="flex h-44 items-center justify-center sm:h-52" aria-hidden="true">
                    <PinwheelMark className="h-36 w-36 animate-spin-slow motion-reduce:animate-none sm:h-44 sm:w-44" color="#f67adf" />
                  </div>
                );
              }
              return (
                <div
                  key={idx}
                  className={cn(
                    "flex h-44 flex-col justify-between rounded-[48px] p-5 transition-transform duration-200 hover:-translate-y-1 sm:h-52",
                    item.bg,
                    item.text
                  )}
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider opacity-75">CofoundX core</span>
                  <div>
                    <p className="text-2xl font-black leading-none tracking-tight">{item.label}</p>
                    <p className="mt-1.5 text-xs font-medium opacity-85">{item.sub}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 2. Value proposition */}
        <section className="rounded-[24px] bg-[#fff4c4] px-6 py-12 text-black sm:px-12 sm:py-16">
          <div className="mx-auto max-w-5xl space-y-8 text-center">
            <h2 className="flex flex-wrap items-center justify-center gap-x-3 gap-y-3 text-4xl font-black leading-[0.95] tracking-tight sm:text-6xl lg:text-[74px]">
              <span>What</span>
              <span className="inline-block h-10 rounded-full bg-[#f67adf] transition-all duration-300 sm:h-14" style={{ width: `${56 + Math.round(scrollRatio * 36)}px` }} aria-hidden="true" />
              <span>if</span>
              <span>you</span>
              <span className="inline-block h-10 w-16 rounded-full bg-[#ffb249] sm:h-14 sm:w-24" aria-hidden="true" />
              <span>could</span>
              <span>run</span>
              <span>your</span>
              <span className="inline-block h-10 w-20 rounded-full bg-[#504bef] sm:h-14 sm:w-28" aria-hidden="true" />
              <span>startup</span>
              <span>with</span>
              <PinwheelMark className="h-10 w-10 sm:h-14 sm:w-14" color="#f67adf" />
              <span>five</span>
              <span>executive</span>
              <span className="inline-block h-10 w-14 rounded-full bg-[#9f8b71] sm:h-14 sm:w-20" aria-hidden="true" />
              <span>minds</span>
              <span>in</span>
              <span className="inline-block h-10 w-16 rounded-full bg-black sm:h-14 sm:w-24" aria-hidden="true" />
              <span>one</span>
              <span>memory?</span>
            </h2>

            <p className="mx-auto max-w-xl text-base font-medium text-black/80">
              Stop repeating your metrics, customer calls and constraints in every chat. Every perspective reads one
              verified workspace, so the advice fits your startup instead of startups in general.
            </p>

            <div className="flex justify-center pt-2">
              <CompoundPillButton href="/dashboard" label="Open workspace" pillBg="bg-[#464646]" pillText="text-[#fff4c4]" circleBg="bg-[#504bef]" circleText="text-white" />
            </div>
          </div>
        </section>

        {/* 3. Quote bubbles */}
        <section className="space-y-5" aria-label="Problems CofoundX solves">
          {TESTIMONIAL_ROWS.map((row, idx) => {
            const medallion = (
              <div className={cn("flex h-48 w-48 shrink-0 items-center justify-center rounded-full p-4 sm:h-64 sm:w-64 lg:h-72 lg:w-72", row.ringBg)}>
                <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-black/90 p-6 text-center text-white">
                  {idx === 0 && <Database className="h-10 w-10 text-[#fff4c4]" aria-hidden="true" />}
                  {idx === 1 && <Layers className="h-10 w-10 text-[#f67adf]" aria-hidden="true" />}
                  {idx === 2 && <CheckCircle2 className="h-10 w-10 text-[#e0ef4a]" aria-hidden="true" />}
                  <span className="mt-3 text-sm font-bold text-white/90">{row.tag}</span>
                </div>
              </div>
            );

            const bubble = (
              <figure className={cn("flex flex-1 flex-col justify-between rounded-[32px] px-8 py-8 sm:px-14 sm:py-12 lg:rounded-[180px]", row.bubbleBg, row.bubbleText)}>
                <span className="select-none text-5xl font-black leading-none" style={{ color: row.quoteColor }} aria-hidden="true">
                  &ldquo;
                </span>
                <blockquote className="mt-2 text-lg font-medium leading-relaxed sm:text-xl lg:text-[22px]">{row.quote}</blockquote>
              </figure>
            );

            return (
              <div key={row.id} className="flex flex-col items-center gap-4 lg:flex-row lg:items-stretch">
                {row.align === "left" ? (
                  <>
                    {medallion}
                    {bubble}
                  </>
                ) : (
                  <>
                    <div className="order-2 flex flex-1 lg:order-1">{bubble}</div>
                    <div className="order-1 lg:order-2">{medallion}</div>
                  </>
                )}
              </div>
            );
          })}
        </section>

        <MarqueeStrip phrases={["PLAN SMARTER", "CONTEXT FIRST", "EVIDENCE DRIVEN"]} />

        {/* 4. How it works (PRD §3.1) */}
        <section id="how-it-works" className="scroll-mt-24 space-y-8">
          <SectionHeading chip="How it works" chipColor="text-[#e0ef4a]" title="From a voice note to a cited answer in five steps." />
          <ol className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
            {PIPELINE_STEPS.map((step, i) => {
              const Icon = step.icon;
              return (
                <li key={step.title} className={cn("flex flex-col gap-4 rounded-[32px] p-6 transition-transform duration-200 hover:-translate-y-1", step.bg, step.fg)}>
                  <div className="flex items-center justify-between">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/85 text-white">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-black opacity-70">{i + 1} of 5</span>
                  </div>
                  <h3 className="text-xl font-black leading-tight tracking-tight">{step.title}</h3>
                  <p className="text-sm font-medium leading-6 opacity-85">{step.body}</p>
                </li>
              );
            })}
          </ol>
          <p className="max-w-2xl text-sm leading-6 text-white/70">
            Heavy jobs such as long documents run in the background through a Redis queue, so the chat never blocks.
            Raw files are kept only when they are needed for long-term memory.
          </p>
        </section>

        {/* 5. Interactive showcase */}
        <section className="space-y-4" aria-label="Interactive product views">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SectionHeading chip="Inside CofoundX" title="Interactive startup operating views" />
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => scrollGallery(-1)} aria-label="Scroll showcase left" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#282828] text-white hover:bg-[#464646] focus-visible:outline-2 focus-visible:outline-[#f67adf]">
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => scrollGallery(1)} aria-label="Scroll showcase right" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#f67adf] text-black hover:bg-[#c756b6] focus-visible:outline-2 focus-visible:outline-white">
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div ref={trackRef} className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4" tabIndex={0} aria-label="Product view gallery, scrollable">
            {/* Lifecycle */}
            <div className="flex min-w-[320px] snap-start flex-col justify-between rounded-[24px] bg-[#f67adf] p-6 text-black sm:min-w-[620px] sm:p-8 lg:min-w-[780px]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold opacity-80">Where is my startup right now? (demo workspace sample)</p>
                  <h3 className="mt-1 text-2xl font-black uppercase tracking-tight">8-stage lifecycle &amp; pilot momentum</h3>
                </div>
                <Link href="/dashboard" className="rounded-full bg-black px-4 py-2 text-xs font-bold uppercase text-white hover:bg-[#282828]">
                  Open dashboard
                </Link>
              </div>

              <div className="mt-6 grid h-64 grid-cols-8 items-end gap-2 pt-6 sm:gap-3">
                {LIFECYCLE_PILL_BARS.map((bar, i) => {
                  const active = hoveredBar === i;
                  return (
                    <button
                      key={bar.label}
                      type="button"
                      onMouseEnter={() => setHoveredBar(i)}
                      onFocus={() => setHoveredBar(i)}
                      onClick={() => setHoveredBar(i)}
                      aria-label={`${bar.label}: ${bar.total}`}
                      aria-pressed={active}
                      className="group relative flex h-full cursor-pointer flex-col items-center justify-end gap-2 rounded-full focus-visible:outline-2 focus-visible:outline-black"
                    >
                      {active && (
                        <div className="absolute -top-3 z-10 whitespace-nowrap rounded-full bg-black px-2.5 py-1 text-[10px] font-bold text-[#fff4c4]">{bar.total}</div>
                      )}
                      <div className="flex h-48 w-full flex-col items-center justify-end gap-0.5">
                        {bar.accent > 0 && <div className="w-full max-w-[44px] rounded-full bg-black transition-all" style={{ height: `${bar.accent}%` }} />}
                        <div className="w-full max-w-[44px] rounded-full bg-[#504bef] transition-all" style={{ height: `${bar.secondary}%` }} />
                        <div className="w-full max-w-[44px] rounded-full bg-[#e0ef4a] transition-all" style={{ height: `${bar.primary}%` }} />
                      </div>
                      <span className={cn("text-[10px] font-bold leading-tight", bar.active ? "underline decoration-2" : "opacity-80")}>{bar.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-4 text-[11px] font-bold">
                <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-[#e0ef4a]" />Core traction</span>
                <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-[#504bef]" />Activation readiness</span>
                <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-black" />Verified memory depth</span>
              </div>
            </div>

            {/* Executives */}
            <div className="flex min-w-[320px] snap-start flex-col justify-between rounded-[24px] bg-[#fff4c4] p-6 text-black sm:min-w-[600px] sm:p-8 lg:min-w-[740px]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold opacity-75">Virtual executive team, shared memory</p>
                  <h3 className="mt-1 text-2xl font-black uppercase tracking-tight">Five functional reasoning lenses</h3>
                </div>
                <Link href="/executives" className="rounded-full bg-[#464646] px-4 py-2 text-xs font-bold uppercase text-[#fff4c4] hover:bg-black">
                  Explore roles
                </Link>
              </div>
              <div className="mt-6 space-y-3">
                {EXECUTIVE_RANGE_BARS.map((row) => (
                  <Link key={row.role} href={row.href} className="block rounded-2xl bg-black/5 p-3 transition-colors hover:bg-black/10 focus-visible:outline-2 focus-visible:outline-black">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                      <span>{row.role}: {row.focus}</span>
                      <span className="shrink-0 rounded-full bg-[#9f8b71] px-2.5 py-0.5 text-[10px] uppercase text-black">{row.tag}</span>
                    </div>
                    <div className="relative mt-2 h-5 w-full overflow-hidden rounded-full bg-black/10 p-0.5">
                      <div className="h-full rounded-full bg-[#9f8b71]" style={{ marginLeft: `${row.start}%`, width: `${row.width}%` }} />
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            {/* Eval */}
            <div className="flex min-w-[320px] snap-start flex-col justify-between rounded-[24px] bg-[#504bef] p-6 text-white sm:min-w-[600px] sm:p-8 lg:min-w-[740px]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-white/80">PRD targets vs. example demo measurements</p>
                  <h3 className="mt-1 text-2xl font-black uppercase tracking-tight">Retrieval &amp; groundedness eval</h3>
                </div>
                <Link href="/evaluations" className="rounded-full bg-[#e0ef4a] px-4 py-2 text-xs font-bold uppercase text-black hover:bg-[#fff4c4]">
                  Open eval center
                </Link>
              </div>

              <div className="mt-6 grid h-64 grid-cols-5 items-end gap-3 pt-6">
                {EVAL_PILL_BARS.map((item, idx) => {
                  const active = hoveredEval === idx;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onMouseEnter={() => setHoveredEval(idx)}
                      onFocus={() => setHoveredEval(idx)}
                      onClick={() => setHoveredEval(idx)}
                      aria-label={`${item.label}: demo ${item.primary}%, target ${item.targetLabel}`}
                      aria-pressed={active}
                      className="relative flex h-full cursor-pointer flex-col items-center justify-end gap-2 rounded-full focus-visible:outline-2 focus-visible:outline-white"
                    >
                      {active && (
                        <div className="absolute -top-3 z-10 whitespace-nowrap rounded-full bg-black px-2.5 py-1 text-[10px] font-bold text-[#e0ef4a]">
                          Demo {item.primary}% · Target {item.targetLabel}
                        </div>
                      )}
                      <div className="relative flex h-48 w-full items-end justify-center gap-1.5">
                        {item.target > 0 && (
                          <span
                            className="pointer-events-none absolute left-0 right-0 border-t-2 border-dashed border-white/70"
                            style={{ bottom: `${item.target}%` }}
                            aria-hidden="true"
                          />
                        )}
                        {item.baseline > 0 && <div className="w-5 rounded-full bg-[#ffb249] sm:w-7" style={{ height: `${item.baseline}%` }} title={`Baseline: ${item.baseline}%`} />}
                        <div className="w-5 rounded-full bg-[#e0ef4a] sm:w-7" style={{ height: `${item.primary}%` }} title={`Primary RAG: ${item.primary}%`} />
                      </div>
                      <span className="text-center text-[10px] font-bold leading-tight text-white/90">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-4 text-[11px] font-bold">
                <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-[#ffb249]" />Keyword baseline (demo)</span>
                <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-[#e0ef4a]" />pgvector + RAG (demo)</span>
                <span className="flex items-center gap-1.5"><span className="h-0 w-4 border-t-2 border-dashed border-white/70" />PRD target</span>
              </div>
            </div>

            {/* Memory pipeline */}
            <div className="flex min-w-[280px] snap-start flex-col justify-between rounded-[24px] bg-[#e0ef4a] p-6 text-black sm:min-w-[340px] sm:p-8">
              <div className="space-y-3">
                <span className="inline-block rounded-full bg-black px-3 py-1 text-[10px] font-bold uppercase text-[#e0ef4a]">Founder approved</span>
                <h3 className="text-2xl font-black uppercase leading-tight tracking-tight">Multimodal memory pipeline</h3>
                <p className="text-xs font-medium leading-5 text-black/80">
                  Submit text updates, voice debriefs, screenshots, PDFs or URLs. You review what was extracted before anything is saved.
                </p>
              </div>
              <div className="space-y-2 py-4">
                <div className="flex items-center gap-2 rounded-full bg-black/10 px-3.5 py-2 text-xs font-bold"><Mic className="h-4 w-4" aria-hidden="true" /> Voice note transcript review</div>
                <div className="flex items-center gap-2 rounded-full bg-black/10 px-3.5 py-2 text-xs font-bold"><FileText className="h-4 w-4" aria-hidden="true" /> PDF, CSV and OCR extract</div>
              </div>
              <Link href="/memory" className="inline-flex items-center justify-between rounded-full bg-black px-5 py-3 text-xs font-bold uppercase text-white hover:bg-[#282828]">
                Review memory
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        <MarqueeStrip phrases={["CONTEXT BEFORE ADVICE", "FOUNDER APPROVED"]} />

        {/* 6. Success metrics (PRD §2.3) */}
        <section id="metrics" className="scroll-mt-24 space-y-8">
          <SectionHeading chip="Measured, not claimed" chipColor="text-[#ffb249]" title="Five targets the system has to hit." />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {METRICS.map((m) => (
              <div key={m.label} className={cn("flex min-h-[220px] flex-col justify-between rounded-[32px] p-6", m.bg, m.fg)}>
                <p className="text-5xl font-black tracking-tight sm:text-6xl">
                  <CountUp to={m.value} prefix={m.prefix} suffix={m.suffix} />
                </p>
                <div>
                  <h3 className="text-lg font-black leading-tight">{m.label}</h3>
                  <p className="mt-1 text-xs font-medium leading-5 opacity-80">{m.note}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="max-w-2xl text-sm leading-6 text-white/70">
            Retrieval is compared against a plain keyword-search baseline, and the final report shows both a well-grounded and a
            poorly grounded answer side by side so failure modes stay visible.
          </p>
        </section>

        {/* 7. Scope */}
        <section className="space-y-8" aria-label="Scope">
          <SectionHeading chip="Scope" title="What ships in the MVP, and what does not." />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {SCOPE.map((col) => (
              <div key={col.title} className={cn("rounded-[32px] p-6", col.bg, col.fg)}>
                <h3 className="text-xl font-black tracking-tight">{col.title}</h3>
                <ul className="mt-4 space-y-2.5">
                  {col.items.map((it) => (
                    <li key={it} className="flex items-start gap-2 text-sm font-medium leading-5">
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-current opacity-70" aria-hidden="true" />
                      {it}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* 8. Stack */}
        <section id="stack" className="scroll-mt-24 space-y-8">
          <SectionHeading chip="Under the hood" chipColor="text-[#fff4c4]" title="One Python pipeline, one TypeScript interface." />
          <div className="grid gap-4 rounded-[24px] bg-[#191919] p-6 sm:p-10 md:grid-cols-2 lg:grid-cols-5">
            {STACK_GROUPS.map((g) => (
              <div key={g.title} className="space-y-3">
                <h3 className="text-sm font-bold text-white/60">{g.title}</h3>
                <ul className="flex flex-wrap gap-2">
                  {g.items.map((it, i) => (
                    <li
                      key={it}
                      className={cn(
                        "rounded-full px-3.5 py-1.5 text-sm font-bold",
                        ["bg-[#e0ef4a] text-black", "bg-[#f67adf] text-black", "bg-[#fff4c4] text-black", "bg-[#ffb249] text-black", "bg-[#504bef] text-white"][(i + g.title.length) % 5]
                      )}
                    >
                      {it}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* 9. Value proposition 2 */}
        <section className="space-y-10 rounded-[24px] bg-[#9f8b71] p-6 text-black sm:p-12">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-md text-base font-medium leading-6 text-black">
              Stop guessing which bottleneck matters next. Discuss decisions with @CFO, @CTO, @CPO, @CMO or @CEO, backed by clickable memory citations.
            </p>
            <CompoundPillButton href="/chat" label="Launch chat" pillBg="bg-[#464646]" pillText="text-[#fff4c4]" circleBg="bg-[#fff4c4]" circleText="text-black" />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3.5" aria-label="Ground every decision in real company memory today">
            {SOLID_PILL_WORDS.map((item, idx) =>
              item.word === "__pinwheel__" ? (
                <span key={idx} aria-hidden="true" className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#f67adf] sm:h-20 sm:w-20">
                  <PinwheelMark className="h-10 w-10 sm:h-12 sm:w-12" color="#000000" />
                </span>
              ) : (
                <span
                  key={idx}
                  aria-hidden="true"
                  className={cn("inline-flex items-center rounded-full px-6 py-2.5 text-3xl font-black leading-none tracking-tight sm:px-8 sm:py-3.5 sm:text-5xl lg:text-[64px]", item.bg, item.text)}
                >
                  {item.word}
                </span>
              )
            )}
          </div>
        </section>

        {/* 11. Responsible AI */}
        <section className="grid gap-4 rounded-[24px] bg-[#fff4c4] p-6 text-black sm:p-12 lg:grid-cols-[auto_1fr] lg:items-center lg:gap-10">
          <span className="flex h-24 w-24 items-center justify-center rounded-full bg-black text-[#fff4c4] sm:h-32 sm:w-32">
            <ShieldCheck className="h-10 w-10 sm:h-14 sm:w-14" aria-hidden="true" />
          </span>
          <div className="space-y-3">
            <h2 className="text-3xl font-black leading-tight tracking-tight sm:text-4xl">You stay in charge of every decision.</h2>
            <p className="max-w-3xl text-base font-medium leading-7 text-black/80">
              Each startup gets its own isolated workspace, and your data is never used to answer another founder. Nothing is saved
              to memory until you confirm it, and no action runs without your approval. When memory lacks the context to answer,
              CofoundX says so instead of guessing.
            </p>
            <p className="text-sm font-medium text-black/70">
              CofoundX is a research and education prototype, not a certified business, legal or financial advisor.
            </p>
          </div>
        </section>

        {/* 12. Final CTA */}
        <section className="flex flex-col justify-between gap-10 rounded-[24px] bg-[#191919] p-6 sm:p-12">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <p className="max-w-sm text-base leading-6 text-white/90">
              CofoundX shows exactly where your startup stands and surfaces grounded insights, so every consequential move stays under your control.
            </p>
            <Link href="/onboarding" className="inline-flex items-center gap-1.5 rounded-full bg-[#282828] px-4 py-2 text-xs font-bold uppercase text-[#fff4c4] hover:bg-[#464646]">
              <Sparkles className="h-3.5 w-3.5 text-[#f67adf]" aria-hidden="true" />
              Try guided onboarding
            </Link>
          </div>

          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <p className="select-none text-5xl font-black uppercase leading-[0.85] tracking-tight text-[#464646] sm:text-7xl lg:text-[108px]" aria-hidden="true">
              GET STARTED
            </p>
            <Link href="/dashboard" className="group inline-flex items-center gap-3 self-start lg:self-end">
              <span className="flex h-20 w-20 items-center justify-center rounded-full bg-[#f67adf] text-black transition-transform duration-150 group-hover:scale-105 sm:h-24 sm:w-24">
                <ArrowRight className="h-9 w-9" aria-hidden="true" />
              </span>
              <span className="flex h-20 items-center justify-center rounded-full bg-[#e0ef4a] px-10 text-lg font-black uppercase tracking-wide text-black transition-transform duration-150 group-hover:translate-x-1 sm:h-24 sm:px-14 sm:text-xl">
                Enter CofoundX
              </span>
            </Link>
          </div>
        </section>

        {/* 13. Footer */}
        <footer className="space-y-6 rounded-[24px] bg-[#504bef] p-6 text-white sm:p-10">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-5 text-sm font-medium">
              {[
                ["/dashboard", "Dashboard"],
                ["/chat", "Co-founder chat"],
                ["/memory", "Company memory"],
                ["/evaluations", "Evaluations"],
                ["/settings", "Settings"],
              ].map(([href, label]) => (
                <Link key={href} href={href} className="inline-flex items-center gap-1 hover:underline focus-visible:outline-2 focus-visible:outline-white">
                  {label} <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ))}
            </div>
            <span className="text-sm font-bold">©2026 CofoundX</span>
          </div>
          <p className="border-t border-white/20 pt-4 text-xs leading-5 text-white/85">{PROTOTYPE_DISCLAIMER}</p>
        </footer>
      </main>
    </div>
  );
}