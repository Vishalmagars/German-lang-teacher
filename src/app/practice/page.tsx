import type { Metadata } from "next";
import { Suspense } from "react";
import PracticeClient from "@/components/PracticeClient";

export const metadata: Metadata = {
  title: "Practice Engine: 20-Question Adaptive Tests | BhashaBridge",
  description:
    "Test your Hindi, English, and German skills with 7 interactive question types, keyboard shortcuts, and automatic mistake tracking.",
};

function PracticeLoadingFallback() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <div className="animate-pulse space-y-4 rounded-3xl border border-amber-200/70 bg-white/80 p-8 shadow-sm">
        <div className="h-6 w-48 rounded-full bg-amber-100" />
        <div className="h-10 w-3/4 rounded-2xl bg-slate-100" />
        <div className="grid gap-3 pt-4 sm:grid-cols-2">
          <div className="h-14 rounded-2xl bg-slate-100" />
          <div className="h-14 rounded-2xl bg-slate-100" />
          <div className="h-14 rounded-2xl bg-slate-100" />
          <div className="h-14 rounded-2xl bg-slate-100" />
        </div>
      </div>
    </div>
  );
}

export default function PracticePage() {
  return (
    <Suspense fallback={<PracticeLoadingFallback />}>
      <PracticeClient />
    </Suspense>
  );
}
