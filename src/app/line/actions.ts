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
 * Save the day's plan: the overall target plus the per-hour / per-shift
 * breakdown. Slot rows are always written so the plan stays fixed even if
 * the shift timings are edited later.
 */
export async function savePlan(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requireRole(["line_incharge", "admin"]);
  const supabase = await createClient();

  const assignmentId = str(formData, "assignment_id");
  const planDate = str(formData, "plan_date");
  if (!assignmentId || !planDate) return { error: "Missing assignment or date." };

  const keys = formData.getAll("slot_key").map(String);
  const labels = formData.getAll("slot_label").map(String);
  const starts = formData.getAll("slot_start").map(String);
  const ends = formData.getAll("slot_end").map(String);
  const targets = formData.getAll("slot_target").map((v) => {
    const n = Number(String(v));
    return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
  });

  if (keys.length === 0) {
    return { error: "This assignment has no time slots to plan against." };
  }

  const slotTotal = targets.reduce((sum, n) => sum + n, 0);
  // The headline target is the sum of the slots - they must agree.
  const dayTarget = slotTotal > 0 ? slotTotal : int(formData, "target_qty");
  const perSlot = int(formData, "per_slot_qty") || null;

  const { data: plan, error } = await supabase
    .from("daily_plans")
    .upsert(
      {
        assignment_id: assignmentId,
        plan_date: planDate,
        target_qty: dayTarget,
        per_slot_qty: perSlot,
        notes: str(formData, "notes") || null,
        created_by: profile.id,
      },
      { onConflict: "assignment_id,plan_date" },
    )
    .select("id")
    .single();

  if (error || !plan) {
    return { error: error?.message ?? "Could not save the plan." };
  }

  await supabase.from("plan_slots").delete().eq("plan_id", plan.id);

  const { error: slotError } = await supabase.from("plan_slots").insert(
    keys.map((key, i) => ({
      plan_id: plan.id,
      slot_key: key,
      label: labels[i] ?? key,
      start_time: starts[i],
      end_time: ends[i],
      target_qty: targets[i] ?? 0,
      sort_order: i,
    })),
  );

  if (slotError) return { error: slotError.message };

  revalidateBoards();
  return { ok: true, message: `Plan saved — ${dayTarget} pieces across ${keys.length} slots.` };
}

/** Record (or correct) the output for one hour or shift. */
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

  const { error } = await supabase.from("production_entries").upsert(
    {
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
    },
    { onConflict: "assignment_id,entry_date,slot_key" },
  );

  if (error) return { error: error.message };

  revalidateBoards();
  return { ok: true, message: `${qty} pieces recorded.` };
}

export async function deleteEntry(formData: FormData) {
  await requireRole(["line_incharge", "admin"]);
  const supabase = await createClient();

  await supabase
    .from("production_entries")
    .delete()
    .eq("assignment_id", str(formData, "assignment_id"))
    .eq("entry_date", str(formData, "entry_date"))
    .eq("slot_key", str(formData, "slot_key"));

  revalidateBoards();
}
