import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { OrderForm } from "@/app/admin/orders/new/order-form";
import { PageHead } from "@/components/ui/surface";

export const metadata: Metadata = { title: "New order" };

export default function NewOrderPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link
        href="/admin/orders"
        className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-ink-muted transition-colors hover:text-brand-600"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to orders
      </Link>

      <PageHead
        title="Create order"
        description="Once saved you can assign production lines and choose hourly or shift input."
      />

      <OrderForm />
    </div>
  );
}
