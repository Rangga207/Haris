import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, ClipboardList, PlusCircle } from "lucide-react";
import { getSession } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";
import { STRINGS } from "@/lib/constants/strings";
import { Card } from "@/components/ui/card";

export default async function RequestSuccessPage({
  searchParams,
}: {
  searchParams: { ticket?: string };
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const ticketNo = searchParams.ticket || "CF-TICKET";

  return (
    <AppShell user={session} pageTitle={STRINGS.requestForm.successTitle}>
      <div className="py-8 flex flex-col items-center justify-center">
        <Card className="max-w-lg w-full text-center p-6 sm:p-8 space-y-6 shadow-editorial-lg">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-semantic-green-light border border-semantic-green-border text-semantic-green mx-auto">
            <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-semibold text-ink">
              {STRINGS.requestForm.successTitle}
            </h1>
            <p className="text-sm text-muted leading-relaxed">
              {STRINGS.requestForm.successSubtitle}
            </p>
          </div>

          <div className="p-5 rounded-md bg-espresso text-paper border border-espresso-light">
            <span className="text-[10px] font-semibold text-stone uppercase tracking-[0.16em] block mb-1.5">
              {STRINGS.requestForm.ticketNoLabel}
            </span>
            <span className="text-2xl sm:text-3xl font-mono font-bold text-paper tracking-tight tabular-nums">
              {ticketNo}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              href="/requests"
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-burgundy hover:bg-burgundy-hover text-paper text-xs font-semibold shadow-sm transition-colors min-h-[42px]"
            >
              <ClipboardList className="w-4 h-4" aria-hidden="true" />
              <span>{STRINGS.requestForm.trackButton}</span>
            </Link>

            <Link
              href="/requests/new"
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-parchment hover:bg-ivory text-ink border border-borderline text-xs font-semibold transition-colors min-h-[42px]"
            >
              <PlusCircle className="w-4 h-4" aria-hidden="true" />
              <span>{STRINGS.requestForm.newAnotherButton}</span>
            </Link>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
