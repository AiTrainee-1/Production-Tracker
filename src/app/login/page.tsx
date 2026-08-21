import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Activity, ClipboardList, LineChart, ShieldCheck } from "lucide-react";

import { LoginForm } from "@/app/login/login-form";
import { BrandLogo } from "@/components/brand-logo";
import { APP_NAME, COMPANY_NAME } from "@/lib/brand";
import { getProfile } from "@/lib/auth";
import { HOME_FOR_ROLE } from "@/lib/types";

export const metadata: Metadata = { title: "Sign in" };

const HIGHLIGHTS = [
  {
    icon: ClipboardList,
    title: "Plan the day",
    body: "Hourly or shift targets, per line, per stage.",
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
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      {/* ================================================== brand panel */}
      <section className="relative hidden flex-col justify-between overflow-hidden bg-brand-900 p-12 text-white lg:flex xl:p-16">
        {/* Depth without banding: one wide wash behind the mark, one cool
            pool in the far corner, then a Swiss grid over the top. */}
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div
            className="absolute -top-40 -left-32 size-[680px] rounded-full opacity-[0.5]"
            style={{
              background:
                "radial-gradient(circle, rgba(79,179,246,0.30) 0%, rgba(79,179,246,0.08) 42%, transparent 70%)",
            }}
          />
          <div
            className="absolute -right-48 -bottom-56 size-[620px] rounded-full opacity-70"
            style={{
              background:
                "radial-gradient(circle, rgba(138,190,185,0.20) 0%, transparent 68%)",
            }}
          />
          <div className="absolute inset-0 opacity-[0.07]">
            <div className="absolute inset-y-0 left-1/4 w-px bg-white" />
            <div className="absolute inset-y-0 left-2/3 w-px bg-white" />
            <div className="absolute inset-x-0 top-1/3 h-px bg-white" />
            <div className="absolute inset-x-0 bottom-24 h-px bg-white" />
          </div>
        </div>

        <p className="relative text-[11px] font-medium tracking-[0.28em] text-brand-300 uppercase">
          {APP_NAME}
        </p>

        <div className="relative max-w-lg">
          {/* No plate — the mark is transparent and sits on the field itself,
              lifted by a soft halo in its own blue. */}
          <div className="relative mb-10 w-fit">
            <div
              aria-hidden
              className="absolute -inset-8 rounded-full blur-2xl"
              style={{
                background:
                  "radial-gradient(circle, rgba(79,179,246,0.34) 0%, transparent 68%)",
              }}
            />
            <BrandLogo size={148} priority className="relative" />
          </div>

          <h1 className="font-display text-[40px] leading-[1.06] font-semibold tracking-tight text-white xl:text-[46px]">
            Every hour on the line, accounted for.
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-brand-100">
            Stitching, checking, ironing and packing — planned against actual,
            all day, on one screen.
          </p>

          <dl className="mt-11 space-y-5 border-l border-white/12 pl-6">
            {HIGHLIGHTS.map(({ icon: Icon, title, body }) => (
              <div key={title} className="relative">
                <span
                  aria-hidden
                  className="absolute top-1.5 -left-[27px] flex size-3.5 items-center justify-center rounded-full bg-brand-900"
                >
                  <span className="size-1.5 rounded-full bg-[#4FB3F6]" />
                </span>
                <dt className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Icon className="size-4 text-[#4FB3F6]" aria-hidden />
                  {title}
                </dt>
                <dd className="mt-0.5 text-sm text-brand-200">{body}</dd>
              </div>
            ))}
          </dl>
        </div>

        <p className="relative text-xs text-brand-400">
          © {new Date().getFullYear()} {COMPANY_NAME}
        </p>
      </section>

      {/* =================================================== form panel */}
      <section className="relative flex items-center justify-center overflow-hidden bg-canvas px-4 py-12 sm:px-8">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-32 -right-24 size-[420px] rounded-full opacity-60 lg:hidden"
          style={{
            background:
              "radial-gradient(circle, rgba(183,229,205,0.55) 0%, transparent 70%)",
          }}
        />

        <div className="relative w-full max-w-[420px]">
          {/* Phones never see the brand panel, so the mark leads here. */}
          <div className="mb-7 flex flex-col items-center text-center lg:hidden">
            <BrandLogo size={112} priority />
            <p className="mt-2 font-display text-xl font-semibold text-ink">
              {COMPANY_NAME}
            </p>
            <p className="text-[11px] font-medium tracking-[0.22em] text-ink-muted uppercase">
              {APP_NAME}
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_16px_40px_-24px_rgba(19,34,41,0.35)]">
            {/* The loader's gradient, reused as a hairline — one system. */}
            <div
              aria-hidden
              className="h-[3px] w-full"
              style={{
                background:
                  "linear-gradient(90deg,#2a4b5b 0%,#4FB3F6 42%,#8abeb9 72%,#b7e5cd 100%)",
              }}
            />

            <div className="p-7 sm:p-9">
              <h2 className="font-display text-[26px] font-semibold tracking-tight text-ink">
                Sign in
              </h2>
              <p className="mt-1.5 mb-7 text-sm text-ink-muted">
                Use the username and password issued by your administrator.
              </p>

              <LoginForm notice={notice} />
            </div>

            <div className="flex items-start gap-2.5 border-t border-line bg-surface-muted px-7 py-4 sm:px-9">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-sage-500" aria-hidden />
              <p className="text-xs leading-relaxed text-ink-muted">
                Accounts are created by the administrator. If you cannot sign
                in, ask them to reset your password.
              </p>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-ink-muted lg:hidden">
            © {new Date().getFullYear()} {COMPANY_NAME}
          </p>
        </div>
      </section>
    </div>
  );
}
