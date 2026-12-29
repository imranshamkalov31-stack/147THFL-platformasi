import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, CheckCheck, MessageSquare, Search, Send } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { SchoolUser } from '../types/school';
import { sanitizePlainText } from '../utils/sanitize';
import { localizeSubject, tr } from '../i18n/localize';

export const MessagingCenter: React.FC = () => {
  const {
    state,
    currentUser,
    sendChatMessage,
    markConversationRead,
    lang,
    t,
  } = useSchool();

  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  // Build role-relevant contact list
  const contacts = useMemo(() => {
    if (!currentUser) return [];
    const others = state.users.filter((u) => u.id !== currentUser.id);

    const describeContact = (u: SchoolUser): string => {
      if (u.role === 'admin') return t('roleAdmin');
      if (u.role === 'teacher') {
        const hr = u.homeroomClassId
          ? state.classes.find((c) => c.id === u.homeroomClassId)?.name
          : null;
        const subj = u.subject ? localizeSubject(u.subject, lang) : '';
        const teacherLabel = subj
          ? `${subj} ${t('roleTeacherSuffix')}`
          : tr(lang, 'Müəllim', 'Учитель', 'Teacher');
        return hr
          ? `${teacherLabel} · ${hr} ${t('roleHomeroomSuffix')}`
          : teacherLabel;
      }
      if (u.role === 'parent') {
        const kids = state.users
          .filter((k) => u.childIds?.includes(k.id))
          .map((k) => {
            const cls = state.classes.find((c) => c.id === k.classId)?.name;
            return `${k.fullName}${cls ? ` (${cls})` : ''}`;
          });
        return kids.length ? `${t('roleParent')} · ${kids.join(', ')}` : t('roleParent');
      }
      const cls = state.classes.find((c) => c.id === u.classId)?.name;
      return `${tr(lang, 'Şagird', 'Ученик', 'Student')}${cls ? ` · ${cls}` : ''}`;
    };

    let filtered = others;
    if (currentUser.role === 'parent') {
      filtered = others.filter((u) => u.role === 'teacher' || u.role === 'admin');
    } else if (currentUser.role === 'teacher') {
      filtered = others.filter(
        (u) => u.role === 'parent' || u.role === 'teacher' || u.role === 'admin'
      );
    } else if (currentUser.role === 'student') {
      filtered = others.filter((u) => u.role === 'teacher' || u.role === 'admin');
    }

    const q = sanitizePlainText(search, { maxLength: 100 }).toLowerCase();
    return filtered
      .map((u) => {
        const unread = state.chatMessages.filter(
          (m) =>
            m.senderId === u.id &&
            m.recipientId === currentUser.id &&
            !m.readByRecipient
        ).length;
        const convMsgs = state.chatMessages.filter(
          (m) =>
            (m.senderId === currentUser.id && m.recipientId === u.id) ||
            (m.senderId === u.id && m.recipientId === currentUser.id)
        );
        const lastMsg = convMsgs[convMsgs.length - 1];
        return {
          user: u,
          subtitle: describeContact(u),
          unread,
          lastMsg,
        };
      })
      .filter((item) =>
        !q
          ? true
          : item.user.fullName.toLowerCase().includes(q) ||
            item.subtitle.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (b.unread !== a.unread) return b.unread - a.unread;
        const aTime = a.lastMsg?.createdAt || '';
        const bTime = b.lastMsg?.createdAt || '';
        return bTime.localeCompare(aTime);
      });
  }, [state.users, state.classes, state.chatMessages, currentUser, search, lang, t]);

  const [selectedContactId, setSelectedContactId] = useState<string>(
    () => contacts[0]?.user.id || ''
  );

  const activeContact =
    contacts.find((c) => c.user.id === selectedContactId) || contacts[0] || null;

  const conversation = useMemo(() => {
    if (!currentUser || !activeContact) return [];
    return state.chatMessages.filter(
      (m) =>
        (m.senderId === currentUser.id &&
          m.recipientId === activeContact.user.id) ||
        (m.senderId === activeContact.user.id && m.recipientId === currentUser.id)
    );
  }, [state.chatMessages, currentUser, activeContact]);

  useEffect(() => {
    if (activeContact && activeContact.unread > 0) {
      markConversationRead(activeContact.user.id);
    }
  }, [activeContact, conversation.length, markConversationRead]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversation.length]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDraft = sanitizePlainText(draft, { maxLength: 2000, multiline: true });
    if (!cleanDraft || !activeContact) return;

    let studentCtx: string | undefined;
    if (currentUser?.role === 'parent') {
      const kids = state.users
        .filter((u) => currentUser.childIds?.includes(u.id))
        .map((k) => {
          const cls = state.classes.find((c) => c.id === k.classId)?.name;
          return `${k.fullName}${cls ? ` (${cls})` : ''}`;
        });
      studentCtx = kids[0];
    }

    sendChatMessage(activeContact.user.id, cleanDraft, studentCtx);
    setDraft('');
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#101412] dark:text-white">
          {t('chatTitle')}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {t('chatSubtitle')}
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
        {/* Contacts List */}
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col">
          <div className="p-3.5 border-b border-slate-100 dark:border-slate-800">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('chatSearchPlaceholder')}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7F5] dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-[#1B6B4F]"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 max-h-[260px] lg:max-h-[480px]">
            {contacts.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                {t('chatNoContacts')}
              </div>
            ) : (
              contacts.map((item) => {
                const isSelected = activeContact?.user.id === item.user.id;
                return (
                  <button
                    key={item.user.id}
                    type="button"
                    onClick={() => {
                      setSelectedContactId(item.user.id);
                      if (item.unread > 0) markConversationRead(item.user.id);
                    }}
                    className={`w-full text-left px-4 py-3.5 transition-colors flex items-start justify-between gap-2 ${
                      isSelected
                        ? 'bg-blue-50/80 dark:bg-blue-950/35'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[#101412] dark:text-white truncate">
                        {item.user.fullName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {item.subtitle}
                      </div>
                      {item.lastMsg && (
                        <div className="text-xs text-slate-600 dark:text-slate-300 truncate mt-1">
                          {item.lastMsg.senderId === currentUser?.id ? `${t('chatYouPrefix')} ` : ''}
                          {item.lastMsg.text}
                        </div>
                      )}
                    </div>
                    {item.unread > 0 && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-md bg-[#1B6B4F] text-white font-mono tabular-nums text-xs font-bold flex items-center justify-center shrink-0">
                        {item.unread}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active Conversation Pane */}
        <div className="lg:col-span-8 flex flex-col">
          {activeContact ? (
            <>
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex items-center justify-between gap-3">
                <div>
                  <div className="font-display font-bold text-base text-[#101412] dark:text-white">
                    {activeContact.user.fullName}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    {activeContact.subtitle}
                  </div>
                </div>
              </div>

              <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[380px] bg-[#F5F7F5]/60 dark:bg-slate-950/40">
                {conversation.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-12 text-slate-500 dark:text-slate-400">
                    <MessageSquare className="w-8 h-8 mb-2 opacity-60" />
                    <div className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      {t('chatEmptyStart')}
                    </div>
                    <p className="text-xs mt-1">
                      {activeContact.user.fullName} · {t('chatEmptyHint')}
                    </p>
                  </div>
                ) : (
                  conversation.map((m) => {
                    const isMine = m.senderId === currentUser?.id;
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${
                          isMine ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-2xs ${
                            isMine
                              ? 'bg-[#0F3D2E] dark:bg-[#1B6B4F] text-white rounded-br-sm'
                              : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#101412] dark:text-slate-100 rounded-bl-sm'
                          }`}
                        >
                          {m.studentName && (
                            <div
                              className={`text-xs font-semibold mb-1 ${
                                isMine ? 'text-blue-200' : 'text-[#1B6B4F] dark:text-blue-400'
                              }`}
                            >
                              {t('chatParentStudentPrefix')} {m.studentName}
                            </div>
                          )}
                          <p className="leading-relaxed whitespace-pre-wrap">{m.text}</p>
                        </div>
                        <div className="flex items-center gap-1 mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          <span>{m.createdAt}</span>
                          {isMine &&
                            (m.readByRecipient ? (
                              <CheckCheck className="w-3.5 h-3.5 text-[#1B6B4F]" />
                            ) : (
                              <Check className="w-3.5 h-3.5" />
                            ))}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={endRef} />
              </div>

              <form
                onSubmit={handleSend}
                className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2.5"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={t('chatInputPlaceholder')}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7F5] dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B6B4F]"
                />
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F3D2E] dark:bg-[#1B6B4F] disabled:opacity-50 text-white text-sm font-semibold transition-colors shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">{t('sendBtn')}</span>
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500">
              {t('chatSelectPrompt')}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
