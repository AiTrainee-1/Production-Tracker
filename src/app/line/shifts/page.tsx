import type { Metadata } from "next";
import { Timer } from "lucide-react";

import {
  EditShiftTemplate,
  NewShiftTemplateForm,
} from "@/app/admin/shifts/shift-editor";
import { Alert, Badge, Card, CardHeader, EmptyState, PageHead } from "@/components/ui/surface";
import { fetchShiftTemplates } from "@/lib/queries";
import { formatRange } from "@/lib/time";

export const metadata: Metadata = { title: "Shift timings" };
export const dynamic = "force-dynamic";

export default async function LineShiftsPage() {
  const templates = await fetchShiftTemplates();

  return (
    <div className="space-y-5">
      <PageHead
        title="Shift timings"
        description="Adjust the shift windows your line works to, or create a new set."
      />

      <Alert tone="info">
        Changing a shift set affects every order using it. Output already
        recorded stays exactly as entered.
      </Alert>

      <NewShiftTemplateForm />

      <Card>
        <CardHeader title="Shift sets" icon={Timer} />

        {templates.length === 0 ? (
          <EmptyState
            icon={Timer}
            title="No shift sets yet"
            description="Create one above if your line works to fixed shifts rather than clock hours."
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
                </div>
                <EditShiftTemplate template={template} canDelete={false} />
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
