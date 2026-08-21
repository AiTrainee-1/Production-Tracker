"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { dayFromHourly, hourlyFromDay } from "@/lib/schedule";
import type { InputMethod, ProductionStage, UserRole } from "@/lib/types";
import {
  authEmailForUsername,
  normalizeUsername,
  validateUsername,
} from "@/lib/username";

export type ActionState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
};

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const num = (fd: FormData, key: string) => {
  const raw = str(fd, key);
  if (raw === "") return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
};

function revalidateAll() {
  revalidatePath("/admin", "layout");
  revalidatePath("/md", "layout");
  revalidatePath("/line", "layout");
}

/* ------------------------------------------------------------------ Orders */

export async function createOrder(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requireRole(["admin"]);
  const supabase = await createClient();

  const fieldErrors: Record<string, string> = {};
  const orderNumber = str(formData, "order_number");
  const orderName = str(formData, "order_name");
  const quantity = num(formData, "quantity");

  if (!orderNumber) fieldErrors.order_number = "Order number is required.";
  if (!orderName) fieldErrors.order_name = "Order name is required.";
  if (!quantity || quantity <= 0) fieldErrors.quantity = "Enter a quantity above zero.";

  if (Object.keys(fieldErrors).length) {
    return { error: "Check the highlighted fields.", fieldErrors };
  }

  let imageUrl: string | null = null;
  const image = formData.get("image");

  if (image instanceof File && image.size > 0) {
    if (image.size > MAX_IMAGE_BYTES) {
      return {
        error: "Image is too large.",
        fieldErrors: { image: "Maximum size is 5 MB." },
      };
    }
    if (!image.type.startsWith("image/")) {
      return {
        error: "That file is not an image.",
        fieldErrors: { image: "Upload a PNG, JPG or WEBP file." },
      };
    }

    const ext = image.name.split(".").pop()?.toLowerCase() || "png";
    const path = `${orderNumber.replace(/[^a-zA-Z0-9-_]/g, "_")}-${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("order-images")
      .upload(path, image, { contentType: image.type, upsert: true });

    if (uploadError) {
      return { error: `Image upload failed: ${uploadError.message}` };
    }

    imageUrl = supabase.storage.from("order-images").getPublicUrl(path).data.publicUrl;
  }

  const { data, error } = await supabase
    .from("orders")
    .insert({
      order_number: orderNumber,
      order_name: orderName,
      color: str(formData, "color") || null,
      style: str(formData, "style") || null,
      quantity,
      rate_per_piece: num(formData, "rate_per_piece"),
      delivery_date: str(formData, "delivery_date") || null,
      notes: str(formData, "notes") || null,
      image_url: imageUrl,
      created_by: profile.id,
    })
    .select("id")
    .single();

  if (error) {
    // The same order number may repeat for a different colour, but not the
    // same number and colour together.
    if (error.code === "23505") {
      return {
        error: "This order already exists for this colour.",
        fieldErrors: {
          color: "Already used for this order number. Pick a different colour.",
        },
      };
    }
    return { error: `Could not save the order: ${error.message}` };
  }

  revalidateAll();
  redirect(`/admin/orders/${data.id}`);
}

/** Order details are fixed after creation; only the status can be changed. */
export async function updateOrderStatus(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(["admin"]);
  const supabase = await createClient();

  const status = str(formData, "status");
  if (!["planned", "in_progress", "completed", "on_hold"].includes(status)) {
    return { error: "Choose a valid status." };
  }

  const { error } = await supabase
    .from("orders")
    .update({ status })
    .eq("id", str(formData, "id"));

  if (error) return { error: error.message };

  revalidateAll();
  return { ok: true, message: "Status updated." };
}

export async function deleteOrder(formData: FormData) {
  await requireRole(["admin"]);
  const supabase = await createClient();
  await supabase.from("orders").delete().eq("id", str(formData, "id"));
  revalidateAll();
  redirect("/admin/orders");
}


/**
 * Day and hour targets describe the same number from two angles, so keep them
 * consistent: whichever the admin filled in derives the other. The hour target
 * wins when both are given, because that is what each entry slot is measured
 * against.
 */
function resolveTargets(formData: FormData) {
  const daily = num(formData, "daily_target");
  const hourly = num(formData, "hourly_target");

  if (hourly && hourly > 0) {
    return { hourly_target: Math.round(hourly), daily_target: dayFromHourly(hourly) };
  }
  if (daily && daily > 0) {
    return { daily_target: Math.round(daily), hourly_target: hourlyFromDay(daily) };
  }
  return { daily_target: null, hourly_target: null };
}

/* ------------------------------------------------------------- Assignments */

export async function createAssignment(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(["admin"]);
  const supabase = await createClient();

  const orderId = str(formData, "order_id");
  const lineId = str(formData, "line_id");
  const method = (str(formData, "method") || "hourly") as InputMethod;
  const shiftTemplateId = str(formData, "shift_template_id");

  if (!lineId) {
    return { error: "Choose a production line.", fieldErrors: { line_id: "Required." } };
  }
  if (method === "shift" && !shiftTemplateId) {
    return {
      error: "Shift-based input needs a shift timing set.",
      fieldErrors: { shift_template_id: "Choose or create a shift set." },
    };
  }

  const { error } = await supabase.from("order_assignments").insert({
    order_id: orderId,
    line_id: lineId,
    stage: (str(formData, "stage") || "production") as ProductionStage,
    method,
    shift_template_id: method === "shift" ? shiftTemplateId : null,
    target_quantity: num(formData, "target_quantity"),
    ...resolveTargets(formData),
  });

  if (error) {
    return {
      error:
        error.code === "23505"
          ? "That line is already assigned to this order for this stage."
          : error.message,
    };
  }

  // An assignment only means something if somebody is running the line.
  const inchargeId = str(formData, "incharge_id");
  if (inchargeId) {
    await supabase
      .from("line_incharges")
      .upsert({ line_id: lineId, profile_id: inchargeId }, { onConflict: "line_id,profile_id" });
  }

  revalidateAll();
  return { ok: true, message: "Line assigned." };
}

export async function updateAssignment(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(["admin"]);
  const supabase = await createClient();

  const method = (str(formData, "method") || "hourly") as InputMethod;
  const shiftTemplateId = str(formData, "shift_template_id");

  if (method === "shift" && !shiftTemplateId) {
    return { error: "Shift-based input needs a shift timing set." };
  }

  const { error } = await supabase
    .from("order_assignments")
    .update({
      method,
      shift_template_id: method === "shift" ? shiftTemplateId : null,
      target_quantity: num(formData, "target_quantity"),
      is_active: formData.get("is_active") === "on",
      ...resolveTargets(formData),
    })
    .eq("id", str(formData, "id"));

  if (error) return { error: error.message };

  revalidateAll();
  return { ok: true, message: "Assignment updated." };
}

export async function deleteAssignment(formData: FormData) {
  await requireRole(["admin"]);
  const supabase = await createClient();
  await supabase.from("order_assignments").delete().eq("id", str(formData, "id"));
  revalidateAll();
}

/* ------------------------------------------------------------------- Lines */

export async function saveLine(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(["admin"]);
  const supabase = await createClient();

  const id = str(formData, "id");
  const payload = {
    code: str(formData, "code").toUpperCase(),
    name: str(formData, "name"),
    category: (str(formData, "category") || "production") as ProductionStage,
    description: str(formData, "description") || null,
    capacity: num(formData, "capacity"),
    hourly_cost: num(formData, "hourly_cost"),
    is_active: formData.get("is_active") === "on",
  };

  if (!payload.code || !payload.name) {
    return { error: "Line code and name are both required." };
  }

  const { error } = id
    ? await supabase.from("production_lines").update(payload).eq("id", id)
    : await supabase.from("production_lines").insert(payload);

  if (error) {
    return {
      error: error.code === "23505" ? "That line code is already in use." : error.message,
    };
  }

  revalidateAll();
  return { ok: true, message: id ? "Line updated." : "Line created." };
}

export async function deleteLine(formData: FormData) {
  await requireRole(["admin"]);
  const supabase = await createClient();
  await supabase.from("production_lines").delete().eq("id", str(formData, "id"));
  revalidateAll();
}

export async function assignIncharge(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(["admin"]);
  const supabase = await createClient();

  const lineId = str(formData, "line_id");
  const profileId = str(formData, "profile_id");

  if (!lineId || !profileId) return { error: "Choose a line and an in-charge." };

  const { error } = await supabase
    .from("line_incharges")
    .upsert({ line_id: lineId, profile_id: profileId }, { onConflict: "line_id,profile_id" });

  if (error) return { error: error.message };

  revalidateAll();
  return { ok: true, message: "In-charge assigned to the line." };
}

export async function removeIncharge(formData: FormData) {
  await requireRole(["admin"]);
  const supabase = await createClient();
  await supabase
    .from("line_incharges")
    .delete()
    .eq("line_id", str(formData, "line_id"))
    .eq("profile_id", str(formData, "profile_id"));
  revalidateAll();
}

/* ------------------------------------------------------------------- Users */

export async function createUser(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(["admin"]);

  const username = normalizeUsername(str(formData, "username"));
  const password = String(formData.get("password") ?? "");
  const fullName = str(formData, "full_name");
  const role = (str(formData, "role") || "line_incharge") as UserRole;

  const fieldErrors: Record<string, string> = {};
  const usernameError = validateUsername(username);
  if (usernameError) fieldErrors.username = usernameError;
  if (password.length < 8) fieldErrors.password = "Use at least 8 characters.";
  if (!fullName) fieldErrors.full_name = "Full name is required.";
  if (Object.keys(fieldErrors).length) {
    return { error: "Check the highlighted fields.", fieldErrors };
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Service role key missing." };
  }

  const { data: taken } = await admin
    .from("profiles")
    .select("id")
    .eq("username", username)
    .maybeSingle();

  if (taken) {
    return {
      error: "That username is already taken.",
      fieldErrors: { username: "Already in use." },
    };
  }

  const { data, error } = await admin.auth.admin.createUser({
    email: authEmailForUsername(username),
    password,
    email_confirm: true,
    user_metadata: {
      username,
      full_name: fullName,
      role,
      phone: str(formData, "phone") || null,
    },
  });

  if (error || !data.user) {
    return { error: error?.message ?? "Could not create the user." };
  }

  // The auth trigger creates the profile; make sure the details match exactly.
  await admin
    .from("profiles")
    .update({
      username,
      full_name: fullName,
      role,
      phone: str(formData, "phone") || null,
    })
    .eq("id", data.user.id);

  const lineId = str(formData, "line_id");
  if (role === "line_incharge" && lineId) {
    await admin
      .from("line_incharges")
      .upsert({ line_id: lineId, profile_id: data.user.id }, { onConflict: "line_id,profile_id" });
  }

  revalidateAll();
  return {
    ok: true,
    message: `${fullName} can now sign in with the username "${username}".`,
  };
}

export async function updateUser(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const me = await requireRole(["admin"]);
  const supabase = await createClient();
  const id = str(formData, "id");

  if (id === me.id && str(formData, "role") !== "admin") {
    return { error: "You cannot remove your own admin role." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: str(formData, "full_name"),
      phone: str(formData, "phone") || null,
      role: str(formData, "role") as UserRole,
      is_active: formData.get("is_active") === "on",
    })
    .eq("id", id);

  if (error) return { error: error.message };

  revalidateAll();
  return { ok: true, message: "User updated." };
}

export async function resetPassword(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(["admin"]);

  const password = String(formData.get("password") ?? "");
  if (password.length < 8) {
    return { error: "Use at least 8 characters.", fieldErrors: { password: "Too short." } };
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Service role key missing." };
  }

  const { error } = await admin.auth.admin.updateUserById(str(formData, "id"), { password });
  if (error) return { error: error.message };

  return { ok: true, message: "Password reset." };
}

export async function deleteUser(formData: FormData) {
  const me = await requireRole(["admin"]);
  const id = str(formData, "id");
  if (id === me.id) return;

  const admin = createAdminClient();
  await admin.auth.admin.deleteUser(id);
  revalidateAll();
}

/* ----------------------------------------------------------- Shift timings */

export async function saveShiftTemplate(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(["admin", "line_incharge"]);
  const supabase = await createClient();

  const id = str(formData, "id");
  const name = str(formData, "name");
  if (!name) return { error: "Give this shift set a name." };

  const labels = formData.getAll("slot_label").map((v) => String(v).trim());
  const starts = formData.getAll("slot_start").map((v) => String(v).trim());
  const ends = formData.getAll("slot_end").map((v) => String(v).trim());

  const slots = labels
    .map((label, i) => ({ label, start: starts[i], end: ends[i], sort_order: i }))
    .filter((s) => s.start && s.end);

  if (slots.length === 0) {
    return { error: "Add at least one shift with a start and end time." };
  }

  const invalid = slots.find((s) => s.start >= s.end);
  if (invalid) {
    return { error: `"${invalid.label || "Shift"}" ends before it starts.` };
  }

  let templateId = id;

  if (templateId) {
    const { error } = await supabase
      .from("shift_templates")
      .update({ name, description: str(formData, "description") || null })
      .eq("id", templateId);
    if (error) return { error: error.message };
    await supabase.from("shift_slots").delete().eq("template_id", templateId);
  } else {
    const { data, error } = await supabase
      .from("shift_templates")
      .insert({ name, description: str(formData, "description") || null })
      .select("id")
      .single();
    if (error || !data) return { error: error?.message ?? "Could not create the shift set." };
    templateId = data.id;
  }

  const { error: slotError } = await supabase.from("shift_slots").insert(
    slots.map((s, i) => ({
      template_id: templateId,
      label: s.label || `Shift ${i + 1}`,
      start_time: s.start,
      end_time: s.end,
      sort_order: i,
    })),
  );

  if (slotError) return { error: slotError.message };

  revalidateAll();
  return { ok: true, message: id ? "Shift timings updated." : "Shift set created." };
}

export async function deleteShiftTemplate(formData: FormData) {
  await requireRole(["admin"]);
  const supabase = await createClient();
  await supabase.from("shift_templates").delete().eq("id", str(formData, "id"));
  revalidateAll();
}
