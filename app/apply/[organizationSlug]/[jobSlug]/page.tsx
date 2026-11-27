

"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Building2, FileText, Loader2, Mail, Phone, UploadCloud } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Turnstile } from "@marsidev/react-turnstile";

type PublicJob = {
  organization_id: string;
  organization_name: string;
  organization_slug: string;
  logo_url?: string | null;
  job_id: string;
  job_title: string;
  job_description: string;
  minimum_match_score?: number | null;
  job_slug: string;
};

export default function PublicApplicationPage({
  params,
}: {
  params: {
    organizationSlug: string;
    jobSlug: string;
  };
}) {
  const supabase = useMemo(() => createClient(), []);

  // Enable Cloudflare Turnstile only in environments configured to require it.
  const isTurnstileEnabled =
    process.env.NEXT_PUBLIC_TURNSTILE_ENABLED === "true";

  const [job, setJob] = useState<PublicJob | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);

  
useEffect(() => {
  let cancelled = false;

  async function loadJob() {
    setLoading(true);
    setLoadError(null);

    const organizationSlug = String(
      params.organizationSlug ?? ""
    ).trim();
    const jobSlug = String(params.jobSlug ?? "").trim();

    if (!organizationSlug || !jobSlug) {
      setLoadError("This application page is unavailable.");
      setLoading(false);
      return;
    }

    const { data, error } = await supabase.rpc("get_public_job", {
      p_organization_slug: organizationSlug,
      p_job_slug: jobSlug,
    });

    if (cancelled) return;

    if (error || !data) {
      console.error("Public job lookup error:", error);
      setLoadError("This position is no longer available.");
      setLoading(false);
      return;
    }

    const publicJob = data as PublicJob;
    const logoPath = publicJob.logo_url?.trim();

    if (logoPath) {
      const { data: signedLogo, error: logoError } = await supabase.storage
        .from("company-logos")
        .createSignedUrl(logoPath, 60 * 60);

      if (cancelled) return;

      if (logoError) {
        console.error("Company logo URL error:", logoError);
        publicJob.logo_url = null;
      } else {
        publicJob.logo_url = signedLogo.signedUrl;
      }
    }

    if (cancelled) return;

    setJob(publicJob);
    setLoading(false);
  }

  void loadJob();

  return () => {
    cancelled = true;
  };
}, [params.jobSlug, params.organizationSlug, supabase]);

  

  function validateForm() {
    if (!fullName.trim()) {
      return "Please enter your full name.";
    }

    if (!email.trim()) {
      return "Please enter your email address.";
    }

    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      return "Please enter a valid email address.";
    }

    if (!phone.trim()) {
      return "Please enter your phone number.";
    }

    if (!cvFile) {
      return "Please upload your CV.";
    }

    if (cvFile.type !== "application/pdf") {
      return "Please upload your CV as a PDF file.";
    }

    if (cvFile.size > 10 * 1024 * 1024) {
      return "Your CV must be 10 MB or smaller.";
    }
    if (isTurnstileEnabled && !turnstileToken) {
      return "Please complete the security verification.";
    }

    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting) {
      return;
    }

    setLoadError(null);

    const validationError = validateForm();

    if (validationError) {
      setLoadError(validationError);
      return;
    }
    if (isTurnstileEnabled && !turnstileToken) {
      setLoadError("Please complete the security verification.");
      return;
    }

    setSubmitting(true);

    try {
      const formData = new FormData();

      formData.append("fullName", fullName.trim());
      formData.append("email", email.trim().toLowerCase());
      formData.append("phone", phone.trim());
      formData.append("cv", cvFile as File);
      if (isTurnstileEnabled && turnstileToken) {
        formData.append("turnstileToken", turnstileToken);
      }

      const response = await fetch(
        `/api/public/apply/${encodeURIComponent(
          params.organizationSlug
        )}/${encodeURIComponent(params.jobSlug)}`,
        {
          method: "POST",
          body: formData,
        }
      );

      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.success) {
        throw new Error(
          data?.error ||
            "We couldn't submit your application. Please try again."
        );
      }

      setSubmitted(true);
    } catch (error) {
      console.error("Public application submit error:", error);

      setLoadError(
        error instanceof Error
          ? error.message
          : "We couldn't submit your application. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-paper flex items-center justify-center px-4">
        <div className="card-soft p-8 flex items-center gap-3 text-inkSoft">
          <Loader2 className="w-5 h-5 animate-spin text-brand" />
          Loading application...
        </div>
      </main>
    );
  }

  if (loadError && !job) {
    return (
      <main className="min-h-screen bg-paper flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-[560px] card-soft p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-rejectedBg text-rejected flex items-center justify-center mx-auto mb-4">
            <FileText className="w-6 h-6" />
          </div>

          <h1 className="text-[20px] font-bold text-ink">
            Application unavailable
          </h1>

          <p className="text-[13px] text-inkSoft mt-2">
            {loadError}
          </p>
        </div>
      </main>
    );
  }

  if (!job) return null;

  if (submitted) {
    return (
      <main className="min-h-screen bg-paper flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-[560px] card-soft p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-shortlistedBg text-shortlisted flex items-center justify-center mx-auto mb-4">
            <FileText className="w-6 h-6" />
          </div>

          <h1 className="text-[20px] font-bold text-ink">
            Application submitted
          </h1>

          <p className="text-[13px] text-inkSoft mt-2 leading-6">
            Thank you for applying to <span className="font-semibold text-ink">{job.job_title}</span> at <span className="font-semibold text-ink">{job.organization_name}</span>. Your application has been received successfully.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7F7FC] px-4 py-6 sm:px-6 sm:py-9">
      <div className="mx-auto w-full max-w-[1180px]">
        <header className="mb-6 overflow-hidden rounded-2xl border border-[#E9E7F5] bg-white shadow-[0_4px_20px_rgba(40,35,90,0.04)]">
          <div className="h-1 bg-gradient-to-r from-[#9188FF] via-[#7165F5] to-[#5548D9]" />
          <div className="flex flex-col gap-5 px-5 py-5 sm:px-7 md:flex-row md:items-center md:justify-between">
            <div className="flex min-w-0 items-center gap-3.5">
              {job.logo_url ? (
                <img
                  src={job.logo_url}
                  alt={`${job.organization_name} logo`}
                  className="h-12 w-12 shrink-0 rounded-xl border border-[#EAE8F5] bg-white object-contain p-1.5"
                  onError={(event) => {
                    event.currentTarget.style.display = "none";
                  }}
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EFEDFF]">
                  <Building2 className="h-6 w-6 text-[#6859E8]" />
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#5548D9]">{job.organization_name}</p>
                <p className="mt-1 text-xs text-[#8A8DA2]">Careers · Open position</p>
              </div>
            </div>

            <div className="md:max-w-[58%] md:text-right">
              <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#8175DE]">Open position</p>
              <h1 className="text-2xl font-bold tracking-tight text-[#202039] sm:text-[28px]">{job.job_title}</h1>
              <p className="mt-1.5 text-sm leading-6 text-[#777990]">
                Take the next step in your career. Apply using the form below.
              </p>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(440px,1.1fr)] lg:gap-6">
          <section className="overflow-hidden rounded-2xl border border-[#E8E7F2] bg-white shadow-[0_4px_20px_rgba(40,35,90,0.035)]">
            <div className="flex items-center gap-3 border-b border-[#F0EFF7] px-5 py-5 sm:px-7">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F0EEFF]">
                <FileText className="h-5 w-5 text-[#695BE8]" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#202039]">About the role</h2>
                <p className="mt-1 text-xs text-[#898BA0]">Position details and description</p>
              </div>
            </div>

            <div className="p-5 sm:p-7">
              <div className="mb-6">
                <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#8175DE]">Position</p>
                <h3 className="mt-2 text-xl font-bold tracking-tight text-[#292744]">{job.job_title}</h3>
                <p className="mt-1 text-sm text-[#77758F]">{job.organization_name}</p>
              </div>

              <div className="mb-6 h-px bg-[#F0EFF7]" />

              <h3 className="mb-3 text-sm font-bold text-[#292744]">Job description</h3>
              <div className="whitespace-pre-wrap break-words text-sm leading-7 text-[#666981]">
                {job.job_description}
              </div>

              <div className="mt-7 rounded-xl border border-[#ECEAFF] bg-[#FAF9FF] p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white">
                    <FileText className="h-4 w-4 text-[#695BE8]" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#292744]">Before you apply</p>
                    <p className="mt-1 text-xs leading-5 text-[#777990]">
                      Prepare your CV as a PDF file. The maximum file size is 10 MB.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-[#E4E1F8] bg-white shadow-[0_8px_28px_rgba(70,55,150,0.055)]">
            <div className="border-b border-[#EFEDFA] bg-gradient-to-r from-[#F5F3FF] to-white px-5 py-5 sm:px-7">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm">
                  <FileText className="h-5 w-5 text-[#695BE8]" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#252341]">Apply for this position</h2>
                  <p className="mt-1 text-xs leading-5 text-[#77758F]">Enter your details to submit your application.</p>
                </div>
              </div>
            </div>

            <div className="p-5 sm:p-7">
              <form onSubmit={handleSubmit} className="space-y-5">
                {loadError && (
                  <div className="rounded-xl border border-rejected/20 bg-rejectedBg px-4 py-3 text-sm text-rejected">
                    {loadError}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="form-label">Full name</label>
                    <input
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      className="input-field"
                      placeholder="Your full name"
                      autoComplete="name"
                    />
                  </div>

                  <div>
                    <label className="form-label">Email address</label>
                    <div className="relative">
                      <Mail className="absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9695B0]" />
                      <input
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        className="input-field ps-10"
                        placeholder="you@example.com"
                        type="email"
                        autoComplete="email"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="form-label">Phone number</label>
                  <div className="relative">
                    <Phone className="absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9695B0]" />
                    <input
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      className="input-field ps-10"
                      placeholder="Your phone number"
                      type="tel"
                      autoComplete="tel"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <label className="form-label mb-0">CV / Resume</label>
                    <span className="text-[11px] text-[#9291A7]">PDF · Up to 10 MB</span>
                  </div>
                  <label className="group flex min-h-[132px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#D8D3F5] bg-[#FAF9FF] px-4 py-5 text-center transition-colors hover:border-[#8274F5] hover:bg-[#F5F3FF]">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EFEDFF] transition-transform group-hover:scale-105">
                      <UploadCloud className="h-5 w-5 text-[#695BE8]" />
                    </div>
                    <span className="max-w-full break-all text-sm font-semibold text-[#353252]">
                      {cvFile ? cvFile.name : "Choose your CV"}
                    </span>
                    <span className="text-xs text-[#8988A1]">
                      {cvFile ? "Click to choose a different file" : "Click to browse or drop your PDF here"}
                    </span>
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      className="hidden"
                      onChange={(event) => setCvFile(event.target.files?.[0] ?? null)}
                    />
                  </label>
                </div>

                {isTurnstileEnabled && (
                  <div className="flex justify-center">
                    <Turnstile
                      siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
                      onSuccess={(token) => setTurnstileToken(token)}
                      onExpire={() => setTurnstileToken(null)}
                      onError={() => setTurnstileToken(null)}
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8175FF] to-[#5D4BE8] px-5 py-3.5 text-sm font-semibold text-white shadow-[0_5px_14px_rgba(105,87,232,0.20)] transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_18px_rgba(105,87,232,0.26)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    "Submit Application"
                  )}
                </button>

                <p className="text-center text-xs leading-5 text-[#8B8BA0]">
                  By submitting, you agree to provide the information needed to process your application for this position.
                </p>
              </form>
            </div>
          </section>
        </div>

        <footer className="py-7 text-center text-xs text-[#9998AD]">
          Powered by <span className="font-semibold text-[#6D5FE5]">HR Portal Suite</span>
        </footer>
      </div>
    </main>
  );
}
