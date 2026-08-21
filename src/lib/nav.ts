/**
 * Sidebar navigation, per role.
 *
 * These arrays are built in Server Components (the layouts) and handed to the
 * client `AppShell`, so they must contain **plain serialisable data only**.
 * That is why an item carries an icon *name* rather than a Lucide component:
 * a component reference cannot cross the server/client boundary.
 *
 * `src/lib/nav.test.ts` enforces this.
 */

export type NavIcon = "dashboard" | "orders" | "lines" | "shifts" | "users";

export type NavItem = {
  href: string;
  label: string;
  icon: NavIcon;
  /** Match nested routes too (default: exact match only for the section root) */
  exact?: boolean;
};

export const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Overview", icon: "dashboard", exact: true },
  { href: "/admin/orders", label: "Orders", icon: "orders" },
  { href: "/admin/lines", label: "Production Lines", icon: "lines" },
  { href: "/admin/shifts", label: "Shift Timings", icon: "shifts" },
  { href: "/admin/users", label: "Users", icon: "users" },
];

export const MD_NAV: NavItem[] = [
  { href: "/md", label: "Dashboard", icon: "dashboard", exact: true },
  { href: "/md/orders", label: "Orders", icon: "orders" },
];

export const LINE_NAV: NavItem[] = [
  { href: "/line", label: "My Lines", icon: "lines", exact: true },
  { href: "/line/shifts", label: "Shift Timings", icon: "shifts" },
];

export const ALL_NAVS = { ADMIN_NAV, MD_NAV, LINE_NAV };
