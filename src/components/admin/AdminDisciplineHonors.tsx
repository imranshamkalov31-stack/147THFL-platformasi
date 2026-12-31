import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Search, ShieldAlert, Sparkles, Trophy, UserCheck, X } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { DisciplinePraiseRecord, DisciplineRecordType } from '../../types/school';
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
  const [publishTarget, setPublishTarget] = useState<{ rec: DisciplinePraiseRecord; clsName: string } | null>(null);
  const [honorMetric, setHonorMetric] = useState('');
  const [honorCategory, setHonorCategory] = useState('');
  const [honorCompetition, setHonorCompetition] = useState('');
  const [honorMentor, setHonorMentor] = useState('');
  const [honorYear, setHonorYear] = useState('2026–2027');
  const [honorDescription, setHonorDescription] = useState('');
  const [honorHighlights, setHonorHighlights] = useState('');

  const openPublishModal = (rec: DisciplinePraiseRecord, clsName: string) => {
    setPublishTarget({ rec, clsName });
    setHonorMetric(rec.type === 'Olimpiada' ? 'Medalçı' : 'Fərqlənmə');
    setHonorCategory(rec.type === 'Olimpiada' ? 'Olimpiada' : 'Akademik fərqlənmə');
    setHonorCompetition('');
    setHonorMentor(rec.issuedBy || '');
    setHonorYear(rec.date ? rec.date.slice(0, 4) : '2026–2027');
    setHonorDescription(rec.description || '');
    setHonorHighlights('');
  };

  const handleConfirmPublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!publishTarget) return;
    const { rec, clsName } = publishTarget;
    const highlights = honorHighlights
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    publishDisciplineToHonors(rec.id, {
      fullName: rec.studentName,
      className: clsName,
      achievement: rec.title,
      metric: honorMetric.trim() || (rec.type === 'Olimpiada' ? 'Medalçı' : 'Fərqlənmə'),
      category: honorCategory.trim() || (rec.type === 'Olimpiada' ? 'Olimpiada' : 'Akademik fərqlənmə'),
      description: honorDescription.trim() || rec.description,
      competition: honorCompetition.trim() || undefined,
      mentorName: honorMentor.trim() || undefined,
      year: honorYear.trim() || undefined,
      highlights: highlights.length > 0 ? highlights : undefined,
    });
    setPublishTarget(null);
  };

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
          <h2 className="font-display text-xl font-bold text-[#1F2430] dark:text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-[#2563EB]" />
            <span>{tr(lang, 'İntizam, tərif və şərəf lövhəsi', 'Дисциплина, похвала и доска почёта', 'Discipline, honors & awards board')}</span>
          </h2>
          <p className="text-sm text-[#7A8296] dark:text-slate-300">
            {tr(
              lang,
              'Təşəkkürnamə, olimpiada uğuru, intizam qeydləri və şərəf lövhəsi.',
              'Благодарности, олимпиадные успехи, замечания и доска почёта.',
              'Commendations, olympiad merits, discipline notes, and honor roll.'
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
              className="pl-9 pr-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs w-48"
            />
          </div>

          <div className="inline-flex items-center p-1 rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B]">
            <button
              type="button"
              onClick={() => setSubTab('records')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                subTab === 'records'
                  ? 'bg-[#5B6CF9] dark:bg-[#2563EB] text-white'
                  : 'text-[#7A8296] dark:text-slate-300'
              }`}
            >
              {tr(lang, 'Qeydiyyat', 'Записи', 'Records')} ({state.disciplineRecords.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('honors')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                subTab === 'honors'
                  ? 'bg-[#5B6CF9] dark:bg-[#2563EB] text-white'
                  : 'text-[#7A8296] dark:text-slate-300'
              }`}
            >
              {tr(lang, 'Şərəf lövhəsi', 'Доска почёта', 'Honor roll')} ({state.honors.length})
            </button>
          </div>
        </div>
      </div>

      {subTab === 'records' ? (
        <div className="grid grid-cols-1 @4xl:grid-cols-12 gap-5">
          <form
            onSubmit={handleCreate}
            className="@4xl:col-span-5 rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-4 h-fit"
          >
            <h3 className="font-display font-bold text-base">
              {tr(lang, 'Yeni tərif / intizam qeydi', 'Новая запись о похвале / дисциплине', 'New commendation / discipline entry')}
            </h3>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Şagird', 'Ученик', 'Student')}</label>
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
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
                className="w-full px-3 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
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
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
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
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] text-white text-sm font-semibold"
            >
              {tr(lang, 'Qeyd et və valideyni məlumatlandır', 'Сохранить и уведомить родителя', 'Save & notify parent')}
            </button>
          </form>

          <div className="@4xl:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['ALL', 'Tərif', 'Olimpiada', 'İntizam'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                    typeFilter === t
                      ? 'bg-[#5B6CF9] dark:bg-[#2563EB] border-transparent text-white'
                      : 'border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-[#7A8296] dark:text-slate-300'
                  }`}
                >
                  {t === 'ALL' ? tr(lang, 'Hamısı', 'Все', 'All') : localizeDisciplineType(t, lang)}
                </button>
              ))}
            </div>

            <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRecords.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#7A8296]">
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
                        <span className="text-[#7A8296]">
                          {rec.date} · {rec.issuedBy}
                        </span>
                      </div>

                      <div className="font-display font-bold text-base text-[#1F2430] dark:text-white">
                        {rec.studentName} ({clsName}) — {rec.title}
                      </div>
                      <p className="text-sm text-[#7A8296] dark:text-slate-300">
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
                              onClick={() => openPublishModal(rec, clsName)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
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
        <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-[#28324A] font-display font-bold text-base">
            {tr(lang, 'Ana səhifə şərəf lövhəsi (Fəxrlərimiz)', 'Доска почёта на главной (Гордость лицея)', 'Public honor roll')} — {state.honors.length} {tr(lang, 'şagird', 'учеников', 'students')}
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.honors.map((h) => (
              <div
                key={h.id}
                className="px-5 py-4 flex flex-col gap-2"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="font-display font-bold text-base text-[#1F2430] dark:text-white">
                      {h.fullName} · <span className="text-[#7A8296] font-normal text-sm">{h.className}</span>
                    </div>
                    <div className="text-sm font-medium text-[#1F2430] dark:text-slate-200 mt-0.5">
                      {h.achievement}
                    </div>
                  </div>
                  <div className="text-xs font-bold text-[#2563EB] dark:text-blue-400 shrink-0">
                    {localizeHonorCategory(h.category, lang)} · {h.metric}
                  </div>
                </div>
                {h.description && (
                  <p className="text-xs text-[#7A8296] dark:text-slate-300 leading-relaxed">
                    {h.description}
                  </p>
                )}
                {(h.competition || h.mentorName || h.year) && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#7A8296] dark:text-slate-400">
                    {h.competition && (
                      <span className="inline-flex items-center gap-1">
                        <Trophy className="w-3.5 h-3.5 text-amber-500" />
                        <span>{h.competition}</span>
                      </span>
                    )}
                    {h.mentorName && (
                      <span className="inline-flex items-center gap-1">
                        <UserCheck className="w-3.5 h-3.5 text-[#5B6CF9]" />
                        <span>{h.mentorName}</span>
                      </span>
                    )}
                    {h.year && <span>{h.year}</span>}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {publishTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setPublishTarget(null)}
        >
          <form
            onSubmit={handleConfirmPublish}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-lg text-[#1F2430] dark:text-white">
                  {tr(lang, 'Fəxrlərimiz bölməsinə əlavə et', 'Добавить в Гордость лицея', 'Publish to honor roll')}
                </h3>
                <p className="text-xs text-[#7A8296] dark:text-slate-400 mt-0.5">
                  {publishTarget.rec.studentName} ({publishTarget.clsName}) — {publishTarget.rec.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPublishTarget(null)}
                className="p-1.5 rounded-lg text-[#7A8296] hover:bg-[#F7F8FC] dark:hover:bg-slate-800"
                aria-label={tr(lang, 'Bağla', 'Закрыть', 'Close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {tr(lang, 'Nəticə / dərəcə', 'Результат / награда', 'Award / metric')}
                </label>
                <input
                  type="text"
                  required
                  value={honorMetric}
                  onChange={(e) => setHonorMetric(e.target.value)}
                  placeholder={tr(lang, 'Məs: Qızıl medal, 1-ci yer', 'Напр.: Золотая медаль, 1 место', 'e.g. Gold medal, 1st place')}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {tr(lang, 'Tədris ili', 'Учебный год', 'Year')}
                </label>
                <input
                  type="text"
                  value={honorYear}
                  onChange={(e) => setHonorYear(e.target.value)}
                  placeholder="2026–2027"
                  className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {tr(lang, 'Yarış / tədbir (istəyə bağlı)', 'Конкурс / олимпиада', 'Competition / event')}
                </label>
                <input
                  type="text"
                  value={honorCompetition}
                  onChange={(e) => setHonorCompetition(e.target.value)}
                  placeholder={tr(lang, 'Məs: Respublika Fənn Olimpiadası', 'Напр.: Республиканская олимпиада', 'e.g. National Olympiad')}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {tr(lang, 'Rəhbər müəllim (istəyə bağlı)', 'Наставник', 'Mentor teacher')}
                </label>
                <input
                  type="text"
                  value={honorMentor}
                  onChange={(e) => setHonorMentor(e.target.value)}
                  placeholder={tr(lang, 'Müəllimin adı', 'Имя учителя', 'Teacher name')}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Kateqoriya', 'Категория', 'Category')}
              </label>
              <input
                type="text"
                value={honorCategory}
                onChange={(e) => setHonorCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Ətraflı məlumat', 'Подробное описание', 'Full description')}
              </label>
              <textarea
                rows={3}
                value={honorDescription}
                onChange={(e) => setHonorDescription(e.target.value)}
                placeholder={tr(lang, 'Şagirdin nailiyyəti və hazırlıq yolu haqqında ətraflı məlumat...', 'Расскажите подробнее об успехе ученика...', 'Share the story behind this achievement...')}
                className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Əsas göstəricilər (hər sətirdə biri, istəyə bağlı)', 'Ключевые показатели (по одному на строку)', 'Highlights (one per line, optional)')}
              </label>
              <textarea
                rows={2}
                value={honorHighlights}
                onChange={(e) => setHonorHighlights(e.target.value)}
                placeholder={tr(lang, 'Məs: Finalda 100/100 bal\nÖlkə üzrə 1-ci yer', 'Напр.: 100/100 в финале\n1-е место по стране', 'e.g. 100/100 in finals')}
                className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPublishTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 text-xs font-semibold text-[#7A8296] dark:text-slate-300"
              >
                {tr(lang, 'Ləğv et', 'Отмена', 'Cancel')}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{tr(lang, 'Ana səhifədə dərc et', 'Опубликовать на главной', 'Publish')}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
