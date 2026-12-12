"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  ChevronRight,
  Compass,
  GraduationCap,
  Home,
  Languages,
  Layers,
  MessageSquareText,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { useAcademy } from "@/context/AcademyContext";
import { playSound } from "@/lib/sounds";
import { getTodayKey } from "@/lib/storage";
import type { StudyMode } from "@/types/academy";

interface NavItem {
  href: string;
  labelHi: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    labelHi: "मुख्य पेज",
    icon: Home,
  },
  {
    href: "/foundation",
    labelHi: "ध्वनि और आधार",
    badge: "S1",
    icon: Sparkles,
  },
  {
    href: "/essentials",
    labelHi: "ज़रूरी शब्द",
    badge: "S2",
    icon: Compass,
  },
  {
    href: "/grammar",
    labelHi: "व्याकरण मार्ग",
    badge: "S3",
    icon: GraduationCap,
  },
  {
    href: "/vocabulary",
    labelHi: "शब्दावली",
    badge: "S4",
    icon: BookOpen,
  },
  {
    href: "/word-forms",
    labelHi: "शब्द रूप",
    badge: "S5",
    icon: Layers,
  },
  {
    href: "/sentences",
    labelHi: "वाक्य और संवाद",
    badge: "S6",
    icon: MessageSquareText,
  },
  {
    href: "/practice",
    labelHi: "अभ्यास खेल",
    icon: Zap,
  },
  {
    href: "/flashcards",
    labelHi: "दोहराव और नोट्स",
    icon: Languages,
  },
];

const CHAPTER_DRAWER_ITEMS = NAV_ITEMS.filter((item) => item.badge);

const CHAPTER_ROUTES = new Set([
  "/foundation",
  "/essentials",
  "/grammar",
  "/word-forms",
  "/sentences",
]);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [chaptersOpen, setChaptersOpen] = useState(false);

  const { state, hydrated, setStudyMode, toggleSound } = useAcademy();

  const todayKey = getTodayKey();
  const todayStats = state.activityByDate[todayKey];
  const todayGoalProgress =
    (todayStats?.wordsLearned ?? 0) + (todayStats?.exercisesDone ?? 0);
  const dailyGoalReached = hydrated && todayGoalProgress >= state.dailyTarget;

  const handleStudyMode = (mode: StudyMode) => {
    playSound("tap", state.soundEnabled);
    setStudyMode(mode);
  };

  const handleToggleSound = () => {
    const nextEnabled = !state.soundEnabled;
    toggleSound();
    if (nextEnabled) {
      playSound("success", true);
    }
  };

  const isActiveRoute = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const isChapterRouteActive = Array.from(CHAPTER_ROUTES).some((route) =>
    isActiveRoute(route)
  );

  return (
    <div className="min-h-screen flex bg-[#FAF9FC] text-[#1a1625]">
      {/* Slim Desktop Left Rail */}
      <aside className="hidden lg:flex lg:w-56 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#e7dff2] z-30">
        <div className="h-12 px-4 border-b border-[#e7dff2] flex items-center">
          <Link
            href="/"
            onClick={() => playSound("tap", state.soundEnabled)}
            className="flex items-center gap-2.5 group"
          >
            <span className="h-7 w-7 rounded-lg bg-[#4C1D95] text-white flex items-center justify-center font-devanagari text-xs font-bold shrink-0">
              अ
            </span>
            <span className="font-devanagari text-[15px] font-bold tracking-tight text-[#1a1625] group-hover:text-[#6D28D9] transition-colors">
              भाषासेतु
            </span>
          </Link>
        </div>

        <nav
          aria-label="मुख्य नेविगेशन"
          className="flex-1 overflow-y-auto py-2.5 space-y-0.5"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActiveRoute(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => playSound("tap", state.soundEnabled)}
                className={`flex items-center justify-between gap-2 px-4 py-2 text-[13.5px] border-l-2 transition-colors ${
                  active
                    ? "bg-[#f4effa] text-purple-900 font-semibold border-purple-700"
                    : "border-transparent text-[#6b647a] hover:bg-[#F6F2FB] hover:text-[#1a1625]"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? "text-[#6D28D9]" : "text-[#6b647a]"
                    }`}
                  />
                  <span className="font-devanagari truncate">
                    {item.labelHi}
                  </span>
                </span>
                {item.badge && (
                  <span
                    className={`text-[11px] font-mono ${
                      active
                        ? "text-[#6D28D9] font-semibold"
                        : "text-[#6b647a]"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Subtle CEFR summary at bottom */}
        <div className="px-4 py-3 border-t border-[#e7dff2] bg-[#FAF9FC]/70">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-semibold text-[#4C1D95]">
              EN {hydrated ? state.enCefrEstimate : "A1"} · DE{" "}
              {hydrated ? state.deCefrEstimate : "A1"}
            </span>
            <span className="font-devanagari text-[#6b647a] truncate max-w-[78px]">
              {hydrated ? state.learnerName : "विशाल"}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-56">
        {/* Clean Sticky Top Bar: Brand + Study Language Toggle + Daily Goal + Sound */}
        <header className="sticky top-0 z-20 h-12 bg-[#FAF9FC]/95 backdrop-blur-md border-b border-[#e7dff2]">
          <div className="h-full max-w-5xl mx-auto px-2 sm:px-5 flex items-center justify-between gap-1.5 sm:gap-2">
            {/* Left: Mobile Brand + Study Language Toggle */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
              <Link
                href="/"
                onClick={() => playSound("tap", state.soundEnabled)}
                className="lg:hidden flex items-center gap-1.5 shrink-0"
                aria-label="भाषासेतु मुख्य पेज"
              >
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#4C1D95] text-white font-devanagari text-xs font-bold shrink-0">
                  अ
                </span>
                <span className="font-devanagari text-[13px] sm:text-[14px] font-bold tracking-tight text-[#1a1625] whitespace-nowrap">
                  भाषासेतु
                </span>
              </Link>

              <div
                role="group"
                aria-label="सीखने की भाषा चुनें"
                className="inline-flex items-center rounded-lg bg-[#F6F2FB] border border-[#e7dff2] p-0.5 shrink-0"
              >
                {(
                  [
                    { id: "both", label: "दोनों" },
                    { id: "en", label: "English" },
                    { id: "de", label: "Deutsch" },
                  ] as const
                ).map((opt) => {
                  const active = state.studyMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleStudyMode(opt.id)}
                      className={`px-1.5 sm:px-2.5 py-0.5 rounded-md text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? "bg-[#6D28D9] text-white"
                          : "text-[#6b647a] hover:text-[#1a1625]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Daily Goal Pill + Sound Toggle */}
            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              <div
                title={`आज का लक्ष्य: ${
                  hydrated ? todayGoalProgress : 0
                }/${state.dailyTarget}`}
                className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg bg-white border border-[#e7dff2] px-1.5 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold text-[#1a1625] whitespace-nowrap"
              >
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${
                    dailyGoalReached ? "bg-emerald-600" : "bg-emerald-500"
                  }`}
                />
                <span className="font-mono">
                  {hydrated ? todayGoalProgress : 0}/{state.dailyTarget}
                </span>
              </div>

              <button
                type="button"
                onClick={handleToggleSound}
                aria-label={
                  state.soundEnabled ? "आवाज़ बंद करें" : "आवाज़ चालू करें"
                }
                title={
                  state.soundEnabled ? "ध्वनि प्रभाव: चालू" : "ध्वनि प्रभाव: बंद"
                }
                className={`inline-flex items-center justify-center h-7 w-7 sm:h-8 sm:w-8 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                  state.soundEnabled
                    ? "bg-white border-[#e7dff2] text-[#6D28D9] hover:bg-[#F6F2FB]"
                    : "bg-[#F6F2FB] border-[#e7dff2] text-[#6b647a] hover:text-[#1a1625]"
                }`}
              >
                {state.soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 w-full max-w-5xl mx-auto px-3 sm:px-5 py-3.5 sm:py-5 pb-20 lg:pb-6">
          {children}
        </main>
      </div>

      {/* Mobile Compact Chapters Bottom Sheet (S1–S6) */}
      {chaptersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end">
          <div
            className="fixed inset-0 bg-[#1a1625]/35 backdrop-blur-[1px]"
            onClick={() => setChaptersOpen(false)}
          />
          <div className="relative z-10 bg-white border-t border-[#e7dff2] rounded-t-2xl shadow-xl max-h-[82vh] flex flex-col">
            <div className="px-4 py-3 border-b border-[#e7dff2] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-devanagari text-[15px] font-bold text-[#1a1625]">
                  अध्याय चुनें
                </span>
                <span className="text-[11px] font-mono font-semibold text-[#6D28D9] bg-[#F6F2FB] border border-[#e7dff2] px-1.5 py-0.5 rounded-md">
                  S1–S6
                </span>
              </div>
              <button
                type="button"
                onClick={() => setChaptersOpen(false)}
                aria-label="अध्याय मेनू बंद करें"
                className="h-7 w-7 rounded-lg border border-[#e7dff2] flex items-center justify-center text-[#6b647a] hover:text-[#1a1625] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav
              aria-label="अध्याय S1 से S6"
              className="overflow-y-auto divide-y divide-[#e7dff2] pb-4"
            >
              {CHAPTER_DRAWER_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActiveRoute(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => {
                      playSound("tap", state.soundEnabled);
                      setChaptersOpen(false);
                    }}
                    className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
                      active
                        ? "bg-[#f4effa] text-purple-900"
                        : "hover:bg-[#FAF7FD] text-[#1a1625]"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="h-7 w-7 rounded-md bg-[#F6F2FB] border border-[#e7dff2] text-[11px] font-mono font-bold text-[#4C1D95] flex items-center justify-center shrink-0">
                        {item.badge}
                      </span>
                      <div className="min-w-0 flex items-center gap-2">
                        <Icon className="h-4 w-4 text-[#6D28D9] shrink-0" />
                        <span className="font-devanagari text-[14px] font-semibold truncate">
                          {item.labelHi}
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#6b647a] shrink-0" />
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Mobile Fixed Sleek Bottom Navigation (h-14) */}
      <nav
        aria-label="मोबाइल नेविगेशन"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white/95 backdrop-blur-md border-t border-[#e7dff2]"
      >
        <div className="grid grid-cols-5 h-full max-w-lg mx-auto">
          <Link
            href="/"
            onClick={() => playSound("tap", state.soundEnabled)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              isActiveRoute("/")
                ? "text-[#6D28D9] bg-[#F6F2FB]/70"
                : "text-[#6b647a] hover:text-[#1a1625]"
            }`}
          >
            <Home className="h-4 w-4" />
            <span className="font-devanagari">मुख्य पेज</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              playSound("tap", state.soundEnabled);
              setChaptersOpen(true);
            }}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
              isChapterRouteActive || chaptersOpen
                ? "text-[#6D28D9] bg-[#F6F2FB]/70"
                : "text-[#6b647a] hover:text-[#1a1625]"
            }`}
          >
            <GraduationCap className="h-4 w-4" />
            <span className="font-devanagari">अध्याय</span>
          </button>

          <Link
            href="/vocabulary"
            onClick={() => playSound("tap", state.soundEnabled)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              isActiveRoute("/vocabulary")
                ? "text-[#6D28D9] bg-[#F6F2FB]/70"
                : "text-[#6b647a] hover:text-[#1a1625]"
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span className="font-devanagari">शब्दकोश</span>
          </Link>

          <Link
            href="/practice"
            onClick={() => playSound("tap", state.soundEnabled)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              isActiveRoute("/practice")
                ? "text-[#6D28D9] bg-[#F6F2FB]/70"
                : "text-[#6b647a] hover:text-[#1a1625]"
            }`}
          >
            <Zap className="h-4 w-4" />
            <span className="font-devanagari">खेल</span>
          </Link>

          <Link
            href="/flashcards"
            onClick={() => playSound("tap", state.soundEnabled)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              isActiveRoute("/flashcards")
                ? "text-[#6D28D9] bg-[#F6F2FB]/70"
                : "text-[#6b647a] hover:text-[#1a1625]"
            }`}
          >
            <Languages className="h-4 w-4" />
            <span className="font-devanagari">दोहराव</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
