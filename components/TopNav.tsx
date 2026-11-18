

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  Search,
  Settings,
  Sun,
  Moon,
  Command,
} from "lucide-react";

import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

import NotificationCenter from "./NotificationCenter";
import GlobalSearch from "./GlobalSearch";

export default function TopNav() {
  const { theme, toggle } = useTheme();
  const { t, direction } = useLanguage();

  const router = useRouter();
  const isRTL = direction === "rtl";

  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const isMod = e.ctrlKey || e.metaKey;

      if (isMod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }

      if (isMod && e.key.toLowerCase() === "n") {
        e.preventDefault();
        router.push("/jobs");
      }

      if (isMod && e.key.toLowerCase() === "r") {
        e.preventDefault();
        router.refresh();
      }
    }

    document.addEventListener("keydown", onKey);

    return () =>
      document.removeEventListener("keydown", onKey);
  }, [router]);

  return (
    <>
      <header
        dir={direction}
        className="
          sticky
          top-0
          z-30
          h-[72px]
          flex
          items-center
          gap-5
          px-6
          lg:px-8
          border-b
          border-line
          bg-paper/80
          backdrop-blur-xl
        "
      >
        {/* Search */}

        <div className="flex-1 max-w-[520px]">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label={t("searchPlaceholder")}
            className="
              group
              w-full
              h-10
              flex
              items-center
              gap-3
              px-3.5
              rounded-xl
              border
              border-line
              bg-paperCard/70
              text-start
              transition-all
              hover:border-brand/40
              hover:shadow-soft
            "
          >
            <Search
              className="
                w-4
                h-4
                text-inkFaint
                group-hover:text-brand
                transition-colors
                shrink-0
              "
            />

            <span
              className="
                flex-1
                text-[12.5px]
                text-inkFaint
                truncate
              "
            >
              {t("searchPlaceholder")}
            </span>

            <kbd
              dir="ltr"
              className="
                hidden
                sm:flex
                items-center
                gap-1
                px-2
                py-1
                rounded-md
                border
                border-line
                bg-paperMuted
                text-[10px]
                text-inkFaint
                shrink-0
              "
            >
              <Command className="w-3 h-3" />
              K
            </kbd>
          </button>
        </div>

        {/* Actions */}

        <div
          className="
            ms-auto
            flex
            items-center
            gap-1
          "
        >
          <button
            type="button"
            onClick={toggle}
            aria-label={t("toggleTheme")}
            title={t("toggleTheme")}
            className="
              w-9
              h-9
              flex
              items-center
              justify-center
              rounded-xl
              text-inkSoft
              hover:text-ink
              hover:bg-paperCard
              hover:shadow-soft
              transition-all
            "
          >
            {theme === "dark" ? (
              <Sun className="w-[17px] h-[17px]" />
            ) : (
              <Moon className="w-[17px] h-[17px]" />
            )}
          </button>

          <NotificationCenter />

          <button
            type="button"
            onClick={() => router.push("/company")}
            aria-label={t("companySettings")}
            title={t("companySettings")}
            className="
              w-9
              h-9
              flex
              items-center
              justify-center
              rounded-xl
              text-inkSoft
              hover:text-ink
              hover:bg-paperCard
              hover:shadow-soft
              transition-all
            "
          >
            <Settings className="w-[17px] h-[17px]" />
          </button>

          <div
            className="
              w-px
              h-6
              bg-line
              mx-2
            "
          />

          <button
            type="button"
            aria-label={t("profile")}
            title={t("profile")}
            className="
              relative
              w-9
              h-9
              rounded-full
              icon-gradient
              flex
              items-center
              justify-center
              text-[11px]
              font-bold
              text-white
              transition-transform
              hover:scale-105
            "
          >
            HR

            <span
              className={`
                absolute
                bottom-0
                ${isRTL ? "start-0" : "end-0"}
                w-2.5
                h-2.5
                rounded-full
                bg-shortlisted
                border-2
                border-paper
              `}
            />
          </button>
        </div>
      </header>

      <GlobalSearch
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
      />
    </>
  );
}