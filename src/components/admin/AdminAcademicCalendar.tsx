import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { localizeSubject, tr } from '../../i18n/localize';

export const AdminAcademicCalendar: React.FC = () => {
  const { state, addExam, deleteExam, lang } = useSchool();
  const [classFilter, setClassFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'KSQ' | 'BSQ'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Form state
  const [classId, setClassId] = useState(state.classes[0]?.id || '');
  const [subject, setSubject] = useState('Riyaziyyat');
  const [type, setType] = useState<'KSQ' | 'BSQ'>('KSQ');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('2026-12-18');
  const [time, setTime] = useState('09:50');
  const [room, setRoom] = useState('204');
  const [topics, setTopics] = useState('');

  // Detect any (classId, date) with > 2 summatives
  const conflictsMap = useMemo(() => {
    const counts = new Map<string, number>();
    state.exams.forEach((ex) => {
      const key = `${ex.classId}__${ex.date}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return counts;
  }, [state.exams]);

  const conflictList = useMemo(() => {
    const list: { className: string; date: string; count: number }[] = [];
    conflictsMap.forEach((count, key) => {
      if (count > 2) {
        const [cid, dt] = key.split('__');
        const clsName = state.classes.find((c) => c.id === cid)?.name || cid;
        list.push({ className: clsName, date: dt, count });
      }
    });
    return list;
  }, [conflictsMap, state.classes]);

  const effectiveClassId = classId || state.classes[0]?.id || '';
  const formDayExistingCount = conflictsMap.get(`${effectiveClassId}__${date}`) || 0;
  const willTriggerConflict = formDayExistingCount >= 2;

  const filteredExams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.exams
      .filter((ex) => {
        if (classFilter !== 'ALL' && ex.classId !== classFilter) return false;
        if (typeFilter !== 'ALL' && ex.type !== typeFilter) return false;
        if (
          q &&
          !ex.title.toLowerCase().includes(q) &&
          !ex.subject.toLowerCase().includes(q) &&
          !localizeSubject(ex.subject, lang).toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [state.exams, classFilter, typeFilter, searchQuery, lang]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !effectiveClassId) return;
    addExam({
      classId: effectiveClassId,
      subject,
      type,
      title: title.trim(),
      date,
      time,
      room: room.trim() || '204',
      topics: topics.trim() || tr(lang, 'Ümumiləşdirici summativ qiymətləndirmə', 'Обобщающее суммативное оценивание', 'Comprehensive summative assessment'),
    });
    setTitle('');
    setTopics('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-foreground dark:text-white flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-primary" />
          <span>{tr(lang, 'Akademik təqvim və KSQ / BSQ cədvəli', 'Академический календарь и расписание МСО / БСО', 'Academic calendar & KSQ / BSQ schedule')}</span>
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {tr(
            lang,
            'Summativ qiymətləndirmə tarixlərini planlayın və sinif üzrə gündəlik imtahan yüklənməsinə nəzarət edin',
            'Планируйте даты суммативных работ и контролируйте ежедневную экзаменационную нагрузку классов',
            'Schedule summative assessments and monitor daily exam load per class'
          )}
        </p>
      </div>

      {/* Automatic Conflict Detection Banner */}
      {conflictList.length > 0 && (
        <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs">
            <div className="font-bold text-amber-900 dark:text-amber-200">
              {tr(
                lang,
                'Avtomatik yüklənmə xəbərdarlığı: eyni gündə 2-dən çox summativ aşkarlandı!',
                'Предупреждение о перегрузке: обнаружено более 2 суммативных работ в один день!',
                'Automatic overload alert: more than 2 summatives scheduled on the same day!'
              )}
            </div>
            <div className="text-amber-800 dark:text-amber-300">
              {conflictList
                .map((c) => `${c.className} (${c.date}: ${c.count} ${tr(lang, 'imtahan', 'экз.', 'exams')})`)
                .join(' · ')}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Create Exam Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 h-fit"
        >
          <div className="flex items-center gap-2 font-display font-bold text-base">
            <Plus className="w-4 h-4 text-primary" />
            <span>{tr(lang, 'Yeni KSQ / BSQ planla', 'Запланировать МСО / БСО', 'Schedule new KSQ / BSQ')}</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Sinif', 'Класс', 'Class')}</label>
              <select
                value={effectiveClassId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-background dark:bg-slate-950 text-xs font-semibold"
              >
                {state.classes.length === 0 ? (
                  <option value="">{tr(lang, 'Sinif yoxdur', 'Нет классов', 'No classes')}</option>
                ) : (
                  state.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Növ', 'Тип', 'Type')}</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as 'KSQ' | 'BSQ')}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-background dark:bg-slate-950 text-xs font-semibold"
              >
                <option value="KSQ">KSQ</option>
                <option value="BSQ">BSQ</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">{tr(lang, 'Fənn', 'Предмет', 'Subject')}</label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-background dark:bg-slate-950 text-sm"
            >
              {[
                'Riyaziyyat',
                'Fizika',
                'İnformatika',
                'Azərbaycan dili',
                'Kimya',
                'Biologiya',
                'İngilis dili',
                'Tarix',
                'Coğrafiya',
              ].map((s) => (
                <option key={s} value={s}>
                  {localizeSubject(s, lang)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">{tr(lang, 'Başlıq', 'Название', 'Title')}</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={tr(lang, 'Məs: BSQ I yarımil', 'Напр.: БСО I полугодие', 'e.g. BSQ Term I')}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-background dark:bg-slate-950 text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Tarix', 'Дата', 'Date')}</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-background dark:bg-slate-950 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Saat', 'Время', 'Time')}</label>
              <input
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-background dark:bg-slate-950 font-mono text-xs"
              />
            </div>
          </div>

          {willTriggerConflict && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                {tr(
                  lang,
                  `Diqqət: Bu sinfin seçilmiş tarixdə artıq ${formDayExistingCount} summativi var. Əlavə etsəniz gündəlik norma (2 summativ) aşılacaq.`,
                  `Внимание: у этого класса на выбранную дату уже назначено ${formDayExistingCount} суммативных работ. Превышение дневной нормы (2).`,
                  `Warning: This class already has ${formDayExistingCount} summatives on this date. Adding another exceeds the daily limit (2).`
                )}
              </span>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Otaq', 'Кабинет', 'Room')}</label>
              <input
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-background dark:bg-slate-950 font-mono text-xs"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Mövzular', 'Темы', 'Topics')}</label>
              <input
                type="text"
                value={topics}
                onChange={(e) => setTopics(e.target.value)}
                placeholder={tr(lang, 'Bölmə 1-3', 'Разделы 1–3', 'Units 1–3')}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-background dark:bg-slate-950 text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-primary dark:bg-primary text-white text-sm font-semibold"
          >
            {tr(lang, 'Təqvimə əlavə et', 'Добавить в календарь', 'Add to calendar')}
          </button>
        </form>

        {/* Scheduled Exams Table */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <span className="font-display font-bold text-base">
              {tr(lang, 'Planlaşdırılmış imtahanlar', 'Запланированные экзамены', 'Scheduled exams')} ({filteredExams.length})
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={tr(lang, 'Fənn / başlıq...', 'Предмет / назв...', 'Subject / title...')}
                  className="pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-background dark:bg-slate-950 text-xs w-36"
                />
              </div>
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-background dark:bg-slate-950 text-xs font-semibold"
              >
                <option value="ALL">{tr(lang, 'Bütün siniflər', 'Все классы', 'All classes')}</option>
                {state.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'ALL' | 'KSQ' | 'BSQ')}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-background dark:bg-slate-950 text-xs font-semibold"
              >
                <option value="ALL">KSQ + BSQ</option>
                <option value="KSQ">{tr(lang, 'Yalnız KSQ', 'Только KSQ', 'KSQ only')}</option>
                <option value="BSQ">{tr(lang, 'Yalnız BSQ', 'Только BSQ', 'BSQ only')}</option>
              </select>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredExams.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {tr(lang, 'Seçilmiş filtr üzrə imtahan tapılmadı.', 'Экзамены по выбранному фильтру не найдены.', 'No exams match this filter.')}
              </div>
            ) : (
              filteredExams.map((ex) => {
                const clsName =
                  state.classes.find((c) => c.id === ex.classId)?.name || ex.classId;
                const dayCount = conflictsMap.get(`${ex.classId}__${ex.date}`) || 0;
                const isConflict = dayCount > 2;

                return (
                  <div
                    key={ex.id}
                    className={`px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isConflict ? 'bg-amber-50/50 dark:bg-amber-950/15' : ''
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`font-mono font-bold ${
                            ex.type === 'BSQ'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-primary dark:text-blue-400'
                          }`}
                        >
                          {ex.type}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="font-semibold">{clsName}</span>
                        <span className="text-slate-400">·</span>
                        <span>{localizeSubject(ex.subject, lang)}</span>
                        {isConflict && (
                          <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>
                              {tr(lang, `Eyni gündə ${dayCount} summativ`, `${dayCount} суммат. в один день`, `${dayCount} summatives on same day`)}
                            </span>
                          </span>
                        )}
                      </div>
                      <div className="font-semibold text-sm text-foreground dark:text-white">
                        {ex.title}
                      </div>
                      <div className="text-xs text-slate-500">
                        <span className="font-mono tabular-nums">
                          {ex.date} · {ex.time} · {tr(lang, 'Otaq', 'Каб.', 'Room')} {ex.room}
                        </span>{' '}
                        · {ex.topics}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => deleteExam(ex.id)}
                      aria-label={tr(lang, 'İmtahanı sil', 'Удалить экзамен', 'Delete exam')}
                      className="p-2 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 self-start sm:self-center shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
