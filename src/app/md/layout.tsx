import { ClipboardList, LayoutDashboard } from "lucide-react";

import { AppShell, type NavItem } from "@/components/app-shell";
import { requireRole } from "@/lib/auth";

const NAV: NavItem[] = [
  { href: "/md", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/md/orders", label: "Orders", icon: ClipboardList },
];

export default async function MdLayout({ children }: LayoutProps<"/md">) {
  // Admins can look at the MD view too; nobody else can.
  const profile = await requireRole(["md", "admin"]);
  return (
    <AppShell profile={profile} items={NAV}>
      {children}
    </AppShell>
  );
}
