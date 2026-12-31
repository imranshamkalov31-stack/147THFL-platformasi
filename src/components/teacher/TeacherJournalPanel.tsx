import React, { useCallback, useMemo, useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { GradeRecord, SchoolUser } from '../../types/school';
import { tr } from '../../i18n/localize';
import {
  calculateKsqAverage,
  calculateSemesterScore,
  scoreToFivePointGrade,
} from '../../utils/grading';

interface TeacherJournalPanelProps {
  selectedClassId: string;
  selectedSubject: string;
  classStudents: SchoolUser[];
  onOpenDiary: () => void;
}

export const TeacherJournalPanel: React.FC<TeacherJournalPanelProps> = ({
  selectedClassId,
  selectedSubject,
  classStudents,
  onOpenDiary,
}) => {
  const { state, updateKsqBsq, showToast, lang, t } = useSchool();

  const [journalMode, setJournalMode] = useState<'ksq' | 'bsq'>('ksq');
  const [selectedKsqSlot, setSelectedKsqSlot] = useState<number>(1);
  const [ksqDrafts, setKsqDrafts] = useState<Record<string, string>>({});
  const [bsqDrafts, setBsqDrafts] = useState<Record<string, string>>({});
  const [journalSearch, setJournalSearch] = useState('');

  const journalFilteredStudents = useMemo(() => {
    const q = journalSearch.trim().toLowerCase();
    return classStudents.filter((s) => !q || s.fullName.toLowerCase().includes(q));
  }, [classStudents, journalSearch]);

  const gradesByStudentForSubject = useMemo(() => {
    const map = new Map<string, GradeRecord>();
    state.grades.forEach((g) => {
      if (g.subject === selectedSubject) {
        map.set(g.studentId, g);
      }
    });
    return map;
  }, [state.grades, selectedSubject]);

  const getKsqDraftKey = useCallback(
    (studentId: string) => `${selectedClassId}:${selectedSubject}:${selectedKsqSlot}:${studentId}`,
    [selectedClassId, selectedSubject, selectedKsqSlot]
  );

  const getBsqDraftKey = useCallback(
    (studentId: string) => `${selectedClassId}:${selectedSubject}:${studentId}`,
    [selectedClassId, selectedSubject]
  );

  const saveSingleKsqScore = useCallback(
    (studentId: string) => {
      const key = getKsqDraftKey(studentId);
      const rec = gradesByStudentForSubject.get(studentId);
      const existingKsq = rec?.ksq || [];
      const existingBsq = rec?.bsq ?? null;
      const raw = (
        ksqDrafts[key] ??
        (existingKsq[selectedKsqSlot - 1] !== undefined
          ? String(existingKsq[selectedKsqSlot - 1])
          : '')
      ).trim();
      if (raw === '') {
        if (selectedKsqSlot - 1 < existingKsq.length) {
          const next = [...existingKsq];
          next.splice(selectedKsqSlot - 1, 1);
          updateKsqBsq(studentId, selectedClassId, selectedSubject, next, existingBsq);
        }
        setKsqDrafts((prev) => {
          const copy = { ...prev };
          delete copy[key];
          return copy;
        });
        return;
      }
      const num = Number(raw);
      if (Number.isNaN(num) || num < 0 || num > 100) {
        showToast(
          tr(lang, 'KSQ balı 0–100 arası olmalıdır.', 'Балл МСО должен быть от 0 до 100.', 'KSQ score must be between 0 and 100.'),
          'error'
        );
        return;
      }
      const rounded = Math.round(num);
      const next = [...existingKsq];
      if (selectedKsqSlot - 1 < next.length) {
        next[selectedKsqSlot - 1] = rounded;
      } else {
        next.push(rounded);
      }
      updateKsqBsq(studentId, selectedClassId, selectedSubject, next, existingBsq);
      setKsqDrafts((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    },
    [
      getKsqDraftKey,
      gradesByStudentForSubject,
      ksqDrafts,
      selectedKsqSlot,
      updateKsqBsq,
      selectedClassId,
      selectedSubject,
      showToast,
      lang,
    ]
  );

  const removeKsqScore = useCallback(
    (studentId: string, index: number) => {
      const rec = gradesByStudentForSubject.get(studentId);
      if (!rec) return;
      const next = rec.ksq.filter((_, i) => i !== index);
      updateKsqBsq(studentId, selectedClassId, selectedSubject, next, rec.bsq ?? null);
    },
    [gradesByStudentForSubject, updateKsqBsq, selectedClassId, selectedSubject]
  );

  const saveAllKsqDrafts = useCallback(() => {
    let saved = 0;
    journalFilteredStudents.forEach((st) => {
      const key = getKsqDraftKey(st.id);
      if (ksqDrafts[key] !== undefined) {
        saveSingleKsqScore(st.id);
        saved++;
      }
    });
    if (saved === 0) {
      showToast(
        tr(lang, 'Yadda saxlamaq üçün yeni KSQ balı daxil edin.', 'Введите новый балл МСО для сохранения.', 'Enter a KSQ score to save.'),
        'info'
      );
    }
  }, [journalFilteredStudents, getKsqDraftKey, ksqDrafts, saveSingleKsqScore, showToast, lang]);

  const saveSingleBsqScore = useCallback(
    (studentId: string) => {
      const key = getBsqDraftKey(studentId);
      const rec = gradesByStudentForSubject.get(studentId);
      const existingKsq = rec?.ksq || [];
      const existingBsq = rec?.bsq ?? null;
      const raw = (bsqDrafts[key] ?? (existingBsq !== null ? String(existingBsq) : '')).trim();
      if (raw === '') {
        updateKsqBsq(studentId, selectedClassId, selectedSubject, existingKsq, null);
        setBsqDrafts((prev) => {
          const copy = { ...prev };
          delete copy[key];
          return copy;
        });
        return;
      }
      const num = Number(raw);
      if (Number.isNaN(num) || num < 0 || num > 100) {
        showToast(
          tr(lang, 'BSQ balı 0–100 arası olmalıdır.', 'Балл БСО должен быть от 0 до 100.', 'BSQ score must be between 0 and 100.'),
          'error'
        );
        return;
      }
      updateKsqBsq(studentId, selectedClassId, selectedSubject, existingKsq, Math.round(num));
      setBsqDrafts((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    },
    [
      getBsqDraftKey,
      gradesByStudentForSubject,
      bsqDrafts,
      updateKsqBsq,
      selectedClassId,
      selectedSubject,
      showToast,
      lang,
    ]
  );

  const saveAllBsqDrafts = useCallback(() => {
    let saved = 0;
    journalFilteredStudents.forEach((st) => {
      const key = getBsqDraftKey(st.id);
      if (bsqDrafts[key] !== undefined) {
        saveSingleBsqScore(st.id);
        saved++;
      }
    });
    if (saved === 0) {
      showToast(
        tr(lang, 'Yadda saxlamaq üçün yeni BSQ balı daxil edin.', 'Введите новый балл БСО для сохранения.', 'Enter a BSQ score to save.'),
        'info'
      );
    }
  }, [journalFilteredStudents, getBsqDraftKey, bsqDrafts, saveSingleBsqScore, showToast, lang]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col @lg:flex-row @lg:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold">
            {tr(lang, 'KSQ / BSQ qiymətləri', 'Оценки МСО / БСО', 'KSQ / BSQ grades')}
          </h1>
          <p className="text-sm text-[#7A8296] dark:text-slate-300 mt-0.5">
            {journalMode === 'ksq'
              ? tr(lang, 'KSQ nömrəsini seçib şagirdlərin ballarını ayrı-ayrılıqda yazın.', 'Выберите номер МСО и внесите баллы отдельно.', 'Choose a KSQ slot and enter student scores separately.')
              : tr(lang, 'BSQ ballarını daxil edin — yarımillik bal avtomatik hesablanır.', 'Введите баллы БСО — полугодовой балл считается автоматически.', 'Enter BSQ scores — semester score calculates automatically.')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex items-center p-1 rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-[#F7F8FC] dark:bg-[#182032]">
            {(
              [
                { id: 'ksq', label: tr(lang, 'KSQ yaz', 'МСО', 'KSQ entry') },
                { id: 'bsq', label: tr(lang, 'BSQ yaz', 'БСО', 'BSQ entry') },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setJournalMode(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all text-center whitespace-nowrap ${
                  journalMode === tab.id
                    ? 'bg-[#5B6CF9] text-white shadow-xs'
                    : 'text-[#636B82] hover:text-[#1F2430] dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onOpenDiary}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE1FF] dark:border-indigo-700/40 bg-[#ECEEFF]/60 dark:bg-[#222A42] text-[#4656E8] dark:text-indigo-200 text-xs font-bold hover:bg-[#ECEEFF] transition-colors whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{tr(lang, 'Gündəliyə keç', 'Открыть дневник', 'Open diary')}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-3.5">
        <div className="relative flex-1 min-w-0 w-full sm:min-w-[180px] sm:max-w-xs">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={journalSearch}
            onChange={(e) => setJournalSearch(e.target.value)}
            placeholder={tr(lang, 'Şagird axtar...', 'Поиск ученика...', 'Search student...')}
            className="pl-8 pr-3 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs w-full"
          />
        </div>

        {journalMode === 'ksq' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 bg-[#F7F8FC] dark:bg-slate-950 p-1 rounded-xl border border-[#E8ECF5] dark:border-slate-700">
              {[1, 2, 3, 4].map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setSelectedKsqSlot(slot)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                    selectedKsqSlot === slot
                      ? 'bg-[#5B6CF9] text-white'
                      : 'text-[#636B82] dark:text-slate-400 hover:bg-white dark:hover:bg-[#1E273B]'
                  }`}
                >
                  KSQ {slot}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={saveAllKsqDrafts}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
            >
              {tr(lang, 'Hamısını yadda saxla', 'Сохранить все', 'Save all')}
            </button>
          </div>
        )}

        {journalMode === 'bsq' && (
          <button
            type="button"
            onClick={saveAllBsqDrafts}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
          >
            {tr(lang, 'Bütün BSQ-ləri saxla', 'Сохранить все БСО', 'Save all BSQ')}
          </button>
        )}
      </div>

      {journalMode === 'ksq' && (
        <div className="space-y-3">
          {journalFilteredStudents.length === 0 ? (
            <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-10 text-center text-sm text-[#7A8296]">
              {tr(lang, 'Bu sinifdə filtrə uyğun şagird tapılmadı.', 'В этом классе ученики по фильтру не найдены.', 'No matching students found in this class.')}
            </div>
          ) : (
            <div className="grid grid-cols-1 @3xl:grid-cols-2 gap-3">
              {journalFilteredStudents.map((st) => {
                const rec = gradesByStudentForSubject.get(st.id);
                const ksqList = rec?.ksq || [];
                const ksqAvg = calculateKsqAverage(ksqList);
                const key = getKsqDraftKey(st.id);
                const existingSlotVal = ksqList[selectedKsqSlot - 1];
                const draftVal = ksqDrafts[key];
                const inputVal =
                  draftVal !== undefined
                    ? draftVal
                    : existingSlotVal !== undefined
                    ? String(existingSlotVal)
                    : '';
                const isDirty = draftVal !== undefined;

                return (
                  <div
                    key={st.id}
                    className={`rounded-2xl border p-4 bg-white dark:bg-[#1E273B] space-y-3 transition-colors ${
                      isDirty
                        ? 'border-[#5B6CF9] ring-2 ring-[#5B6CF9]/15'
                        : 'border-[#E8ECF5] dark:border-[#28324A]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-[#1F2430] dark:text-white truncate">
                          {st.fullName}
                        </div>
                        <div className="text-[11px] text-[#7A8296] dark:text-slate-400 mt-0.5">
                          {tr(lang, 'KSQ orta:', 'Сред. МСО:', 'KSQ avg:')}{' '}
                          <strong className="text-[#1F2430] dark:text-white">
                            {ksqAvg !== null ? ksqAvg.toFixed(1) : '—'}
                          </strong>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <label className="text-[10px] font-bold uppercase text-[#5B6CF9] dark:text-indigo-300 whitespace-nowrap">
                          KSQ {selectedKsqSlot}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={inputVal}
                          onChange={(e) =>
                            setKsqDrafts((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              saveSingleKsqScore(st.id);
                            }
                          }}
                          placeholder="0–100"
                          className="w-20 flex-1 sm:flex-none px-2.5 py-2 rounded-xl border border-[#DCE1FF] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-bold text-center focus:outline-none focus:border-[#5B6CF9]"
                        />
                        <button
                          type="button"
                          onClick={() => saveSingleKsqScore(st.id)}
                          className="px-3.5 py-2 rounded-xl bg-[#5B6CF9] hover:bg-[#4656E8] text-white text-xs font-bold transition-colors whitespace-nowrap"
                        >
                          {t('saveBtn')}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#F1F3F8] dark:border-[#28324A]">
                      <span className="text-[11px] font-medium text-[#9AA3B5] mr-1">
                        {tr(lang, 'Yazılmış KSQ:', 'Записанные МСО:', 'Recorded KSQ:')}
                      </span>
                      {ksqList.length === 0 ? (
                        <span className="text-[11px] text-slate-400">
                          {tr(lang, 'Hələ yoxdur', 'Пока нет', 'None yet')}
                        </span>
                      ) : (
                        ksqList.map((score, idx) => (
                          <span
                            key={idx}
                            className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-bold ${
                              idx === selectedKsqSlot - 1
                                ? 'bg-[#ECEEFF] text-[#4656E8] dark:bg-[#5B6CF9]/25 dark:text-indigo-200'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            <span>
                              #{idx + 1}: {score}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeKsqScore(st.id, idx)}
                              title={tr(lang, 'Sil', 'Удалить', 'Remove')}
                              className="text-slate-400 hover:text-rose-500 transition-colors"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {journalMode === 'bsq' && (
        <div className="space-y-3">
          {journalFilteredStudents.length === 0 ? (
            <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-10 text-center text-sm text-[#7A8296]">
              {tr(lang, 'Bu sinifdə filtrə uyğun şagird tapılmadı.', 'В этом классе ученики по фильтру не найдены.', 'No matching students found in this class.')}
            </div>
          ) : (
            <div className="grid grid-cols-1 @3xl:grid-cols-2 gap-3">
              {journalFilteredStudents.map((st) => {
                const rec = gradesByStudentForSubject.get(st.id);
                const ksqList = rec?.ksq || [];
                const ksqAvg = calculateKsqAverage(ksqList);
                const existingBsq = rec?.bsq ?? null;
                const key = getBsqDraftKey(st.id);
                const draftVal = bsqDrafts[key];
                const inputVal =
                  draftVal !== undefined
                    ? draftVal
                    : existingBsq !== null
                    ? String(existingBsq)
                    : '';
                const isDirty = draftVal !== undefined;
                const previewBsq =
                  inputVal.trim() !== '' && !Number.isNaN(Number(inputVal))
                    ? Math.min(100, Math.max(0, Number(inputVal)))
                    : null;
                const semPreview = calculateSemesterScore(ksqList, previewBsq);
                const final5 = semPreview !== null ? scoreToFivePointGrade(semPreview) : null;

                return (
                  <div
                    key={st.id}
                    className={`rounded-2xl border p-4 bg-white dark:bg-[#1E273B] space-y-3 transition-colors ${
                      isDirty
                        ? 'border-[#5B6CF9] ring-2 ring-[#5B6CF9]/15'
                        : 'border-[#E8ECF5] dark:border-[#28324A]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-[#1F2430] dark:text-white truncate">
                          {st.fullName}
                        </div>
                        <div className="text-[11px] text-[#7A8296] dark:text-slate-400 mt-0.5">
                          {tr(lang, 'KSQ orta:', 'Сред. МСО:', 'KSQ avg:')}{' '}
                          <strong>{ksqAvg !== null ? ksqAvg.toFixed(1) : '—'}</strong>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={inputVal}
                          onChange={(e) =>
                            setBsqDrafts((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              saveSingleBsqScore(st.id);
                            }
                          }}
                          placeholder="BSQ"
                          className="w-20 flex-1 sm:flex-none px-2.5 py-2 rounded-xl border border-[#DCE1FF] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-bold text-center focus:outline-none focus:border-[#5B6CF9]"
                        />
                        <button
                          type="button"
                          onClick={() => saveSingleBsqScore(st.id)}
                          className="px-3.5 py-2 rounded-xl bg-[#5B6CF9] hover:bg-[#4656E8] text-white text-xs font-bold transition-colors whitespace-nowrap"
                        >
                          {t('saveBtn')}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#F1F3F8] dark:border-[#28324A] text-xs">
                      <span className="text-[#7A8296] dark:text-slate-400">
                        {tr(lang, 'Yarımillik (0.4×KSQ + 0.6×BSQ):', 'Полугодие:', 'Semester preview:')}
                      </span>
                      {semPreview !== null ? (
                        <span className="font-bold text-[#1F2430] dark:text-white">
                          {semPreview.toFixed(1)} ·{' '}
                          <span className="inline-flex items-center justify-center h-6 w-6 rounded-lg bg-[#ECEEFF] text-[#4656E8] dark:bg-[#5B6CF9]/25 dark:text-indigo-200 ml-1">
                            {final5}
                          </span>
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
