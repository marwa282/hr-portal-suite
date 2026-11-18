


"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { LucideIcon } from "lucide-react";

import {
  Search,
  Briefcase,
  BarChart3,
  Building2,
  X,
  Loader2,
  UserRound,
  FileSearch,
} from "lucide-react";

import {
  getCandidates,
  getJobs,
  type Candidate,
  type Job,
} from "@/lib/api";

import { useLanguage } from "@/lib/i18n/LanguageProvider";

type SearchPage = {
  label: string;
  translationKey: "analytics" | "companySettings";
  href: string;
  icon: LucideIcon;
};
export default function GlobalSearch({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { t, direction } = useLanguage();

  const [query, setQuery] = useState("");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);

  // Load searchable data when the modal is first opened.
  useEffect(() => {
    if (!open || loaded) return;

    let cancelled = false;

    async function loadSearchData() {
      try {
        setLoading(true);

        const [candidatesData, jobsData] = await Promise.all([
          getCandidates(),
          getJobs(),
        ]);

        if (cancelled) return;

        setCandidates(
          Array.isArray(candidatesData) ? candidatesData : []
        );

        setJobs(Array.isArray(jobsData) ? jobsData : []);
        setLoaded(true);
      } catch (error) {
        console.error("Failed to load search data:", error);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadSearchData();

    return () => {
      cancelled = true;
    };
  }, [open, loaded]);

  // Escape closes the modal.
  useEffect(() => {
    if (!open) return;

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  // Clear the query when the modal closes.
  useEffect(() => {
    if (!open) {
      setQuery("");
    }
  }, [open]);

  const q = query.trim().toLowerCase();

  const matchedCandidates = useMemo(() => {
    if (!q) return [];

    return candidates
      .filter(
        (candidate) =>
          candidate.name?.toLowerCase().includes(q) ||
          candidate.email?.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [q, candidates]);

  const matchedJobs = useMemo(() => {
    if (!q) return [];

    return jobs
      .filter((job) =>
        job.jobTitle?.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [q, jobs]);

  const staticPages = ([
  {
    label: "Analytics",
    translationKey: "analytics",
    href: "/analytics",
    icon: BarChart3,
  },
  {
    label: "Company Settings",
    translationKey: "companySettings",
    href: "/company",
    icon: Building2,
  },
] as const).filter((page) => {
  if (!q) return true;

  const translatedLabel = t(page.translationKey);

  return (
    page.label.toLowerCase().includes(q) ||
    translatedLabel.toLowerCase().includes(q)
  );
});
  const totalResults =
    matchedCandidates.length +
    matchedJobs.length +
    staticPages.length;

  function go(href: string) {
    router.push(href);
    setQuery("");
    onClose();
  }

  function openCandidate(candidate: Candidate) {
    go(`/candidates/${candidate.id}`);
  }

  if (!open) return null;

  return (
    <div
      dir={direction}
      className="
        fixed inset-0 z-[90]
        flex items-start justify-center
        px-4 pt-[10vh] sm:pt-[12vh]
      "
      style={{
        background: "rgba(15, 23, 42, 0.48)",
        backdropFilter: "blur(4px)",
      }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("searchWorkspace")}
        className="
          w-full max-w-[620px]
          overflow-hidden rounded-card
          border border-line bg-paperCard
          shadow-softHover animate-fadeIn
        "
        onClick={(event) => event.stopPropagation()}
      >
        {/* Search input */}
        <div
          className="
            flex items-center gap-3
            px-5 py-4 border-b border-line
          "
        >
          <div
            className="
              w-9 h-9 rounded-[11px]
              bg-brand/10 text-brand
              flex items-center justify-center shrink-0
            "
          >
            {loading ? (
              <Loader2 className="w-[18px] h-[18px] animate-spin" />
            ) : (
              <Search
                className="w-[18px] h-[18px]"
                strokeWidth={2}
              />
            )}
          </div>

          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchWorkspace")}
            className="
              flex-1 min-w-0 bg-transparent
              outline-none text-[14px] text-ink
              placeholder:text-inkFaint
              text-start
            "
          />

          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={t("clearSearch")}
              className="
                w-8 h-8 rounded-[9px]
                flex items-center justify-center
                text-inkFaint hover:bg-paper
                hover:text-ink transition-colors
              "
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label={t("closeSearch")}
            className="
              w-8 h-8 rounded-[9px]
              flex items-center justify-center
              text-inkFaint hover:bg-paper
              hover:text-ink transition-colors
            "
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search content */}
        <div className="max-h-[440px] overflow-y-auto py-2">
          {!q ? (
            <div
              className="
                flex flex-col items-center
                justify-center text-center
                px-6 py-14
              "
            >
              <div
                className="
                  w-14 h-14 rounded-2xl
                  bg-paper border border-line
                  flex items-center justify-center
                  mb-4 text-brand
                "
              >
                <Search
                  className="w-6 h-6"
                  strokeWidth={1.8}
                />
              </div>

              <p className="text-[13.5px] font-semibold text-ink">
                {t("findWorkspaceItems")}
              </p>

              <p
                className="
                  max-w-[330px] mt-1.5
                  text-[12px] leading-relaxed
                  text-inkFaint
                "
              >
                {t("findWorkspaceItems")}
              </p>
            </div>
          ) : loading ? (
            <div
              className="
                flex flex-col items-center
                justify-center gap-3 py-14
              "
            >
              <Loader2
                className="
                  w-5 h-5 text-brand animate-spin
                "
              />

              <span className="text-[12px] text-inkFaint">
                {t("preparingSearch")}
              </span>
            </div>
          ) : (
            <>
              {/* Candidates */}
              {matchedCandidates.length > 0 && (
                <div className="py-1">
                  <div
                    className="
                      flex items-center justify-between
                      px-5 py-2
                    "
                  >
                    <p
                      className="
                        text-[10.5px] font-semibold
                        uppercase tracking-wider
                        text-inkFaint
                      "
                    >
                      {t("candidatesLabel")}
                    </p>

                    <span className="text-[10.5px] text-inkFaint">
                      {matchedCandidates.length}
                    </span>
                  </div>

                  {matchedCandidates.map((candidate) => (
                    <button
                      key={candidate.id}
                      type="button"
                      onClick={() => openCandidate(candidate)}
                      className="
                        group w-full flex items-center gap-3
                        px-5 py-3 text-start
                        hover:bg-paper transition-colors
                      "
                    >
                      <div
                        className="
                          w-9 h-9 rounded-[11px]
                          bg-brand/10 text-brand
                          flex items-center justify-center
                          shrink-0 transition-transform
                          duration-150 group-hover:scale-105
                        "
                      >
                        <UserRound className="w-[17px] h-[17px]" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p
                          className="
                            text-[13px] font-semibold
                            text-ink truncate
                          "
                        >
                          {candidate.name}
                        </p>

                        <p
                          className="
                            text-[11.5px] text-inkFaint
                            truncate mt-0.5
                          "
                        >
                          {candidate.email}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {/* Jobs */}
              {matchedJobs.length > 0 && (
                <div className="py-1">
                  <div
                    className="
                      flex items-center justify-between
                      px-5 py-2
                    "
                  >
                    <p
                      className="
                        text-[10.5px] font-semibold
                        uppercase tracking-wider
                        text-inkFaint
                      "
                    >
                      {t("jobs")}
                    </p>

                    <span className="text-[10.5px] text-inkFaint">
                      {matchedJobs.length}
                    </span>
                  </div>

                  {matchedJobs.map((job) => (
                    <button
                      key={job.id}
                      type="button"
                      onClick={() => go("/jobs")}
                      className="
                        group w-full flex items-center gap-3
                        px-5 py-3 text-start
                        hover:bg-paper transition-colors
                      "
                    >
                      <div
                        className="
                          w-9 h-9 rounded-[11px]
                          bg-maybeBg text-maybe
                          flex items-center justify-center
                          shrink-0 transition-transform
                          duration-150 group-hover:scale-105
                        "
                      >
                        <Briefcase className="w-[17px] h-[17px]" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p
                          className="
                            text-[13px] font-semibold
                            text-ink truncate
                          "
                        >
                          {job.jobTitle}
                        </p>

                        <p
                          className="
                            text-[11.5px] text-inkFaint
                            mt-0.5
                          "
                        >
                          {t("jobCriteriaConfiguration")}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {/* Pages */}
              {staticPages.length > 0 && (
                <div className="py-1">
                  <div
                    className="
                      flex items-center justify-between
                      px-5 py-2
                    "
                  >
                    <p
                      className="
                        text-[10.5px] font-semibold
                        uppercase tracking-wider
                        text-inkFaint
                      "
                    >
                      {t("pages")}
                    </p>

                    <span className="text-[10.5px] text-inkFaint">
                      {staticPages.length}
                    </span>
                  </div>

                  {staticPages.map((page) => {
                    const Icon = page.icon;

                    return (
                      <button
                        key={page.href}
                        type="button"
                        onClick={() => go(page.href)}
                        className="
                          group w-full flex items-center gap-3
                          px-5 py-3 text-start
                          hover:bg-paper transition-colors
                        "
                      >
                        <div
                          className="
                            w-9 h-9 rounded-[11px]
                            bg-paper border border-line
                            text-inkSoft flex items-center
                            justify-center shrink-0
                            transition-transform duration-150
                            group-hover:scale-105
                          "
                        >
                          <Icon className="w-[17px] h-[17px]" />
                        </div>

                        <p
                          className="
                            text-[13px] font-semibold text-ink
                          "
                        >
                          {t(page.translationKey)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* No results */}
              {totalResults === 0 && (
                <div
                  className="
                    flex flex-col items-center
                    justify-center text-center
                    px-6 py-14
                  "
                >
                  <div
                    className="
                      w-14 h-14 rounded-2xl
                      bg-paper border border-line
                      flex items-center justify-center
                      mb-4 text-inkFaint
                    "
                  >
                    <FileSearch
                      className="w-6 h-6"
                      strokeWidth={1.8}
                    />
                  </div>

                  <p className="text-[13.5px] font-semibold text-ink">
                    {t("noResultsFound")}
                  </p>

                  <p className="mt-1.5 text-[12px] text-inkFaint">
                    {t("noMatchingResults")}{" "}
                    <span className="font-medium text-inkSoft">
                      &quot;{query}&quot;
                    </span>
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div
          className="
            flex items-center justify-between gap-3
            px-5 py-3 border-t border-line
            bg-paper/50
          "
        >
          <div className="flex items-center gap-2 text-[11px] text-inkFaint">
            <kbd
              className="
                px-1.5 py-0.5 rounded
                bg-paperCard border border-line
                font-medium
              "
            >
              Esc
            </kbd>

            <span>{t("toClose")}</span>
          </div>

          {q && totalResults > 0 && (
            <span className="text-[11px] text-inkFaint">
              {totalResults}{" "}
              {totalResults === 1
                ? t("result")
                : t("results")}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}