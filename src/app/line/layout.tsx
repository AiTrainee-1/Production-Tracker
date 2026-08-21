import { AppShell } from "@/components/app-shell";
import { LINE_NAV } from "@/lib/nav";
import { requireRole } from "@/lib/auth";

export default async function LineLayout({ children }: LayoutProps<"/line">) {
  const profile = await requireRole(["line_incharge", "admin"]);
  return (
    <AppShell profile={profile} items={LINE_NAV}>
      {children}
    </AppShell>
  );
}
