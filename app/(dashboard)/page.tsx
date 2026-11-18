
"use client";



import { useEffect, useMemo, useState } from "react";



import {

  RefreshCw,

  Search,

  AlertCircle,

  Users,

  CheckCircle2,

  Clock,

  XCircle,

  UserCheck,

  ClipboardList,

  Eye,


  ExternalLink,

  Loader2,

} from "lucide-react";



import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { hasPermission } from "@/lib/permissions";



import {

  getCandidates,

  getCvSignedUrl,

  acceptCandidate,

  rejectCandidate,

  createAuditLog,



  type Candidate,

} from "@/lib/api";



import StatCard from "@/components/StatCard";



import { useToast } from "@/lib/toast-context";



/* =========================================================

   HELPERS

\========================================================= */



function decisionKey(decision: string) {

  const d = String(decision || "")

    .trim()

    .toLowerCase();



  if (d.includes("short")) {

    return "shortlisted";

  }



  if (d.includes("reject")) {

    return "rejected";

  }



  return "maybe";

}



function isCandidateAccepted(

  accepted: Candidate["accepted"]

) {

  if (accepted === true) {

    return true;

  }



  if (

    accepted === false ||

    accepted === undefined

  ) {

    return false;

  }



  const value = String(accepted)

    .trim()

    .toLowerCase();



  return (

    value === "true" ||

    value === "accepted" ||

    value === "yes" ||

    value === "1"

  );

}



function formatDate(date?: string) {

  if (!date) {

    return "—";

  }



  const parsed = new Date(date);



  if (Number.isNaN(parsed.getTime())) {

    return date;

  }



  return parsed.toLocaleDateString();

}



/* =========================================================

   STYLES

\========================================================= */



const STAMP_STYLES: Record<

  string,

  string

> = {

  shortlisted:

    "text-shortlisted border-shortlisted bg-shortlistedBg",



  maybe:

    "text-maybe border-maybe bg-maybeBg",



  rejected:

    "text-rejected border-rejected bg-rejectedBg",

};



const RING_COLORS: Record<

  string,

  string

> = {

  shortlisted: "#34D399",

  maybe: "#FBBF24",

  rejected: "#F87171",

};



/* =========================================================

   MATCH RING

\========================================================= */



function MatchRing({

  value,

  decision,

}: {

  value: number;

  decision: string;

}) {

  const pct = Math.min(

    100,

    Math.max(0, Number(value) || 0)

  );



  const radius = 22;



  const circumference =

    2 * Math.PI * radius;



  const offset =

    circumference -

    (pct / 100) * circumference;



  const color =

    RING_COLORS[

      decisionKey(decision)

    ] || "#8B5CF6";



  return (

    <div className="relative w-[52px] h-[52px] shrink-0">

      <svg

        width="52"

        height="52"

        viewBox="0 0 52 52"

        className="-rotate-90"

      >

        <circle

          cx="26"

          cy="26"

          r={radius}

          fill="none"

          strokeWidth="4"

          className="stroke-line dark:stroke-white/[0.08]"

        />



        <circle

          cx="26"

          cy="26"

          r={radius}

          fill="none"

          strokeWidth="4"

          strokeLinecap="round"

          stroke={color}

          strokeDasharray={circumference}

          strokeDashoffset={offset}

          style={{

            transition:

              "stroke-dashoffset 0.6s ease",

          }}

        />

      </svg>



      <div className="absolute inset-0 flex items-center justify-center">

        <span className="text-[11px] font-bold text-ink tabular-nums">

          {pct}%

        </span>

      </div>

    </div>

  );

}



/* =========================================================

   SKELETON

\========================================================= */



function SkeletonRow() {

  return (

    <tr>

      <td className="px-6 py-5">

        <div className="flex items-center gap-3">

          <div className="skeleton w-9 h-9 rounded-full" />



          <div className="space-y-2">

            <div className="skeleton h-3 w-28 rounded" />

            <div className="skeleton h-2.5 w-36 rounded" />

          </div>

        </div>

      </td>



      <td className="px-6 py-5">

        <div className="skeleton h-3 w-40 rounded" />

      </td>



      <td className="px-6 py-5">

        <div className="skeleton w-[52px] h-[52px] rounded-full" />

      </td>



      <td className="px-6 py-5">

        <div className="skeleton h-5 w-20 rounded-full" />

      </td>



      <td className="px-6 py-5">

        <div className="skeleton h-3 w-12 rounded" />

      </td>



      <td className="px-6 py-5">

        <div className="skeleton h-3 w-16 rounded" />

      </td>



      <td className="px-6 py-5">

        <div className="skeleton h-7 w-16 rounded-control" />

      </td>

    </tr>

  );

}



type Role = "OWNER" | "ADMIN" | "RECRUITER" | "VIEWER" | "UNKNOWN";

function normalizeRole(value: unknown): Role {
  if (value === "OWNER" || value === "ADMIN" || value === "RECRUITER" || value === "VIEWER") {
    return value;
  }
  return "UNKNOWN";
}

/* =========================================================

   PAGE

\========================================================= */



export default function CandidateEvaluationHub() {

  const { show } = useToast();
  const supabase = createClient();

  const [userRole, setUserRole] = useState<Role>("UNKNOWN");
  const canAccept = hasPermission(userRole, "candidates:accept");
  const canReject = hasPermission(userRole, "candidates:reject");



  const [candidates, setCandidates] =

    useState<Candidate[]>([]);



  const [loading, setLoading] =

    useState(true);



  const [error, setError] =

    useState<string | null>(null);



  const [minScore, setMinScore] =

    useState(0);



  const [search, setSearch] =

    useState("");



  const [filter, setFilter] =

    useState<

      | "all"

      | "shortlisted"

      | "maybe"

      | "rejected"

    >("all");



  const [acceptingId, setAcceptingId] =

    useState<string | number | null>(

      null

    );

  const [rejectingId, setRejectingId] =

    useState<string | number | null>(null);



  const [openingCvId, setOpeningCvId] =

    useState<string | null>(null);



  /* =========================================================

     LOAD

  ========================================================= */



  async function load() {

    setLoading(true);

    setError(null);



    try {

      const data =

        await getCandidates();



      



      setCandidates(

        Array.isArray(data)

          ? data

          : []

      );

    } catch (e) {

      console.error("Failed to load candidates.");



      setError(

        "We couldn't load candidates. Please try again."

      );



      setCandidates([]);

    } finally {

      setLoading(false);

    }

  }



  async function loadUserRole() {
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        setUserRole("UNKNOWN");
        return;
      }

      const { data: membership, error: membershipError } = await supabase
        .from("organization_members")
        .select("role")
        .eq("user_id", user.id)
        .is("deleted_at", null)
        .maybeSingle();

      if (membershipError || !membership) {
        console.error("Failed to load candidate page role:", membershipError);
        setUserRole("UNKNOWN");
        return;
      }

      setUserRole(normalizeRole(membership.role));
    } catch (roleError) {
      console.error("Failed to load candidate page role:", roleError);
      setUserRole("UNKNOWN");
    }
  }

  useEffect(() => {
    load();
    loadUserRole();
  }, []);



  /* =========================================================

     VIEW CV

  ========================================================= */



  async function handleViewCv(

    candidate: Candidate

  ) {

    const cvFileId = candidate.cv_file_id;

      



    if (!cvFileId) {

      show(

        "This CV does not have a valid file reference.",

        "error"

      );



      return;

    }



    setOpeningCvId(cvFileId);



    try {

      // Secure CV access goes through the Next.js server route.

      const cvUrl = await getCvSignedUrl(

        String(cvFileId)

      );



      const openedWindow = window.open(

        cvUrl,

        "_blank",

        "noopener,noreferrer"

      );



      if (!openedWindow) {

        show(

          "Could not open CV.",

          "error"

        );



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

          : "Could not open CV.",

        "error"

      );

    } finally {

      setOpeningCvId(null);

    }

  }



  /* =========================================================

     ACCEPT CANDIDATE

  ========================================================= */



  async function handleAccept(

    id: string | number,

    email: string

  ) {

    if (!canAccept) {
      show("You do not have permission to accept candidates.", "error");
      return;
    }

    if (!id) {

      show(

        "This candidate has no valid ID.",

        "error"

      );



      return;

    }



    setAcceptingId(id);



    try {

      const result =

        await acceptCandidate(

          String(id),

          email

        );



      console.log(

        "ACCEPT RESULT:",

        result

      );



      setCandidates(

        (previous) =>

          previous.map(

            (candidate) =>

              String(candidate.id) ===

              String(id)

                ? {

                    ...candidate,

                    accepted: true,

                  }

                : candidate

          )

      );



      show(

        "Candidate accepted successfully.",

        "success"

      );



      await load();

    } catch (e) {

      console.error(

        "Failed to accept candidate:",

        e

      );



      const message =

        e instanceof Error

          ? e.message

          : "Couldn't accept this candidate.";



      show(

        message,

        "error"

      );

    } finally {

      setAcceptingId(null);

    }

  }



/* =========================================================

   REJECT CANDIDATE

   ========================================================= */



  async function handleReject(id: string | number) {
    if (!canReject) {
      show("You do not have permission to reject candidates.", "error");
      return;
    }

    if (!id) {

      show("This candidate has no valid ID.", "error");

      return;

    }



    setRejectingId(id);



    try {

      const result = await rejectCandidate(String(id));



      if (!result.success) {

        throw new Error("Failed to reject candidate.");

      }



      setCandidates((previous) =>

        previous.map((candidate) =>

          String(candidate.id) === String(id)

            ? {

                ...candidate,

                accepted: false,

                decision: "Rejected",

              }

            : candidate

        )

      );



      show("Candidate rejected successfully.", "success");



      await load();

    } catch (e) {

      console.error("Failed to reject candidate:", e);



      show(

        e instanceof Error

          ? e.message

          : "Couldn't reject this candidate.",

        "error"

      );

    } finally {

      setRejectingId(null);

    }

  }  





  /* =========================================================

     FILTERED CANDIDATES

  ========================================================= */



  const filtered = useMemo(() => {

    return candidates.filter(

      (candidate) => {

        if (

          (candidate.matchPercentage ||

            0) < minScore

        ) {

          return false;

        }



        if (

          filter !== "all" &&

          decisionKey(

            candidate.decision

          ) !== filter

        ) {

          return false;

        }



        if (search.trim()) {

          const query =

            search.toLowerCase();



          const name =

            candidate.name

              ?.toLowerCase()

              .includes(query);



          const email =

            candidate.email

              ?.toLowerCase()

              .includes(query);



          const skills =

            candidate.skills

              ?.toLowerCase()

              .includes(query);



          if (

            !name &&

            !email &&

            !skills

          ) {

            return false;

          }

        }



        return true;

      }

    );

  }, [

    candidates,

    minScore,

    filter,

    search,

  ]);



  /* =========================================================

     COUNTS

  ========================================================= */



  const counts = useMemo(() => {

    const total =

      candidates.length;



    const shortlisted =

      candidates.filter(

        (candidate) =>

          decisionKey(

            candidate.decision

          ) === "shortlisted"

      ).length;



    const maybe =

      candidates.filter(

        (candidate) =>

          decisionKey(

            candidate.decision

          ) === "maybe"

      ).length;



    const rejected =

      candidates.filter(

        (candidate) =>

          decisionKey(

            candidate.decision

          ) === "rejected"

      ).length;



    return {

      total,

      shortlisted,

      maybe,

      rejected,

    };

  }, [candidates]);



  /* =========================================================

     RENDER

  ========================================================= */



  return (

    <div className="page-container">



      {/* HEADER */}



      <div className="flex items-start justify-between mb-8">



        <div className="flex items-center gap-3">



          <div className="w-10 h-10 rounded-[10px] icon-gradient flex items-center justify-center">

            <ClipboardList

              className="w-5 h-5 text-white"

              strokeWidth={2.25}

            />

          </div>



          <div>



            <h1 className="font-display text-[24px] font-bold text-ink leading-tight">

              Candidate Evaluation Hub

            </h1>



            <p className="text-[13.5px] text-inkSoft mt-0.5">

              Every application, screened and stamped for your review.

            </p>



          </div>



        </div>



        <button

          onClick={load}

          disabled={loading}

          className="btn-gradient"

        >

          <RefreshCw

            className={`w-4 h-4 ${

              loading

                ? "animate-spin"

                : ""

            }`}

            strokeWidth={2.25}

          />



          Refresh data

        </button>



      </div>



      {/* STATS */}



      <div className="grid grid-cols-4 gap-4 mb-8">



        {loading ? (



          Array.from({

            length: 4,

          }).map((_, index) => (

            <div

              key={index}

              className="skeleton h-[104px] rounded-card"

            />

          ))



        ) : (



          <>



            <StatCard

              label="Total applications"

              value={counts.total}

              icon={Users}

              trend={8}

            />



            <StatCard

              label="Shortlisted"

              value={

                counts.shortlisted

              }

              icon={CheckCircle2}

              tone="shortlisted"

              trend={12}

            />



            <StatCard

              label="Needs review"

              value={counts.maybe}

              icon={Clock}

              tone="maybe"

            />



            <StatCard

              label="Rejected"

              value={counts.rejected}

              icon={XCircle}

              tone="rejected"

              trend={-4}

            />



          </>



        )}



      </div>



      {/* TABLE */}



      <div className="table-wrap dark:bg-paperCard/50 dark:backdrop-blur-xl dark:border-white/[0.07]">



        {/* FILTERS */}



        <div className="px-6 py-4 border-b border-line dark:border-white/[0.06] flex flex-wrap items-center gap-3">



          <div className="flex items-center gap-2.5 flex-1 min-w-[220px] px-3.5 py-2.5 rounded-control border border-line dark:border-white/[0.08] bg-paper focus-within:border-brand">



            <Search className="w-4 h-4 text-inkFaint shrink-0" />



            <input

              value={search}

              onChange={(event) =>

                setSearch(

                  event.target.value

                )

              }

              placeholder="Search by name or email"

              className="w-full text-[13.5px] bg-transparent outline-none placeholder:text-inkFaint text-ink"

            />



          </div>



          <div className="flex items-center gap-1.5 p-1 rounded-control bg-paper dark:bg-black/20 border border-line dark:border-white/[0.08]">



            {(

              [

                "all",

                "shortlisted",

                "maybe",

                "rejected",

              ] as const

            ).map((item) => (



              <button

                key={item}

                onClick={() =>

                  setFilter(item)

                }

                className={`px-3 py-1.5 rounded-[8px] text-[12.5px] font-semibold capitalize transition-all ${

                  filter === item

                    ? "filter-pill-active"

                    : "text-inkSoft hover:text-ink hover:bg-paperMuted"

                }`}

              >

                {item === "all"

                  ? "All"

                  : item === "maybe"

                  ? "Needs review"

                  : item}

              </button>



            ))}



          </div>



          <div className="flex items-center gap-3 min-w-[200px]">



            <span className="text-[12px] font-medium text-inkFaint whitespace-nowrap">

              Min. match {minScore}%

            </span>



            <input

              type="range"

              min={0}

              max={100}

              value={minScore}

              onChange={(event) =>

                setMinScore(

                  Number(

                    event.target.value

                  )

                )

              }

              className="w-full accent-brand"

            />



          </div>



        </div>



        {/* ERROR */}



        {error && (

          <div className="flex items-center gap-2.5 px-6 py-3.5 text-[13.5px] text-rejected bg-rejectedBg border-b border-line">



            <AlertCircle className="w-4 h-4 shrink-0" />



            {error}



          </div>

        )}



        {/* TABLE */}



        <div className="overflow-x-auto">



          <table className="w-full text-left">



            <thead>

              <tr className="table-head-row dark:bg-white/[0.03]">



                <th>Candidate</th>

                <th>Skills</th>

                <th>Match</th>

                <th>Decision</th>

                <th>CV</th>

                <th>Date</th>

                <th>Actions</th>



              </tr>

            </thead>



            <tbody>



              {loading ? (



                <>

                  <SkeletonRow />

                  <SkeletonRow />

                  <SkeletonRow />

                  <SkeletonRow />

                </>



              ) : filtered.length === 0 ? (



                <tr>



                  <td colSpan={7}>



                    <div className="empty-state">



                      <div className="empty-state-icon">

                        <Users className="w-6 h-6" />

                      </div>



                      <p className="text-ink text-[13.5px] font-semibold">

                        No candidates match these filters

                      </p>



                      <p className="text-inkFaint text-[12.5px] mt-1 mb-4">

                        Try widening the match range or clearing a filter.

                      </p>



                      <button

                        onClick={() => {

                          setFilter("all");

                          setMinScore(0);

                          setSearch("");

                        }}

                        className="btn-secondary text-[12.5px] py-2 px-3.5"

                      >

                        Clear filters

                      </button>



                    </div>



                  </td>



                </tr>



              ) : (



                filtered.map(

                  (candidate) => {



                    const accepted =

                      isCandidateAccepted(

                        candidate.accepted

                      );



                    const cvFileId =

                      candidate.cv_file_id;



                    const isOpeningCv =

                      Boolean(

                        cvFileId &&

                        openingCvId ===

                          cvFileId

                      );



                    return (



                      <tr

                        key={candidate.id}

                        className="table-row dark:hover:bg-white/[0.03]"

                      >



                        {/* CANDIDATE */}



                        <td>



                          <div className="flex items-center gap-3">



                            <div className="w-9 h-9 rounded-full icon-gradient flex items-center justify-center text-[11px] font-bold text-white shrink-0">



                              {candidate.name

                                ?.slice(0, 2)

                                .toUpperCase() ||

                                "?"}



                            </div>



                            <div className="min-w-0">



                              <p className="text-[13.5px] font-semibold text-ink leading-tight truncate">

                                {candidate.name ||

                                  "Unknown"}

                              </p>



                              <p className="text-[12px] text-inkFaint truncate">

                                {candidate.email ||

                                  "—"}

                              </p>



                            </div>



                          </div>



                        </td>



                        {/* SKILLS */}



                        <td className="text-[13px] text-inkSoft max-w-xs truncate">

                          {candidate.skills ||

                            "—"}

                        </td>



                        {/* MATCH */}



                        <td>



                          <MatchRing

                            value={

                              candidate.matchPercentage

                            }

                            decision={

                              candidate.decision

                            }

                          />



                        </td>



                        {/* DECISION */}



                        <td>



                          <span

                            className={`stamp ${

                              STAMP_STYLES[

                                decisionKey(

                                  candidate.decision

                                )

                              ]

                            }`}

                          >

                            {candidate.decision ||

                              "Needs review"}

                          </span>



                        </td>



                        {/* CV */}





                        <td className="px-6 py-5 text-center">

                          <button

                             type="button"

                            onClick={() => handleViewCv(candidate)}

                            disabled={openingCvId === candidate.cv_file_id && !!candidate.cv_file_id}

                          className="inline-flex items-center justify-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-2 py-1 text-[10px] font-medium text-violet-700 hover:bg-violet-100 hover:border-violet-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-200 focus-visible:ring-offset-1 transition-colors disabled:opacity-60 disabled:cursor-wait"

                           title="View candidate CV"

                        >

                            {openingCvId === candidate.cv_file_id && !!candidate.cv_file_id ? (

                              <>

                        <span className="w-3 h-3 border-2 border-brand/30 border-t-brand rounded-full animate-spin" />

                              Opening…

                            </>

                        ) : (

                           <>

                      View CV

                              <ExternalLink className="w-3 h-3" />

                           </>

                          )}

                         </button>

                        </td>



                        {/* DATE */}



                        <td className="text-[12.5px] text-inkFaint whitespace-nowrap">



                          {formatDate(

                            candidate.createdDate ||

                              candidate.date

                          )}



                        </td>



                        {/* ACTIONS */}



                        <td>



                          <div className="flex items-center gap-1.5">



                            <Link
                              href={`/candidates/${candidate.id}`}
                              title="View candidate profile"
                              aria-label={`View ${candidate.name || "candidate"} profile`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-200 focus-visible:ring-offset-1 transition-colors"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Link>





                            {decisionKey(candidate.decision) === "rejected" ? (
                              <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] font-medium text-rose-700 whitespace-nowrap">
                                <XCircle className="h-3.5 w-3.5" />
                                Rejected
                              </span>
                            ) : accepted ? (
                              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10px] font-medium text-emerald-700 whitespace-nowrap">
                                <UserCheck className="h-3.5 w-3.5" />
                                Accepted
                              </span>
                            ) : (
                              <>
                                {canAccept && (
                                  <button
                                  type="button"
                                  onClick={() => handleAccept(candidate.id, candidate.email)}
                                  disabled={acceptingId === candidate.id || rejectingId === candidate.id}
                                  className="inline-flex min-w-[52px] items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100 hover:border-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200 focus-visible:ring-offset-1 disabled:opacity-50 transition-colors"
                                >
                                  {acceptingId === candidate.id ? "Accepting…" : "Accept"}
                                  </button>
                                )}
                                {canReject && (
                                <button
                                  type="button"
                                  onClick={() => handleReject(candidate.id)}
                                  disabled={rejectingId === candidate.id || acceptingId === candidate.id}
                                  className="inline-flex min-w-[52px] items-center justify-center rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] font-semibold text-rose-700 hover:bg-rose-100 hover:border-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-200 focus-visible:ring-offset-1 disabled:opacity-50 transition-colors"
                                >
                                  {rejectingId === candidate.id ? "Rejecting…" : "Reject"}
                                </button>
                                )}
                              </>
                            )}

                          </div>



                        </td>



                      </tr>



                    );



                  }

                )



              )}



            </tbody>



          </table>



        </div>



      </div>



    </div>

  );

}
