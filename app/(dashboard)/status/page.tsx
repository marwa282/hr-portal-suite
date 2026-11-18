

"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  CheckCircle2,
  XCircle,
  HelpCircle,
  RefreshCw,
  Server,
  Wifi,
  ShieldCheck,
} from "lucide-react";
import { checkSystemStatus, type ServiceStatus } from "@/lib/api";
import StatCard from "@/components/StatCard";
import { useToast } from "@/lib/toast-context";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

export default function SystemStatusPage() {
  const { show } = useToast();
  const { t, direction } = useLanguage();

  const STATUS_STYLES = {
    online: {
      icon: CheckCircle2,
      color: "text-shortlisted",
      bg: "bg-shortlistedBg",
      label: t("statusOnline"),
    },
    offline: {
      icon: XCircle,
      color: "text-rejected",
      bg: "bg-rejectedBg",
      label: t("statusOffline"),
    },
    unmonitored: {
      icon: HelpCircle,
      color: "text-inkFaint",
      bg: "bg-paper",
      label: t("statusNotMonitored"),
    },
  } as const;

  const [services, setServices] = useState<ServiceStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);

  async function load(manual = false) {
    setLoading(true);

    try {
      const data = await checkSystemStatus();

      setServices(Array.isArray(data) ? data : []);
      setLastChecked(new Date());

      if (manual) {
        show(t("systemStatusUpdated"), "success");
      }
    } catch (e) {
      console.error(e);

      if (manual) {
        show(t("checkStatusFailed"), "error");
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = useMemo(() => {
    const online = services.filter(
      (service) => service.status === "online"
    ).length;

    const offline = services.filter(
      (service) => service.status === "offline"
    ).length;

    const unmonitored = services.filter(
      (service) => service.status === "unmonitored"
    ).length;

    const monitored = online + offline;

    return {
      online,
      offline,
      unmonitored,
      monitored,
      total: services.length,
    };
  }, [services]);

  return (
    <div dir={direction} className="page-container max-w-[1100px]">
      {/* Header */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between mb-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[10px] icon-gradient flex items-center justify-center shadow-soft">
            <Activity
              className="w-5 h-5 text-white"
              strokeWidth={2.25}
            />
          </div>

          <div>
            <h1 className="font-display text-[24px] font-bold text-ink leading-tight">
              {t("systemStatus")}
            </h1>

            <p className="text-[13.5px] text-inkSoft mt-0.5">
              {t("systemStatusPageDesc")}
            </p>
          </div>
        </div>

        <button
          onClick={() => load(true)}
          disabled={loading}
          className="btn-gradient"
        >
          <RefreshCw
            className={`w-4 h-4 ${
              loading ? "animate-spin" : ""
            }`}
            strokeWidth={2.25}
          />

          {loading ? t("checking") : t("refreshStatus")}
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          label={t("totalServices")}
          value={stats.total}
          icon={Server}
        />

        <StatCard
          label={t("statusOnline")}
          value={stats.online}
          icon={CheckCircle2}
          tone="shortlisted"
        />

        <StatCard
          label={t("statusOffline")}
          value={stats.offline}
          icon={XCircle}
          tone="rejected"
        />

        <StatCard
          label={t("notMonitoredStatLabel")}
          value={stats.unmonitored}
          icon={HelpCircle}
          tone="maybe"
        />
      </div>

      {/* Main Status Card */}
      <div className="table-wrap">
        {/* Card Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between px-6 py-5 border-b border-line">
          <div>
            <h2 className="text-[15px] font-bold text-ink">
              {t("connectedServices")}
            </h2>

            <p className="text-[12.5px] text-inkSoft mt-1">
              {t("realTimeHealthInfo")}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-shortlistedBg text-shortlisted text-[11.5px] font-semibold">
              <span className="w-2 h-2 rounded-full bg-shortlisted animate-pulse" />

              {stats.monitored > 0
                ? `${stats.online}/${stats.monitored} ${t("healthySuffix")}`
                : t("waitingForChecks")}
            </span>
          </div>
        </div>

        {/* Loading */}
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="skeleton h-[76px] w-full rounded-control"
              />
            ))}
          </div>
        ) : services.length === 0 ? (
          /* Empty State */
          <div className="empty-state">
            <div className="empty-state-icon">
              <Activity className="w-6 h-6" />
            </div>

            <p className="text-ink text-[14px] font-semibold">
              {t("noServicesFound")}
            </p>

            <p className="text-inkFaint text-[12.5px] mt-1 mb-5 max-w-md">
              {t("servicesWillAppear")}
            </p>

            <button
              onClick={() => load(true)}
              className="btn-gradient"
            >
              <RefreshCw className="w-4 h-4" />
              {t("checkAgain")}
            </button>
          </div>
        ) : (
          /* Services List */
          <div>
            {services.map((service, index) => {
              const style = STATUS_STYLES[service.status];
              const Icon = style.icon;

              return (
                <div
                  key={service.name}
                  className={`flex items-center justify-between gap-4 px-6 py-5 transition-colors hover:bg-paper ${
                    index !== 0 ? "border-t border-line" : ""
                  }`}
                >
                  <div className="flex items-center gap-4 min-w-0">
                    {/* Service Icon */}
                    <div
                      className={`w-10 h-10 rounded-[10px] flex items-center justify-center shrink-0 ${
                        service.status === "online"
                          ? "bg-shortlistedBg"
                          : service.status === "offline"
                          ? "bg-rejectedBg"
                          : "bg-paper border border-line"
                      }`}
                    >
                      <Server
                        className={`w-[18px] h-[18px] ${
                          service.status === "online"
                            ? "text-shortlisted"
                            : service.status === "offline"
                            ? "text-rejected"
                            : "text-inkFaint"
                        }`}
                        strokeWidth={2.25}
                      />
                    </div>

                    {/* Service Info */}
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-semibold text-ink truncate">
                        {service.name}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        {service.latencyMs !== undefined && (
                          <span className="inline-flex items-center gap-1 text-[11.5px] text-inkFaint">
                            <Wifi className="w-3 h-3" />
                            {service.latencyMs}{t("responseTimeSuffix")}
                          </span>
                        )}

                        {service.status === "unmonitored" && (
                          <span className="text-[11.5px] text-inkFaint">
                            {t("noHealthEndpoint")}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Status */}
                  <span
                    className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11.5px] font-semibold ${style.color} ${style.bg}`}
                  >
                    <Icon
                      className="w-3.5 h-3.5"
                      strokeWidth={2.25}
                    />

                    {style.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Footer */}
        {!loading && services.length > 0 && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between px-6 py-4 border-t border-line bg-paper/50">
            <div className="flex items-center gap-2 text-[11.5px] text-inkFaint">
              <ShieldCheck className="w-3.5 h-3.5 text-brand" />

              <span>{t("notMonitoredFooterNote")}</span>
            </div>

            {lastChecked && (
              <span className="text-[11px] text-inkFaint shrink-0">
                {t("lastChecked")}{" "}
                {lastChecked.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}