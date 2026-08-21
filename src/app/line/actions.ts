"use server";

import { revalidatePath } from "next/cache";

import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/app/admin/actions";

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const int = (fd: FormData, key: string) => {
  const value = Number(str(fd, key));
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
};

function revalidateBoards() {
  revalidatePath("/line", "layout");
  revalidatePath("/md", "layout");
  revalidatePath("/admin", "layout");
}

/**
 * Record the output for one scheduled slot.
 *
 * Insert-only: an entry is final once submitted. The unique index on
 * (assignment, date, slot) is what actually enforces it, so a double submit
 * from two devices cannot overwrite the first.
 */
export async function saveEntry(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requireRole(["line_incharge", "admin"]);
  const supabase = await createClient();

  const assignmentId = str(formData, "assignment_id");
  const entryDate = str(formData, "entry_date");
  const slotKey = str(formData, "slot_key");

  if (!assignmentId || !entryDate || !slotKey) {
    return { error: "Missing slot details." };
  }

  const qtyRaw = str(formData, "qty");
  if (qtyRaw === "") {
    return { error: "Enter the number of pieces.", fieldErrors: { qty: "Required." } };
  }

  const qty = int(formData, "qty");
  const rejected = int(formData, "rejected_qty");

  const { error } = await supabase.from("production_entries").insert({
    assignment_id: assignmentId,
    entry_date: entryDate,
    slot_key: slotKey,
    label: str(formData, "label") || slotKey,
    start_time: str(formData, "start_time"),
    end_time: str(formData, "end_time"),
    qty,
    rejected_qty: rejected,
    remarks: str(formData, "remarks") || null,
    entered_by: profile.id,
  });

  if (error) {
    if (error.code === "23505") {
      return {
        error:
          "This slot has already been recorded. Entries are final — ask an administrator if a correction is needed.",
      };
    }
    return { error: error.message };
  }

  revalidateBoards();
  return { ok: true, message: `${qty} pieces recorded. This entry is now final.` };
}
