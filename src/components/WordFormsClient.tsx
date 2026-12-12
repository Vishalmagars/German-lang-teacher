"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  HelpCircle,
  Table,
} from "lucide-react";
import { useAcademy } from "@/context/AcademyContext";
import { playSound } from "@/lib/sounds";
import { S5_MODULES } from "@/data/s5-wordforms";
import type { S5Module, WordFormRow } from "@/types/academy";
import {
  CefrPill,
  PronunciationChip,
  SectionHeader,
} from "@/components/StudyHelpers";

export default function WordFormsClient() {
  const { state, recordChapterResult, recordStudyMinutes } = useAcademy();
  const [selectedModuleId, setSelectedModuleId] = useState<string>(
    S5_MODULES[0]?.id ?? "s5-mod1"
  );
  const [rowIndex, setRowIndex] = useState<number>(0);
  const [stepMode, setStepMode] = useState<"learn" | "recall">("learn");
  const [showAllRows, setShowAllRows] = useState<boolean>(false);
  const [revealedCells, setRevealedCells] = useState<Record<string, boolean>>(
    {}
  );
  const [showHindiInAdvanced, setShowHindiInAdvanced] = useState(false);

  const activeModule: S5Module | undefined = useMemo(
    () => S5_MODULES.find((m) => m.id === selectedModuleId) ?? S5_MODULES[0],
    [selectedModuleId]
  );

  const showEn = state.studyMode === "both" || state.studyMode === "en";
  const showDe = state.studyMode === "both" || state.studyMode === "de";

  const completedCount = useMemo(
    () =>
      S5_MODULES.filter((m) => Boolean(state.chapterProgress[m.id]?.completed))
        .length,
    [state.chapterProgress]
  );

  if (!activeModule) {
    return null;
  }

  const totalRows = activeModule.rows.length;
  const safeRowIdx = Math.min(rowIndex, Math.max(0, totalRows - 1));
  const activeRow: WordFormRow | undefined = activeModule.rows[safeRowIdx];
  const visibleRows: WordFormRow[] = showAllRows
    ? activeModule.rows
    : activeRow
      ? [activeRow]
      : [];

  const isCompleted = Boolean(state.chapterProgress[activeModule.id]?.completed);
  const isAdvanced = activeModule.cefr === "B1" || activeModule.cefr === "B2";
  const shouldFadeHindi = state.fadeHindiByLevel && isAdvanced;
  const hindiVisible = !shouldFadeHindi || showHindiInAdvanced;
  const recallMode = stepMode === "recall";

  const handleSetStep = (nextStep: "learn" | "recall") => {
    playSound("flip", state.soundEnabled);
    setStepMode(nextStep);
    setRevealedCells({});
  };

  const handleRevealCell = (cellKey: string) => {
    playSound("tap", state.soundEnabled);
    setRevealedCells((prev) => ({ ...prev, [cellKey]: true }));
  };

  const handleMarkComplete = () => {
    if (isCompleted) {
      playSound("tap", state.soundEnabled);
      return;
    }
    recordChapterResult(activeModule.id, 10, 10);
    recordStudyMinutes(6);
    playSound("celebrate", state.soundEnabled);
  };

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-6 sm:py-6">
      <SectionHeader
        badge="भाग 5 · शब्द रूप"
        title="शब्द रूप और रूपांतरण अभ्यास"
        titleHi={`${completedCount}/${S5_MODULES.length} अध्याय पूरे`}
        subtitle="एक बार में 1 मूल शब्द के सभी अंग्रेज़ी और जर्मन रूप सीखें — फिर छुपाकर याद करें।"
        cefr={activeModule.cefr}
        rightSlot={
          <Link
            href={`/practice?section=s5&chapter=${encodeURIComponent(activeModule.id)}`}
            onClick={() => playSound("tap", state.soundEnabled)}
            className="lux-btn min-h-[38px] bg-[#6d28d9] px-3.5 py-1.5 text-[12px] text-white hover:bg-[#4c1d95]"
          >
            <span>इस अध्याय का खेल खेलें</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      {/* Compact Horizontal Module Pill Selector (Hindi-only labels) */}
      <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1.5">
        {S5_MODULES.map((mod) => {
          const active = mod.id === activeModule.id;
          const done = Boolean(state.chapterProgress[mod.id]?.completed);
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => {
                playSound("tap", state.soundEnabled);
                setSelectedModuleId(mod.id);
                setRowIndex(0);
                setStepMode("learn");
                setRevealedCells({});
              }}
              className={`flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition ${
                active
                  ? "border-[#6d28d9] bg-[#6d28d9] text-white"
                  : "border-[#e7dff2] bg-white text-[#1a1625] hover:bg-[#f6f2fb]"
              }`}
            >
              <span
                className={`inline-flex h-5 w-5 items-center justify-center rounded-md text-[11px] font-bold ${
                  active
                    ? "bg-white/20 text-white"
                    : "bg-[#f6f2fb] text-[#4c1d95]"
                }`}
              >
                {mod.number}
              </span>
              <div className="min-w-0">
                <p className="font-devanagari text-[12px] font-bold leading-tight">
                  {mod.titleHi}
                </p>
                <p
                  className={`text-[10px] font-semibold ${
                    active ? "text-purple-100" : "text-[#6b647a]"
                  }`}
                >
                  स्तर {mod.cefr} · {mod.rows.length} शब्द
                </p>
              </div>
              {done && (
                <CheckCircle2
                  className={`h-3.5 w-3.5 shrink-0 ${
                    active ? "text-emerald-200" : "text-emerald-600"
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Module Header & 2-Step Guided Controls */}
      <section className="lux-panel mb-4 overflow-hidden">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#ede9fe] px-2 py-0.5 text-[11px] font-semibold text-[#4c1d95]">
                अध्याय {activeModule.number}/{S5_MODULES.length}
              </span>
              <CefrPill level={activeModule.cefr} />
            </div>

            <h2 className="font-devanagari text-[16px] font-bold text-[#1a1625] sm:text-[18px]">
              {activeModule.titleHi}
            </h2>

            {shouldFadeHindi && (
              <button
                type="button"
                onClick={() => {
                  playSound("tap", state.soundEnabled);
                  setShowHindiInAdvanced((p) => !p);
                }}
                className="lux-btn mt-1 min-h-[36px] border border-[#e7dff2] bg-[#f6f2fb] px-2.5 py-1 text-[12px] text-[#4c1d95]"
              >
                {hindiVisible ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" /> हिंदी नियम छुपाएँ
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" /> हिंदी नियम दिखाएँ
                  </>
                )}
              </button>
            )}

            {hindiVisible && (
              <p className="font-devanagari text-[13px] leading-snug text-[#4c1d95]">
                {activeModule.descriptionHi}
              </p>
            )}
          </div>

          {/* Complete & Table Toggle */}
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playSound("tap", state.soundEnabled);
                setShowAllRows((prev) => !prev);
              }}
              className={`lux-btn min-h-[38px] border px-3 py-1.5 text-[12px] ${
                showAllRows
                  ? "border-[#6d28d9] bg-[#ede9fe] text-[#4c1d95]"
                  : "border-[#e7dff2] bg-white text-[#4c1d95] hover:bg-[#f6f2fb]"
              }`}
            >
              <Table className="h-3.5 w-3.5" />
              <span>{showAllRows ? "1-शब्द कार्ड देखें" : "सभी पंक्तियाँ देखें"}</span>
            </button>

            <button
              type="button"
              onClick={handleMarkComplete}
              className={`lux-btn min-h-[38px] border px-3 py-1.5 text-[12px] ${
                isCompleted
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : "border-[#e7dff2] bg-white text-[#1a1625] hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
              }`}
            >
              <CheckCircle2
                className={`h-3.5 w-3.5 ${
                  isCompleted ? "text-emerald-700" : "text-[#6b647a]"
                }`}
              />
              <span>{isCompleted ? "पूरा हो चुका ✓" : "अध्याय पूरा मार्क करें"}</span>
            </button>
          </div>
        </div>

        {/* 2-Step Guided Switcher + Single-Word Pager */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e7dff2] bg-[#faf9fc] px-4 py-2.5">
          {/* 2-Step Toggle */}
          <div className="flex items-center gap-1 rounded-lg border border-[#e7dff2] bg-white p-1">
            <button
              type="button"
              onClick={() => handleSetStep("learn")}
              className={`flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1 text-[12px] font-semibold transition ${
                stepMode === "learn"
                  ? "bg-[#6d28d9] text-white"
                  : "text-[#6b647a] hover:text-[#1a1625]"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>1. रूप देखें</span>
            </button>
            <button
              type="button"
              onClick={() => handleSetStep("recall")}
              className={`flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1 text-[12px] font-semibold transition ${
                stepMode === "recall"
                  ? "bg-[#6d28d9] text-white"
                  : "text-[#6b647a] hover:text-[#1a1625]"
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>2. छुपाकर याद करें</span>
            </button>
          </div>

          {/* 1 Base Word Navigation */}
          {!showAllRows && totalRows > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safeRowIdx === 0}
                onClick={() => {
                  playSound("tap", state.soundEnabled);
                  setRowIndex((i) => Math.max(0, i - 1));
                  setRevealedCells({});
                }}
                className="lux-btn min-h-[34px] border border-[#e7dff2] bg-white px-2.5 py-1 text-[12px] text-[#4c1d95] hover:bg-[#f6f2fb]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>पिछला</span>
              </button>

              <span className="font-devanagari text-[12px] font-bold text-[#4c1d95]">
                शब्द {safeRowIdx + 1} / {totalRows}
              </span>

              <button
                type="button"
                disabled={safeRowIdx + 1 >= totalRows}
                onClick={() => {
                  playSound("tap", state.soundEnabled);
                  setRowIndex((i) => Math.min(totalRows - 1, i + 1));
                  setRevealedCells({});
                }}
                className="lux-btn min-h-[34px] bg-[#6d28d9] px-3 py-1 text-[12px] text-white hover:bg-[#4c1d95]"
              >
                <span>अगला</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {recallMode && (
          <div className="border-t border-[#e7dff2] bg-[#ede9fe]/60 px-4 py-2 font-devanagari text-[12px] font-semibold text-[#4c1d95]">
            याददाश्त अभ्यास: पहले मन में अंग्रेज़ी और जर्मन रूप सोचें, फिर जाँचने के लिए बॉक्स पर टैप करें।
          </div>
        )}
      </section>

      {/* Word Form Comparison Table (1 Base Word at a time OR Full Table) */}
      <section className="lux-panel overflow-hidden">
        <div className="divide-y divide-[#e7dff2]">
          {visibleRows.map((row) => (
            <div key={row.id}>
              {/* Base Word Sub-Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e7dff2] bg-[#f6f2fb] px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2 text-[14px]">
                  <span className="font-devanagari text-[16px] font-bold text-[#1a1625]">
                    {row.hindiBase}
                  </span>
                  {showEn && (
                    <span className="rounded-md border border-[#e7dff2] bg-white px-2.5 py-0.5 text-[12px] font-semibold text-[#4c1d95]">
                      अंग्रेज़ी मूल: {row.enBase}
                    </span>
                  )}
                  {showDe && (
                    <span className="rounded-md border border-[#e7dff2] bg-white px-2.5 py-0.5 text-[12px] font-semibold text-[#4c1d95]">
                      जर्मन मूल: {row.deBase}
                    </span>
                  )}
                </div>
                <p className="font-devanagari text-[12px] font-medium text-[#6b647a]">
                  💡 {row.tipHi}
                </p>
              </div>

              {/* Desktop / Tablet Table View */}
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#e7dff2] bg-[#faf9fc] text-[12px] font-semibold text-[#4c1d95]">
                      <th className="px-4 py-2">रूप / स्थान</th>
                      <th className="px-4 py-2">हिंदी</th>
                      {showEn && <th className="px-4 py-2">English (अंग्रेज़ी)</th>}
                      {showDe && <th className="px-4 py-2">Deutsch (जर्मन)</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e7dff2]">
                    {activeModule.columnHeaders.map((header, idx) => {
                      const enCellKey = `${row.id}-en-${idx}`;
                      const deCellKey = `${row.id}-de-${idx}`;
                      const enHidden = recallMode && !revealedCells[enCellKey];
                      const deHidden = recallMode && !revealedCells[deCellKey];

                      return (
                        <tr
                          key={`${row.id}-${header}-${idx}`}
                          className="lux-row align-top"
                        >
                          <td className="px-4 py-2.5 text-[12px] font-semibold text-[#6b647a]">
                            {header}
                          </td>
                          <td className="font-devanagari px-4 py-2.5 text-[14px] font-medium text-[#1a1625]">
                            {row.hindiForms[idx] ?? "—"}
                          </td>
                          {showEn && (
                            <td className="px-4 py-2.5">
                              {enHidden ? (
                                <button
                                  type="button"
                                  onClick={() => handleRevealCell(enCellKey)}
                                  className="min-h-[38px] rounded-lg border border-dashed border-[#6d28d9]/40 bg-[#f6f2fb] px-3 py-1 text-[12px] font-semibold text-[#4c1d95] hover:bg-[#ede9fe]"
                                >
                                  टैप करके अंग्रेज़ी देखें
                                </button>
                              ) : (
                                <div className="space-y-1">
                                  <p className="text-[14px] font-bold text-[#1a1625]">
                                    {row.enForms[idx] ?? "—"}
                                  </p>
                                  {row.enPronHi[idx] && (
                                    <PronunciationChip
                                      pronHi={row.enPronHi[idx]}
                                      language="en"
                                      size="sm"
                                    />
                                  )}
                                </div>
                              )}
                            </td>
                          )}
                          {showDe && (
                            <td className="px-4 py-2.5">
                              {deHidden ? (
                                <button
                                  type="button"
                                  onClick={() => handleRevealCell(deCellKey)}
                                  className="min-h-[38px] rounded-lg border border-dashed border-[#6d28d9]/40 bg-[#f6f2fb] px-3 py-1 text-[12px] font-semibold text-[#4c1d95] hover:bg-[#ede9fe]"
                                >
                                  टैप करके जर्मन देखें
                                </button>
                              ) : (
                                <div className="space-y-1">
                                  <p className="text-[14px] font-bold text-[#1a1625]">
                                    {row.deForms[idx] ?? "—"}
                                  </p>
                                  {row.dePronHi[idx] && (
                                    <PronunciationChip
                                      pronHi={row.dePronHi[idx]}
                                      language="de"
                                      size="sm"
                                    />
                                  )}
                                </div>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Cards (<640px) */}
              <div className="divide-y divide-[#e7dff2] sm:hidden">
                {activeModule.columnHeaders.map((header, idx) => {
                  const enCellKey = `${row.id}-en-${idx}`;
                  const deCellKey = `${row.id}-de-${idx}`;
                  const enHidden = recallMode && !revealedCells[enCellKey];
                  const deHidden = recallMode && !revealedCells[deCellKey];

                  return (
                    <div
                      key={`${row.id}-mob-${header}-${idx}`}
                      className="space-y-2 px-3.5 py-2.5"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[12px] font-semibold text-[#6d28d9]">
                          {header}
                        </span>
                        <span className="font-devanagari text-[14px] font-semibold text-[#1a1625]">
                          {row.hindiForms[idx] ?? "—"}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-1.5">
                        {showEn && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#faf9fc] px-2.5 py-1.5">
                            <span className="text-[11px] font-bold text-[#4c1d95]">
                              EN
                            </span>
                            {enHidden ? (
                              <button
                                type="button"
                                onClick={() => handleRevealCell(enCellKey)}
                                className="min-h-[38px] flex-1 rounded-lg border border-dashed border-[#6d28d9]/40 bg-[#f6f2fb] px-3 py-1 text-[12px] font-semibold text-[#4c1d95]"
                              >
                                टैप करके अंग्रेज़ी देखें
                              </button>
                            ) : (
                              <div className="flex flex-1 flex-wrap items-center justify-between gap-1.5">
                                <span className="text-[14px] font-bold text-[#1a1625]">
                                  {row.enForms[idx] ?? "—"}
                                </span>
                                {row.enPronHi[idx] && (
                                  <PronunciationChip
                                    pronHi={row.enPronHi[idx]}
                                    language="en"
                                    size="sm"
                                  />
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {showDe && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#faf9fc] px-2.5 py-1.5">
                            <span className="text-[11px] font-bold text-[#4c1d95]">
                              DE
                            </span>
                            {deHidden ? (
                              <button
                                type="button"
                                onClick={() => handleRevealCell(deCellKey)}
                                className="min-h-[38px] flex-1 rounded-lg border border-dashed border-[#6d28d9]/40 bg-[#f6f2fb] px-3 py-1 text-[12px] font-semibold text-[#4c1d95]"
                              >
                                टैप करके जर्मन देखें
                              </button>
                            ) : (
                              <div className="flex flex-1 flex-wrap items-center justify-between gap-1.5">
                                <span className="text-[14px] font-bold text-[#1a1625]">
                                  {row.deForms[idx] ?? "—"}
                                </span>
                                {row.dePronHi[idx] && (
                                  <PronunciationChip
                                    pronHi={row.dePronHi[idx]}
                                    language="de"
                                    size="sm"
                                  />
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
