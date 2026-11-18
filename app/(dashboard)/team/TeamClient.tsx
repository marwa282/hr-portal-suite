
"use client";

import { useEffect, useState } from "react";
import {
  Users,
  UserPlus,
  Shield,
  Crown,
  X,
  Trash2,
  CheckCircle2,
  RotateCw,
} from "lucide-react";

import StatCard from "@/components/StatCard";
import { useToast } from "@/lib/toast-context";
import { createClient } from "@/lib/supabase/client";

import { removeTeamMember } from "@/lib/api";

/* =========================================================
   TYPES
========================================================= */

type Role = "OWNER" | "ADMIN" | "RECRUITER" | "VIEWER" | "UNKNOWN";

type TeamMember = {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: Role;
  status: "Active";
  createdAt: string;
};


/* =========================================================
   ROLE STYLES
========================================================= */

const ROLE_STYLES: Record<
  Role,
  {
    icon: typeof Crown;
    iconClass: string;
    bgClass: string;
    textClass: string;
    description: string;
  }
> = {
  OWNER: {
    icon: Crown,
    iconClass: "text-brand",
    bgClass: "bg-brand/10",
    textClass: "text-brand",
    description: "Full access & ownership",
  },

  ADMIN: {
    icon: Shield,
    iconClass: "text-brand",
    bgClass: "bg-brand/10",
    textClass: "text-brand",
    description: "Manage workspace",
  },

  RECRUITER: {
    icon: Users,
    iconClass: "text-shortlisted",
    bgClass: "bg-shortlisted/10",
    textClass: "text-shortlisted",
    description: "Manage recruitment tasks",
  },

  VIEWER: {
    icon: Users,
    iconClass: "text-inkSoft",
    bgClass: "bg-paper",
    textClass: "text-inkSoft",
    description: "View recruitment information",
  },

  UNKNOWN: {
    icon: Shield,
    iconClass: "text-inkFaint",
    bgClass: "bg-paper",
    textClass: "text-inkFaint",
    description: "Unrecognized role — verify configuration",
  },
};

/* =========================================================
   HELPERS
========================================================= */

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

function normalizeRole(value: unknown): Role {
  if (value === "OWNER" || value === "ADMIN" || value === "RECRUITER" || value === "VIEWER") {
    return value;
  }

  // Never mislabel an unexpected database role as ADMIN or RECRUITER.
  return "UNKNOWN";
}

function getInitials(name: string, email: string) {
  if (name && name !== "Team member") {
    return (
      name
        .split(" ")
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase() || "TM"
    );
  }

  return (
    email
      .slice(0, 2)
      .toUpperCase() || "TM"
  );
}

/* =========================================================
   PAGE
========================================================= */

export default function TeamPage() {
  const { show } = useToast();

  const supabase = createClient();

  /* =========================================================
     STATE
  ========================================================= */

  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);

  const [error, setError] = useState<string | null>(null);

  const [showInvite, setShowInvite] = useState(false);

  const [memberFullName, setMemberFullName] = useState("");
  const [memberEmail, setMemberEmail] = useState("");
  const [memberPassword, setMemberPassword] = useState("");
  const [memberRole, setMemberRole] =
    useState<"ADMIN" | "RECRUITER" | "VIEWER">("RECRUITER");

  const [sending, setSending] = useState(false);

  const [currentUserId, setCurrentUserId] =
    useState<string | null>(null);

  const [currentUserRole, setCurrentUserRole] =
    useState<Role>("UNKNOWN");

  /* =========================================================
     LOAD TEAM
  ========================================================= */

  async function loadTeam() {
  setLoading(true);
  setError(null);

  try {
    const response = await fetch("/api/team/members", {
      method: "GET",
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
    });

    const result = await response.json().catch(() => null);

    if (!response.ok || !result?.success) {
      throw new Error(
        typeof result?.error === "string"
          ? result.error
          : "We couldn't load your team."
      );
    }

    if (!Array.isArray(result.members)) {
      throw new Error(
        "The team API returned an invalid response."
      );
    }

    setCurrentUserId(
      typeof result.currentUserId === "string"
        ? result.currentUserId
        : null
    );

    setCurrentUserRole(
      normalizeRole(result.currentUserRole)
    );

    const normalizedMembers: TeamMember[] =
      result.members.map(
        (member: {
          id: string;
          userId: string;
          name: string;
          email: string;
          role: unknown;
          status?: "Active";
          createdAt?: string;
        }) => ({
          id: String(member.id),
          userId: String(member.userId),

          name:
            typeof member.name === "string" &&
            member.name.trim()
              ? member.name.trim()
              : "Team member",

          email:
            typeof member.email === "string"
              ? member.email
              : "—",

          role: normalizeRole(member.role),
          status: "Active",
          createdAt: String(member.createdAt ?? ""),
        })
      );

    setMembers(normalizedMembers);
  } catch (err) {
    console.error("Failed to load team:", err);

    setMembers([]);
    setCurrentUserId(null);
    setCurrentUserRole("UNKNOWN");

    setError(
      err instanceof Error
        ? err.message
        : "We couldn't load your team."
    );
  } finally {
    setLoading(false);
  }
}

  /* =========================================================
     INITIAL LOAD
  ========================================================= */

  useEffect(() => {
    loadTeam();
  }, []);

  /* =========================================================
     CREATE MEMBER ACCOUNT
  ========================================================= */

  async function handleCreateMember() {
    const fullName = memberFullName.trim();
    const email = memberEmail.trim().toLowerCase();

    if (!fullName) {
      show("Please enter the member's full name.", "error");
      return;
    }

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      show("Please enter a valid email address.", "error");
      return;
    }

    if (memberPassword.length < 8) {
      show("The password must contain at least 8 characters.", "error");
      return;
    }

    if (!canCreateMembers) {
      show(
        "You do not have permission to create team accounts.",
        "error"
      );
      return;
    }

    if (!canCreateRole(memberRole)) {
      show(
        "You do not have permission to create this role.",
        "error"
      );
      return;
    }

    setSending(true);

    try {
      const response = await fetch("/api/team/create-member", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          password: memberPassword,
          role: memberRole,
        }),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        throw new Error(
          typeof result?.error === "string"
            ? result.error
            : "Unable to create the team account."
        );
      }

      show("Team account created successfully. The member can sign in now.", "success");
      setMemberFullName("");
      setMemberEmail("");
      setMemberPassword("");
      setMemberRole("RECRUITER");
      setShowInvite(false);
      await loadTeam();
    } catch (err) {
      console.error("Create team member error:", err);
      show(
        err instanceof Error ? err.message : "Couldn't create the team account.",
        "error"
      );
    } finally {
      setSending(false);
    }
  }

  /* =========================================================
     REMOVE MEMBER
  ========================================================= */

  async function handleRemoveMember(id: string) {
    const member = members.find((m) => m.id === id);

    if (!member) {
      return;
    }

    if (member.role === "OWNER") {
      show(
        "The organization owner cannot be removed.",
        "error"
      );
      return;
    }

    const confirmed = window.confirm(
      `Remove ${member.name || member.email} from this organization? This action will revoke their membership.`
    );

    if (!confirmed) {
      return;
    }

    try {
      setSending(true);

      await removeTeamMember(id);

      show("Team member removed.", "success");

      await loadTeam();
    } catch (error) {
      console.error("Remove team member error:", error);

      show(
        error instanceof Error
          ? error.message
          : "Couldn't remove the team member.",
        "error"
      );
    } finally {
      setSending(false);
    }
  }

  /* =========================================================
     STATS
  ========================================================= */

  const activeMembers =
    members.length;

  const administrators =
    members.filter(
      (member) =>
        member.role === "OWNER" ||
        member.role === "ADMIN"
    ).length;

  const totalPeople = activeMembers;

  // Team management permissions. The API must enforce these rules too.
  const canCreateMembers =
    currentUserRole === "OWNER" ||
    currentUserRole === "ADMIN";

  function canCreateRole(role: "ADMIN" | "RECRUITER" | "VIEWER") {
    if (currentUserRole === "OWNER") {
      return true;
    }

    if (currentUserRole === "ADMIN") {
      return role === "RECRUITER" || role === "VIEWER";
    }

    return false;
  }

  function canDeleteMember(member: TeamMember) {
    // Nobody can remove the owner or their own membership.
    if (
      member.role === "OWNER" ||
      member.userId === currentUserId
    ) {
      return false;
    }

    if (currentUserRole === "OWNER") {
      return (
        member.role === "ADMIN" ||
        member.role === "RECRUITER" ||
        member.role === "VIEWER"
      );
    }

    if (currentUserRole === "ADMIN") {
      return (
        member.role === "RECRUITER" ||
        member.role === "VIEWER"
      );
    }

    return false;
  }

  /* =========================================================
     RENDER
  ========================================================= */

  return (
    <div className="page-container max-w-[1100px]">

      {/* =====================================================
          HEADER
      ===================================================== */}

      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between mb-8">

        <div className="flex items-center gap-3">

          <div className="w-10 h-10 rounded-[10px] icon-gradient flex items-center justify-center shadow-soft">

            <Users
              className="w-5 h-5 text-white"
              strokeWidth={2.25}
            />

          </div>

          <div>

            <h1 className="font-display text-[24px] font-bold text-ink leading-tight">
              Team Management
            </h1>

            <p className="text-[13.5px] text-inkSoft mt-0.5">
              Create team accounts and manage access to your recruitment workspace.
            </p>

          </div>

        </div>

        <div className="flex items-center gap-2">

          <button
            type="button"
            onClick={loadTeam}
            disabled={loading}
            className="btn-secondary"
          >
            <RotateCw
              className={`w-4 h-4 ${
                loading
                  ? "animate-spin"
                  : ""
              }`}
            />
            Refresh
          </button>

          {canCreateMembers && (
            <button
              type="button"
              onClick={() => setShowInvite(true)}
              className="btn-gradient"
            >
              <UserPlus className="w-4 h-4" />
              Create Member
            </button>
          )}

        </div>

      </div>

      {/* =====================================================
          ERROR
      ===================================================== */}

      {error && (
        <div className="mb-6 flex items-center justify-between gap-3 rounded-card border border-rejected/20 bg-rejectedBg px-4 py-3">

          <div className="flex items-center gap-2">

            <span className="text-[13px] text-rejected">
              {error}
            </span>

          </div>

          <button
            type="button"
            onClick={loadTeam}
            className="text-[12px] font-semibold text-rejected hover:underline"
          >
            Retry
          </button>

        </div>
      )}

      {/* =====================================================
          STATS
      ===================================================== */}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">

        <StatCard
          label="Total People"
          value={totalPeople}
          icon={Users}
        />

        <StatCard
          label="Active Members"
          value={activeMembers}
          icon={CheckCircle2}
          tone="shortlisted"
        />

        <StatCard
          label="Administrators"
          value={administrators}
          icon={Shield}
        />

      </div>

      {/* =====================================================
          TEAM MEMBERS
      ===================================================== */}

      <div className="table-wrap">

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-6 py-5 border-b border-line">

          <div>

            <h2 className="text-[15px] font-bold text-ink">
              Team Members
            </h2>

            <p className="text-[12.5px] text-inkSoft mt-1">
              Manage who has access to your HR automation workspace.
            </p>

          </div>

          <span className="inline-flex items-center gap-2 text-[12px] font-semibold text-inkSoft">

            <Users className="w-4 h-4 text-brand" />

            {activeMembers}{" "}
            {activeMembers === 1
              ? "member"
              : "members"}

          </span>

        </div>

        {loading ? (

          <div className="p-8 space-y-4">

            <div className="skeleton h-14 rounded-control" />
            <div className="skeleton h-14 rounded-control" />

          </div>

        ) : members.length === 0 ? (

          <div className="empty-state">

            <div className="empty-state-icon">
              <Users className="w-6 h-6" />
            </div>

            <p className="text-ink text-[14px] font-semibold">
              No team members found
            </p>

            <p className="text-inkFaint text-[12.5px] mt-1 mb-5 max-w-[360px]">
              Create a team account to collaborate in your workspace.
            </p>

            {canCreateMembers && (
              <button
                type="button"
                onClick={() => setShowInvite(true)}
                className="btn-gradient"
              >
                <UserPlus className="w-4 h-4" />
                Create Your First Member
              </button>
            )}

          </div>

        ) : (

          <div className="divide-y divide-line">

            {members.map((member) => {

              const roleStyle =
                ROLE_STYLES[member.role];

              const RoleIcon =
                roleStyle.icon;

              const initials =
                getInitials(
                  member.name,
                  member.email
                );

              return (

                <div
                  key={member.id}
                  className="flex items-center justify-between gap-4 px-6 py-5 hover:bg-paper transition-colors"
                >

                  {/* Member */}

                  <div className="flex items-center gap-4 min-w-0">

                    <div className="w-10 h-10 rounded-full icon-gradient flex items-center justify-center text-[12px] font-bold text-white shrink-0">
                      {initials}
                    </div>

                    <div className="min-w-0">

                      <div className="flex items-center gap-2">

                        <p className="text-[13.5px] font-semibold text-ink truncate">
                          {member.name}
                        </p>

                        {member.userId === currentUserId && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-shortlistedBg text-shortlisted">
                            Active
                          </span>
                        )}

                      </div>

                      <p className="text-[12px] text-inkFaint truncate mt-0.5">
                        {member.email}
                      </p>

                    </div>

                  </div>

                  {/* Role */}

                  <div className="hidden sm:flex items-center gap-2">

                    <div
                      className={`w-8 h-8 rounded-[9px] flex items-center justify-center ${roleStyle.bgClass}`}
                    >

                      <RoleIcon
                        className={`w-4 h-4 ${roleStyle.iconClass}`}
                        strokeWidth={2.25}
                      />

                    </div>

                    <div className="min-w-[135px]">

                      <p
                        className={`text-[12.5px] font-semibold ${roleStyle.textClass}`}
                      >
                        {member.role}
                      </p>

                      <p className="text-[10.5px] text-inkFaint">
                        {roleStyle.description}
                      </p>

                    </div>

                  </div>

                  {/* Actions */}

                  <div className="flex items-center gap-2">

                    {canDeleteMember(member) && (
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(member.id)}
                        disabled={sending}
                        aria-label={`Remove ${member.name || "team member"}`}
                        title="Remove member"
                        className="w-8 h-8 rounded-[8px] flex items-center justify-center text-inkFaint hover:text-rejected hover:bg-rejectedBg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}

                  </div>

                </div>

              );
            })}

          </div>

        )}

      </div>

      {/* =====================================================
          ROLES INFO
      ===================================================== */}

      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">

        {(Object.keys(
          ROLE_STYLES
        ) as Role[]).map((role) => {

          const style =
            ROLE_STYLES[role];

          const Icon =
            style.icon;

          return (

            <div
              key={role}
              className="card-soft p-4"
            >

              <div className="flex items-center gap-3">

                <div
                  className={`w-9 h-9 rounded-[10px] flex items-center justify-center ${style.bgClass}`}
                >

                  <Icon
                    className={`w-4 h-4 ${style.iconClass}`}
                    strokeWidth={2.25}
                  />

                </div>

                <div>

                  <p className="text-[13px] font-semibold text-ink">
                    {role}
                  </p>

                  <p className="text-[11.5px] text-inkFaint">
                    {style.description}
                  </p>

                </div>

              </div>

            </div>

          );
        })}

      </div>

      {/* =====================================================
          CREATE MEMBER MODAL
      ===================================================== */}

      {showInvite && canCreateMembers && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
          style={{ background: "rgba(26,31,54,0.45)" }}
          onClick={() => !sending && setShowInvite(false)}
        >
          <div
            className="w-full max-w-[480px] card-soft shadow-softHover animate-fadeIn overflow-hidden"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-line">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-[10px] icon-gradient flex items-center justify-center">
                  <UserPlus className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h2 className="text-[15px] font-bold text-ink">Create Team Account</h2>
                  <p className="text-[11.5px] text-inkFaint mt-0.5">
                    The member can sign in immediately with these credentials.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInvite(false)}
                disabled={sending}
                aria-label="Close create member dialog"
                className="w-8 h-8 flex items-center justify-center rounded-[8px] text-inkFaint hover:text-ink hover:bg-paper transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(event) => {
                event.preventDefault();
                void handleCreateMember();
              }}
            >
              <div className="p-6 space-y-4">
                <div>
                  <label className="form-label" htmlFor="team-member-name">Full Name</label>
                  <input
                    id="team-member-name"
                    type="text"
                    autoComplete="name"
                    value={memberFullName}
                    onChange={(event) => setMemberFullName(event.target.value)}
                    placeholder="Full name"
                    className="input-field"
                    maxLength={120}
                    required
                    disabled={sending}
                  />
                </div>

                <div>
                  <label className="form-label" htmlFor="team-member-email">Email Address</label>
                  <input
                    id="team-member-email"
                    type="email"
                    autoComplete="off"
                    value={memberEmail}
                    onChange={(event) => setMemberEmail(event.target.value)}
                    placeholder="teammate@company.com"
                    className="input-field"
                    required
                    disabled={sending}
                  />
                </div>

                <div>
                  <label className="form-label" htmlFor="team-member-password">Temporary Password</label>
                  <input
                    id="team-member-password"
                    type="password"
                    autoComplete="new-password"
                    value={memberPassword}
                    onChange={(event) => setMemberPassword(event.target.value)}
                    placeholder="At least 8 characters"
                    className="input-field"
                    minLength={8}
                    maxLength={128}
                    required
                    disabled={sending}
                  />
                  <p className="form-hint">Share this password securely with the member.</p>
                </div>

                <div>
                  <label className="form-label" htmlFor="team-member-role">Role</label>
                  <select
                    id="team-member-role"
                    value={memberRole}
                    onChange={(event) => {
                      const value = event.target.value;

                      if (
                        value === "ADMIN" ||
                        value === "RECRUITER" ||
                        value === "VIEWER"
                      ) {
                        setMemberRole(value);
                      }
                    }}
                    className="input-field"
                    disabled={sending}
                  >
                    {canCreateRole("ADMIN") && (
                      <option value="ADMIN">ADMIN — Manage workspace</option>
                    )}
                    {canCreateRole("RECRUITER") && (
                      <option value="RECRUITER">RECRUITER — Manage recruitment tasks</option>
                    )}
                    {canCreateRole("VIEWER") && (
                      <option value="VIEWER">VIEWER — View recruitment information</option>
                    )}
                  </select>
                  <p className="form-hint">
                    {currentUserRole === "OWNER"
                      ? "You can create ADMIN, RECRUITER, and VIEWER accounts."
                      : "You can create RECRUITER and VIEWER accounts only."}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-line bg-paper/40">
                <button
                  type="button"
                  onClick={() => setShowInvite(false)}
                  disabled={sending}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sending || !memberFullName.trim() || !memberEmail.trim() || memberPassword.length < 8}
                  className="btn-gradient"
                >
                  {sending ? (
                    <>
                      <RotateCw className="w-4 h-4 animate-spin" />
                      Creating Account...
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      Create Account
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}



