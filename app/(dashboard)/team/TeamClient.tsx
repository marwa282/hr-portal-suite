
"use client";

import { useEffect, useState } from "react";
import {
  Users,
  UserPlus,
  Shield,
  Crown,
  X,
  Trash2,
  RotateCw,
  Search,
} from "lucide-react";

import { useToast } from "@/lib/toast-context";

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


  /* =========================================================
     STATE
  ========================================================= */

  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);

  const [error, setError] = useState<string | null>(null);

  const [showInvite, setShowInvite] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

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
     PERMISSIONS
  ========================================================= */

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
     FILTERED MEMBERS
  ========================================================= */

  const filteredMembers = members.filter((member) => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) return true;

    return (
      member.name.toLowerCase().includes(query) ||
      member.email.toLowerCase().includes(query) ||
      member.role.toLowerCase().includes(query)
    );
  });

  /* =========================================================
     RENDER
  ========================================================= */

  return (
    <div className="page-container mx-auto w-full max-w-[1200px]">
      {/* Page header */}
      <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[24px] font-bold leading-tight text-ink">
            Team Management
          </h1>
          <p className="mt-1 text-[13px] text-inkSoft">
            Manage the people who have access to your recruitment workspace.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadTeam}
            disabled={loading}
            className="btn-secondary"
          >
            <RotateCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>

          {canCreateMembers && (
            <button
              type="button"
              onClick={() => setShowInvite(true)}
              className="btn-gradient"
            >
              <UserPlus className="h-4 w-4" />
              Create Member
            </button>
          )}
        </div>
      </div>

      {/* Error message */}
      {error && (
        <div className="mb-5 flex items-center justify-between gap-3 rounded-card border border-rejected/20 bg-rejectedBg px-4 py-3">
          <p className="text-[13px] text-rejected">{error}</p>
          <button
            type="button"
            onClick={loadTeam}
            className="shrink-0 text-[12px] font-semibold text-rejected hover:underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Members table */}
      <section className="table-wrap overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-line px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-[15px] font-bold text-ink">Team Members</h2>
            <p className="mt-1 text-[12.5px] text-inkSoft">
              {members.length} {members.length === 1 ? "member" : "members"} in your workspace
            </p>
          </div>

          <div className="relative w-full sm:max-w-[300px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-inkFaint" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search name, email, or role..."
              aria-label="Search team members"
              className="input-field w-full pl-9"
            />
          </div>
        </div>

        {loading ? (
          <div className="space-y-3 p-5 sm:p-6">
            <div className="skeleton h-12 rounded-control" />
            <div className="skeleton h-12 rounded-control" />
            <div className="skeleton h-12 rounded-control" />
          </div>
        ) : members.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-paper text-inkSoft">
              <Users className="h-5 w-5" />
            </div>
            <p className="text-[14px] font-semibold text-ink">
              No team members yet
            </p>
            <p className="mx-auto mt-1 max-w-[340px] text-[12.5px] text-inkFaint">
              Create a team account to collaborate in your workspace.
            </p>
            {canCreateMembers && (
              <button
                type="button"
                onClick={() => setShowInvite(true)}
                className="btn-gradient mt-4"
              >
                <UserPlus className="h-4 w-4" />
                Create First Member
              </button>
            )}
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-[13px] font-medium text-ink">
              No members match “{searchQuery}”
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="mt-2 text-[12px] font-semibold text-brand hover:underline"
            >
              Clear search
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-paper/60">
                  <th className="px-6 py-3 text-[10px] font-bold uppercase tracking-[0.08em] text-inkFaint">
                    Member
                  </th>
                  <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-[0.08em] text-inkFaint">
                    Role
                  </th>
                  <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-[0.08em] text-inkFaint">
                    Status
                  </th>
                  <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-[0.08em] text-inkFaint">
                    Added
                  </th>
                  <th className="px-6 py-3 text-right text-[10px] font-bold uppercase tracking-[0.08em] text-inkFaint">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredMembers.map((member) => {
                  const roleStyle = ROLE_STYLES[member.role];
                  const RoleIcon = roleStyle.icon;
                  const initials = getInitials(member.name, member.email);
                  const isCurrentUser = member.userId === currentUserId;

                  return (
                    <tr
                      key={member.id}
                      className="transition-colors hover:bg-paper/50"
                    >
                      <td className="px-6 py-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand/10 text-[11px] font-bold text-brand">
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-semibold text-ink">
                              {member.name}
                              {isCurrentUser && (
                                <span className="ml-2 text-[10px] font-medium text-inkFaint">
                                  (You)
                                </span>
                              )}
                            </p>
                            <p className="mt-0.5 truncate text-[12px] text-inkFaint">
                              {member.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <span className={`inline-flex items-center gap-2 text-[12px] font-semibold ${roleStyle.textClass}`}>
                          <RoleIcon className="h-4 w-4" strokeWidth={2} />
                          {member.role}
                        </span>
                        <p className="mt-0.5 pl-6 text-[10.5px] text-inkFaint">
                          {roleStyle.description}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-shortlistedBg px-2.5 py-1 text-[10.5px] font-semibold text-shortlisted">
                          <span className="h-1.5 w-1.5 rounded-full bg-shortlisted" />
                          {member.status}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-[12px] text-inkSoft">
                        {formatDate(member.createdAt)}
                      </td>

                      <td className="px-6 py-4 text-right">
                        {canDeleteMember(member) ? (
                          <button
                            type="button"
                            onClick={() => handleRemoveMember(member.id)}
                            disabled={sending}
                            aria-label={`Remove ${member.name || "team member"}`}
                            title="Remove member"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-control text-inkFaint transition-colors hover:bg-rejectedBg hover:text-rejected disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        ) : (
                          <span className="text-[11px] text-inkFaint">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Create member modal - existing behavior */}
      {showInvite && canCreateMembers && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
          style={{ background: "rgba(26,31,54,0.45)" }}
          onClick={() => !sending && setShowInvite(false)}
        >
          <div
            className="card-soft animate-fadeIn w-full max-w-[480px] overflow-hidden shadow-softHover"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-line px-6 py-5">
              <div>
                <h2 className="text-[15px] font-bold text-ink">Create Team Account</h2>
                <p className="mt-0.5 text-[11.5px] text-inkFaint">
                  The member can sign in immediately with these credentials.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowInvite(false)}
                disabled={sending}
                aria-label="Close create member dialog"
                className="flex h-8 w-8 items-center justify-center rounded-control text-inkFaint transition-colors hover:bg-paper hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(event) => {
                event.preventDefault();
                void handleCreateMember();
              }}
            >
              <div className="space-y-4 p-6">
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
                      if (value === "ADMIN" || value === "RECRUITER" || value === "VIEWER") {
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

              <div className="flex items-center justify-end gap-3 border-t border-line bg-paper/40 px-6 py-4">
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
                      <RotateCw className="h-4 w-4 animate-spin" />
                      Creating Account...
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" />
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
