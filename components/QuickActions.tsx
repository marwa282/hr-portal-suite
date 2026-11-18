

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  BarChart3,
  FileDown,
  RefreshCw,
  UserPlus,
  Building2,
  Zap,
  Loader2,
} from "lucide-react";

import { generateReport } from "@/lib/api";
import { useToast } from "@/lib/toast-context";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

export default function QuickActions() {
  const router = useRouter();
  const { show } = useToast();
  const { t, direction } = useLanguage();

  const [generating, setGenerating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  async function handleExportReport() {
    if (generating) return;

    setGenerating(true);

    try {
      await generateReport();

      show(t("reportStarted"), "success");
    } catch (error) {
      console.error("Failed to generate report:", error);

      show(t("reportStartFailed"), "error");
    } finally {
      setGenerating(false);
    }
  }

  async function handleRefresh() {
    if (refreshing) return;

    setRefreshing(true);

    try {
      router.refresh();

      show(t("dataRefreshedSuccess"), "success");
    } finally {
      setTimeout(() => {
        setRefreshing(false);
      }, 500);
    }
  }

  const actions = [
    {
      label: t("addNewJob"),
      icon: Plus,
      onClick: () => router.push("/jobs"),
    },
    {
      label: t("viewAnalytics"),
      icon: BarChart3,
      onClick: () => router.push("/analytics"),
    },
    {
      label: t("exportReport"),
      icon: FileDown,
      onClick: handleExportReport,
      loading: generating,
    },
    {
      label: t("refreshData"),
      icon: RefreshCw,
      onClick: handleRefresh,
      loading: refreshing,
    },
    {
      label: t("inviteTeamMember"),
      icon: UserPlus,
      onClick: () => router.push("/team"),
    },
    {
      label: t("companySettings"),
      icon: Building2,
      onClick: () => router.push("/company"),
    },
  ];

  return (
    <section dir={direction} className="card-soft p-5 mb-8">
      <div className="flex items-center gap-2 mb-5">
        <div className="w-8 h-8 rounded-[9px] bg-brand/10 flex items-center justify-center">
          <Zap
            className="w-4 h-4 text-brand"
            strokeWidth={2.25}
          />
        </div>

        <div>
          <h2 className="text-[14px] font-bold text-ink">
            {t("quickActions")}
          </h2>

          <p className="text-[11.5px] text-inkFaint mt-0.5">
            {t("quickActionsDesc")}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {actions.map(
          ({
            label,
            icon: Icon,
            onClick,
            loading = false,
          }) => (
            <button
              key={label}
              type="button"
              onClick={onClick}
              disabled={loading}
              className="
                group
                flex
                flex-col
                items-center
                justify-center
                gap-2.5
                min-h-[112px]
                px-3
                py-4
                rounded-control
                border
                border-line
                bg-paper
                hover:bg-paperCard
                hover:border-brand/40
                hover:shadow-soft
                hover:-translate-y-0.5
                transition-all
                duration-200
                disabled:opacity-60
                disabled:cursor-not-allowed
                disabled:hover:translate-y-0
              "
            >
              <div
                className="
                  w-10
                  h-10
                  rounded-[10px]
                  icon-gradient
                  flex
                  items-center
                  justify-center
                  shadow-soft
                  group-hover:scale-105
                  transition-transform
                  duration-200
                "
              >
                {loading ? (
                  <Loader2
                    className="w-[17px] h-[17px] text-white animate-spin"
                    strokeWidth={2.25}
                  />
                ) : (
                  <Icon
                    className="w-[17px] h-[17px] text-white"
                    strokeWidth={2.25}
                  />
                )}
              </div>

              <span className="text-[11.5px] font-semibold text-inkSoft text-center leading-snug">
                {label}
              </span>
            </button>
          )
        )}
      </div>
    </section>
  );
}
