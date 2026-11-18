
import {
  LucideIcon,
  TrendingUp,
  TrendingDown,
} from "lucide-react";

/* Deterministic pseudo-curve so each card keeps the same shape across re-renders
   until real historical data is available via the `history` prop. */
function seededCurve(seed: string, trendUp: boolean) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const points: number[] = [];
  let v = 40 + (h % 20);
  for (let i = 0; i < 8; i++) {
    h = (h * 1103515245 + 12345) >>> 0;
    v += ((h % 21) - 10) * 0.6;
    points.push(v);
  }
  const bias = trendUp ? 10 : -10;
  points[points.length - 1] += bias;
  return points;
}

function Sparkline({ points, color }: { points: number[]; color: string }) {
  const w = 100;
  const h = 26;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const stepX = w / (points.length - 1);

  const coords = points.map((p, i) => [
    i * stepX,
    2 + h - ((p - min) / range) * (h - 4),
  ]);

  let d = `M ${coords[0][0]},${coords[0][1]}`;
  for (let i = 1; i < coords.length; i++) {
    const [x0, y0] = coords[i - 1];
    const [x1, y1] = coords[i];
    const mx = (x0 + x1) / 2;
    d += ` C ${mx},${y0} ${mx},${y1} ${x1},${y1}`;
  }

  const areaId = `spark-${color.replace("#", "")}`;

  return (
    <svg
      viewBox={`0 0 ${w} ${h + 4}`}
      preserveAspectRatio="none"
      className="block w-full h-8 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={areaId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.20" />
          <stop offset="100%" stopColor={color} stopOpacity="0.015" />
        </linearGradient>
      </defs>
      <path d={`${d} L ${w},${h + 4} L 0,${h + 4} Z`} fill={`url(#${areaId})`} />
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type Tone = "default" | "shortlisted" | "maybe" | "rejected";

/*
 * Keep the existing tone API, but use a unified purple-and-white visual system.
 * Status meaning is still conveyed by the trend badge; the card icon and sparkline
 * remain visually consistent across the Analytics dashboard.
 */
const TONE_CONFIG: Record<
  Tone,
  {
    iconBg: string;
    iconColor: string;
    accent: string;
    glow: string;
    sparkColor: string;
  }
> = {
  default: {
    iconBg: "bg-violet-600",
    iconColor: "text-white",
    accent: "bg-violet-500",
    glow: "shadow-[0_5px_12px_-5px_rgba(109,80,255,0.45)]",
    sparkColor: "#7657FF",
  },
  shortlisted: {
    iconBg: "bg-violet-600",
    iconColor: "text-white",
    accent: "bg-violet-500",
    glow: "shadow-[0_5px_12px_-5px_rgba(109,80,255,0.45)]",
    sparkColor: "#7657FF",
  },
  maybe: {
    iconBg: "bg-violet-600",
    iconColor: "text-white",
    accent: "bg-violet-500",
    glow: "shadow-[0_5px_12px_-5px_rgba(109,80,255,0.45)]",
    sparkColor: "#7657FF",
  },
  rejected: {
    iconBg: "bg-violet-600",
    iconColor: "text-white",
    accent: "bg-violet-500",
    glow: "shadow-[0_5px_12px_-5px_rgba(109,80,255,0.45)]",
    sparkColor: "#7657FF",
  },
};

export default function StatCard({
  label,
  value,
  icon: Icon,
  tone = "default",
  trend,
  history,
}: {
  label: string;
  value: number | string;
  icon: LucideIcon;
  tone?: Tone;
  trend?: number;
  /** Optional real historical values (e.g. last 7 days). Falls back to a stable illustrative curve. */
  history?: number[];
}) {
  const hasTrend = typeof trend === "number";
  const trendUp = hasTrend && trend! >= 0;
  const config = TONE_CONFIG[tone];

  const sparkPoints =
    history && history.length >= 2
      ? history
      : seededCurve(label, trendUp || !hasTrend);

  return (
    <div
      className="
        group relative isolate overflow-hidden
        flex min-h-[174px] flex-col justify-between
        rounded-2xl border border-slate-200/80
        bg-white p-5
        shadow-[0_3px_14px_-10px_rgba(31,41,55,0.22)]
        transition-all duration-200
        hover:-translate-y-0.5 hover:border-violet-200
        hover:shadow-[0_10px_24px_-16px_rgba(109,80,255,0.28)]
        dark:border-white/[0.09]
        dark:bg-paperCard/70
        dark:shadow-none
        dark:hover:border-violet-400/30
      "
    >
      <div
        className={`
          pointer-events-none absolute inset-x-5 top-0 h-[2px]
          origin-center scale-x-0 rounded-full opacity-0
          transition-all duration-200 group-hover:scale-x-100 group-hover:opacity-100
          ${config.accent}
        `}
      />

      <div className="flex items-start justify-between gap-3">
        <div
          className={`
            flex h-10 w-10 items-center justify-center rounded-xl
            ${config.iconBg} ${config.iconColor} ${config.glow}
          `}
        >
          <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
        </div>

        {hasTrend && (
          <span
            className={`
              inline-flex shrink-0 items-center gap-1
              rounded-full border px-2 py-1
              text-[10px] font-semibold leading-none
              ${
                trendUp
                  ? "border-emerald-100 bg-emerald-50 text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-300"
                  : "border-rose-100 bg-rose-50 text-rose-600 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-300"
              }
            `}
          >
            {trendUp ? (
              <TrendingUp className="h-3 w-3" />
            ) : (
              <TrendingDown className="h-3 w-3" />
            )}
            {trendUp ? "+" : ""}
            {trend}%
          </span>
        )}
      </div>

      <div className="mt-5">
        <p className="text-[30px] font-bold leading-none tracking-[-0.035em] text-ink tabular-nums">
          {value}
        </p>

        <p className="mt-2 text-[12px] font-medium leading-5 text-inkSoft">
          {label}
        </p>

        <div className="mt-3 -mb-1">
          <Sparkline points={sparkPoints} color={config.sparkColor} />
        </div>
      </div>
    </div>
  );
}
