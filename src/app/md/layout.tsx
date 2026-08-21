import { AppShell } from "@/components/app-shell";
import { MD_NAV } from "@/lib/nav";
import { requireRole } from "@/lib/auth";

export default async function MdLayout({ children }: LayoutProps<"/md">) {
  // Admins can look at the MD view too; nobody else can.
  const profile = await requireRole(["md", "admin"]);
  return (
    <AppShell profile={profile} items={MD_NAV}>
      {children}
    </AppShell>
  );
}
