import type { Metadata } from "next";
import { Timer } from "lucide-react";

import {
  EditShiftTemplate,
  NewShiftTemplateForm,
} from "@/app/admin/shifts/shift-editor";
import { Badge, Card, CardHeader, EmptyState, PageHead } from "@/components/ui/surface";
import { fetchShiftTemplates } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { formatRange } from "@/lib/time";

export const metadata: Metadata = { title: "Shift timings" };
export const dynamic = "force-dynamic";

export default async function AdminShiftsPage() {
  const supabase = await createClient();
  const templates = await fetchShiftTemplates();

  const { data: inUse } = await supabase
    .from("order_assignments")
    .select("shift_template_id")
    .not("shift_template_id", "is", null);

  const usedIds = new Set(
    ((inUse as Array<{ shift_template_id: string }>) ?? []).map((r) => r.shift_template_id),
  );

  return (
    <div className="space-y-5">
      <PageHead
        title="Shift timings"
        description="Define the shift windows used for shift-based production input. Timings are fully editable."
      />

      <NewShiftTemplateForm />

      <Card>
        <CardHeader
          title="Shift sets"
          description="Assign one of these to an order when its input method is shift-based."
          icon={Timer}
        />

        {templates.length === 0 ? (
          <EmptyState
            icon={Timer}
            title="No shift sets yet"
            description="Create one above, or keep using hourly input."
          />
        ) : (
          <div className="divide-y divide-line">
            {templates.map((template) => (
              <div key={template.id}>
                <div className="flex flex-wrap gap-1.5 px-4 pt-4 sm:px-5">
                  {template.slots.map((slot) => (
                    <Badge key={slot.id} tone="sage">
                      {slot.label}: {formatRange(slot.start_time, slot.end_time)}
                    </Badge>
                  ))}
                  {usedIds.has(template.id) && <Badge tone="brand">In use</Badge>}
                </div>
                <EditShiftTemplate
                  template={template}
                  canDelete={!usedIds.has(template.id)}
                />
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
