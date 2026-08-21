import {
  ClipboardList,
  Factory,
  LayoutDashboard,
  Timer,
  Users,
} from "lucide-react";

import { AppShell, type NavItem } from "@/components/app-shell";
import { requireRole } from "@/lib/auth";

const NAV: NavItem[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/orders", label: "Orders", icon: ClipboardList },
  { href: "/admin/lines", label: "Production Lines", icon: Factory },
  { href: "/admin/shifts", label: "Shift Timings", icon: Timer },
  { href: "/admin/users", label: "Users", icon: Users },
];

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const profile = await requireRole(["admin"]);
  return (
    <AppShell profile={profile} items={NAV}>
      {children}
    </AppShell>
  );
}
