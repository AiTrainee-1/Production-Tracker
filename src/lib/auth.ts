import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { HOME_FOR_ROLE, type Profile, type UserRole } from "@/lib/types";

/** Signed-in profile, or null. Never throws. */
export async function getProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return (data as Profile) ?? null;
}

/**
 * Gate a route on one or more roles. Redirects to /login when signed out and
 * to the caller's own home when they hold the wrong role.
 */
export async function requireRole(roles: UserRole[]): Promise<Profile> {
  const profile = await getProfile();

  if (!profile) redirect("/login");
  if (!profile.is_active) redirect("/login?error=disabled");
  if (!roles.includes(profile.role)) redirect(HOME_FOR_ROLE[profile.role]);

  return profile;
}
