import React, { useMemo, useState } from 'react';
import { CalendarClock, Megaphone, Search, Send } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { AppointmentStatus } from '../../types/school';
import { localizeStatus, tr } from '../../i18n/localize';

export const AdminAppealsAndBroadcast: React.FC = () => {
  const { state, updateDirectorAppointment, sendUrgentBroadcast, lang } = useSchool();
  const [subTab, setSubTab] = useState<'appeals' | 'broadcast'>('appeals');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AppointmentStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Urgent Broadcast state
  const [scope, setScope] = useState<'all' | 'teachers' | 'class'>('all');
  const [classId, setClassId] = useState(state.classes[0]?.id || '');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');

  const filteredAppointments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.directorAppointments.filter((a) => {
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (
        q &&
        !a.parentName.toLowerCase().includes(q) &&
        !a.studentName.toLowerCase().includes(q) &&
        !a.topic.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.directorAppointments, statusFilter, searchQuery]);

  const urgentHistory = useMemo(
    () =>
      state.notifications
        .filter((n) => {
          const tl = n.title.toLowerCase();
          return tl.includes('elan') || tl.includes('объяв') || tl.includes('notice');
        })
        .slice(0, 10),
    [state.notifications]
  );

  const handleBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    sendUrgentBroadcast({
      scope,
      classId: scope === 'class' ? classId : undefined,
      title: title.trim(),
      message: message.trim(),
    });
    setTitle('');
    setMessage('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-[#2563EB]" />
            <span>{tr(lang, 'Valideyn müraciətləri və təcili elanlar', 'Обращения родителей и срочные объявления', 'Parent appeals & urgent broadcasts')}</span>
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {tr(
              lang,
              'Valideynlərin direktorla görüş təyinatlarını idarə edin və məktəb üzrə dərhal təcili elan göndərin',
              'Управляйте записью родителей к директору и отправляйте срочные объявления по лицею',
              'Manage parent appointments with the director and send instant school-wide broadcasts'
            )}
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setSubTab('appeals')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              subTab === 'appeals'
                ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {tr(lang, 'Görüş təyinatları', 'Запись на приём', 'Appointments')} ({state.directorAppointments.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('broadcast')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              subTab === 'broadcast'
                ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {tr(lang, 'Təcili elan göndər', 'Срочное объявление', 'Send urgent notice')}
          </button>
        </div>
      </div>

      {subTab === 'appeals' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={tr(lang, 'Valideyn, şagird və ya mövzu...', 'Родитель, ученик или тема...', 'Parent, student, or topic...')}
                className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-60"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | AppointmentStatus)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              <option value="ALL">{tr(lang, 'Bütün statuslar', 'Все статусы', 'All statuses')}</option>
              <option value="Gözləmədə">{localizeStatus('Gözləmədə', lang)}</option>
              <option value="Təsdiqləndi">{localizeStatus('Təsdiqləndi', lang)}</option>
              <option value="Tamamlandı">{localizeStatus('Tamamlandı', lang)}</option>
              <option value="Ləğv edildi">{localizeStatus('Ləğv edildi', lang)}</option>
            </select>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {filteredAppointments.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {tr(lang, 'Seçilmiş filtr üzrə görüş təyinatı tapılmadı.', 'Записи на приём не найдены.', 'No appointments match this filter.')}
              </div>
            ) : (
              filteredAppointments.map((app) => (
                <div key={app.id} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-xs text-slate-500">
                        <strong className="text-[#0F172A] dark:text-white">{app.parentName}</strong> ·{' '}
                        {tr(lang, 'Şagird:', 'Ученик:', 'Student:')} {app.studentName} ·{' '}
                        <span className="font-mono">
                          {app.preferredDate} {app.preferredTime}
                        </span>
                      </div>
                      <div className="font-display font-bold text-base mt-0.5">
                        {app.topic}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        app.status === 'Təsdiqləndi' || app.status === 'Tamamlandı'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : app.status === 'Ləğv edildi'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {localizeStatus(app.status, lang)}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-300">{app.notes}</p>

                  {app.directorReply && (
                    <div className="rounded-xl bg-blue-500/10 px-3.5 py-2 text-xs text-[#1E3A8A] dark:text-blue-300">
                      {tr(lang, 'Cavabınız:', 'Ваш ответ:', 'Your reply:')} {app.directorReply}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={replyDrafts[app.id] ?? app.directorReply ?? ''}
                      onChange={(e) =>
                        setReplyDrafts((p) => ({ ...p, [app.id]: e.target.value }))
                      }
                      placeholder={tr(lang, 'Görüş tarixi və ya cavab qeydi...', 'Дата встречи или комментарий...', 'Meeting time or reply note...')}
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs"
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateDirectorAppointment(
                            app.id,
                            'Təsdiqləndi',
                            replyDrafts[app.id] || tr(lang, 'Görüş təyin olunan vaxtda təsdiqləndi.', 'Встреча подтверждена на назначенное время.', 'Appointment confirmed for the scheduled time.')
                          )
                        }
                        className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                      >
                        {tr(lang, 'Təsdiqlə', 'Подтвердить', 'Confirm')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateDirectorAppointment(
                            app.id,
                            'Tamamlandı',
                            replyDrafts[app.id] || app.directorReply || tr(lang, 'Görüş baş tutdu.', 'Встреча состоялась.', 'Meeting completed.')
                          )
                        }
                        className="px-3 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-semibold"
                      >
                        {localizeStatus('Tamamlandı', lang)}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateDirectorAppointment(
                            app.id,
                            'Ləğv edildi',
                            replyDrafts[app.id] || tr(lang, 'Görüş vaxtı dəyişdirildi.', 'Время встречи изменено.', 'Meeting time rescheduled.')
                          )
                        }
                        className="px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-xs font-semibold"
                      >
                        {tr(lang, 'Ləğv et', 'Отменить', 'Cancel')}
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleBroadcast}
            className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
          >
            <div className="flex items-center gap-2 font-display font-bold text-lg">
              <Megaphone className="w-5 h-5 text-rose-500" />
              <span>{tr(lang, 'Təcili elan yayımı', 'Рассылка срочного объявления', 'Urgent broadcast dispatch')}</span>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Hədəf auditoriya', 'Целевая аудитория', 'Target audience')}</label>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as 'all' | 'teachers' | 'class')}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-semibold"
              >
                <option value="all">{tr(lang, 'Bütün məktəb (şagirdlər, müəllimlər, valideynlər)', 'Вся школа (ученики, учителя, родители)', 'Entire school (students, teachers, parents)')}</option>
                <option value="teachers">{tr(lang, 'Yalnız müəllim heyəti', 'Только педагогический состав', 'Teaching staff only')}</option>
                <option value="class">{tr(lang, 'Seçilmiş sinif (şagirdlər və valideynlər)', 'Выбранный класс (ученики и родители)', 'Selected class (students & parents)')}</option>
              </select>
            </div>

            {scope === 'class' && (
              <div>
                <label className="block text-xs font-semibold mb-1">{tr(lang, 'Sinif', 'Класс', 'Class')}</label>
                <select
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-semibold"
                >
                  {state.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Elanın başlığı', 'Заголовок объявления', 'Notice title')}</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={tr(lang, 'Məs: Sabahkı dərs cədvəli haqqında mühüm bildiriş', 'Напр.: Важное уведомление о расписании на завтра', 'e.g. Important update regarding tomorrow’s schedule')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Elanın mətni', 'Текст объявления', 'Notice message')}</label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={tr(lang, 'Bütün istifadəçilərin bildiriş panelinə dərhal çatdırılacaq mətn...', 'Текст, который мгновенно появится в уведомлениях...', 'Text delivered immediately to recipients’ notification feed...')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold"
            >
              <Send className="w-4 h-4" />
              <span>{tr(lang, 'Təcili elanı dərhal göndər', 'Отправить срочное объявление', 'Send urgent notice now')}</span>
            </button>
          </form>

          <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 font-display font-bold text-base">
              {tr(lang, 'Son göndərilən bildirişlər', 'Последние отправленные уведомления', 'Recently sent notices')}
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {urgentHistory.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  {tr(lang, 'Hələlik təcili elan göndərilməyib.', 'Срочные объявления пока не отправлялись.', 'No urgent notices sent yet.')}
                </div>
              ) : (
                urgentHistory.map((n) => (
                  <div key={n.id} className="px-5 py-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#0F172A] dark:text-white">
                        {n.title}
                      </span>
                      <span className="font-mono text-slate-400 shrink-0">{n.date}</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">{n.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
