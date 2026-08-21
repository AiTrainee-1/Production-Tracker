import type { Metadata } from "next";
import { Users } from "lucide-react";

import { NewUserForm, UserRow } from "@/app/admin/users/user-manager";
import { Alert, Card, EmptyState, PageHead } from "@/components/ui/surface";
import { requireRole } from "@/lib/auth";
import { fetchLineInchargeMap, fetchLines, fetchProfiles } from "@/lib/queries";

export const metadata: Metadata = { title: "Users" };
export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const [me, profiles, lines, inchargeMap] = await Promise.all([
    requireRole(["admin"]),
    fetchProfiles(),
    fetchLines(),
    fetchLineInchargeMap(),
  ]);

  // Invert the line -> people map so each person lists their lines.
  const linesByProfile = new Map<string, string[]>();
  for (const [lineId, people] of inchargeMap) {
    const line = lines.find((l) => l.id === lineId);
    if (!line) continue;
    for (const person of people) {
      const list = linesByProfile.get(person.id) ?? [];
      list.push(`${line.code} — ${line.name}`);
      linesByProfile.set(person.id, list);
    }
  }

  const hasMd = profiles.some((p) => p.role === "md" && p.is_active);

  return (
    <div className="space-y-5">
      <PageHead
        title="Users"
        description="Create accounts for the MD, admins and line in-charges, and control who can sign in."
      />

      {!hasMd && (
        <Alert tone="warning" title="No MD account yet">
          Create a user with the Managing Director role so the management
          dashboard can be used.
        </Alert>
      )}

      <NewUserForm lines={lines} />

      <Card>
        {profiles.length === 0 ? (
          <EmptyState icon={Users} title="No users" description="Create the first account above." />
        ) : (
          <div className="divide-y divide-line">
            {profiles.map((user) => (
              <UserRow
                key={user.id}
                user={user}
                lineNames={linesByProfile.get(user.id) ?? []}
                isSelf={user.id === me.id}
              />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
