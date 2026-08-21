export type UserRole = "admin" | "md" | "line_incharge";
export type ProductionStage = "production" | "checking" | "ironing" | "packing";
export type InputMethod = "hourly" | "shift";
export type OrderStatus = "planned" | "in_progress" | "completed" | "on_hold";

export const STAGES: ProductionStage[] = [
  "production",
  "checking",
  "ironing",
  "packing",
];

export const STAGE_LABEL: Record<ProductionStage, string> = {
  production: "Production",
  checking: "Checking",
  ironing: "Ironing",
  packing: "Packing",
};

export const ROLE_LABEL: Record<UserRole, string> = {
  admin: "Admin",
  md: "Managing Director",
  line_incharge: "Line In-charge",
};

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  planned: "Planned",
  in_progress: "In Progress",
  completed: "Completed",
  on_hold: "On Hold",
};

export const HOME_FOR_ROLE: Record<UserRole, string> = {
  admin: "/admin",
  md: "/md",
  line_incharge: "/line",
};

export type Profile = {
  id: string;
  full_name: string;
  /** Login identifier. Users never sign in with an email address. */
  username: string;
  /** Synthetic address Supabase Auth uses internally; not a real inbox. */
  email: string;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type ProductionLine = {
  id: string;
  code: string;
  name: string;
  /** Which stage this line is filed under. */
  category: ProductionStage;
  description: string | null;
  capacity: number | null;
  hourly_cost: number | null;
  is_active: boolean;
  created_at: string;
};

export type LineIncharge = {
  line_id: string;
  profile_id: string;
  created_at: string;
};

export type ShiftTemplate = {
  id: string;
  name: string;
  description: string | null;
  is_default: boolean;
  created_at: string;
};

export type ShiftSlot = {
  id: string;
  template_id: string;
  label: string;
  start_time: string;
  end_time: string;
  sort_order: number;
};

export type Order = {
  id: string;
  order_number: string;
  order_name: string;
  color: string | null;
  style: string | null;
  image_url: string | null;
  quantity: number;
  rate_per_piece: number | null;
  delivery_date: string | null;
  status: OrderStatus;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type OrderAssignment = {
  id: string;
  order_id: string;
  line_id: string;
  stage: ProductionStage;
  method: InputMethod;
  shift_template_id: string | null;
  work_start: string;
  work_end: string;
  target_quantity: number | null;
  /** Admin-set pieces for a full day on this line. */
  daily_target: number | null;
  /** Admin-set pieces per scheduled production hour. */
  hourly_target: number | null;
  is_active: boolean;
  created_at: string;
};

export type DailyPlan = {
  id: string;
  assignment_id: string;
  plan_date: string;
  target_qty: number;
  per_slot_qty: number | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type PlanSlot = {
  id: string;
  plan_id: string;
  slot_key: string;
  label: string;
  start_time: string;
  end_time: string;
  target_qty: number;
  sort_order: number;
};

export type ProductionEntry = {
  id: string;
  assignment_id: string;
  entry_date: string;
  slot_key: string;
  label: string;
  start_time: string;
  end_time: string;
  qty: number;
  rejected_qty: number;
  remarks: string | null;
  entered_by: string | null;
  created_at: string;
  updated_at: string;
};

/** An assignment joined with the order + line it belongs to. */
export type AssignmentDetail = OrderAssignment & {
  order: Order;
  line: ProductionLine;
};
