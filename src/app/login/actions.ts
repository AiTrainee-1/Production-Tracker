"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { HOME_FOR_ROLE, type UserRole } from "@/lib/types";
import { authEmailForUsername, normalizeUsername } from "@/lib/username";

export type LoginState = { error?: string };

/** Deliberately identical for unknown user and wrong password. */
const BAD_CREDENTIALS = "That username and password did not match an account.";

/**
 * First-run bootstrap. When nobody has ever signed in there is no admin to
 * create the first admin, so the credentials in ADMIN_USERNAME / ADMIN_PASSWORD
 * provision one on the first successful use.
 *
 * It only fires when that exact username does not exist yet AND the submitted
 * password matches the configured one, so a stray login attempt cannot create
 * the account.
 */
async function ensureBootstrapAdmin(username: string, password: string) {
  const bootstrapUser = normalizeUsername(process.env.ADMIN_USERNAME ?? "");
  const bootstrapPass = process.env.ADMIN_PASSWORD ?? "";

  if (!bootstrapUser || !bootstrapPass) return;
  if (username !== bootstrapUser || password !== bootstrapPass) return;

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return; // no service-role key configured; nothing we can do
  }

  const { data: existing } = await admin
    .from("profiles")
    .select("id")
    .eq("username", bootstrapUser)
    .maybeSingle();

  if (existing) return;

  const { data: created, error } = await admin.auth.admin.createUser({
    email: authEmailForUsername(bootstrapUser),
    password: bootstrapPass,
    email_confirm: true,
    user_metadata: {
      username: bootstrapUser,
      full_name: "Administrator",
      role: "admin",
    },
  });

  if (error || !created.user) return;

  // The auth trigger writes the profile; make sure the role really is admin.
  await admin
    .from("profiles")
    .update({
      username: bootstrapUser,
      role: "admin",
      full_name: "Administrator",
      is_active: true,
    })
    .eq("id", created.user.id);
}

export async function signIn(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const username = normalizeUsername(String(formData.get("username") ?? ""));
  const password = String(formData.get("password") ?? "");

  if (!username || !password) {
    return { error: "Enter your username and password." };
  }

  await ensureBootstrapAdmin(username, password);

  const supabase = await createClient();

  // Resolve the username to the synthetic address Supabase Auth uses.
  const { data: email, error: lookupError } = await supabase.rpc(
    "auth_email_for_username",
    { p_username: username },
  );

  if (lookupError) {
    return {
      error:
        "Sign-in is not configured yet. Run supabase/migrations/001_usernames.sql in the Supabase SQL editor.",
    };
  }

  if (!email) return { error: BAD_CREDENTIALS };

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email as string,
    password,
  });

  if (error || !data.user) return { error: BAD_CREDENTIALS };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profile && profile.is_active === false) {
    await supabase.auth.signOut();
    return { error: "This account has been deactivated. Contact your administrator." };
  }

  revalidatePath("/", "layout");
  redirect(HOME_FOR_ROLE[(profile?.role as UserRole) ?? "line_incharge"]);
}
