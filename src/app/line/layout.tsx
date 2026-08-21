import { Factory, Timer } from "lucide-react";

import { AppShell, type NavItem } from "@/components/app-shell";
import { requireRole } from "@/lib/auth";

const NAV: NavItem[] = [
  { href: "/line", label: "My Lines", icon: Factory, exact: true },
  { href: "/line/shifts", label: "Shift Timings", icon: Timer },
];

export default async function LineLayout({ children }: LayoutProps<"/line">) {
  const profile = await requireRole(["line_incharge", "admin"]);
  return (
    <AppShell profile={profile} items={NAV}>
      {children}
    </AppShell>
  );
}
