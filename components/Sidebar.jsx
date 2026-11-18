
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import {
  ClipboardList,
  SlidersHorizontal,
  UserCheck,
  Building2,
  LayoutGrid,
  BarChart3,
  Sparkles,
  ChevronRight,
  Users,
  LogOut,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

const NAV_ITEMS = [
  {
    href: "/",
    label: "candidateEvaluation",
    icon: ClipboardList,
  },
  {
    href: "/candidates",
    label: "candidates",
    icon: Users,
  },
  {
    href: "/jobs",
    label: "jobCriteria",
    icon: SlidersHorizontal,
  },
  {
    href: "/accepted",
    label: "acceptedCandidates",
    icon: UserCheck,
  },
  {
    href: "/analytics",
    label: "analytics",
    icon: BarChart3,
  },
  {
    href: "/company",
    label: "companySettings",
    icon: Building2,
  },
  {
    href: "/team",
    label: "team",
    icon: Users,
  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { t, direction } = useLanguage();
  const isRTL = direction === "rtl";

  const [userName, setUserName] = useState("HR Admin");
  const [userEmail, setUserEmail] = useState(
    "admin@company.com"
  );
  const [initials, setInitials] = useState("HR");
  const [userRole, setUserRole] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);
    useEffect(() => {
    let mounted = true;

    async function loadUser() {
      try {
        const supabase = createClient();

        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();

        if (error) {
          console.error("Failed to load user:", error);
          return;
        }

        if (!mounted || !user) return;

        // Load the current user's active organization role.
        const {
          data: membership,
          error: membershipError,
        } = await supabase
          .from("organization_members")
          .select("role")
          .eq("user_id", user.id)
          .is("deleted_at", null)
          .maybeSingle();

        if (!mounted) return;

        if (membershipError) {
          console.error(
            "Failed to load user role:",
            membershipError
          );
        } else {
          setUserRole(membership?.role ?? null);
        }

        const metadata = user.user_metadata ?? {};

        const fullName =
          typeof metadata.full_name === "string"
            ? metadata.full_name.trim()
            : "";

        const email = user.email ?? "";

        const displayName =
          fullName || email.split("@")[0] || "HR Admin";

        const nameParts = displayName
          .split(/\s+/)
          .filter(Boolean);

        const userInitials =
          nameParts.length >= 2
            ? `${nameParts[0][0]}${nameParts[1][0]}`
            : displayName.slice(0, 2);

        if (!mounted) return;

        setUserName(displayName);
        setUserEmail(email || "admin@company.com");
        setInitials(userInitials.toUpperCase());
      } catch (error) {
        console.error("Failed to load user:", error);
      }
    }

    loadUser();

    return () => {
      mounted = false;
    };
  }, []);

  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();

      if (error) throw error;

      window.location.href = "/login";
    } catch (error) {
      console.error("Logout failed:", error);
      setLoggingOut(false);
    }
  }
    return (
    <aside
      dir={direction}
      className="hidden md:block w-[280px] shrink-0 p-4"
    >
      <div
        className="
          sticky top-4 h-[calc(100vh-32px)]
          flex flex-col overflow-hidden
          rounded-[20px] border border-line
          bg-paperCard shadow-soft
          dark:bg-paperCard/50
          dark:backdrop-blur-xl
          dark:border-white/[0.07]
          dark:shadow-[0_20px_60px_-15px_rgba(0,0,0,0.55)]
        "
      >
        {/* Logo */}
        <div className="px-5 pt-6 pb-5">
          <Link
            href="/"
            className="group flex items-center gap-3"
          >
            <div
              className="
                relative w-10 h-10 rounded-xl
                icon-gradient flex items-center
                justify-center shrink-0
                dark:shadow-[0_0_24px_-4px_rgba(139,92,246,0.6)]
              "
            >
              <div
                className="
                  absolute inset-0 rounded-xl
                  bg-white/10 opacity-0
                  group-hover:opacity-100
                  transition-opacity
                "
              />

              <LayoutGrid
                className="relative w-[19px] h-[19px] text-white"
                strokeWidth={2.3}
              />
            </div>

            <div className="min-w-0">
              <h1 className="font-bold text-[14px] text-ink tracking-[-0.01em]">
                HR Portal Suite
              </h1>

              <p className="text-[10.5px] text-inkFaint mt-0.5">
                {t("aiRecruitmentPlatform")}
              </p>
            </div>
          </Link>
        </div>

        <div className="mx-5 h-px bg-line dark:bg-white/[0.06]" />

        {/* Navigation */}
        <nav className="flex-1 px-3 py-5 overflow-y-auto">
          <p
            className={`
              px-3 mb-3 text-[10px]
              font-semibold uppercase tracking-[0.12em]
              text-inkFaint
              ${isRTL ? "text-right" : "text-left"}
            `}
          >
            {t("workspace")}
          </p>

          <ul className="space-y-1">
            {NAV_ITEMS
              .filter(
                (item) =>
                  item.href !== "/team" ||
                  userRole === "OWNER" ||
                  userRole === "ADMIN"
              )
              .map(({ href, label, icon: Icon }) => {
                const active =
                  href === "/"
                    ? pathname === "/"
                    : pathname === href ||
                      pathname.startsWith(`${href}/`);

                return (
                  <li key={href}>
                    <Link
                      href={href}
                      className={`
                        group relative flex items-center gap-3
                        px-3 py-2.5 rounded-[11px]
                        text-[13px] font-medium
                        transition-all duration-200
                        ${
                          active
                            ? "text-white shadow-brand dark:shadow-[0_8px_28px_-6px_rgba(139,92,246,0.55)]"
                            : "text-inkSoft hover:text-ink hover:bg-paperMuted dark:hover:bg-white/[0.04]"
                        }
                      `}
                      style={
                        active
                          ? {
                              background:
                                "linear-gradient(135deg, #8B5CF6 0%, #7C3AED 50%, #6D28D9 100%)",
                            }
                          : undefined
                      }
                    >
                      <Icon
                        className={`
                          w-[17px] h-[17px] shrink-0
                          transition-transform duration-200
                          ${
                            !active
                              ? "group-hover:scale-110"
                              : ""
                          }
                        `}
                        strokeWidth={2}
                      />

                      <span className="flex-1 truncate">
                        {t(label)}
                      </span>

                      {active && (
                        <ChevronRight
                          className={`
                            w-4 h-4 opacity-70 shrink-0
                            ${isRTL ? "rotate-180" : ""}
                          `}
                        />
                      )}
                    </Link>
                  </li>
                );
              }
            )}
          </ul>
        </nav>
                {/* Bottom user section */}
        <div className="border-t border-line dark:border-white/[0.06] p-4">
          <div
            className="
              group w-full flex items-center gap-3
              p-2.5 rounded-xl
              hover:bg-paperMuted
              dark:hover:bg-white/[0.04]
              transition-colors
            "
          >
            <div
              className="
                relative w-9 h-9 rounded-full
                icon-gradient flex items-center
                justify-center text-[11px]
                font-bold text-white shrink-0
                dark:shadow-[0_0_16px_-3px_rgba(139,92,246,0.55)]
              "
            >
              {initials}

              <span
                className={`
                  absolute bottom-0 w-2.5 h-2.5
                  rounded-full bg-shortlisted
                  border-2 border-paperCard
                  ${isRTL ? "left-0" : "right-0"}
                `}
              />
            </div>

            <div
              className={`
                flex-1 min-w-0
                ${isRTL ? "text-right" : "text-left"}
              `}
            >
              <p className="text-[12.5px] font-semibold text-ink truncate">
                {userName}
              </p>

              <p className="text-[10.5px] text-inkFaint truncate mt-0.5">
                {userEmail}
              </p>
            </div>

            <button
              onClick={handleLogout}
              disabled={loggingOut}
              aria-label={t("signOut")}
              title={
                loggingOut
                  ? t("signingOut")
                  : t("signOut")
              }
              className="
                w-8 h-8 shrink-0 flex items-center
                justify-center rounded-lg
                text-inkFaint hover:text-rejected
                hover:bg-paper transition-colors
                disabled:opacity-50
              "
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-4 pt-4 border-t border-line dark:border-white/[0.06]">
            <div
              className={`
                flex items-center gap-1.5
                text-[10.5px] text-inkFaint
                ${isRTL ? "flex-row-reverse" : ""}
              `}
            >
              <Sparkles className="w-3.5 h-3.5 text-brand shrink-0" />

              <span>{t("aiPoweredRecruitment")}</span>
            </div>

            <p
              className={`
                text-[10px] text-inkFaint mt-2
                ${isRTL ? "text-right" : "text-left"}
              `}
            >
              HR Portal Suite · v2.0
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}