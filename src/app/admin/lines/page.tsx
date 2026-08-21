import type { Metadata } from "next";
import { Factory } from "lucide-react";

import { LineRow, NewLineForm } from "@/app/admin/lines/line-manager";
import { Card, EmptyState, PageHead } from "@/components/ui/surface";
import { fetchLineInchargeMap, fetchLines, fetchProfiles } from "@/lib/queries";

export const metadata: Metadata = { title: "Production lines" };
export const dynamic = "force-dynamic";

export default async function AdminLinesPage() {
  const [lines, profiles, inchargeMap] = await Promise.all([
    fetchLines(),
    fetchProfiles(),
    fetchLineInchargeMap(),
  ]);

  const candidates = profiles.filter((p) => p.role === "line_incharge" && p.is_active);

  return (
    <div className="space-y-5">
      <PageHead
        title="Production lines"
        description="Set up the lines on the floor and put a line in-charge on each one."
      />

      <NewLineForm />

      <Card>
        {lines.length === 0 ? (
          <EmptyState
            icon={Factory}
            title="No production lines"
            description="Add your stitching, checking, ironing and packing lines above."
          />
        ) : (
          <div className="divide-y divide-line">
            {lines.map((line) => (
              <LineRow
                key={line.id}
                line={line}
                incharges={inchargeMap.get(line.id) ?? []}
                candidates={candidates}
              />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
