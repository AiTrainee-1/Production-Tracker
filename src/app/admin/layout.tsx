import { AppShell } from "@/components/app-shell";
import { ADMIN_NAV } from "@/lib/nav";
import { requireRole } from "@/lib/auth";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const profile = await requireRole(["admin"]);
  return (
    <AppShell profile={profile} items={ADMIN_NAV}>
      {children}
    </AppShell>
  );
}
