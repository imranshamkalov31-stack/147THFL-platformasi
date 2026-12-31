import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckSquare,
  ClipboardPlus,
  Download,
  GraduationCap,
  MessageSquare,
  Printer,
  Search,
  Send,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { SchoolClass, SchoolUser } from '../../types/school';
import { localizeMessageType, localizeStatus, tr } from '../../i18n/localize';
import { downloadCSV } from '../../utils/grading';

interface TeacherHomeroomPanelProps {
  manageableClasses: SchoolClass[];
  homeroomClassId: string;
  onChangeManagedClass: (classId: string) => void;
  onQuickJump: (tab: string, classId?: string) => void;
  onOpenTranscript: (student: SchoolUser) => void;
}

export const TeacherHomeroomPanel: React.FC<TeacherHomeroomPanelProps> = ({
  manageableClasses,
  homeroomClassId,
  onChangeManagedClass,
  onQuickJump,
  onOpenTranscript,
}) => {
  const { state, currentUser, replyParentMessage, sendBroadcastToParents, lang } = useSchool();
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [classSearch, setClassSearch] = useState('');

  const homeroomClass = useMemo(
    () => state.classes.find((c) => c.id === homeroomClassId),
    [state.classes, homeroomClassId]
  );

  const homeroomStudents = useMemo(
    () =>
      state.users.filter((u) => u.role === 'student' && !u.archived && u.classId === homeroomClassId),
    [state.users, homeroomClassId]
  );

  const parentByStudentId = useMemo(() => {
    const map = new Map<string, SchoolUser>();
    state.users.forEach((u) => {
      if (u.role !== 'parent' || u.archived) return;
      (u.childIds || []).forEach((cid) => map.set(cid, u));
    });
    homeroomStudents.forEach((st) => {
      if (!map.has(st.id) && st.parentId) {
        const p = state.users.find((u) => u.id === st.parentId && !u.archived);
        if (p) map.set(st.id, p);
      }
    });
    return map;
  }, [state.users, homeroomStudents]);

  const filteredHomeroomStudents = useMemo(() => {
    const q = classSearch.trim().toLowerCase();
    if (!q) return homeroomStudents;
    return homeroomStudents.filter((st) => {
      const parent = parentByStudentId.get(st.id);
      return (
        st.fullName.toLowerCase().includes(q) ||
        st.email.toLowerCase().includes(q) ||
        (parent?.fullName || '').toLowerCase().includes(q)
      );
    });
  }, [homeroomStudents, classSearch, parentByStudentId]);

  const homeroomMessages = useMemo(
    () =>
      state.messages.filter(
        (m) => m.classId === homeroomClassId || m.recipientTeacherId === currentUser?.id
      ),
    [state.messages, homeroomClassId, currentUser?.id]
  );

  const pendingHomeroomMessagesCount = useMemo(
    () => homeroomMessages.filter((m) => m.status === 'Gözləmədə').length,
    [homeroomMessages]
  );

  const homeroomStatsMap = useMemo(() => {
    const studentIdSet = new Set(homeroomStudents.map((s) => s.id));
    const attStatsByStudent = new Map<string, { pres: number; abs: number; exc: number }>();

    state.attendance.forEach((a) => {
      if (!studentIdSet.has(a.studentId)) return;
      const stat = attStatsByStudent.get(a.studentId) || { pres: 0, abs: 0, exc: 0 };
      if (a.status === 'present') stat.pres += 1;
      else if (a.status === 'absent') stat.abs += 1;
      else if (a.status === 'excused') stat.exc += 1;
      attStatsByStudent.set(a.studentId, stat);
    });

    const result = new Map<string, { pres: number; abs: number; exc: number }>();
    homeroomStudents.forEach((st) => {
      result.set(st.id, attStatsByStudent.get(st.id) || { pres: 0, abs: 0, exc: 0 });
    });
    return result;
  }, [homeroomStudents, state.attendance]);

  const classAttendanceRate = useMemo(() => {
    let total = 0;
    let present = 0;
    homeroomStatsMap.forEach((v) => {
      total += v.pres + v.abs + v.exc;
      present += v.pres + v.exc;
    });
    if (total === 0) return 100;
    return Math.round((present / total) * 100);
  }, [homeroomStatsMap]);

  const handleExportHomeroomCSV = () => {
    const rows: string[][] = [
      [
        tr(lang, 'Sinif', 'Класс', 'Class'),
        tr(lang, 'Şagirdin adı soyadı', 'ФИО ученика', 'Student full name'),
        tr(lang, 'İştirak', 'Присутствие', 'Present'),
        tr(lang, 'Üzrsüz qayıb', 'Неуваж. пропуски', 'Unexcused'),
        tr(lang, 'Üzrlü qayıb', 'Уваж. пропуски', 'Excused'),
      ],
    ];
    homeroomStudents.forEach((st) => {
      const atts = state.attendance.filter((a) => a.studentId === st.id);
      rows.push([
        homeroomClass?.name || '',
        st.fullName,
        String(atts.filter((a) => a.status === 'present').length),
        String(atts.filter((a) => a.status === 'absent').length),
        String(atts.filter((a) => a.status === 'excused').length),
      ]);
    });
    downloadCSV(
      `147THFL_${tr(lang, 'Sinif_Hesabati', 'Otchet_Klassa', 'Class_Report')}_${(homeroomClass?.name || 'Class').replace(/\s+/g, '_')}.csv`,
      rows
    );
  };

  const handleSendBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastBody.trim()) return;
    sendBroadcastToParents(homeroomClassId, broadcastTitle.trim(), broadcastBody.trim());
    setBroadcastTitle('');
    setBroadcastBody('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold text-[#1F2430] dark:text-white">
              {tr(lang, 'Sinifim', 'Мой класс', 'My class')} · {homeroomClass?.name || '—'}
            </h1>
            {homeroomClassId === currentUser?.homeroomClassId && (
              <span className="px-2.5 py-0.5 rounded-xl bg-[#ECEEFF] dark:bg-[#5B6CF9]/20 text-[#4656E8] dark:text-indigo-200 text-[11px] font-bold">
                {tr(lang, 'Sinif rəhbəri', 'Классный руководитель', 'Homeroom')}
              </span>
            )}
          </div>
          <p className="text-sm text-[#7A8296] dark:text-slate-300">
            {tr(
              lang,
              'Şagird siyahısı, valideyn əlaqələri, davamiyyət nəzarəti və sinif bildirişlərini bir yerdən idarə edin.',
              'Управляйте списком учеников, контактами родителей, посещаемостью и уведомлениями класса.',
              'Manage students, parent contacts, attendance, and class notices in one place.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {manageableClasses.length > 1 && (
            <select
              value={homeroomClassId}
              onChange={(e) => onChangeManagedClass(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-sm font-semibold text-[#1F2430] dark:text-white"
            >
              {manageableClasses.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                  {cls.id === currentUser?.homeroomClassId
                    ? ` (${tr(lang, 'Rəhbər olduğum', 'Мой класс', 'Homeroom')})`
                    : ''}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={handleExportHomeroomCSV}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#5B6CF9] hover:bg-[#4656E8] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>{tr(lang, 'Hesabat (CSV)', 'Отчёт (CSV)', 'Export CSV')}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-4">
          <div className="text-xs font-semibold text-[#7A8296] dark:text-slate-400">
            {tr(lang, 'Şagird sayı', 'Учеников', 'Students')}
          </div>
          <div className="font-display text-2xl font-extrabold text-[#1F2430] dark:text-white mt-1 tabular-nums">
            {homeroomStudents.length}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-4">
          <div className="text-xs font-semibold text-[#7A8296] dark:text-slate-400">
            {tr(lang, 'Otaq / Bölmə', 'Кабинет / Сектор', 'Room / Section')}
          </div>
          <div className="font-display text-xl font-extrabold text-[#1F2430] dark:text-white mt-1">
            {homeroomClass?.room || '—'} · {homeroomClass?.section || 'Az'}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-4">
          <div className="text-xs font-semibold text-[#7A8296] dark:text-slate-400">
            {tr(lang, 'Davamiyyət faizi', 'Посещаемость', 'Attendance rate')}
          </div>
          <div className="font-display text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {classAttendanceRate}%
          </div>
        </div>
        <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-4">
          <div className="text-xs font-semibold text-[#7A8296] dark:text-slate-400">
            {tr(lang, 'Gözləyən müraciətlər', 'Ожидают ответа', 'Pending requests')}
          </div>
          <div className="font-display text-2xl font-extrabold text-[#5B6CF9] dark:text-indigo-300 mt-1 tabular-nums">
            {pendingHomeroomMessagesCount}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {[
          { tab: 'diary', label: tr(lang, 'Gündəlik yaz', 'Открыть дневник', 'Open diary'), icon: BookOpen },
          { tab: 'journal', label: tr(lang, 'KSQ / BSQ yaz', 'МСО / БСО', 'KSQ / BSQ'), icon: GraduationCap },
          { tab: 'attendance', label: tr(lang, 'Davamiyyət yaz', 'Отметить посещаемость', 'Take attendance'), icon: CheckSquare },
          { tab: 'tasks', label: tr(lang, 'Tapşırıq və imtahan', 'Задания и экзамены', 'Tasks & exams'), icon: ClipboardPlus },
        ].map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.tab}
              type="button"
              onClick={() => onQuickJump(action.tab, homeroomClassId || undefined)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] hover:border-[#5B6CF9] hover:text-[#5B6CF9] dark:hover:text-indigo-300 text-xs font-semibold text-[#1F2430] dark:text-slate-200 transition-colors"
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{action.label}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 @4xl:grid-cols-12 gap-5">
        <div className="@4xl:col-span-7 rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-[#28324A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="font-display font-bold">
              {tr(lang, 'Sinif şagirdləri və valideynlər', 'Ученики класса и родители', 'Class roster & parents')} ({filteredHomeroomStudents.length})
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#9AA3B5] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={classSearch}
                onChange={(e) => setClassSearch(e.target.value)}
                placeholder={tr(lang, 'Şagird və ya valideyn axtar...', 'Поиск ученика или родителя...', 'Search student or parent...')}
                className="w-full sm:w-56 pl-8 pr-3 py-1.5 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[520px]">
              <thead>
                <tr className="border-b border-slate-100 dark:border-[#28324A] text-xs text-[#7A8296]">
                  <th className="py-3 px-5">{tr(lang, 'Şagird', 'Ученик', 'Student')}</th>
                  <th className="py-3 px-4">{tr(lang, 'Valideyn əlaqəsi', 'Контакт родителя', 'Parent contact')}</th>
                  <th className="py-3 px-4 text-right">{tr(lang, 'Qayıb', 'Пропуски', 'Absences')}</th>
                  <th className="py-3 px-4 text-right">{tr(lang, 'Əməliyyat', 'Действия', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredHomeroomStudents.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-xs text-[#7A8296]">
                      {tr(lang, 'Uyğun şagird tapılmadı.', 'Ученики не найдены.', 'No matching students found.')}
                    </td>
                  </tr>
                ) : (
                  filteredHomeroomStudents.map((st) => {
                    const stats = homeroomStatsMap.get(st.id) || { pres: 0, abs: 0, exc: 0 };
                    const parent = parentByStudentId.get(st.id);
                    return (
                      <tr key={st.id} className="hover:bg-[#F7F8FC]/60 dark:hover:bg-slate-800/30">
                        <td className="py-3 px-5">
                          <div className="font-semibold text-[#1F2430] dark:text-white">{st.fullName}</div>
                          <div className="text-[11px] text-[#7A8296] dark:text-slate-400">
                            {st.phone || st.email}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          {parent ? (
                            <div>
                              <div className="text-xs font-semibold text-[#1F2430] dark:text-slate-200">
                                {parent.fullName}
                              </div>
                              <div className="text-[11px] text-[#7A8296] dark:text-slate-400">
                                {parent.phone || parent.email}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-[#9AA3B5]">
                              {tr(lang, 'Təyin edilməyib', 'Не указан', 'Not assigned')}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-xs">
                          <span className={stats.abs > 0 ? 'font-bold text-rose-600 dark:text-rose-400' : ''}>
                            {stats.abs}
                          </span>
                          {' / '}
                          <span className="text-[#7A8296]">{stats.exc}</span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onQuickJump('chat')}
                              title={tr(lang, 'Yazışma', 'Сообщение', 'Message')}
                              className="inline-flex items-center justify-center p-1.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 text-[#5B6CF9] hover:bg-[#ECEEFF] dark:hover:bg-slate-800 transition-colors"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenTranscript(st)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E8ECF5] dark:border-slate-700 text-xs font-semibold text-[#5B6CF9] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>PDF</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <form
          onSubmit={handleSendBroadcast}
          className="@4xl:col-span-5 rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-4"
        >
          <h2 className="font-display font-bold text-base">
            {tr(lang, 'Sinif valideynlərinə bildiriş göndər', 'Отправить уведомление родителям класса', 'Send notice to class parents')}
          </h2>
          <input
            type="text"
            required
            value={broadcastTitle}
            onChange={(e) => setBroadcastTitle(e.target.value)}
            placeholder={tr(lang, 'Bildiriş başlığı (məs: valideyn iclası)', 'Заголовок (напр.: родительское собрание)', 'Notice title (e.g. parent meeting)')}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
          />
          <textarea
            rows={4}
            required
            value={broadcastBody}
            onChange={(e) => setBroadcastBody(e.target.value)}
            placeholder={tr(lang, 'Valideynlərə çatdırılacaq məlumat...', 'Текст сообщения для родителей...', 'Message to send to parents...')}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
          />
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#2563EB] text-white text-sm font-semibold"
          >
            <Send className="w-4 h-4" />
            <span>{tr(lang, 'Valideynlərə göndər', 'Отправить родителям', 'Send to parents')}</span>
          </button>
        </form>
      </div>

      <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-4">
        <h2 className="font-display font-bold text-base">
          {tr(lang, 'Valideyn müraciətləri və icazə ərizələri', 'Обращения и заявления родителей', 'Parent inquiries & excuse letters')}
        </h2>
        {homeroomMessages.length === 0 ? (
          <p className="text-sm text-[#7A8296]">
            {tr(lang, 'Hələlik müraciət daxil olmayıb.', 'Обращений пока не поступало.', 'No inquiries received yet.')}
          </p>
        ) : (
          <div className="space-y-3">
            {homeroomMessages.map((msg) => (
              <div
                key={msg.id}
                className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-[#F7F8FC] dark:bg-slate-950 p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#1F2430] dark:text-white">
                    {msg.parentName} ({tr(lang, 'Şagird:', 'Ученик:', 'Student:')} {msg.studentName}) ·{' '}
                    {localizeMessageType(msg.type, lang)}
                  </span>
                  <span className="text-[#7A8296]">
                    {msg.createdAt} · {tr(lang, 'Status:', 'Статус:', 'Status:')}{' '}
                    {localizeStatus(msg.status, lang)}
                  </span>
                </div>
                <div className="font-semibold text-sm">{msg.subject}</div>
                <p className="text-sm text-[#7A8296] dark:text-slate-300">{msg.body}</p>
                {msg.reply ? (
                  <div className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 rounded-lg px-3 py-2">
                    {tr(lang, 'Cavabınız:', 'Ваш ответ:', 'Your reply:')} {msg.reply}
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={replyDrafts[msg.id] || ''}
                      onChange={(e) => setReplyDrafts((p) => ({ ...p, [msg.id]: e.target.value }))}
                      placeholder={tr(lang, 'Cavabınızı yazın...', 'Напишите ответ...', 'Write your reply...')}
                      className="flex-1 px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        replyParentMessage(
                          msg.id,
                          replyDrafts[msg.id] ||
                            tr(lang, 'Müraciətiniz qəbul edildi və təsdiqləndi.', 'Ваше обращение принято и одобрено.', 'Your request has been received and approved.'),
                          msg.type === 'İcazə ərizəsi' ? 'Təsdiqləndi' : 'Cavablandı'
                        )
                      }
                      className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold shrink-0"
                    >
                      {tr(lang, 'Təsdiqlə və cavabla', 'Одобрить и ответить', 'Approve & reply')}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
