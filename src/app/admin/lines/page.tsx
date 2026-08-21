import type { Metadata } from "next";
import { Factory } from "lucide-react";

import { LineRow, NewLineForm } from "@/app/admin/lines/line-manager";
import { STAGE_ICON } from "@/components/stage-tabs";
import { Badge, Card, EmptyState, PageHead } from "@/components/ui/surface";
import { fetchLineInchargeMap, fetchLines, fetchProfiles } from "@/lib/queries";
import { STAGES, STAGE_LABEL, type ProductionStage } from "@/lib/types";

export const metadata: Metadata = { title: "Production lines" };
export const dynamic = "force-dynamic";

export default async function AdminLinesPage() {
  const [lines, profiles, inchargeMap] = await Promise.all([
    fetchLines(),
    fetchProfiles(),
    fetchLineInchargeMap(),
  ]);

  const candidates = profiles.filter((p) => p.role === "line_incharge" && p.is_active);

  const byStage = Object.fromEntries(
    STAGES.map((stage) => [stage, lines.filter((l) => l.category === stage)]),
  ) as Record<ProductionStage, typeof lines>;

  return (
    <div className="space-y-5">
      <PageHead
        title="Production lines"
        description="Lines are filed under the stage they belong to. Put a line in-charge on each one so it can record output."
      />

      <NewLineForm />

      {/* One column per stage on wide screens; stacked on narrow ones. */}
      <div className="grid gap-4 xl:grid-cols-2 2xl:grid-cols-4">
        {STAGES.map((stage) => {
          const stageLines = byStage[stage];
          const Icon = STAGE_ICON[stage];

          return (
            <section key={stage} className="min-w-0">
              <div className="mb-2.5 flex items-center gap-2">
                <Icon className="size-4 text-brand-400" aria-hidden />
                <h2 className="text-sm font-semibold text-ink">
                  {STAGE_LABEL[stage]}
                </h2>
                <Badge tone={stageLines.length > 0 ? "brand" : "neutral"}>
                  {stageLines.length}
                </Badge>
              </div>

              <Card>
                {stageLines.length === 0 ? (
                  <EmptyState
                    icon={Factory}
                    title={`No ${STAGE_LABEL[stage].toLowerCase()} lines`}
                    description={`Add one above and pick "${STAGE_LABEL[stage]}" as its section.`}
                  />
                ) : (
                  <div className="divide-y divide-line">
                    {stageLines.map((line) => (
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
            </section>
          );
        })}
      </div>
    </div>
  );
}
