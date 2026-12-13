import React, { useMemo, useState } from 'react';
import { Archive, ArrowRightLeft, RotateCcw, Search } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { calculateStudentGPA } from '../../utils/grading';
import { tr } from '../../i18n/localize';

export const AdminTransfersArchive: React.FC = () => {
  const { state, transferStudentClass, archiveStudent, lang } = useSchool();
  const [subTab, setSubTab] = useState<'transfers' | 'archive'>('transfers');
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');

  const activeStudents = useMemo(
    () => state.users.filter((u) => u.role === 'student' && !u.archived),
    [state.users]
  );

  const archivedStudents = useMemo(
    () => state.users.filter((u) => u.role === 'student' && Boolean(u.archived)),
    [state.users]
  );

  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    () => activeStudents[0]?.id || ''
  );
  const [targetClassId, setTargetClassId] = useState<string>(
    () => state.classes[1]?.id || state.classes[0]?.id || ''
  );
  const [archiveTargetId, setArchiveTargetId] = useState<string>(
    () => activeStudents[0]?.id || ''
  );
  const [archiveReason, setArchiveReason] = useState('');
  const [busy, setBusy] = useState(false);

  const selectedStudent =
    activeStudents.find((s) => s.id === selectedStudentId) || activeStudents[0] || null;

  const selectedHistorySummary = useMemo(() => {
    if (!selectedStudent) return { grades: 0, attendance: 0, gpa: 0 };
    const grades = state.grades.filter((g) => g.studentId === selectedStudent.id);
    const att = state.attendance.filter((a) => a.studentId === selectedStudent.id);
    return {
      grades: grades.length,
      attendance: att.length,
      gpa: calculateStudentGPA(grades),
    };
  }, [selectedStudent, state.grades, state.attendance]);

  const filteredActive = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeStudents.filter((s) => {
      if (classFilter !== 'ALL' && s.classId !== classFilter) return false;
      if (q && !s.fullName.toLowerCase().includes(q) && !s.email.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [activeStudents, classFilter, searchQuery]);

  const filteredArchived = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return archivedStudents.filter(
      (s) =>
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        (s.archiveReason || '').toLowerCase().includes(q)
    );
  }, [archivedStudents, searchQuery]);

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || !targetClassId || selectedStudent.classId === targetClassId) return;
    setBusy(true);
    await transferStudentClass(selectedStudent.id, targetClassId);
    setBusy(false);
  };

  const handleArchive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!archiveTargetId) return;
    setBusy(true);
    await archiveStudent(
      archiveTargetId,
      true,
      archiveReason.trim() || tr(lang, 'Başqa təhsil müəssisəsinə köçürülmə', 'Перевод в другое учебное заведение', 'Transfer to another school')
    );
    setArchiveReason('');
    setBusy(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
            <ArrowRightLeft className="w-5 h-5 text-[#2563EB]" />
            <span>{tr(lang, 'Şagird köçürmələri və arxiv', 'Переводы учеников и архив', 'Student transfers & archive')}</span>
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {tr(
              lang,
              'Sinif dəyişdirmə zamanı qiymət və davamiyyət tarixçəsinin avtomatik köçürülməsi və məzun/ayrılan şagird arxivi',
              'Автоматический перенос оценок и посещаемости при переводе между классами и архив выпускников/выбывших учеников',
              'Automatic transfer of grades and attendance history on class change, plus alumni/leaver archive'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tr(lang, 'Şagird axtar...', 'Поиск ученика...', 'Search student...')}
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-44"
            />
          </div>

          <div className="inline-flex items-center p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setSubTab('transfers')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                subTab === 'transfers'
                  ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tr(lang, 'Sinif köçürməsi', 'Перевод в класс', 'Class transfer')} ({activeStudents.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('archive')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                subTab === 'archive'
                  ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tr(lang, 'Arxiv', 'Архив', 'Archive')} ({archivedStudents.length})
            </button>
          </div>
        </div>
      </div>

      {subTab === 'transfers' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Transfer Form */}
          <form
            onSubmit={handleTransfer}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 h-fit"
          >
            <h3 className="font-display font-bold text-base">
              {tr(lang, 'Şagirdi digər sinfə köçür', 'Перевести ученика в другой класс', 'Transfer student to another class')}
            </h3>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Aktiv şagird', 'Активный ученик', 'Active student')}</label>
              <select
                value={selectedStudent?.id || ''}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              >
                {activeStudents.map((s) => {
                  const clsName = state.classes.find((c) => c.id === s.classId)?.name || '—';
                  return (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({clsName})
                    </option>
                  );
                })}
              </select>
            </div>

            {selectedStudent && (
              <div className="rounded-xl bg-[#F8FAFC] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5 space-y-1 text-xs">
                <div className="font-semibold text-[#0F172A] dark:text-white">
                  {tr(lang, 'Avtomatik daşınacaq akademik tarixçə:', 'История, переносимая автоматически:', 'Academic history transferred automatically:')}
                </div>
                <div className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {selectedHistorySummary.grades} {tr(lang, 'fənn qiymət jurnalı', 'записей оценок', 'grade records')} ·{' '}
                  {selectedHistorySummary.attendance} {tr(lang, 'davamiyyət qeydi', 'записей посещаемости', 'attendance records')} · GPA{' '}
                  {selectedHistorySummary.gpa.toFixed(2)}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Hədəf sinif', 'Целевой класс', 'Target class')}</label>
              <select
                value={targetClassId}
                onChange={(e) => setTargetClassId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-semibold"
              >
                {state.classes.map((c) => (
                  <option
                    key={c.id}
                    value={c.id}
                    disabled={c.id === selectedStudent?.classId}
                  >
                    {c.name} ({c.section})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={busy || !selectedStudent || selectedStudent.classId === targetClassId}
              className="w-full py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] disabled:opacity-50 text-white text-sm font-semibold"
            >
              {tr(lang, 'Köçürməni təsdiqlə və tarixçəni daşı', 'Подтвердить перевод и перенос истории', 'Confirm transfer & migrate history')}
            </button>
          </form>

          {/* Active Students Directory with Quick Filter */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <span className="font-display font-bold text-base">
                {tr(lang, 'Aktiv şagird siyahısı', 'Список активных учеников', 'Active student directory')} ({filteredActive.length})
              </span>
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs font-semibold"
              >
                <option value="ALL">{tr(lang, 'Bütün siniflər', 'Все классы', 'All classes')}</option>
                {state.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredActive.map((st) => {
                const clsName = state.classes.find((c) => c.id === st.classId)?.name || '—';
                const gpa = calculateStudentGPA(
                  state.grades.filter((g) => g.studentId === st.id)
                );
                return (
                  <div
                    key={st.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 text-sm"
                  >
                    <div>
                      <div className="font-semibold text-[#0F172A] dark:text-white">
                        {st.fullName}
                      </div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums">
                        {clsName} · GPA {gpa > 0 ? gpa.toFixed(2) : '—'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedStudentId(st.id)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        {tr(lang, 'Köçür', 'Перевести', 'Transfer')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setArchiveTargetId(st.id);
                          setSubTab('archive');
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-900 text-amber-700 dark:text-amber-300 text-xs font-semibold hover:bg-amber-50 dark:hover:bg-amber-950/30"
                      >
                        {tr(lang, 'Arxivlə', 'В архив', 'Archive')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleArchive}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 h-fit"
          >
            <div className="flex items-center gap-2 font-display font-bold text-base">
              <Archive className="w-4 h-4 text-amber-500" />
              <span>{tr(lang, 'Şagirdi arxivə keçir', 'Перенести ученика в архив', 'Move student to archive')}</span>
            </div>
            <p className="text-xs text-slate-500">
              {tr(
                lang,
                'Şagird silinmədən arxivlənir; bütün qiymət, KSQ/BSQ və davamiyyət qeydləri qorunur.',
                'Ученик перемещается в архив без удаления; все оценки, KSQ/BSQ и посещаемость сохраняются.',
                'Student is archived without deletion; all grades, KSQ/BSQ, and attendance records remain intact.'
              )}
            </p>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Şagird seçin', 'Выберите ученика', 'Select student')}</label>
              <select
                value={archiveTargetId}
                onChange={(e) => setArchiveTargetId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              >
                {activeStudents.map((s) => {
                  const clsName = state.classes.find((c) => c.id === s.classId)?.name || '—';
                  return (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({clsName})
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Ayrılma / arxivləmə səbəbi', 'Причина выбытия / архивации', 'Archive / departure reason')}
              </label>
              <input
                type="text"
                required
                value={archiveReason}
                onChange={(e) => setArchiveReason(e.target.value)}
                placeholder={tr(lang, 'Məs: başqa şəhərə köçmə / məzuniyyət', 'Напр.: переезд в другой город / выпуск', 'e.g. relocation / graduation')}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={busy || !archiveTargetId}
              className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-sm font-semibold"
            >
              {tr(lang, 'Arxivə keçir', 'Отправить в архив', 'Archive student')}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 font-display font-bold text-base">
              {tr(lang, 'Arxivlənmiş şagirdlər', 'Архивированные ученики', 'Archived students')} ({filteredArchived.length})
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredArchived.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  {tr(lang, 'Hazırda arxivlənmiş şagird yoxdur.', 'В архиве пока нет учеников.', 'No archived students at this time.')}
                </div>
              ) : (
                filteredArchived.map((st) => {
                  const clsName = state.classes.find((c) => c.id === st.classId)?.name || '—';
                  const recCount = state.grades.filter((g) => g.studentId === st.id).length;
                  return (
                    <div
                      key={st.id}
                      className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="font-semibold text-sm text-[#0F172A] dark:text-white">
                          {st.fullName} · <span className="text-slate-500">{clsName}</span>
                        </div>
                        <div className="text-xs text-slate-500">
                          {tr(lang, 'Səbəb:', 'Причина:', 'Reason:')} {st.archiveReason || tr(lang, 'Arxivlənib', 'В архиве', 'Archived')} ·{' '}
                          <span className="font-mono tabular-nums">
                            {st.archivedAt || '—'} · {recCount} {tr(lang, 'fənn tarixçəsi qorunub', 'предм. записей сохранено', 'subject records preserved')}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => archiveStudent(st.id, false)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-50 dark:hover:bg-emerald-950/30 shrink-0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{tr(lang, 'Aktivə bərpa et', 'Восстановить', 'Restore active')}</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
