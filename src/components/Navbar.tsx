import React, { useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { AppLanguage } from '../i18n/translations';
import { PublicPage } from '../utils/routes';

export type { PublicPage };

interface NavbarProps {
  activePage: PublicPage;
  activeSectionId?: string;
  onNavigatePage: (page: PublicPage, sectionId?: string) => void;
  onOpenPortal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onNavigatePage, onOpenPortal }) => {
  const { theme, toggleTheme, lang, setLang, t } = useSchool();
  const [open, setOpen] = useState(false);
  const items: [string, PublicPage, string?][] = [
    [t('navNews'), 'home', 'news'],
    [t('navTimetable'), 'timetable'],
    [t('navHonors'), 'home', 'honors'],
    [t('navAbout'), 'home', 'about'],
  ];
  const links = items.map(([label, page, section]) => (
    <button key={label} type="button" className="py-2 text-left text-base hover:text-[#F2B705]"
      onClick={() => { setOpen(false); onNavigatePage(page, section); }}>
      {label}
    </button>
  ));

  return (
    <header className="sticky top-0 z-40 bg-[#0F3D2E] text-white">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <button type="button" onClick={() => onNavigatePage('home', 'hero')} className="font-display text-2xl font-bold">
          147 <span className="text-[#F2B705]">THFL</span>
        </button>
        <nav className="hidden md:flex gap-8">{links}</nav>
        <div className="flex items-center gap-3">
          <select aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value as AppLanguage)}
            className="bg-[#0F3D2E] text-sm uppercase">
            {['az', 'ru', 'en'].map((c) => <option key={c} value={c}>{c.toUpperCase()}</option>)}
          </select>
          <button type="button" onClick={toggleTheme} aria-label="Theme">
            {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
          </button>
          <button type="button" onClick={onOpenPortal} className="px-4 py-2 bg-[#F2B705] text-[#101412] text-sm font-bold">
            {t('portalLogin')}
          </button>
          <button type="button" className="md:hidden" onClick={() => setOpen(!open)} aria-label={t('openMenuLabel')}>
            {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>
      {open && <nav className="md:hidden flex flex-col px-4 pb-4">{links}</nav>}
    </header>
  );
};
