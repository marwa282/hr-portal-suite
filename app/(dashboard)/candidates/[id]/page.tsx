
"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import {
  ArrowLeft,
  Mail,
  CalendarDays,
  FileText,
  ExternalLink,
  UserCheck,
  Loader2,
  Sparkles,
  Users,
  CheckCircle2,
  Clock3,
  BrainCircuit,
  BadgeCheck,
  CircleCheck,
  CircleX,
  BriefcaseBusiness,
  GraduationCap,
  MessageSquareText,
  BarChart3,
} from "lucide-react";

import {
  getCandidates,
  acceptCandidate,
  createAuditLog,
  type Candidate,
} from "@/lib/api";

import { useToast } from "@/lib/toast-context";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

/* =========================================================
   HELPERS
========================================================= */

function decisionKey(decision: string) {
  const value =
    (decision || "").toLowerCase();

  if (value.includes("short")) {
    return "shortlisted";
  }

  if (value.includes("reject")) {
    return "rejected";
  }

  return "maybe";
}

const DECISION_STYLES: Record<
  string,
  string
> = {
  shortlisted:
    "border-shortlisted bg-shortlistedBg text-shortlisted",

  maybe:
    "border-maybe bg-maybeBg text-maybe",

  rejected:
    "border-rejected bg-rejectedBg text-rejected",
};

/*
  Converts:

  "React, TypeScript, Next.js"

  or

  '["React","TypeScript","Next.js"]'

  or

  ["React", "TypeScript"]

  into:

  ["React", "TypeScript", "Next.js"]
*/

function parseSkills(
  value?: string | string[]
) {
  if (!value) {
    return [];
  }

  if (Array.isArray(value)) {
    return value
      .map((item) =>
        String(item).trim()
      )
      .filter(Boolean);
  }

  const trimmed =
    value.trim();

  if (!trimmed) {
    return [];
  }

  try {
    const parsed =
      JSON.parse(trimmed);

    if (Array.isArray(parsed)) {
      return parsed
        .map((item) =>
          String(item).trim()
        )
        .filter(Boolean);
    }
  } catch {
    // Normal comma-separated text
  }

  return trimmed
    .split(",")
    .map((item) =>
      item.trim()
    )
    .filter(Boolean);
}

/*
  Parses skills_breakdown.

  Supports:

  JSON string

  [
    {
      "skill": "React",
      "score": 100
    }
  ]

  or direct object/array values.
*/

function parseBreakdown(
  value?: Candidate["skills_breakdown"]
): unknown {
  if (!value) {
    return null;
  }

  if (typeof value !== "string") {
    return value;
  }

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function normalizeSkillsBreakdown(
  value: unknown
): {
  skill: string;
  score: number;
}[] {
  if (!value) {
    return [];
  }

  const raw =
    typeof value === "string"
      ? (() => {
          try {
            return JSON.parse(value);
          } catch {
            return null;
          }
        })()
      : value;

  if (!Array.isArray(raw)) {
    return [];
  }

  return raw
    .map((entry: unknown) => {
      const item =
        entry as {
          skill?: unknown;
          name?: unknown;
          score?: unknown;
        };

      return {
        skill: String(
          item.skill ??
            item.name ??
            ""
        ).trim(),

        score: Math.min(
          100,
          Math.max(
            0,
            Number(
              item.score ?? 0
            ) || 0
          )
        ),
      };
    })
    .filter(
      (entry) =>
        entry.skill
    );
}

function skillBarColor(
  score: number
) {
  if (score >= 75) {
    return "#34D399";
  }

  if (score >= 50) {
    return "#FBBF24";
  }

  return "#F87171";
}

/* =========================================================
   MATCH SCORE
========================================================= */

function MatchScore({
  value,
  size = 150,
  matchLabel,
}: {
  value: number;
  size?: number;
  matchLabel: string;
}) {
  const score = Math.min(
    100,
    Math.max(
      0,
      Number(value) || 0
    )
  );

  const radius =
    (size - 14) / 2;

  const circumference =
    2 *
    Math.PI *
    radius;

  const offset =
    circumference -
    (score / 100) *
      circumference;

  const stroke =
    score >= 75
      ? "#34D399"
      : score >= 50
      ? "#FBBF24"
      : "#F87171";

  return (
    <div
      className="relative shrink-0"
      style={{
        width: size,
        height: size,
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth="9"
          className="stroke-line dark:stroke-white/[0.08]"
        />

        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          stroke={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transition:
              "stroke-dashoffset 0.7s ease",
          }}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[32px] font-bold text-ink tabular-nums">
          {score}%
        </span>

        <span className="text-[10px] uppercase tracking-wider text-inkFaint">
          {matchLabel}
        </span>
      </div>
    </div>
  );
}

/* =========================================================
   COMPONENT
========================================================= */

export default function CandidateDetailsPage() {
  const router =
    useRouter();

  const params =
    useParams();

  const { show } =
    useToast();

  const { t, direction } = useLanguage();

  const [
    candidate,
    setCandidate,
  ] =
    useState<Candidate | null>(
      null
    );

  const [
    loading,
    setLoading,
  ] =
    useState(true);

  const [
    error,
    setError,
  ] =
    useState<string | null>(
      null
    );

  const [
    accepting,
    setAccepting,
  ] =
    useState(false);

  const [
    openingCv,
    setOpeningCv,
  ] =
    useState(false);

  const candidateId =
    Array.isArray(params.id)
      ? params.id[0]
      : params.id;

  /* =========================================================
     LOAD CANDIDATE
  ========================================================= */

  useEffect(() => {
    async function loadCandidate() {
      setLoading(true);
      setError(null);

      try {
        const candidates =
          await getCandidates();

        const found =
          candidates.find(
            (item) =>
              String(item.id) ===
              String(candidateId)
          );

        if (!found) {
          setError(t("candidateNotFoundError"));

          return;
        }

        setCandidate(found);
      } catch (error) {
        console.error(error);

        setError(t("loadCandidateError"));
      } finally {
        setLoading(false);
      }
    }

    if (candidateId) {
      loadCandidate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candidateId]);

  /* =========================================================
     ACCEPT CANDIDATE
  ========================================================= */

  async function handleAccept() {
    if (!candidate) {
      return;
    }

    setAccepting(true);

    try {
      await acceptCandidate(
        candidate.id,
        candidate.email
      );

      setCandidate({
        ...candidate,
        accepted: true,
      });

      show(t("candidateAcceptedSuccess"), "success");
    } catch (error) {
      console.error(error);

      show(t("acceptCandidateFailed"), "error");
    } finally {
      setAccepting(false);
    }
  }

  /* =========================================================
     VIEW CV
  ========================================================= */

  async function handleViewCv() {
    if (!candidate) {
      return;
    }

    const cvFileId = candidate.cv_file_id;

    if (!cvFileId) {
      show(t("noCvSubmitted"), "error");
      return;
    }

    setOpeningCv(true);

    try {
      // Secure CV access goes through the Next.js server route.
      const cvUrl = `/api/cv/${encodeURIComponent(
        String(cvFileId)
      )}`;

      const openedWindow = window.open(
        cvUrl,
        "_blank",
        "noopener,noreferrer"
      );

      if (!openedWindow) {
        show(t("couldNotOpenCvPopup"), "error");
        return;
      }

      // Audit logging must never prevent the CV from opening.
      try {
        await createAuditLog(
          "VIEW_CV",
          "candidate",
          String(candidate.id)
        );
      } catch (auditError) {
        console.error(
          "VIEW_CV audit logging failed:",
          auditError
        );
      }
    } catch (error) {
      console.error(
        "Failed to open CV:",
        error
      );

      show(
        error instanceof Error
          ? error.message
          : t("couldNotOpenCv"),
        "error"
      );
    } finally {
      setOpeningCv(false);
    }
  }

  /* =========================================================
     DERIVED DATA
  ========================================================= */

  const score =
    useMemo(() => {
      if (!candidate) {
        return 0;
      }

      return Math.min(
        100,
        Math.max(
          0,
          Number(
            candidate.matchPercentage ??
              0
          )
        )
      );
    }, [candidate]);

  const skills =
    useMemo(() => {
      return parseSkills(
        candidate?.skills
      );
    }, [candidate]);

  const matchedSkills =
    useMemo(() => {
      return parseSkills(
        candidate?.matched_skills
      );
    }, [candidate]);

  const missingSkills =
    useMemo(() => {
      return parseSkills(
        candidate?.missing_skills
      );
    }, [candidate]);

  const skillsBreakdown =
    useMemo(() => {
      return parseBreakdown(
        candidate?.skills_breakdown
      );
    }, [candidate]);

  const initials =
    useMemo(() => {
      if (!candidate?.name) {
        return "?";
      }

      return candidate.name
        .split(" ")
        .map(
          (word) =>
            word[0]
        )
        .slice(0, 2)
        .join("")
        .toUpperCase();
    }, [candidate]);

  /* =========================================================
     LOADING
  ========================================================= */

  if (loading) {
    return (
      <div dir={direction} className="page-container max-w-[1200px]">

        <div className="skeleton h-5 w-40 rounded mb-8" />

        <div className="skeleton h-[280px] rounded-card mb-6" />

        <div className="grid lg:grid-cols-[1.4fr_0.8fr] gap-6">

          <div className="skeleton h-[500px] rounded-card" />

          <div className="skeleton h-[500px] rounded-card" />

        </div>

      </div>
    );
  }

  /* =========================================================
     ERROR
  ========================================================= */

  if (error || !candidate) {
    return (
      <div dir={direction} className="page-container max-w-[1000px]">

        <button
          onClick={() =>
            router.push(
              "/candidates"
            )
          }
          className="inline-flex items-center gap-2 text-[13px] font-semibold text-brand mb-8"
        >
          <ArrowLeft className="w-4 h-4" />
          {t("backToCandidates")}
        </button>

        <div className="card-soft p-10 text-center">

          <Users className="w-10 h-10 mx-auto text-inkFaint mb-4" />

          <h2 className="text-[18px] font-bold text-ink">
            {t("candidateNotFoundTitle")}
          </h2>

          <p className="text-[13px] text-inkFaint mt-2">
            {error ||
              t("candidateMayNoLongerExist")}
          </p>

        </div>

      </div>
    );
  }

  const status =
    decisionKey(
      candidate.decision
    );

  /* =========================================================
     RENDER
  ========================================================= */

  return (
    <div dir={direction} className="page-container max-w-[1200px] page-fade-in">

      {/* BACK */}

      <button
        onClick={() =>
          router.push(
            "/candidates"
          )
        }
        className="inline-flex items-center gap-2 mb-6 text-[12.5px] font-semibold text-inkSoft hover:text-brand transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        {t("backToCandidates")}
      </button>

      {/* HERO CARD */}

      <section className="relative overflow-hidden rounded-[24px] border border-line bg-paperCard shadow-soft dark:border-white/[0.08] dark:bg-paperCard/70 dark:backdrop-blur-xl">

        <div className="absolute -top-32 -right-32 w-80 h-80 rounded-full bg-brand/10 blur-3xl pointer-events-none" />

        <div className="absolute -bottom-40 left-1/3 w-80 h-80 rounded-full bg-violet-500/5 blur-3xl pointer-events-none" />

        <div className="relative p-6 md:p-8">

          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-8">

            {/* CANDIDATE */}

            <div className="flex items-start gap-5 min-w-0">

              <div className="relative shrink-0">

                <div className="w-[78px] h-[78px] rounded-[22px] icon-gradient flex items-center justify-center text-[23px] font-bold text-white shadow-lg">
                  {initials}
                </div>

                <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-paperCard border-2 border-paperCard flex items-center justify-center">
                  <div className="w-2.5 h-2.5 rounded-full bg-shortlisted" />
                </div>

              </div>

              <div className="min-w-0 pt-1">

                <div className="flex flex-wrap items-center gap-3">

                  <h1 className="text-[26px] md:text-[30px] font-bold tracking-[-0.03em] text-ink truncate">
                    {candidate.name ||
                      t("unknownCandidateFull")}
                  </h1>

                  {candidate.decision && (
                    <span
                      className={`stamp ${DECISION_STYLES[status]}`}
                    >
                      {candidate.decision}
                    </span>
                  )}

                </div>

                <div className="flex items-center gap-2 mt-3 text-[13px] text-inkSoft">

                  <Mail className="w-4 h-4 text-brand shrink-0" />

                  <span className="truncate">
                    {candidate.email ||
                      t("noEmailAvailable")}
                  </span>

                </div>

                <div className="flex flex-wrap gap-x-5 gap-y-2 mt-4">

                  {candidate.date && (
                    <div className="inline-flex items-center gap-2 text-[12px] text-inkFaint">

                      <CalendarDays className="w-3.5 h-3.5" />

                      {t("appliedOn")}{" "}

                      {new Date(
                        candidate.date
                      ).toLocaleDateString()}

                    </div>
                  )}

                    
                    {candidate.accepted === true && ( 
                    <div className="inline-flex items-center gap-2 text-[12px] font-semibold text-shortlisted">

                      <CheckCircle2 className="w-3.5 h-3.5" />

                      {t("acceptedCandidateBadge")}

                    </div>
                  )}

                </div>

                {/* SKILLS PREVIEW */}

                {skills.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-5">

                    {skills
                      .slice(0, 5)
                      .map(
                        (skill) => (
                          <span
                            key={skill}
                            className="px-2.5 py-1 rounded-lg border border-line bg-paper text-[11px] font-medium text-inkSoft"
                          >
                            {skill}
                          </span>
                        )
                      )}

                    {skills.length > 5 && (
                      <span className="px-2.5 py-1 rounded-lg bg-brandSoft text-brand text-[11px] font-semibold">
                        +{skills.length - 5}
                      </span>
                    )}

                  </div>
                )}

              </div>

            </div>

            {/* SCORE */}

            <div className="flex flex-col items-center xl:border-l xl:border-line xl:pl-8">

              <MatchScore
                value={score}
                matchLabel={t("aiMatchLabel")}
              />

              <div className="flex items-center gap-2 mt-4">

                <BrainCircuit className="w-4 h-4 text-brand" />

                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-inkFaint">
                  {t("aiEvaluationLabel")}
                </span>

              </div>

            </div>

          </div>

          {/* ACTION BAR */}

          <div className="flex flex-wrap items-center gap-3 mt-8 pt-6 border-t border-line">

            {candidate.accepted === true ? (

              <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-shortlistedBg text-shortlisted text-[12.5px] font-semibold">

                <CheckCircle2 className="w-4 h-4" />

                {t("candidateAcceptedStatus")}

              </div>

            ) : (

              <button
                onClick={
                  handleAccept
                }
                disabled={
                  accepting
                }
                className="btn-gradient text-[12.5px] py-2.5 px-4"
              >

                {accepting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <UserCheck className="w-4 h-4" />
                )}

                {t("acceptCandidateBtn")}

              </button>

            )}

            {candidate.cv_file_id && (
              <button
                type="button"
                onClick={
                  handleViewCv
                }
                disabled={
                  openingCv
                }
                className="btn-secondary text-[12.5px] py-2.5 px-4 disabled:opacity-50"
              >

                {openingCv ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileText className="w-4 h-4" />
                )}

                {openingCv
                  ? t("opening")
                  : t("viewCv")}

                {!openingCv && (
                  <ExternalLink className="w-3.5 h-3.5" />
                )}

              </button>
            )}

          </div>

        </div>

      </section>

      {/* MAIN CONTENT */}

      <div className="grid xl:grid-cols-[1.45fr_0.85fr] gap-6 mt-6">

        {/* LEFT */}

        <div className="space-y-6">

          {/* SKILLS ANALYSIS */}

          <section className="card-soft p-6 dark:bg-paperCard/70 dark:border-white/[0.08]">

            <div className="flex items-start justify-between gap-4 mb-6">

              <div>

                <div className="flex items-center gap-2">

                  <BadgeCheck className="w-5 h-5 text-brand" />

                  <h2 className="text-[16px] font-bold text-ink">
                    {t("skillsAnalysis")}
                  </h2>

                </div>

                <p className="text-[12px] text-inkFaint mt-1.5">
                  {t("skillsAnalysisDesc")}
                </p>

              </div>

            </div>

            <div className="grid md:grid-cols-2 gap-5">

              {/* MATCHED */}

              <div className="rounded-[18px] border border-shortlisted/20 bg-shortlistedBg/30 p-5">

                <div className="flex items-center gap-2 mb-4">

                  <CircleCheck className="w-5 h-5 text-shortlisted" />

                  <h3 className="text-[13px] font-bold text-ink">
                    {t("matchedSkillsLabel")}
                  </h3>

                </div>

                {matchedSkills.length > 0 ? (

                  <div className="flex flex-wrap gap-2">

                    {matchedSkills.map(
                      (skill) => (
                        <span
                          key={skill}
                          className="px-2.5 py-1.5 rounded-lg bg-paperCard border border-shortlisted/20 text-[11px] font-medium text-shortlisted"
                        >
                          {skill}
                        </span>
                      )
                    )}

                  </div>

                ) : (

                  <p className="text-[11.5px] text-inkFaint">
                    {t("noMatchedSkills")}
                  </p>

                )}

              </div>

              {/* MISSING */}

              <div className="rounded-[18px] border border-rejected/20 bg-rejectedBg/30 p-5">

                <div className="flex items-center gap-2 mb-4">

                  <CircleX className="w-5 h-5 text-rejected" />

                  <h3 className="text-[13px] font-bold text-ink">
                    {t("missingSkillsLabel")}
                  </h3>

                </div>

                {missingSkills.length > 0 ? (

                  <div className="flex flex-wrap gap-2">

                    {missingSkills.map(
                      (skill) => (
                        <span
                          key={skill}
                          className="px-2.5 py-1.5 rounded-lg bg-paperCard border border-rejected/20 text-[11px] font-medium text-rejected"
                        >
                          {skill}
                        </span>
                      )
                    )}

                  </div>

                ) : (

                  <p className="text-[11.5px] text-inkFaint">
                    {t("noMissingSkills")}
                  </p>

                )}

              </div>

            </div>

          </section>

          {/* SCORE EXPLANATION */}

          <section className="card-soft p-6 dark:bg-paperCard/70 dark:border-white/[0.08]">

            <div className="flex items-center gap-3 mb-5">

              <div className="w-10 h-10 rounded-xl bg-brandSoft text-brand flex items-center justify-center">
                <MessageSquareText className="w-5 h-5" />
              </div>

              <div>

                <h2 className="text-[16px] font-bold text-ink">
                  {t("scoreExplanationTitle")}
                </h2>

                <p className="text-[11.5px] text-inkFaint mt-0.5">
                  {t("scoreExplanationBefore")} {score}{t("scoreExplanationAfter")}
                </p>

              </div>

            </div>

            {candidate.score_explanation ? (

              <div className="rounded-[18px] border border-line bg-paper p-5">

                <p className="text-[13px] leading-7 text-inkSoft whitespace-pre-wrap">
                  {candidate.score_explanation}
                </p>

              </div>

            ) : (

              <div className="py-8 text-center rounded-xl border border-dashed border-line">

                <BrainCircuit className="w-7 h-7 mx-auto text-inkFaint mb-3" />

                <p className="text-[12.5px] text-inkFaint">
                  {t("noScoreExplanation")}
                </p>

              </div>

            )}

          </section>

          {/* SKILLS BREAKDOWN */}

          <section className="card-soft p-6 dark:bg-paperCard/70 dark:border-white/[0.08]">

            <div className="flex items-center gap-3 mb-6">

              <div className="w-10 h-10 rounded-xl bg-brandSoft text-brand flex items-center justify-center">
                <BarChart3 className="w-5 h-5" />
              </div>

              <div>

                <h2 className="text-[16px] font-bold text-ink">
                  {t("skillsBreakdownTitle")}
                </h2>

                <p className="text-[11.5px] text-inkFaint mt-0.5">
                  {t("skillsBreakdownDesc")}
                </p>

              </div>

            </div>

            {(() => {
              const breakdown =
                normalizeSkillsBreakdown(
                  skillsBreakdown
                );

              if (
                breakdown.length === 0
              ) {
                return (
                  <div className="py-8 text-center rounded-xl border border-dashed border-line">

                    <BarChart3 className="w-7 h-7 mx-auto text-inkFaint mb-3" />

                    <p className="text-[12.5px] text-inkFaint">
                      {t("noSkillsBreakdown")}
                    </p>

                  </div>
                );
              }

              return (
                <div className="space-y-4">

                  {breakdown.map(
                    (item, i) => (
                      <div
                        key={`${item.skill}-${i}`}
                      >

                        <div className="flex items-center justify-between mb-1.5">

                          <span className="text-[12.5px] font-semibold text-ink">
                            {item.skill}
                          </span>

                          <span
                            className="text-[12.5px] font-bold tabular-nums"
                            style={{
                              color:
                                skillBarColor(
                                  item.score
                                ),
                            }}
                          >
                            {item.score}%
                          </span>

                        </div>

                        <div className="h-2 rounded-full overflow-hidden bg-line dark:bg-white/[0.08]">

                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width:
                                `${item.score}%`,
                              background:
                                skillBarColor(
                                  item.score
                                ),
                            }}
                          />

                        </div>

                      </div>
                    )
                  )}

                </div>
              );
            })()}

          </section>

          {/* AI EVALUATION */}

          <section className="card-soft p-6 dark:bg-paperCard/70 dark:border-white/[0.08]">

            <div className="flex items-center gap-2 mb-6">

              <Sparkles className="w-5 h-5 text-brand" />

              <div>

                <h2 className="text-[16px] font-bold text-ink">
                  {t("aiEvaluationLabel")}
                </h2>

                <p className="text-[11.5px] text-inkFaint mt-0.5">
                  {t("resultsFromAiWorkflow")}
                </p>

              </div>

            </div>

            <div className="grid sm:grid-cols-2 gap-4">

              {/* MATCH SCORE */}

              <div className="rounded-[18px] border border-line bg-paper p-5">

                <p className="text-[10px] uppercase tracking-[0.12em] font-semibold text-inkFaint">
                  {t("matchScoreLabel")}
                </p>

                <div className="flex items-end gap-2 mt-3">

                  <span className="text-[34px] font-bold tracking-[-0.04em] text-ink">
                    {score}%
                  </span>

                  <span className="text-[11px] text-inkFaint mb-2">
                    {t("overallLabel")}
                  </span>

                </div>

              </div>

              {/* AI DECISION */}

              <div className="rounded-[18px] border border-line bg-paper p-5">

                <p className="text-[10px] uppercase tracking-[0.12em] font-semibold text-inkFaint">
                  {t("aiDecisionLabel")}
                </p>

                <div className="mt-4">

                  <span
                    className={`stamp ${DECISION_STYLES[status]}`}
                  >
                    {candidate.decision ||
                      t("pendingReview")}
                  </span>

                </div>

              </div>

              {/* EXPERIENCE */}

              <div className="rounded-[18px] border border-line bg-paper p-5">

                <div className="flex items-center gap-2">

                  <BriefcaseBusiness className="w-4 h-4 text-brand" />

                  <p className="text-[10px] uppercase tracking-[0.12em] font-semibold text-inkFaint">
                    {t("experienceMatchLabel")}
                  </p>

                </div>

                <p className="text-[22px] font-bold text-ink mt-4">
                  {candidate.experience_match ??
                    t("notAvailable")}
                </p>

              </div>

              {/* QUALIFICATION */}

              <div className="rounded-[18px] border border-line bg-paper p-5">

                <div className="flex items-center gap-2">

                  <GraduationCap className="w-4 h-4 text-brand" />

                  <p className="text-[10px] uppercase tracking-[0.12em] font-semibold text-inkFaint">
                    {t("qualificationMatchLabel")}
                  </p>

                </div>

                <p className="text-[22px] font-bold text-ink mt-4">
                  {candidate.qualification_match ??
                    t("notAvailable")}
                </p>

              </div>

            </div>

          </section>

        </div>

        {/* RIGHT */}

        <div className="space-y-6">

          {/* CANDIDATE INFORMATION */}

          <section className="card-soft p-6 dark:bg-paperCard/70 dark:border-white/[0.08]">

            <h2 className="text-[15px] font-bold text-ink mb-5">
              {t("candidateInformation")}
            </h2>

            <div className="space-y-5">

              <div>

                <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-inkFaint">
                  {t("fullNameLabel")}
                </p>

                <p className="text-[13px] font-semibold text-ink mt-1.5">
                  {candidate.name ||
                    t("notAvailable")}
                </p>

              </div>

              <div>

                <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-inkFaint">
                  {t("emailAddressLabel")}
                </p>

                <p className="text-[13px] font-medium text-ink mt-1.5 break-all">
                  {candidate.email ||
                    t("notAvailable")}
                </p>

              </div>

              {candidate.date && (
                <div>

                  <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-inkFaint">
                    {t("applicationDateLabel")}
                  </p>

                  <p className="text-[13px] font-medium text-ink mt-1.5">
                    {new Date(
                      candidate.date
                    ).toLocaleDateString()}
                  </p>

                </div>
              )}

              <div>

                <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-inkFaint">
                  {t("acceptanceStatusLabel")}
                </p>

                <div className="mt-2">

                  {candidate.accepted === true ? (
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-shortlisted">

                      <CheckCircle2 className="w-4 h-4" />

                      {t("acceptedStatus")}

                    </span>

                  ) : (

                    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-inkFaint">

                      <Clock3 className="w-4 h-4" />

                      {t("notAcceptedYet")}

                    </span>

                  )}

                </div>

              </div>

            </div>

          </section>

          {/* RESUME */}

          <section className="card-soft p-6 dark:bg-paperCard/70 dark:border-white/[0.08]">

            <div className="flex items-center justify-between mb-5">

              <div>

                <h2 className="text-[15px] font-bold text-ink">
                  {t("resumeLabel")}
                </h2>

                <p className="text-[11.5px] text-inkFaint mt-1">
                  {t("candidateSubmittedFile")}
                </p>

              </div>

              <FileText className="w-5 h-5 text-brand" />

            </div>

              {candidate.cv_file_id ? (

              <button
                type="button"
                onClick={
                  handleViewCv
                }
                disabled={
                  openingCv
                }
                className="group w-full flex items-center gap-3 p-4 rounded-[16px] border border-line bg-paper hover:border-brand/40 transition-all text-left disabled:opacity-50"
              >

                <div className="w-11 h-11 rounded-xl bg-brandSoft flex items-center justify-center text-brand shrink-0">

                  {openingCv ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <FileText className="w-5 h-5" />
                  )}

                </div>

                <div className="flex-1 min-w-0">

                  <p className="text-[12.5px] font-semibold text-ink truncate">
                    {candidate.name} {t("cvLabel")}
                  </p>

                  <p className="text-[11px] text-inkFaint mt-1">
                    {openingCv
                      ? t("creatingSecureLink")
                      : t("openCandidateResume")}
                  </p>

                </div>

                {!openingCv && (
                  <ExternalLink className="w-4 h-4 text-inkFaint group-hover:text-brand transition-colors" />
                )}

              </button>

            ) : (

              <div className="py-6 text-center rounded-xl border border-dashed border-line">

                <FileText className="w-7 h-7 mx-auto text-inkFaint mb-2" />

                <p className="text-[12px] text-inkFaint">
                  {t("noCvSubmittedShort")}
                </p>

              </div>

            )}

          </section>

        </div>

      </div>

    </div>
  );
}