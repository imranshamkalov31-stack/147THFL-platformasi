import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Search, ShieldAlert, Sparkles } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { DisciplineRecordType } from '../../types/school';
import { localizeDisciplineType, localizeHonorCategory, tr } from '../../i18n/localize';

export const AdminDisciplineHonors: React.FC = () => {
  const { state, addDisciplineRecord, publishDisciplineToHonors, lang } = useSchool();
  const [subTab, setSubTab] = useState<'records' | 'honors'>('records');
  const [typeFilter, setTypeFilter] = useState<'ALL' | DisciplineRecordType>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const activeStudents = useMemo(
    () => state.users.filter((u) => u.role === 'student' && !u.archived),
    [state.users]
  );

  const [studentId, setStudentId] = useState(activeStudents[0]?.id || '');
  const [recordType, setRecordType] = useState<DisciplineRecordType>('Tərif');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.disciplineRecords.filter((rec) => {
      if (typeFilter !== 'ALL' && rec.type !== typeFilter) return false;
      if (
        q &&
        !rec.studentName.toLowerCase().includes(q) &&
        !rec.title.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.disciplineRecords, typeFilter, searchQuery]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId || !title.trim() || !description.trim()) return;
    addDisciplineRecord({
      studentId,
      type: recordType,
      title: title.trim(),
      description: description.trim(),
    });
    setTitle('');
    setDescription('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-[#2563EB]" />
            <span>{tr(lang, 'İntizam, tərif və şərəf lövhəsi', 'Дисциплина, похвала и доска почёта', 'Discipline, honors & awards board')}</span>
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {tr(
              lang,
              'Təşəkkürnamə, olimpiada uğuru və intizam qeydləri (valideynə avtomatik bildirişlə) və ana səhifə şərəf lövhəsi',
              'Благодарности, олимпиадные успехи и замечания (с уведомлением родителей) и доска почёта на главной',
              'Commendations, olympiad merits, and discipline notes (with parent alerts) plus public honor board'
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
              placeholder={tr(lang, 'Şagird və ya qeyd axtar...', 'Поиск ученика или записи...', 'Search student or record...')}
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-48"
            />
          </div>

          <div className="inline-flex items-center p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setSubTab('records')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                subTab === 'records'
                  ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tr(lang, 'Qeydiyyat', 'Записи', 'Records')} ({state.disciplineRecords.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('honors')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                subTab === 'honors'
                  ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tr(lang, 'Şərəf lövhəsi', 'Доска почёта', 'Honor roll')} ({state.honors.length})
            </button>
          </div>
        </div>
      </div>

      {subTab === 'records' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreate}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 h-fit"
          >
            <h3 className="font-display font-bold text-base">
              {tr(lang, 'Yeni tərif / intizam qeydi', 'Новая запись о похвале / дисциплине', 'New commendation / discipline entry')}
            </h3>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Şagird', 'Ученик', 'Student')}</label>
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              >
                {activeStudents.map((s) => {
                  const clsName = state.classes.find((c) => c.id === s.classId)?.name || '';
                  return (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({clsName})
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Qeyd növü', 'Тип записи', 'Record type')}</label>
              <select
                value={recordType}
                onChange={(e) => setRecordType(e.target.value as DisciplineRecordType)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-semibold"
              >
                <option value="Tərif">{tr(lang, 'Təşəkkürnamə / tərif', 'Благодарность / похвала', 'Commendation / praise')}</option>
                <option value="Olimpiada">{tr(lang, 'Olimpiada nailiyyəti', 'Олимпиадное достижение', 'Olympiad achievement')}</option>
                <option value="İntizam">{tr(lang, 'İntizam xəbərdarlığı', 'Дисциплинарное замечание', 'Disciplinary warning')}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Başlıq', 'Заголовок', 'Title')}</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={tr(lang, 'Məs: direktor təşəkkürnaməsi — riyaziyyat', 'Напр.: благодарность директора — математика', 'e.g. Director commendation — Mathematics')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Ətraflı məlumat', 'Подробное описание', 'Details')}</label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={tr(lang, 'Qeyd əlavə edildikdə valideynə avtomatik bildiriş göndərilir...', 'При добавлении родителю автоматически придёт уведомление...', 'Parents are automatically notified when an entry is added...')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-sm font-semibold"
            >
              {tr(lang, 'Qeyd et və valideyni məlumatlandır', 'Сохранить и уведомить родителя', 'Save & notify parent')}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['ALL', 'Tərif', 'Olimpiada', 'İntizam'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                    typeFilter === t
                      ? 'bg-[#1E3A8A] dark:bg-[#2563EB] border-transparent text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t === 'ALL' ? tr(lang, 'Hamısı', 'Все', 'All') : localizeDisciplineType(t, lang)}
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRecords.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  {tr(lang, 'Seçilmiş filtr üzrə qeyd tapılmadı.', 'Записи по фильтру не найдены.', 'No records match this filter.')}
                </div>
              ) : (
                filteredRecords.map((rec) => {
                  const clsName =
                    state.classes.find((c) => c.id === rec.classId)?.name || rec.classId;
                  return (
                    <div key={rec.id} className="p-5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span
                          className={`inline-flex items-center gap-1.5 font-semibold ${
                            rec.type === 'İntizam'
                              ? 'text-rose-600 dark:text-rose-400'
                              : rec.type === 'Olimpiada'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {rec.type === 'İntizam' ? (
                            <ShieldAlert className="w-3.5 h-3.5" />
                          ) : (
                            <Award className="w-3.5 h-3.5" />
                          )}
                          <span>{localizeDisciplineType(rec.type, lang)}</span>
                        </span>
                        <span className="font-mono text-slate-500">
                          {rec.date} · {rec.issuedBy}
                        </span>
                      </div>

                      <div className="font-display font-bold text-base text-[#0F172A] dark:text-white">
                        {rec.studentName} ({clsName}) — {rec.title}
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-300">
                        {rec.description}
                      </p>

                      {rec.type !== 'İntizam' && (
                        <div className="pt-1">
                          {rec.publishedToHonors ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="w-4 h-4" />
                              <span>{tr(lang, 'Ana səhifə şərəf lövhəsində dərc edilib', 'Опубликовано на доске почёта', 'Published on public honor roll')}</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                publishDisciplineToHonors(rec.id, {
                                  fullName: rec.studentName,
                                  className: clsName,
                                  achievement: rec.title,
                                  metric: rec.type === 'Olimpiada' ? 'Medalçı' : 'Fərqlənmə',
                                  category:
                                    rec.type === 'Olimpiada'
                                      ? 'Olimpiada'
                                      : 'Akademik fərqlənmə',
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>{tr(lang, 'Şərəf lövhəsinə əlavə et', 'Добавить на доску почёта', 'Add to honor roll')}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 font-display font-bold text-base">
            {tr(lang, 'Ana səhifə şərəf lövhəsi (Fəxrlərimiz)', 'Доска почёта на главной (Гордость лицея)', 'Public honor roll')} — {state.honors.length} {tr(lang, 'şagird', 'учеников', 'students')}
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.honors.map((h) => (
              <div
                key={h.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <div className="font-display font-bold text-base text-[#0F172A] dark:text-white">
                    {h.fullName} · <span className="text-slate-500 font-normal text-sm">{h.className}</span>
                  </div>
                  <div className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                    {h.achievement}
                  </div>
                </div>
                <div className="text-xs font-mono font-bold text-[#2563EB] dark:text-blue-400 shrink-0">
                  {localizeHonorCategory(h.category, lang)} · {h.metric}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
