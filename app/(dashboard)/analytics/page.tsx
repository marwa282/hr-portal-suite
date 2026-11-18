

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Download,
  FileText,
  Filter,
  Inbox,
  Lightbulb,
  Loader2,
  Minus,
  RefreshCw,
  Sparkles,
  Target,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";

import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  getCandidates,
  generateReport,
  type Candidate,
} from "@/lib/api";
import { useToast } from "@/lib/toast-context";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

type RangeKey = "7d" | "30d" | "3m" | "6m" | "all";

const DAY = 86_400_000;
const BRAND = "#6D5BFF";
const PURPLE = ["#5B3FD6", "#8875EF", "#B2A5FA", "#D8D0FD"];

const CARD =
  "min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-white/10 dark:bg-paperCard";

const TOOLTIP = {
  borderRadius: 10,
  border: "1px solid #E5E7EB",
  fontSize: 12,
};

const RANGES: Record<Exclude<RangeKey, "all">, number> = {
  "7d": 7,
  "30d": 30,
  "3m": 90,
  "6m": 180,
};

function decisionKey(value: string) {
  const decision = (value || "").toLowerCase();

  if (decision.includes("short")) return "Shortlisted";
  if (decision.includes("reject")) return "Rejected";

  return "Maybe";
}

function isShortlisted(candidate: Candidate) {
  return decisionKey(candidate.decision) === "Shortlisted";
}

function isRejected(candidate: Candidate) {
  return decisionKey(candidate.decision) === "Rejected";
}

function isAccepted(candidate: Candidate) {
  const value = String(candidate.accepted ?? "").toLowerCase();
  return value === "accepted" || value === "true";
}

function timestamp(value: unknown): number | null {
  if (!value) return null;

  const result = new Date(String(value)).getTime();

  return Number.isNaN(result) ? null : result;
}

function percent(value: number, total: number) {
  return total > 0 ? Math.round((value / total) * 100) : 0;
}

function summarize(candidates: Candidate[]) {
  const total = candidates.length;
  const shortlisted = candidates.filter(isShortlisted).length;
  const rejected = candidates.filter(isRejected).length;
  const accepted = candidates.filter(isAccepted).length;
  const needsReview = candidates.filter(
    (candidate) =>
      !isShortlisted(candidate) &&
      !isRejected(candidate) &&
      !isAccepted(candidate)
  ).length;

  const scores = candidates
    .map((candidate) => Number(candidate.matchPercentage))
    .filter(
      (value) =>
        Number.isFinite(value) && value >= 0 && value <= 100
    );

  const averageMatch = scores.length
    ? Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length)
    : 0;

  return {
    total,
    shortlisted,
    rejected,
    accepted,
    needsReview,
    averageMatch,
    shortlistRate: percent(shortlisted, total),
    acceptanceRate: percent(accepted, total),
  };
}

function jobOf(candidate: Candidate) {
  const value = candidate as unknown as Record<string, unknown>;

  return String(
    value.jobTitle ??
      value.job_title ??
      value.job ??
      value.position ??
      ""
  ).trim();
}

function sourceOf(candidate: Candidate) {
  const value = candidate as unknown as Record<string, unknown>;

  const source = String(
    value.source ??
      value.application_source ??
      value.intake_source ??
      value.channel ??
      ""
  ).toLowerCase();

  if (source.includes("mail")) return "Email";
  if (
    source.includes("link") ||
    source.includes("apply") ||
    source.includes("public")
  ) {
    return "Application link";
  }
  if (source.includes("manual") || source.includes("upload")) {
    return "Manual";
  }

  return source ? "Other" : null;
}

function dateLabel(value: number) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function delta(current: number, previous: number) {
  if (previous <= 0) return null;

  return Math.round(((current - previous) / previous) * 100);
}

function CardTitle({
  icon: Icon,
  title,
  subtitle,
  action,
}: {
  icon: typeof BarChart3;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300">
          <Icon className="h-4 w-4" />
        </div>

        <div className="min-w-0">
          <h2 className="text-sm font-bold text-ink">{title}</h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-inkFaint">{subtitle}</p>
          )}
        </div>
      </div>

      {action}
    </div>
  );
}

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center px-5 py-8 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
        <BarChart3 className="h-5 w-5" />
      </div>
      <p className="text-sm font-semibold text-ink">{title}</p>
      <p className="mt-1 max-w-xs text-xs leading-5 text-inkFaint">
        {description}
      </p>
    </div>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  change,
  subtitle,
  spark,
  id,
}: {
  icon: typeof Users;
  label: string;
  value: string | number;
  change: number | null;
  subtitle: string;
  spark: { value: number }[];
  id: string;
}) {
  const gradientId = `analytics-spark-${id}`;

  return (
    <section className={`${CARD} p-4 sm:p-5`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300">
          <Icon className="h-5 w-5" />
        </div>

        {change !== null && (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold ${
              change > 0
                ? "bg-emerald-50 text-emerald-700"
                : change < 0
                  ? "bg-rose-50 text-rose-700"
                  : "bg-slate-100 text-slate-500"
            }`}
          >
            {change > 0 ? (
              <ArrowUpRight className="h-3 w-3" />
            ) : change < 0 ? (
              <ArrowDownRight className="h-3 w-3" />
            ) : (
              <Minus className="h-3 w-3" />
            )}
            {change > 0 ? "+" : ""}
            {change}%
          </span>
        )}
      </div>

      <p className="mt-4 text-xs font-medium text-inkSoft">{label}</p>
      <p className="mt-1 text-3xl font-bold leading-tight tracking-tight text-ink tabular-nums">
        {value}
      </p>
      <p className="mt-1 text-[11px] text-inkFaint">{subtitle}</p>

      <div className="mt-3 h-10">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={spark}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={BRAND} stopOpacity={0.22} />
                <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
              </linearGradient>
            </defs>
            <Area
              dataKey="value"
              type="monotone"
              stroke={BRAND}
              strokeWidth={2}
              fill={`url(#${gradientId})`}
              dot={false}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

export default function AnalyticsPage() {
  const { show } = useToast();
  const { t, direction } = useLanguage();

  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<RangeKey>("30d");
  const [job, setJob] = useState("all");

  const load = useCallback(
    async (refresh = false) => {
      if (refresh) setRefreshing(true);
      else setLoading(true);

      setError(null);

      try {
        const data = await getCandidates();
        setCandidates(Array.isArray(data) ? data : []);

        if (refresh) show(t("analyticsUpdated"), "success");
      } catch (err) {
        console.error("Analytics load failed:", err);
        setError(t("loadAnalyticsError"));
        if (refresh) show(t("refreshAnalyticsFailed"), "error");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [show, t]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const handleExport = async () => {
    if (exporting) return;

  setExporting(true);

  try {
    const response = await fetch("/api/analytics/export-report", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        period_start: new Date(
          Date.now() - 30 * 24 * 60 * 60 * 1000
        ).toISOString(),
        period_end: new Date().toISOString(),
      }),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Failed to export report.");
    }

    show(result.message || "Report sent successfully.", "success");
  } catch (err) {
    console.error("Analytics export failed:", err);
    show("Failed to export report. Please try again.", "error");
  } finally {
    setExporting(false);
  }
};
  const jobs = useMemo(
    () =>
      Array.from(new Set(candidates.map(jobOf).filter(Boolean))).sort(),
    [candidates]
  );

  const scoped = useMemo(
    () =>
      job === "all"
        ? candidates
        : candidates.filter((candidate) => jobOf(candidate) === job),
    [candidates, job]
  );

  const windowData = useMemo(() => {
    const dates = scoped
      .map((candidate) => timestamp(candidate.date))
      .filter((value): value is number => value !== null);

    const now = Date.now();
    const latest = dates.length ? Math.max(...dates) : now;
    const end = Math.max(now, latest);

    if (range === "all") {
      const start = dates.length ? Math.min(...dates) : end - 30 * DAY;
      return { start, end, previousStart: null as number | null };
    }

    const start = end - RANGES[range] * DAY;

    return {
      start,
      end,
      previousStart: start - RANGES[range] * DAY,
    };
  }, [scoped, range]);

  const current = useMemo(() => {
    if (range === "all") return scoped;

    return scoped.filter((candidate) => {
      const date = timestamp(candidate.date);
      return (
        date !== null &&
        date >= windowData.start &&
        date <= windowData.end
      );
    });
  }, [scoped, range, windowData]);

  const previous = useMemo(() => {
    if (windowData.previousStart === null) return [];

    return scoped.filter((candidate) => {
      const date = timestamp(candidate.date);
      return (
        date !== null &&
        date >= windowData.previousStart! &&
        date < windowData.start
      );
    });
  }, [scoped, windowData]);

  const stats = useMemo(() => {
    const total = current.length;
    const summary = {
      total,
      shortlisted: current.filter(isShortlisted).length,
      rejected: current.filter(isRejected).length,
      accepted: current.filter(isAccepted).length,
      needsReview: 0,
      averageMatch: 0,
      shortlistRate: 0,
      acceptanceRate: 0,
    };

    summary.needsReview = current.filter(
      (candidate) =>
        !isShortlisted(candidate) &&
        !isRejected(candidate) &&
        !isAccepted(candidate)
    ).length;

    const scores = current
      .map((candidate) => Number(candidate.matchPercentage))
      .filter(
        (value) =>
          Number.isFinite(value) && value >= 0 && value <= 100
      );

    summary.averageMatch = scores.length
      ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
      : 0;

    summary.shortlistRate = percent(summary.shortlisted, total);
    summary.acceptanceRate = percent(summary.accepted, total);

    return summary;
  }, [current]);

  const previousStats = useMemo(() => {
    const total = previous.length;
    const shortlisted = previous.filter(isShortlisted).length;
    const accepted = previous.filter(isAccepted).length;

    const scores = previous
      .map((candidate) => Number(candidate.matchPercentage))
      .filter(
        (value) =>
          Number.isFinite(value) && value >= 0 && value <= 100
      );

    return {
      total,
      shortlistRate: percent(shortlisted, total),
      acceptanceRate: percent(accepted, total),
      averageMatch: scores.length
        ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
        : 0,
    };
  }, [previous]);

  const hasPrevious = previous.length > 0;

  const sparkData = useMemo(() => {
    const count = 12;
    const span = Math.max(1, windowData.end - windowData.start);
    const bucketSize = span / count;
    const groups: Candidate[][] = Array.from({ length: count }, () => []);

    current.forEach((candidate) => {
      const date = timestamp(candidate.date);
      if (date === null || date < windowData.start) return;

      const index = Math.min(
        count - 1,
        Math.floor((date - windowData.start) / bucketSize)
      );

      if (index >= 0) groups[index].push(candidate);
    });

    let lastShortlist = 0;
    let lastMatch = 0;
    let lastAcceptance = 0;

    const total: { value: number }[] = [];
    const shortlist: { value: number }[] = [];
    const match: { value: number }[] = [];
    const acceptance: { value: number }[] = [];

    groups.forEach((group) => {
      const summary = summarize(group);

      if (group.length) {
        lastShortlist = summary.shortlistRate;
        lastMatch = summary.averageMatch;
        lastAcceptance = summary.acceptanceRate;
      }

      total.push({ value: group.length });
      shortlist.push({ value: lastShortlist });
      match.push({ value: lastMatch });
      acceptance.push({ value: lastAcceptance });
    });

    return { total, shortlist, match, acceptance };
  }, [current, windowData]);

  const areaData = useMemo(() => {
    const count =
      range === "7d"
        ? 7
        : range === "all"
          ? Math.min(
              30,
              Math.max(
                1,
                Math.ceil(
                  (windowData.end - windowData.start) / DAY
                )
              )
            )
          : 30;

    const span = Math.max(1, windowData.end - windowData.start);
    const bucketSize = span / count;
    const result = Array.from({ length: count }, (_, index) => ({
      date: dateLabel(windowData.start + index * bucketSize),
      applications: 0,
    }));

    current.forEach((candidate) => {
      const date = timestamp(candidate.date);
      if (date === null) return;

      const index = Math.min(
        count - 1,
        Math.floor((date - windowData.start) / bucketSize)
      );

      if (index >= 0) result[index].applications += 1;
    });

    return result;
  }, [current, range, windowData]);

  const trendData = useMemo(() => {
    const count = range === "7d" ? 7 : range === "30d" ? 4 : 6;
    const span = Math.max(1, windowData.end - windowData.start);
    const bucketSize = span / count;

    return Array.from({ length: count }, (_, index) => {
      const start = windowData.start + index * bucketSize;
      const end = start + bucketSize;

      const group = current.filter((candidate) => {
        const date = timestamp(candidate.date);
        return date !== null && date >= start && date < end;
      });

      const summary = summarize(group);

      return {
        name: dateLabel(start),
        applications: group.length,
        shortlisted: summary.shortlisted,
        accepted: summary.accepted,
        rate: summary.shortlistRate,
      };
    });
  }, [current, range, windowData]);

  const decisionData = useMemo(
    () => [
      { name: t("statusShortlisted"), value: stats.shortlisted },
      { name: t("statusNeedsReview"), value: stats.needsReview },
      { name: t("statusRejected"), value: stats.rejected },
    ],
    [stats, t]
  );

  const sources = useMemo(() => {
    const counts = new Map<string, number>();

    current.forEach((candidate) => {
      const source = sourceOf(candidate);
      if (source) counts.set(source, (counts.get(source) || 0) + 1);
    });

    return Array.from(counts, ([name, value]) => ({ name, value }));
  }, [current]);

  const hasDated = current.some(
    (candidate) => timestamp(candidate.date) !== null
  );

  const stages = [
    {
      key: "applied",
      label: t("funnelStageApplied"),
      value: stats.total,
      icon: FileText,
    },
    {
      key: "shortlisted",
      label: t("statusShortlisted"),
      value: stats.shortlisted,
      icon: Users,
    },
    {
      key: "accepted",
      label: t("acceptedLabel"),
      value: stats.accepted,
      icon: UserCheck,
    },
  ].map((stage) => ({
    ...stage,
    percent: percent(stage.value, stats.total),
  }));

  const rangeOptions: { key: RangeKey; label: string }[] = [
    { key: "7d", label: "Last 7 days" },
    { key: "30d", label: "Last 30 days" },
    { key: "3m", label: "Last 3 months" },
    { key: "6m", label: "Last 6 months" },
    { key: "all", label: "All time" },
  ];

  const subtitle =
    range === "all" ? "Across all time" : "vs. previous period";

  const deltaLabels = [
    delta(stats.total, previousStats.total),
    hasPrevious
      ? stats.shortlistRate - previousStats.shortlistRate
      : null,
    hasPrevious
      ? stats.averageMatch - previousStats.averageMatch
      : null,
    hasPrevious
      ? stats.acceptanceRate - previousStats.acceptanceRate
      : null,
  ];

  const translated = (key: string, fallback: string) => {
    try {
      const value = (t as (key: string) => string)(key);
      return value && value !== key ? value : fallback;
    } catch {
      return fallback;
    }
  };

  return (
    <div dir={direction} className="page-container page-fade-in pb-8">
      <header className="mb-6 flex flex-col justify-between gap-5 xl:flex-row xl:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {t("recruitmentIntelligence")}
            </h1>

            <span className="inline-flex items-center gap-1 rounded-full border border-violet-100 bg-violet-50 px-2.5 py-1 text-[10px] font-semibold text-violet-700">
              <Sparkles className="h-3 w-3" />
              {t("aiInsightsBadge")}
            </span>
          </div>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-inkSoft">
            {t("recruitmentIntelligenceDesc")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <CalendarDays className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-inkFaint" />
            <select
              value={range}
              onChange={(event) =>
                setRange(event.target.value as RangeKey)
              }
              className="h-10 rounded-xl border border-line bg-white ps-9 pe-3 text-xs font-medium text-ink outline-none focus:border-violet-400"
            >
              {rangeOptions.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          {jobs.length > 0 && (
            <select
              aria-label={translated("anAllJobs", "Filter by job")}
              value={job}
              onChange={(event) => setJob(event.target.value)}
              className="h-10 max-w-48 rounded-xl border border-line bg-white px-3 text-xs font-medium text-ink outline-none focus:border-violet-400"
            >
              <option value="all">
                {translated("anAllJobs", "All jobs")}
              </option>
              {jobs.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => void load(true)}
            disabled={refreshing}
            title={t("refresh")}
            aria-label={t("refresh")}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-white text-inkSoft transition hover:border-violet-300 hover:text-violet-600 disabled:opacity-50"
          >
            {refreshing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleExport()}
            disabled={exporting}
            className="btn-gradient flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold disabled:opacity-60"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {"Export Report"}
          </button>
        </div>
      </header>

      {error && (
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4">
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-rose-700">
              {t("analyticsUnavailable")}
            </p>
            <p className="mt-1 text-xs text-rose-600">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void load(true)}
            className="text-xs font-semibold text-rose-700 hover:underline"
          >
            {t("tryAgain")}
          </button>
        </div>
      )}

      <section className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        {loading
          ? Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="skeleton h-[190px] rounded-2xl"
              />
            ))
          : (
              <>
                <KpiCard
                  id="total"
                  icon={Users}
                  label={t("totalCandidatesLabel")}
                  value={stats.total}
                  change={deltaLabels[0]}
                  subtitle={subtitle}
                  spark={sparkData.total}
                />
                <KpiCard
                  id="shortlist"
                  icon={Target}
                  label={t("shortlistRateLabel")}
                  value={`${stats.shortlistRate}%`}
                  change={deltaLabels[1]}
                  subtitle={subtitle}
                  spark={sparkData.shortlist}
                />
                <KpiCard
                  id="match"
                  icon={Sparkles}
                  label={t("averageAiMatch")}
                  value={`${stats.averageMatch}%`}
                  change={deltaLabels[2]}
                  subtitle={subtitle}
                  spark={sparkData.match}
                />
                <KpiCard
                  id="acceptance"
                  icon={UserCheck}
                  label={t("acceptanceRateLabel")}
                  value={`${stats.acceptanceRate}%`}
                  change={deltaLabels[3]}
                  subtitle={subtitle}
                  spark={sparkData.acceptance}
                />
              </>
            )}
      </section>

      <div className="grid grid-cols-1 items-start gap-4 2xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-4">
          <section className={CARD}>
            <CardTitle
              icon={TrendingUp}
              title={t("applicationsOverTime")}
              subtitle={t("dailyApplicationVolume")}
              action={
                <div className="flex flex-wrap gap-1 rounded-xl bg-slate-50 p-1 dark:bg-white/5">
                  {rangeOptions
                    .filter((option) => option.key !== "all")
                    .map((option) => (
                      <button
                        key={option.key}
                        type="button"
                        onClick={() => setRange(option.key)}
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                          range === option.key
                            ? "bg-violet-600 text-white shadow-sm"
                            : "text-inkSoft hover:bg-white hover:text-violet-600"
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                </div>
              }
            />

            <div className="px-3 pb-5 pt-3 sm:px-5">
              {loading ? (
                <div className="skeleton h-[270px] rounded-xl" />
              ) : !hasDated ? (
                <EmptyState
                  title={t("noDatedApplicationsTitle")}
                  description={t("noDatedApplicationsDesc")}
                />
              ) : (
                <ResponsiveContainer width="100%" height={270}>
                  <AreaChart
                    data={areaData}
                    margin={{ top: 12, right: 12, left: -18, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="analytics-area-fill"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor={BRAND}
                          stopOpacity={0.23}
                        />
                        <stop
                          offset="100%"
                          stopColor={BRAND}
                          stopOpacity={0.01}
                        />
                      </linearGradient>
                    </defs>

                    <CartesianGrid
                      stroke="#ECE8FF"
                      strokeDasharray="3 4"
                      vertical
                    />

                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 10, fill: "#9299AC" }}
                      axisLine={false}
                      tickLine={false}
                      minTickGap={22}
                    />

                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 10, fill: "#9299AC" }}
                      axisLine={false}
                      tickLine={false}
                      width={30}
                    />

                    <Tooltip
                      contentStyle={TOOLTIP}
                      formatter={(value) => [value, "Applications"]}
                    />

                    <Area
                      dataKey="applications"
                      name={"Export Report"}
                      type="monotone"
                      stroke={BRAND}
                      strokeWidth={2.5}
                      fill="url(#analytics-area-fill)"
                      activeDot={{
                        r: 5,
                        fill: BRAND,
                        stroke: "#FFFFFF",
                        strokeWidth: 2,
                      }}
                      dot={{ r: 2.5, fill: BRAND, strokeWidth: 0 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>

            {!loading && hasDated && (
              <div className="flex items-center gap-2 border-t border-line bg-slate-50/60 px-5 py-3 dark:bg-white/[0.02]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-violet-600" />
                <p className="text-[11px] text-inkFaint">
                  {t("analyticsCalculatedAutomatically")}
                </p>
              </div>
            )}
          </section>

          <section className={CARD}>
            <CardTitle
              icon={BarChart3}
              title={translated("anHiringTrends", "Hiring trends")}
              subtitle={translated(
                "anHiringTrendsDesc",
                "Applications and candidate progress over time"
              )}
            />

            <div className="px-3 pb-5 pt-3 sm:px-5">
              {loading ? (
                <div className="skeleton h-[250px] rounded-xl" />
              ) : !hasDated ? (
                <EmptyState
                  title={t("noDatedApplicationsTitle")}
                  description={t("noDatedApplicationsDesc")}
                />
              ) : (
                <>
                  <div className="mb-4 flex flex-wrap gap-x-5 gap-y-2">
                    {[
                      {
                        label: ("Export Report"),
                        color: PURPLE[0],
                      },
                      {
                        label: t("statusShortlisted"),
                        color: PURPLE[1],
                      },
                      {
                        label: t("acceptedLabel"),
                        color: PURPLE[2],
                      },
                    ].map((item) => (
                      <span
                        key={item.label}
                        className="flex items-center gap-2 text-[11px] text-inkSoft"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ background: item.color }}
                        />
                        {item.label}
                      </span>
                    ))}
                  </div>

                  <ResponsiveContainer width="100%" height={235}>
                    <ComposedChart
                      data={trendData}
                      margin={{ top: 8, right: 10, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid
                        stroke="#ECE8FF"
                        strokeDasharray="3 4"
                        vertical
                      />

                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 10, fill: "#9299AC" }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={15}
                      />

                      <YAxis
                        yAxisId="count"
                        allowDecimals={false}
                        tick={{ fontSize: 10, fill: "#9299AC" }}
                        axisLine={false}
                        tickLine={false}
                        width={30}
                      />

                      <YAxis
                        yAxisId="rate"
                        orientation="right"
                        domain={[0, 100]}
                        hide
                      />

                      <Tooltip contentStyle={TOOLTIP} />

                      <Bar
                        yAxisId="count"
                        dataKey="applications"
                        name="Applications"
                        fill={PURPLE[0]}
                        radius={[4, 4, 0, 0]}
                        barSize={18}
                      />

                      <Bar
                        yAxisId="count"
                        dataKey="shortlisted"
                        name={t("statusShortlisted")}
                        fill={PURPLE[1]}
                        radius={[4, 4, 0, 0]}
                        barSize={18}
                      />

                      <Bar
                        yAxisId="count"
                        dataKey="accepted"
                        name={t("acceptedLabel")}
                        fill={PURPLE[2]}
                        radius={[4, 4, 0, 0]}
                        barSize={18}
                      />

                      <Line
                        yAxisId="rate"
                        dataKey="rate"
                        name={`${"Shortlist rate"} (%)`}
                        type="monotone"
                        stroke={BRAND}
                        strokeWidth={2}
                        dot={{ r: 3, fill: BRAND, strokeWidth: 0 }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </>
              )}
            </div>
          </section>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className={CARD}>
              <CardTitle
                icon={Inbox}
                title={translated("anCandidateSource", "Candidate source")}
                subtitle={translated(
                  "anCandidateSourceDesc",
                  "Where your candidates come from"
                )}
              />

              <div className="px-4 pb-5 pt-3 sm:px-5">
                {loading ? (
                  <div className="skeleton h-[220px] rounded-xl" />
                ) : stats.total === 0 ? (
                  <EmptyState
                    title={t("noCandidatesYet")}
                    description={t("candidateDecisionDataWillAppear")}
                  />
                ) : sources.length > 0 ? (
                  <div className="flex flex-col items-center gap-4 sm:flex-row">
                    <div className="relative h-[180px] w-[180px] shrink-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={sources}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={55}
                            outerRadius={81}
                            paddingAngle={3}
                            stroke="none"
                          >
                            {sources.map((source, index) => (
                              <Cell
                                key={source.name}
                                fill={PURPLE[index % PURPLE.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip contentStyle={TOOLTIP} />
                        </PieChart>
                      </ResponsiveContainer>

                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-2xl font-bold text-ink">
                          {sources.reduce((sum, item) => sum + item.value, 0)}
                        </span>
                        <span className="text-[11px] text-inkFaint">
                          {t("totalLabel")}
                        </span>
                      </div>
                    </div>

                    <div className="w-full space-y-3">
                      {sources.map((source, index) => (
                        <div
                          key={source.name}
                          className="flex items-center justify-between gap-3 text-xs"
                        >
                          <span className="flex min-w-0 items-center gap-2 text-inkSoft">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{
                                background: PURPLE[index % PURPLE.length],
                              }}
                            />
                            <span className="truncate">{source.name}</span>
                          </span>
                          <span className="font-semibold text-ink">
                            {percent(
                              source.value,
                              sources.reduce((sum, item) => sum + item.value, 0)
                            )}
                            %
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col items-center gap-4 sm:flex-row">
                      <div className="relative h-[180px] w-[180px] shrink-0">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={decisionData}
                              dataKey="value"
                              nameKey="name"
                              innerRadius={55}
                              outerRadius={81}
                              paddingAngle={3}
                              stroke="none"
                            >
                              {decisionData.map((item, index) => (
                                <Cell
                                  key={item.name}
                                  fill={PURPLE[index % PURPLE.length]}
                                />
                              ))}
                            </Pie>
                            <Tooltip contentStyle={TOOLTIP} />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                          <span className="text-2xl font-bold text-ink">
                            {stats.total}
                          </span>
                          <span className="text-[11px] text-inkFaint">
                            {t("totalLabel")}
                          </span>
                        </div>
                      </div>

                      <div className="w-full space-y-3">
                        {decisionData.map((item, index) => (
                          <div
                            key={item.name}
                            className="flex items-center justify-between gap-3 text-xs"
                          >
                            <span className="flex items-center gap-2 text-inkSoft">
                              <span
                                className="h-2.5 w-2.5 rounded-full"
                                style={{
                                  background: PURPLE[index % PURPLE.length],
                                }}
                              />
                              {item.name}
                            </span>
                            <span className="font-semibold text-ink">
                              {percent(item.value, stats.total)}%
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </section>

            <section className={CARD}>
              <CardTitle
                icon={Sparkles}
                title={translated("anAiInsights", "AI hiring insights")}
                action={
                  <span className="rounded-full border border-violet-100 bg-violet-50 px-2 py-1 text-[10px] font-semibold text-violet-700">
                    {translated("anBeta", "Beta")}
                  </span>
                }
              />

              <div className="space-y-3 px-4 pb-5 pt-4 sm:px-5">
                {loading ? (
                  <>
                    <div className="skeleton h-16 rounded-xl" />
                    <div className="skeleton h-16 rounded-xl" />
                    <div className="skeleton h-16 rounded-xl" />
                  </>
                ) : stats.total === 0 ? (
                  <p className="py-8 text-center text-xs text-inkFaint">
                    {translated(
                      "anNoInsights",
                      "Insights will appear when candidate data is available."
                    )}
                  </p>
                ) : (
                  <>
                    <div className="flex items-start gap-3 rounded-xl border border-violet-100 bg-violet-50/60 p-3.5 dark:border-white/10 dark:bg-white/[0.03]">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-violet-600 shadow-sm dark:bg-white/10">
                        <Sparkles className="h-4 w-4" />
                      </div>
                      <p className="text-xs leading-5 text-inkSoft">
                        {translated(
                          "aiInsightPart1",
                          "Your candidate pool has an average AI match score of"
                        )}{" "}
                        <strong className="text-ink">
                          {stats.averageMatch}%
                        </strong>{" "}
                        {translated(
                          "aiInsightPart2",
                          "with a shortlist rate of"
                        )}{" "}
                        <strong className="text-violet-700">
                          {stats.shortlistRate}%
                        </strong>.
                      </p>
                    </div>

                    {stats.needsReview > 0 && (
                      <div className="flex items-start gap-3 rounded-xl border border-line p-3.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                          <Target className="h-4 w-4" />
                        </div>
                        <p className="text-xs leading-5 text-inkSoft">
                          {stats.needsReview}{" "}
                          {translated(
                            "anInsightNeedsReviewMany",
                            "candidates need further review."
                          )}
                        </p>
                      </div>
                    )}

                    {sources.length > 0 && (
                      <div className="flex items-start gap-3 rounded-xl border border-line p-3.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                          <TrendingUp className="h-4 w-4" />
                        </div>
                        <p className="text-xs leading-5 text-inkSoft">
                          {translated(
                            "anInsightTopSource",
                            "Most common candidate source:"
                          )}{" "}
                          <strong className="text-ink">
                            {[...sources].sort((a, b) => b.value - a.value)[0].name}
                          </strong>
                          .
                        </p>
                      </div>
                    )}

                    {sources.length === 0 && stats.needsReview === 0 && (
                      <div className="flex items-start gap-3 rounded-xl border border-line p-3.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                          <Lightbulb className="h-4 w-4" />
                        </div>
                        <p className="text-xs leading-5 text-inkSoft">
                          {translated(
                            "anNoInsights",
                            "Keep reviewing candidates to build a clearer hiring picture."
                          )}
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>
            </section>
          </div>
        </div>

        <aside className={`${CARD} self-start`}>
          <CardTitle
            icon={Filter}
            title={t("hiringFunnel")}
            subtitle={t("trackProgressPipeline")}
          />

          <div className="space-y-3 px-4 pb-5 pt-4 sm:px-5">
            {loading ? (
              <div className="skeleton h-72 rounded-xl" />
            ) : stats.total === 0 ? (
              <EmptyState
                title={t("funnelEmptyTitle")}
                description={t("funnelEmptyDesc")}
              />
            ) : (
              <>
                {stages.map((stage, index) => {
                  const Icon = stage.icon;

                  return (
                    <div key={stage.key}>
                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 dark:border-white/10 dark:bg-white/[0.03]">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300">
                            <Icon className="h-4 w-4" />
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-inkSoft">
                              {stage.label}
                            </p>
                            <p className="mt-0.5 text-xl font-bold text-ink tabular-nums">
                              {stage.value}
                            </p>
                          </div>

                          <span className="text-[11px] font-semibold text-inkFaint">
                            {stage.percent}%
                          </span>
                        </div>

                        <div className="mt-3 h-2 overflow-hidden rounded-full bg-violet-100 dark:bg-white/10">
                          <div
                            className="h-full rounded-full bg-violet-600 transition-all duration-300"
                            style={{ width: `${stage.percent}%` }}
                          />
                        </div>
                      </div>

                      {index < stages.length - 1 && (
                        <div className="flex justify-center py-1.5 text-violet-300">
                          <ArrowDown className="h-4 w-4" />
                        </div>
                      )}
                    </div>
                  );
                })}

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="rounded-xl border border-line p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-inkFaint">
                      {t("statusNeedsReview")}
                    </p>
                    <p className="mt-1 text-xl font-bold text-ink">
                      {stats.needsReview}
                    </p>
                  </div>

                  <div className="rounded-xl border border-line p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-inkFaint">
                      {t("statusRejected")}
                    </p>
                    <p className="mt-1 text-xl font-bold text-ink">
                      {stats.rejected}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl bg-violet-50 p-3.5 dark:bg-violet-500/10">
                  <Target className="mt-0.5 h-4 w-4 shrink-0 text-violet-600" />
                  <p className="text-xs leading-5 text-inkSoft">
                    {translated(
                      "anFunnelNote",
                      "Track how candidates progress through your hiring process."
                    )}
                  </p>
                </div>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
