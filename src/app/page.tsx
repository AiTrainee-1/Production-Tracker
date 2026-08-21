import { redirect } from "next/navigation";

import { getProfile } from "@/lib/auth";
import { HOME_FOR_ROLE } from "@/lib/types";

export default async function RootPage() {
  const profile = await getProfile();
  redirect(profile ? HOME_FOR_ROLE[profile.role] : "/login");
}
