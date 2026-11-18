
"use client";



import { useEffect, useMemo, useState } from "react";

import {

  UserCheck,

  RefreshCw,

  Search,

  Users,

  FileText,

  CalendarCheck,

  ClipboardCheck,

  CheckCircle2,

  Sparkles,

  Loader2,

  AlertCircle,

  Mail,

  RotateCcw,

  Bot,

} from "lucide-react";



import {

  getCandidates,

  createAuditLog,

  type Candidate,

} from "@/lib/api";



import StatCard from "@/components/StatCard";

import { useToast } from "@/lib/toast-context";

import { useLanguage } from "@/lib/i18n/LanguageProvider";



/* =========================================================

   HELPERS (use t() so labels are provided by the caller)

\========================================================= */



function fitBadge(score: number, t: (k: any) => string) {

  if (score >= 90) {

    return {

      label: t("topMatchBadge"),

      cls: "text-brand bg-brandSoft border-brand/20",

    };

  }



  if (score >= 75) {

    return {

      label: t("greatFitBadge"),

      cls: "text-shortlisted bg-shortlistedBg border-shortlisted/20",

    };

  }



  return {

    label: t("goodFitBadge"),

    cls: "text-maybe bg-maybeBg border-maybe/20",

  };

}



function matchLabel(score: number, t: (k: any) => string) {

  if (score >= 90) return t("excellentMatch");

  if (score >= 75) return t("greatMatch");

  if (score >= 60) return t("goodMatch");

  return t("fairMatch");

}



/* =========================================================

   MATCH RING

\========================================================= */



function MatchRing({

  value,

  size = 68,

}: {

  value: number;

  size?: number;

}) {

  const pct = Math.min(

    100,

    Math.max(0, Number(value) || 0)

  );



  const radius = (size - 8) / 2;



  const circumference =

    2 * Math.PI * radius;



  const offset =

    circumference -

    (pct / 100) * circumference;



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

          strokeWidth="5"

          className="stroke-line dark:stroke-white/[0.08]"

        />



        <circle

          cx={size / 2}

          cy={size / 2}

          r={radius}

          fill="none"

          strokeWidth="5"

          strokeLinecap="round"

          stroke="#34D399"

          strokeDasharray={circumference}

          strokeDashoffset={offset}

          style={{

            transition:

              "stroke-dashoffset 0.6s ease",

          }}

        />

      </svg>



      <div className="absolute inset-0 flex items-center justify-center">

        <span className="text-[15px] font-bold text-ink tabular-nums">

          {pct}%

        </span>

      </div>

    </div>

  );

}



/* =========================================================

   INITIALS

\========================================================= */



function initials(name?: string) {

  return (

    name

      ?.split(" ")

      .map((word) => word[0])

      .slice(0, 2)

      .join("")

      .toUpperCase() || "?"

  );

}



/* =========================================================

   SKELETON

\========================================================= */



function CandidateCardSkeleton() {

  return (

    <div className="card-soft p-5 dark:bg-paperCard/60 dark:backdrop-blur-xl dark:border-white/[0.07] flex items-center gap-5">

      <div className="skeleton w-14 h-14 rounded-full shrink-0" />



      <div className="flex-1 space-y-2">

        <div className="skeleton h-3.5 w-40" />

        <div className="skeleton h-2.5 w-56" />

        <div className="skeleton h-6 w-48 rounded-full mt-2" />

      </div>



      <div className="skeleton w-[68px] h-[68px] rounded-full shrink-0" />

    </div>

  );

}



/* =========================================================

   PAGE

\========================================================= */



export default function AcceptedCandidates() {

  const { show } = useToast();

  const { t, direction } = useLanguage();



  const [candidates, setCandidates] =

    useState<Candidate[]>([]);



  const [loading, setLoading] =

    useState(true);



  const [refreshing, setRefreshing] =

    useState(false);



  const [error, setError] =

    useState<string | null>(null);



  const [search, setSearch] =

    useState("");



  const [openingCvId, setOpeningCvId] =

    useState<string | null>(null);



  /* =========================================================

     LOAD

  ========================================================= */



  async function load(isRefresh = false) {

    if (isRefresh) {

      setRefreshing(true);

    } else {

      setLoading(true);

    }



    setError(null);



    try {

      const data = await getCandidates();


       const accepted = Array.isArray(data)
  ? data.filter(
      (candidate) => candidate.accepted === true
    )
  : [];



      setCandidates(accepted);



      if (isRefresh) {

        show(t("accCandidatesUpdated"), "success");

      }

    } catch (e) {

      console.error(

        "Failed to load accepted candidates:",

        e

      );



      setCandidates([]);



      setError(t("loadAcceptedError"));



      if (isRefresh) {

        show(t("refreshCandidatesFailed"), "error");

      }

    } finally {

      setLoading(false);

      setRefreshing(false);

    }

  }



  useEffect(() => {

    load();

    // eslint-disable-next-line react-hooks/exhaustive-deps

  }, []);



  /* =========================================================

     VIEW CV

  ========================================================= */



  async function handleViewCv(candidate: Candidate) {

    const cvFileId = candidate.cv_file_id;



    if (!cvFileId) {

      show(t("noCvForCandidate"), "error");

      return;

    }



    setOpeningCvId(String(cvFileId));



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

      setOpeningCvId(null);

    }

  }



  /* =========================================================

     SEARCH

  ========================================================= */



  const filteredCandidates = useMemo(() => {

    const q = search.trim().toLowerCase();



    if (!q) {

      return candidates;

    }



    return candidates.filter(

      (candidate) =>

        candidate.name

          ?.toLowerCase()

          .includes(q) ||

        candidate.email

          ?.toLowerCase()

          .includes(q) ||

        candidate.skills

          ?.toLowerCase()

          .includes(q)

    );

  }, [candidates, search]);



  /* =========================================================

     RANKING

  ========================================================= */



  const rankedCandidates = useMemo(

    () =>

      [...candidates].sort(

        (a, b) =>

          Number(

            b.matchPercentage ?? 0

          ) -

          Number(

            a.matchPercentage ?? 0

          )

      ),

    [candidates]

  );



  /* =========================================================

     STATS

  ========================================================= */



  const stats = useMemo(() => {

    const total =

      candidates.length;



    const avgMatch =

      total > 0

        ? Math.round(

            candidates.reduce(

              (sum, candidate) =>

                sum +

                Number(

                  candidate.matchPercentage ??

                    0

                ),

              0

            ) / total

          )

        : 0;
return {

      total,

      avgMatch,

    };

  }, [candidates]);



  /* =========================================================

     CLEAR SEARCH

  ========================================================= */



  function clearSearch() {

    setSearch("");

  }



  /* =========================================================

     RENDER

  ========================================================= */



  return (

    <div dir={direction} className="page-container page-fade-in">



      {/* PAGE HEADER */}



      <div className="flex flex-col gap-5 mb-7 lg:flex-row lg:items-center lg:justify-between">



        <div className="flex items-start gap-4">



          <div className="w-11 h-11 rounded-[13px] bg-shortlisted flex items-center justify-center shrink-0 shadow-soft dark:shadow-[0_0_22px_-4px_rgba(52,211,153,0.55)]">

            <UserCheck

              className="w-5 h-5 text-white"

              strokeWidth={2.2}

            />

          </div>



          <div>



            <div className="flex items-center gap-2 mb-1">



              <h1 className="font-display text-[26px] font-bold text-ink leading-tight">

                {t("acceptedCandidatesTitle")}

              </h1>



              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold text-shortlisted bg-shortlistedBg border border-shortlisted/20">

                <CheckCircle2 className="w-3 h-3" />

                {t("ready")}

              </span>



            </div>



            <p className="text-[13px] text-inkSoft">

              {t("acceptedCandidatesDesc")}

            </p>



          </div>



        </div>



        <button

          onClick={() => load(true)}

          disabled={refreshing}

          className="btn-gradient"

        >

          {refreshing ? (

            <Loader2 className="w-4 h-4 animate-spin" />

          ) : (

            <RefreshCw className="w-4 h-4" />

          )}



          {t("refresh")}

        </button>



      </div>



      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">



        {/* MAIN COLUMN */}



        <div>



          {/* SUMMARY CARDS */}



          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">



            <StatCard

              label={t("totalAcceptedCandidates")}

              value={

                loading

                  ? "—"

                  : stats.total

              }

              icon={Users}

              tone="shortlisted"

            />



            <StatCard

              label={t("averageAiMatchScore")}

              value={

                loading

                  ? "—"

                  : `${stats.avgMatch}%`

              }

              icon={Sparkles}

              tone="default"

            />



          </div>



          {/* SEARCH */}



          <div className="flex items-center gap-2.5 mb-5 px-4 py-3 rounded-control border border-line dark:border-white/[0.08] bg-paper dark:bg-black/20 focus-within:border-brand/50 focus-within:shadow-focus transition-all">



            <Search className="w-4 h-4 text-inkFaint shrink-0" />



            <input

              value={search}

              onChange={(e) =>

                setSearch(

                  e.target.value

                )

              }

              placeholder={t("searchAcceptedPlaceholder")}

              className="w-full bg-transparent outline-none text-[13px] text-ink placeholder:text-inkFaint"

            />



            {search && (

              <button

                onClick={clearSearch}

                className="text-[11px] font-semibold text-brand hover:text-brand-dark"

              >

                {t("clear")}

              </button>

            )}



          </div>



          {/* ERROR */}



          {error && (

            <div className="flex items-center gap-3 px-5 py-4 rounded-control bg-rejectedBg border border-rejected/20 mb-5">



              <AlertCircle className="w-4 h-4 text-rejected shrink-0" />



              <div className="flex-1">



                <p className="text-[12.5px] font-semibold text-rejected">

                  {t("unableToLoadCandidates")}

                </p>



                <p className="text-[11.5px] text-rejected/80 mt-0.5">

                  {error}

                </p>



              </div>



              <button

                onClick={() => load(true)}

                className="text-[12px] font-semibold text-rejected hover:underline"

              >

                {t("tryAgain")}

              </button>



            </div>

          )}



          {/* CANDIDATE CARDS */}



          {loading ? (



            <div className="space-y-4">

              <CandidateCardSkeleton />

              <CandidateCardSkeleton />

              <CandidateCardSkeleton />

            </div>



          ) : filteredCandidates.length === 0 ? (



            <div className="card-soft dark:bg-paperCard/60 dark:backdrop-blur-xl dark:border-white/[0.07] empty-state">



              <div className="empty-state-icon bg-shortlistedBg text-shortlisted border-shortlisted/10">

                <UserCheck className="w-6 h-6" />

              </div>



              <p className="text-ink text-[14px] font-semibold">

                {search

                  ? t("noCandidatesFound")

                  : t("noCandidatesAcceptedYet")}

              </p>



              <p className="text-inkFaint text-[12px] mt-1.5">

                {search

                  ? t("tryDifferentSearch")

                  : t("acceptFromEvaluationHub")}

              </p>



              {search && (

                <button

                  onClick={clearSearch}

                  className="btn-secondary mt-5 text-[12px]"

                >

                  <RotateCcw className="w-3.5 h-3.5" />

                  {t("clearSearch")}

                </button>

              )}



            </div>



          ) : (



            <div className="space-y-4">



              {filteredCandidates.map(

                (candidate) => {

                  const score = Math.min(

                    100,

                    Number(

                      candidate.matchPercentage ??

                        0

                    )

                  );



                  const badge =

                    fitBadge(score, t);



                  const skills = (

                    candidate.skills ||

                    ""

                  )

                    .split(",")

                    .map((skill) =>

                      skill.trim()

                    )

                    .filter(Boolean);



                  const cvFileId =

                    candidate.cv_file_id;



                  const isOpening =

                    Boolean(

                      cvFileId &&

                        openingCvId ===

                           String(cvFileId)

                    );

                  return (

                    <div

                      key={candidate.id}

                      className="card-soft card-soft-hover p-5 dark:bg-paperCard/60 dark:backdrop-blur-xl dark:border-white/[0.07] flex flex-col sm:flex-row sm:items-center gap-5"

                    >



                      {/* AVATAR */}



                      <div className="w-14 h-14 rounded-full bg-shortlisted flex items-center justify-center text-[14px] font-bold text-white shrink-0 dark:shadow-[0_0_16px_-3px_rgba(52,211,153,0.5)]">

                        {initials(

                          candidate.name

                        )}

                      </div>



                      {/* INFO */}



                      <div className="flex-1 min-w-0">



                        <div className="flex flex-wrap items-center gap-2">



                          <p className="text-[14.5px] font-semibold text-ink truncate">

                            {candidate.name ||

                              t("unknownCandidate")}

                          </p>



                          <span

                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge.cls}`}

                          >

                            {badge.label}

                          </span>



                        </div>



                        <div className="flex items-center gap-1.5 mt-1">



                          <Mail className="w-3 h-3 text-inkFaint shrink-0" />



                          <p className="text-[12px] text-inkFaint truncate">

                            {candidate.email ||

                              t("noEmailProvided")}

                          </p>



                        </div>



                        {skills.length > 0 && (

                          <div className="flex flex-wrap items-center gap-1.5 mt-2.5">



                            {skills

                              .slice(0, 4)

                              .map(

                                (

                                  skill,

                                  index

                                ) => (

                                  <span

                                    key={index}

                                    className="px-2 py-1 rounded-md text-[10.5px] font-medium text-inkSoft bg-paperMuted dark:bg-white/[0.05] border border-line dark:border-white/[0.07]"

                                  >

                                    {skill}

                                  </span>

                                )

                              )}



                            {skills.length >

                              4 && (

                              <span className="text-[10.5px] text-inkFaint">

                                +

                                {skills.length -

                                  4}

                              </span>

                            )}



                          </div>

                        )}



                        {candidate.date && (

                          <p className="text-[11px] text-inkFaint mt-2">

                            {t("acceptedOn")}{" "}

                            {new Date(

                              candidate.date

                            ).toLocaleDateString()}

                          </p>

                        )}



                      </div>



                      {/* SCORE */}



                      <div className="flex sm:flex-col items-center gap-3 sm:gap-2 sm:w-[92px] shrink-0">



                        <MatchRing

                          value={score}

                        />



                        <span className="text-[10px] font-semibold text-inkFaint whitespace-nowrap">

                          {matchLabel(score, t)}

                        </span>



                      </div>



                      {/* CV */}



                      <div className="flex sm:flex-col gap-2 sm:w-[150px] shrink-0">



                        {candidate.cv_file_id ? (



                          <button

                            type="button"

                            onClick={() =>

                              handleViewCv(

                                candidate

                              )

                            }

                            disabled={isOpening}

                            className="btn-secondary text-[12px] justify-center disabled:opacity-50"

                          >

                            {isOpening ? (

                              <>

                                <Loader2 className="w-3.5 h-3.5 animate-spin" />

                                {t("opening")}

                              </>

                            ) : (

                              <>

                                <FileText className="w-3.5 h-3.5" />

                                {t("viewCv")}

                              </>

                            )}

                          </button>



                        ) : (



                          <span className="text-[11.5px] text-inkFaint text-center">

                            {t("noCvAvailable")}

                          </span>



                        )}



                      </div>



                    </div>

                  );

                }

              )}



            </div>



          )}



        </div>



        {/* RIGHT SIDEBAR */}



        <div className="space-y-5">



          {/* AI RECOMMENDATION */}



          <div className="card-soft p-5 dark:bg-paperCard/60 dark:backdrop-blur-xl dark:border-white/[0.07]">



            <div className="flex items-center gap-2.5 mb-4">



              <div className="w-8 h-8 rounded-[9px] icon-gradient flex items-center justify-center dark:shadow-[0_0_18px_-4px_rgba(139,92,246,0.5)]">

                <Bot className="w-4 h-4 text-white" />

              </div>



              <h3 className="text-[13.5px] font-bold text-ink">

                {t("aiHiringAssistant")}

              </h3>



            </div>



            {rankedCandidates.length === 0 ? (



              <p className="text-[12px] text-inkFaint">

                {t("noAcceptedToRecommend")}

              </p>



            ) : (



              <>

                <p className="text-[12px] text-inkSoft mb-4">

                  {rankedCandidates.length}{" "}

                  {rankedCandidates.length !== 1

                    ? t("candidatesReadyOther")

                    : t("candidatesReadyOne")}

                </p>



                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-inkFaint mb-2">

                  {t("topMatch")}

                </p>



                <div className="flex items-center gap-3 p-3 rounded-control bg-paperMuted dark:bg-white/[0.04] mb-4">



                  <div className="w-9 h-9 rounded-full bg-shortlisted flex items-center justify-center text-[10px] font-bold text-white shrink-0">

                    {initials(

                      rankedCandidates[0]

                        .name

                    )}

                  </div>



                  <div className="min-w-0 flex-1">



                    <p className="text-[12.5px] font-semibold text-ink truncate">

                      {

                        rankedCandidates[0]

                          .name

                      }

                    </p>



                    <p className="text-[11px] text-inkFaint">

                      {Math.round(

                        Number(

                          rankedCandidates[0]

                            .matchPercentage ??

                            0

                        )

                      )}

                      % {t("matchSuffix")}

                    </p>



                  </div>



                </div>



                {rankedCandidates.length >

                  1 && (

                  <>

                    <p className="text-[10.5px] font-semibold uppercase tracking-wide text-inkFaint mb-2">

                      {t("otherStrongMatches")}

                    </p>



                    <div className="space-y-1.5">



                      {rankedCandidates

                        .slice(1, 3)

                        .map(

                          (candidate) => (

                            <div

                              key={

                                candidate.id

                              }

                              className="flex items-center justify-between px-2.5 py-2 rounded-control hover:bg-paperMuted dark:hover:bg-white/[0.04] transition-colors"

                            >

                              <span className="text-[12px] text-ink truncate">

                                {

                                  candidate.name

                                }

                              </span>



                              <span className="text-[11px] font-semibold text-inkFaint shrink-0 ml-2">

                                {Math.round(

                                  Number(

                                    candidate.matchPercentage ??

                                      0

                                  )

                                )}

                                %

                              </span>

                            </div>

                          )

                        )}



                    </div>

                  </>

                )}



              </>

            )}



          </div>



          {/* NEXT HIRING STEPS — fixed informational card */}
          <div className="card-soft p-5 dark:bg-paperCard/60 dark:backdrop-blur-xl dark:border-white/[0.07]">
            <div className="flex items-center gap-2.5 mb-2.5">
              <div className="w-8 h-8 rounded-[9px] icon-gradient flex items-center justify-center">
                <CalendarCheck className="w-4 h-4 text-white" />
              </div>
              <h3 className="text-[13.5px] font-bold text-ink">Next Hiring Steps</h3>
            </div>
            <p className="text-[12px] text-inkSoft mb-4">
              Keep your accepted candidates moving through the hiring process.
            </p>
            <div className="space-y-3">
              <div className="flex items-start gap-3 rounded-control border border-line dark:border-white/[0.07] p-3">
                <div className="w-8 h-8 rounded-lg bg-shortlistedBg text-shortlisted flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-ink">Review accepted candidates</p>
                  <p className="text-[11px] text-inkFaint mt-0.5">Confirm who should move forward.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-control border border-line dark:border-white/[0.07] p-3">
                <div className="w-8 h-8 rounded-lg bg-maybeBg text-maybe flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-ink">Follow up with candidates</p>
                  <p className="text-[11px] text-inkFaint mt-0.5">Prepare the next communication.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-control border border-line dark:border-white/[0.07] p-3">
                <div className="w-8 h-8 rounded-lg bg-brandSoft text-brand flex items-center justify-center shrink-0">
                  <ClipboardCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-ink">Prepare interviews</p>
                  <p className="text-[11px] text-inkFaint mt-0.5">Organize the next recruitment stage.</p>
                </div>
              </div>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
