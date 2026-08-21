import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Activity, ClipboardList, LineChart } from "lucide-react";

import { LoginForm } from "@/app/login/login-form";
import { BrandLogo } from "@/components/brand-logo";
import { COMPANY_NAME, COMPANY_TAGLINE } from "@/lib/brand";
import { getProfile } from "@/lib/auth";
import { HOME_FOR_ROLE } from "@/lib/types";

export const metadata: Metadata = { title: "Sign in" };

const HIGHLIGHTS = [
  {
    icon: ClipboardList,
    title: "Plan the day",
    body: "Hourly or shift targets per line, per stage.",
  },
  {
    icon: Activity,
    title: "Capture output",
    body: "In-charges log actual pieces as each hour closes.",
  },
  {
    icon: LineChart,
    title: "See the gap",
    body: "Planned vs actual, forecast and profit/loss, live.",
  },
];

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const profile = await getProfile();
  if (profile) redirect(HOME_FOR_ROLE[profile.role]);

  const params = await searchParams;
  const notice =
    params.error === "disabled"
      ? "This account has been deactivated. Contact your administrator."
      : undefined;

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* ------------------------------------------------- brand panel */}
      <section className="relative hidden flex-col justify-between overflow-hidden bg-brand-800 p-10 text-white lg:flex xl:p-14">
        {/* Swiss-grid motif: flat geometry, no gradients, no motion. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.14]">
          <div className="absolute top-0 right-0 h-full w-px bg-white/40" />
          <div className="absolute top-0 right-1/3 h-full w-px bg-white/40" />
          <div className="absolute top-1/3 right-0 h-px w-full bg-white/40" />
          <div className="absolute right-16 bottom-16 size-56 rounded-full border border-white/40" />
          <div className="absolute right-40 bottom-40 size-24 bg-mint-200/60" />
        </div>

        <div className="relative flex items-center gap-3">
          <BrandLogo size={40} />
          <div className="leading-tight">
            <p className="font-display text-lg font-semibold">{COMPANY_NAME}</p>
            <p className="text-[11px] tracking-[0.18em] text-brand-200 uppercase">
              {COMPANY_TAGLINE}
            </p>
          </div>
        </div>

        <div className="relative max-w-md">
          <h1 className="font-display text-4xl leading-[1.1] font-semibold tracking-tight xl:text-[42px]">
            Every hour on the line, accounted for.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-brand-100">
            Stitching, checking, ironing and packing — planned against actual,
            all day, on one screen.
          </p>

          <dl className="mt-10 space-y-5">
            {HIGHLIGHTS.map(({ icon: Icon, title, body }) => (
              <div key={title} className="flex gap-3.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-brand-700 text-mint-200">
                  <Icon className="size-4.5" aria-hidden />
                </span>
                <div>
                  <dt className="text-sm font-semibold text-white">{title}</dt>
                  <dd className="text-sm text-brand-200">{body}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>

        <p className="relative text-xs text-brand-300">
          © {new Date().getFullYear()} {COMPANY_NAME}
        </p>
      </section>

      {/* -------------------------------------------------- form panel */}
      <section className="flex items-center justify-center bg-canvas px-4 py-10 sm:px-8">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <BrandLogo size={40} />
            <div className="leading-tight">
              <p className="font-display text-lg font-semibold">{COMPANY_NAME}</p>
              <p className="text-[11px] tracking-[0.18em] text-ink-muted uppercase">
                {COMPANY_TAGLINE}
              </p>
            </div>
          </div>

          <h2 className="font-display text-2xl font-semibold tracking-tight">
            Sign in
          </h2>
          <p className="mt-1.5 mb-7 text-sm text-ink-muted">
            Use the credentials issued by your administrator.
          </p>

          <LoginForm notice={notice} />

          <p className="mt-8 text-xs leading-relaxed text-ink-muted">
            Accounts are created by the administrator. If you cannot sign in,
            ask them to reset your password.
          </p>
        </div>
      </section>
    </div>
  );
}
