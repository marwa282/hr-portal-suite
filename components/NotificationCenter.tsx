

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell,
  Check,
  CheckCheck,
  X,
  UserCheck,
  UserX,
  Briefcase,
} from "lucide-react";

import {
  getNotifications,
  markNotificationRead,
  type Notification,
} from "@/lib/api";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

function isRead(value: boolean | string) {
  return value === true || value === "true" || value === "TRUE";
}

function getIcon(type: string) {
  switch (type) {
    case "candidate_accepted":
      return <UserCheck size={18} />;

    case "candidate_rejected":
      return <UserX size={18} />;

    case "new_candidate":
      return <Briefcase size={18} />;

    default:
      return <Bell size={18} />;
  }
}

function formatDate(date: string) {
  try {
    return new Date(date).toLocaleString();
  } catch {
    return date;
  }
}

export default function NotificationCenter() {
  const { t, direction } = useLanguage();
  const isRTL = direction === "rtl";

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    try {
      setLoading(true);

      const data = await getNotifications();

      setNotifications(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Notification error:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  /*
   * Load notifications when the dashboard loads,
   * then refresh periodically while the user is in the app.
   */
  useEffect(() => {
    loadNotifications();

    const interval = setInterval(() => {
      loadNotifications();
    }, 30000);

    return () => clearInterval(interval);
  }, [loadNotifications]);

  /*
   * Close the notification panel when clicking outside it.
   */
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const markAsRead = async (id: string) => {
    /*
     * Optimistic UI update:
     * the notification becomes read immediately.
     */
    setNotifications((current) =>
      current.map((notification) =>
        notification.id === id
          ? { ...notification, read: true }
          : notification
      )
    );

    try {
      await markNotificationRead(id);
    } catch (error) {
      console.error(
        "Mark notification as read error:",
        error
      );

      /*
       * Restore the real database state if the update fails.
       */
      await loadNotifications();
    }
  };

  const markAllAsRead = async () => {
    const unread = notifications.filter(
      (notification) => !isRead(notification.read)
    );

    if (unread.length === 0) {
      return;
    }

    /*
     * Optimistic UI update.
     */
    setNotifications((current) =>
      current.map((notification) => ({
        ...notification,
        read: true,
      }))
    );

    try {
      await Promise.all(
        unread.map((notification) =>
          markNotificationRead(notification.id)
        )
      );
    } catch (error) {
      console.error(
        "Mark all notifications as read error:",
        error
      );

      /*
       * Restore the actual database state if
       * any notification update fails.
       */
      await loadNotifications();
    }
  };

  const unreadCount = notifications.filter(
    (notification) => !isRead(notification.read)
  ).length;

  return (
    <div ref={containerRef} dir={direction} className="relative">
      {/* Bell */}

      <button
        type="button"
        onClick={() => {
          const nextOpen = !open;

          setOpen(nextOpen);

          if (nextOpen) {
            loadNotifications();
          }
        }}
        className="
          relative
          rounded-lg
          p-2
          transition
          hover:bg-gray-100
          dark:hover:bg-gray-800
        "
        aria-label={t("notifications")}
        aria-expanded={open}
      >
        <Bell size={21} />

        {unreadCount > 0 && (
          <span
            className={`
              absolute
              -top-1
              ${isRTL ? "-left-1" : "-right-1"}
              flex
              min-h-5
              min-w-5
              items-center
              justify-center
              rounded-full
              bg-red-500
              px-1
              text-xs
              font-bold
              text-white
            `}
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* Notification panel */}

      {open && (
        <div
          className={`
            absolute
            ${isRTL ? "left-0" : "right-0"}
            top-full
            z-50
            mt-3
            w-[380px]
            max-w-[calc(100vw-24px)]
            overflow-hidden
            rounded-xl
            border
            bg-white
            shadow-xl
            dark:border-gray-800
            dark:bg-gray-900
          `}
        >
          {/* Header */}

          <div
            className="
              flex
              items-center
              justify-between
              border-b
              p-4
              dark:border-gray-800
            "
          >
            <div>
              <h3 className="font-semibold">
                {t("notifications")}
              </h3>

              {unreadCount > 0 && (
                <p className="mt-1 text-xs text-gray-500">
                  {unreadCount}{" "}
                  {unreadCount !== 1
                    ? t("unreadNotificationOther")
                    : t("unreadNotificationOne")}
                </p>
              )}
            </div>

            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="
                    rounded-md
                    p-2
                    hover:bg-gray-100
                    dark:hover:bg-gray-800
                  "
                  title={t("markAllAsRead")}
                  aria-label={t("markAllNotificationsAriaLabel")}
                >
                  <CheckCheck size={18} />
                </button>
              )}

              <button
                type="button"
                onClick={() => setOpen(false)}
                className="
                  rounded-md
                  p-2
                  hover:bg-gray-100
                  dark:hover:bg-gray-800
                "
                aria-label={t("closeNotifications")}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Content */}

          <div className="max-h-[420px] overflow-y-auto">
            {loading && notifications.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500">
                {t("loadingNotifications")}
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-10 text-center">
                <Bell
                  size={32}
                  className="mx-auto mb-3 text-gray-400"
                />

                <p className="font-medium">
                  {t("noNotificationsYet")}
                </p>

                <p className="mt-1 text-sm text-gray-500">
                  {t("newNotificationsAppearHere")}
                </p>
              </div>
            ) : (
              notifications.map((notification) => {
                const read = isRead(notification.read);

                return (
                  <button
                    key={notification.id}
                    type="button"
                    onClick={() => {
                      if (!read) {
                        markAsRead(notification.id);
                      }
                    }}
                    className={`
                      flex
                      w-full
                      gap-3
                      border-b
                      p-4
                      text-start
                      transition
                      dark:border-gray-800
                      ${
                        !read
                          ? "bg-blue-50/60 dark:bg-blue-950/20"
                          : "hover:bg-gray-50 dark:hover:bg-gray-800"
                      }
                    `}
                  >
                    <div
                      className="
                        flex
                        h-10
                        w-10
                        shrink-0
                        items-center
                        justify-center
                        rounded-full
                        bg-blue-100
                        text-blue-600
                        dark:bg-blue-950
                      "
                    >
                      {getIcon(notification.type)}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`
                          text-sm
                          ${
                            !read
                              ? "font-semibold"
                              : "font-normal"
                          }
                        `}
                      >
                        {notification.message}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        {formatDate(notification.date)}
                      </p>
                    </div>

                    {!read && (
                      <div className="pt-2">
                        <span
                          className="
                            block
                            h-2.5
                            w-2.5
                            rounded-full
                            bg-blue-500
                          "
                        />
                      </div>
                    )}

                    {read && (
                      <Check
                        size={16}
                        className="mt-1 text-gray-400"
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Footer */}

          <div
            className="
              border-t
              p-3
              dark:border-gray-800
            "
          >
            <button
              type="button"
              onClick={loadNotifications}
              disabled={loading}
              className="
                w-full
                rounded-lg
                py-2
                text-sm
                font-medium
                hover:bg-gray-100
                disabled:cursor-not-allowed
                disabled:opacity-50
                dark:hover:bg-gray-800
              "
            >
              {loading
                ? t("refreshingLabel")
                : t("refreshNotifications")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}