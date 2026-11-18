


"use client";

import { useState } from "react";
import Link from "next/link";
import {
  LayoutGrid, Sparkles, ClipboardList, BarChart3, ShieldCheck, Zap, Users, ChevronDown,
  CheckCircle2, Mail, ArrowRight,
} from "lucide-react";

const FEATURES = [
  { icon: Sparkles, title: "AI-powered screening", desc: "Every CV is analyzed and matched against your job criteria automatically, in seconds." },
  { icon: ClipboardList, title: "Centralized evaluation", desc: "One dashboard for every application — shortlisted, needs review, or rejected, always up to date." },
  { icon: BarChart3, title: "Real business analytics", desc: "Track hiring funnels, match scores, and recruitment performance with clean, modern charts." },
  { icon: Zap, title: "Automated workflows", desc: "From CV intake to candidate notification, the busywork runs itself in the background." },
  { icon: ShieldCheck, title: "Secure by design", desc: "Role-based access and protected data, so only your team ever sees candidate information." },
  { icon: Users, title: "Built for HR teams", desc: "Invite teammates, assign roles, and collaborate on hiring decisions in one shared workspace." },
];

const PLANS = [
  { name: "Starter", price: "$0", period: "/mo", desc: "For small teams getting started.", features: ["Up to 25 candidates/mo", "1 active job posting", "Basic analytics", "Email support"], cta: "Start free" },
  { name: "Growth", price: "$49", period: "/mo", desc: "For growing recruitment teams.", features: ["Unlimited candidates", "Unlimited job postings", "Advanced analytics", "AI screening", "Priority support"], cta: "Start free trial", highlighted: true },
  { name: "Enterprise", price: "Custom", period: "", desc: "For large organizations.", features: ["Everything in Growth", "Dedicated account manager", "Custom integrations", "SSO & advanced security"], cta: "Contact sales" },
];

const FAQS = [
  { q: "How does the AI screening work?", a: "When a candidate submits a CV, our workflow extracts the text, compares it against your job's required skills and experience, and returns a match score along with a shortlist recommendation." },
  { q: "Can I customize the job criteria?", a: "Yes. Each job posting has its own required skills, minimum match threshold, and status, all editable from the Job Criteria Settings page." },
  { q: "Is my candidate data secure?", a: "Access to your dashboard is protected, and candidate data stays within your connected storage. You control who on your team can view or act on it." },
  { q: "Can I invite my HR team?", a: "Yes, from Team Management you can invite teammates and assign them Admin, Recruiter, or Viewer roles." },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="card-soft p-5">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between text-left">
        <span className="text-[14.5px] font-semibold text-ink">{q}</span>
        <ChevronDown className={`w-4 h-4 text-inkFaint shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <p className="text-[13.5px] text-inkSoft mt-3 leading-relaxed">{a}</p>}
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-paper">
      {/* Nav */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-paper/85 border-b border-line">
        <div className="max-w-[1200px] mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[9px] icon-gradient flex items-center justify-center">
              <LayoutGrid className="w-4 h-4 text-white" strokeWidth={2.25} />
            </div>
            <span className="font-display font-bold text-[15px] text-ink">HR Portal Suite</span>
          </div>
          <nav className="hidden md:flex items-center gap-7 text-[13.5px] font-medium text-inkSoft">
            <a href="#features" className="hover:text-ink transition-colors">Features</a>
            <a href="#pricing" className="hover:text-ink transition-colors">Pricing</a>
            <a href="#faq" className="hover:text-ink transition-colors">FAQ</a>
            <a href="#contact" className="hover:text-ink transition-colors">Contact</a>
          </nav>
          <div className="flex items-center gap-2.5">
            <Link href="/login" className="btn-secondary text-[13px] py-2 px-3.5">Log in</Link>
            <Link href="/signup" className="btn-gradient text-[13px] py-2 px-3.5">Get started</Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-[1200px] mx-auto px-6 pt-20 pb-16 text-center">
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand/10 text-brand text-[12.5px] font-semibold mb-6">
          <Sparkles className="w-3.5 h-3.5" /> AI-powered recruitment
        </span>
        <h1 className="font-display text-[44px] md:text-[56px] font-extrabold text-ink leading-[1.08] max-w-[820px] mx-auto">
          Screen candidates smarter, hire teams faster.
        </h1>
        <p className="text-[16px] text-inkSoft mt-5 max-w-[560px] mx-auto leading-relaxed">
          HR Portal Suite automatically screens every CV, matches it against your job criteria, and gives your team one clean dashboard to make hiring decisions.
        </p>
        <div className="flex items-center justify-center gap-3 mt-8">
          <Link href="/signup" className="btn-gradient text-[14px] py-3 px-5">
            Start free trial <ArrowRight className="w-4 h-4" />
          </Link>
          <a href="#features" className="btn-secondary text-[14px] py-3 px-5">See how it works</a>
        </div>

        {/* Screenshot mock */}
        <div className="mt-16 card-soft p-3 max-w-[980px] mx-auto">
          <div className="rounded-[10px] overflow-hidden border border-line bg-paperCard">
            <div className="h-9 bg-paper border-b border-line flex items-center gap-1.5 px-4">
              <div className="w-2.5 h-2.5 rounded-full bg-rejected/60" />
              <div className="w-2.5 h-2.5 rounded-full bg-maybe/60" />
              <div className="w-2.5 h-2.5 rounded-full bg-shortlisted/60" />
            </div>
            <div className="p-8 grid grid-cols-4 gap-4">
              {["Total apps", "Shortlisted", "Needs review", "Rejected"].map((label, i) => (
                <div key={label} className="card-soft p-4">
                  <div className={`w-8 h-8 rounded-lg mb-3 ${i === 0 ? "icon-gradient" : i === 1 ? "bg-shortlistedBg" : i === 2 ? "bg-maybeBg" : "bg-rejectedBg"}`} />
                  <div className="skeleton h-5 w-10 rounded mb-2" />
                  <p className="text-[11px] text-inkFaint">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="max-w-[1200px] mx-auto px-6 py-20">
        <div className="text-center mb-12">
          <h2 className="font-display text-[30px] font-bold text-ink">Everything your hiring team needs</h2>
          <p className="text-[14.5px] text-inkSoft mt-2">One platform, from application to acceptance.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-5">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="card-soft card-soft-hover p-6">
              <div className="w-10 h-10 rounded-[10px] icon-gradient flex items-center justify-center mb-4">
                <Icon className="w-[18px] h-[18px] text-white" strokeWidth={2.25} />
              </div>
              <h3 className="text-[15px] font-bold text-ink mb-1.5">{title}</h3>
              <p className="text-[13.5px] text-inkSoft leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Benefits */}
      <section className="max-w-[1200px] mx-auto px-6 py-16">
        <div className="card-soft p-10 grid md:grid-cols-2 gap-10 items-center">
          <div>
            <h2 className="font-display text-[26px] font-bold text-ink mb-3">Why teams switch to AI screening</h2>
            <p className="text-[14px] text-inkSoft leading-relaxed mb-6">
              Manual resume screening is slow and inconsistent. HR Portal Suite standardizes every evaluation so your best candidates never slip through.
            </p>
            <ul className="space-y-3">
              {["90% faster initial screening", "Consistent, bias-reduced evaluation criteria", "Centralized candidate history and CVs", "Real-time hiring analytics"].map((b) => (
                <li key={b} className="flex items-center gap-2.5 text-[13.5px] text-ink font-medium">
                  <CheckCircle2 className="w-4 h-4 text-shortlisted shrink-0" /> {b}
                </li>
              ))}
            </ul>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="card-soft p-5"><p className="text-[26px] font-bold text-brand">90%</p><p className="text-[12.5px] text-inkSoft mt-1">Faster screening</p></div>
            <div className="card-soft p-5"><p className="text-[26px] font-bold text-shortlisted">3.2x</p><p className="text-[12.5px] text-inkSoft mt-1">More candidates reviewed</p></div>
            <div className="card-soft p-5"><p className="text-[26px] font-bold text-maybe">24/7</p><p className="text-[12.5px] text-inkSoft mt-1">Automated intake</p></div>
            <div className="card-soft p-5"><p className="text-[26px] font-bold text-ink">100%</p><p className="text-[12.5px] text-inkSoft mt-1">Centralized data</p></div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="max-w-[1200px] mx-auto px-6 py-20">
        <div className="text-center mb-12">
          <h2 className="font-display text-[30px] font-bold text-ink">Simple, transparent pricing</h2>
          <p className="text-[14.5px] text-inkSoft mt-2">Start free. Upgrade when your team grows.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-5">
          {PLANS.map((p) => (
            <div key={p.name} className={`card-soft p-7 ${p.highlighted ? "ring-2 ring-brand" : ""}`}>
              {p.highlighted && <span className="text-[11px] font-bold text-brand uppercase tracking-wide">Most popular</span>}
              <h3 className="text-[17px] font-bold text-ink mt-1">{p.name}</h3>
              <p className="text-[13px] text-inkSoft mt-1 mb-4">{p.desc}</p>
              <p className="mb-5"><span className="text-[34px] font-extrabold text-ink">{p.price}</span><span className="text-[13px] text-inkSoft">{p.period}</span></p>
              <ul className="space-y-2.5 mb-6">
                {p.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-[13px] text-ink"><CheckCircle2 className="w-3.5 h-3.5 text-shortlisted shrink-0" /> {f}</li>
                ))}
              </ul>
              <Link href="/signup" className={p.highlighted ? "btn-gradient w-full" : "btn-secondary w-full"}>{p.cta}</Link>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-[760px] mx-auto px-6 py-20">
        <div className="text-center mb-10">
          <h2 className="font-display text-[30px] font-bold text-ink">Frequently asked questions</h2>
        </div>
        <div className="space-y-3">
          {FAQS.map((f) => <FaqItem key={f.q} {...f} />)}
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="max-w-[700px] mx-auto px-6 py-20">
        <div className="card-soft p-9 text-center">
          <Mail className="w-8 h-8 text-brand mx-auto mb-4" />
          <h2 className="font-display text-[24px] font-bold text-ink mb-2">Still have questions?</h2>
          <p className="text-[14px] text-inkSoft mb-6">Our team is happy to help you get set up.</p>
          <a href="mailto:hello@hrportalsuite.com" className="btn-gradient inline-flex">Contact us</a>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-line">
        <div className="max-w-[1200px] mx-auto px-6 py-10 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-[8px] icon-gradient flex items-center justify-center">
              <LayoutGrid className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="text-[13px] font-semibold text-ink">HR Portal Suite</span>
          </div>
          <p className="text-[12px] text-inkFaint">© 2026 HR Portal Suite. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}