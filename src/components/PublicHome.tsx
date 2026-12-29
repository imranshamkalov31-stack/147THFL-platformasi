import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSchool } from '../context/SchoolContext';
import { NewsItem, UserRole } from '../types/school';
import { LiveBellWidget } from './LiveBellWidget';
import { PublicPage } from './Navbar';
import { localizeHonorCategory, localizeNews, tr } from '../i18n/localize';
import { getCabinetUrl } from '../utils/routes';

interface PublicHomeProps {
  onNavigatePage: (page: PublicPage, sectionId?: string) => void;
  onOpenPortal: () => void;
}

const wrap = 'max-w-6xl mx-auto px-4';
const h2 = 'font-display text-4xl font-bold mb-8';

export const PublicHome: React.FC<PublicHomeProps> = ({ onNavigatePage, onOpenPortal }) => {
  const { state, quickLogin, lang, t } = useSchool();
  const navigate = useNavigate();
  const [openNews, setOpenNews] = useState<NewsItem | null>(null);
  const [all, setAll] = useState(false);
  const demo = import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true';
  const roles: [UserRole, string][] = [
    ['student', t('cabinetStudent')],
    ['teacher', t('cabinetTeacher')],
    ['parent', t('cabinetParent')],
    ['admin', t('cabinetAdmin')],
  ];
  const enterDemo = async (role: UserRole) => {
    if (await quickLogin(role)) navigate(getCabinetUrl(role));
  };

  return (
    <div className="bg-white dark:bg-[#0B100E] text-[#101412] dark:text-slate-100">
      <section id="hero" className="bg-[#0F3D2E] text-white">
        <div className={`${wrap} py-14 sm:py-24 flex flex-col md:flex-row md:items-end gap-8`}>
          <div aria-hidden="true" className="font-display font-bold leading-[0.8] text-[9rem] sm:text-[15rem] text-[#F2B705]">147</div>
          <div className="pb-2">
            <h1 className="font-display text-4xl sm:text-5xl font-bold leading-tight">
              {tr(lang, 'Texniki-Humanitar Fənlər Liseyi', 'Лицей технико-гуманитарных наук', 'Technical and Humanities Lyceum')}
              <span className="sr-only"> №147</span>
            </h1>
            <p className="mt-3 text-lg text-emerald-100">{t('addressText')}. {t('sinceYear')}</p>
          </div>
        </div>
        <div className="border-t border-white/20">
          <div className={`${wrap} grid grid-cols-2 lg:grid-cols-4`}>
            {roles.map(([role, label]) => (
              <div key={role} className="py-5 pr-4">
                <button type="button" onClick={onOpenPortal} className="text-left text-xl font-semibold hover:text-[#F2B705]">{label}</button>
                {demo && (
                  <button type="button" onClick={() => void enterDemo(role)} className="block mt-1 text-sm underline">{t('cabinetDemoBtn')}</button>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <LiveBellWidget />

      <section id="news" className={`${wrap} py-16`}>
        <h2 className={h2}>{t('newsHeading')}</h2>
        {state.news.length === 0 && <p>{t('noNewsFound')}</p>}
        <ul className="border-t-2 border-current divide-y divide-slate-300 dark:divide-slate-700">
          {(all ? state.news : state.news.slice(0, 5)).map((n) => (
            <li key={n.id}>
              <button type="button" onClick={() => setOpenNews(n)} className="w-full text-left py-5 grid sm:grid-cols-[9rem_1fr] gap-2 hover:bg-[#EEF2EF] dark:hover:bg-white/5">
                <span className="text-slate-500">{n.date}</span>
                <span>
                  <span className="block text-xl font-semibold">{localizeNews(n, lang).title}</span>
                  <span className="block mt-1 text-slate-600 dark:text-slate-400">{localizeNews(n, lang).summary}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {!all && state.news.length > 5 && (
          <button type="button" onClick={() => setAll(true)} className="mt-4 underline font-semibold">{t('catAll')} ({state.news.length})</button>
        )}
      </section>

      <section id="honors" className="bg-[#EEF2EF] dark:bg-[#121A17]">
        <div className={`${wrap} py-16`}>
          <h2 className={h2}>{t('honorsHeading')}</h2>
          <div className="grid md:grid-cols-2 gap-x-12">
            {state.honors.map((s) => (
              <div key={s.id} className="py-4 border-t border-slate-400/50 flex justify-between gap-4">
                <div>
                  <div className="text-lg font-semibold">{s.fullName}, {s.className}</div>
                  <div className="text-slate-600 dark:text-slate-400">{s.achievement}. {localizeHonorCategory(s.category, lang)}</div>
                </div>
                <div className="font-display text-2xl font-bold text-[#0F3D2E] dark:text-[#F2B705]">{s.metric}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="about" className={`${wrap} py-16 grid lg:grid-cols-2 gap-12`}>
        <div>
          <h2 className={h2}>{t('aboutHeading')}</h2>
          <p className="text-lg leading-relaxed">{t('aboutDesc')}</p>
        </div>
        <div>
          <h2 className={h2}>{t('faqHeading')}</h2>
          {([1, 2, 3, 4] as const).map((i) => (
            <details key={i} className="border-t border-slate-300 dark:border-slate-700 py-4">
              <summary className="text-lg font-semibold">{t(`faq${i}Q`)}</summary>
              <p className="mt-2 text-slate-600 dark:text-slate-400">{t(`faq${i}A`)}</p>
            </details>
          ))}
        </div>
      </section>

      <footer id="contact" className="bg-[#101412] text-slate-300">
        <div className={`${wrap} py-10 flex flex-col sm:flex-row justify-between gap-6`}>
          <div>
            <div className="font-display text-2xl font-bold text-white">147 THFL</div>
            <p>{t('ministryName')}</p>
          </div>
          <div>
            <p>{t('addressText')}</p>
            <p>+994 12 490 14 70</p>
            <a href="mailto:info@147thfl.edu.az" className="underline">info@147thfl.edu.az</a>
          </div>
          <button type="button" onClick={() => onNavigatePage('timetable')} className="self-start underline">{t('viewTimetable')}</button>
        </div>
      </footer>

      {openNews && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => setOpenNews(null)}>
          <article className="bg-white dark:bg-[#121A17] max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-8" onClick={(e) => e.stopPropagation()}>
            <p className="text-slate-500">{openNews.date}</p>
            <h3 className="font-display text-3xl font-bold mt-1">{localizeNews(openNews, lang).title}</h3>
            <p className="mt-4 whitespace-pre-line leading-relaxed">{localizeNews(openNews, lang).content}</p>
            <button type="button" autoFocus onClick={() => setOpenNews(null)} className="mt-6 px-4 py-2 bg-[#0F3D2E] text-white font-semibold">{t('closeBtn')}</button>
          </article>
        </div>
      )}
    </div>
  );
};
