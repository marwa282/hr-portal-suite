

import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import TeamClient from "./TeamClient";

export default async function TeamPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: membership, error } = await supabase
    .from("organization_members")
    .select("role")
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle();

  if (error || !membership) {
    notFound();
  }

  if (
    membership.role !== "OWNER" &&
    membership.role !== "ADMIN"
  ) {
    notFound();
  }

  return <TeamClient />;
}