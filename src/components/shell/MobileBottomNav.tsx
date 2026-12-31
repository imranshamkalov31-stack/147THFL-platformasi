import React from 'react';
import { CalendarDays, Menu, MessageSquare } from 'lucide-react';
import { AppLanguage } from '../../i18n/translations';
import { tr } from '../../i18n/localize';
import { SidebarItem } from './types';

interface MobileBottomNavProps {
  lang: AppLanguage;
  activeTab: string;
  primaryNavItem?: SidebarItem;
  secondaryNavItem?: SidebarItem;
  rightPanelOpen: boolean;
  mobileMenuOpen: boolean;
  selectedDayEventCount: number;
  unreadChatCount: number;
  onSelectTab: (id: string) => void;
  onOpenCalendar: () => void;
  onOpenMessages?: () => void;
  onOpenMenu: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  lang,
  activeTab,
  primaryNavItem,
  secondaryNavItem,
  rightPanelOpen,
  mobileMenuOpen,
  selectedDayEventCount,
  unreadChatCount,
  onSelectTab,
  onOpenCalendar,
  onOpenMessages,
  onOpenMenu,
}) => {
  return (
    <nav
      aria-label={tr(lang, 'Mobil naviqasiya', 'Мобильная навигация', 'Mobile navigation')}
      className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#182032]/95 backdrop-blur-md border-t border-[#EEF0F6] dark:border-[#28324A] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      <div className="flex items-stretch justify-around gap-1 max-w-lg mx-auto">
        {primaryNavItem &&
          (() => {
            const Icon = primaryNavItem.icon;
            const isActive = activeTab === primaryNavItem.id;
            return (
              <button
                type="button"
                onClick={() => onSelectTab(primaryNavItem.id)}
                className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[10px] font-bold transition-colors min-w-0 ${
                  isActive
                    ? 'text-[#5B6CF9] bg-[#ECEEFF]/70 dark:bg-[#5B6CF9]/20 dark:text-indigo-200'
                    : 'text-[#7A8296] dark:text-slate-400'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span className="truncate max-w-full">{primaryNavItem.label}</span>
              </button>
            );
          })()}

        {secondaryNavItem &&
          (() => {
            const Icon = secondaryNavItem.icon;
            const isActive = activeTab === secondaryNavItem.id;
            return (
              <button
                type="button"
                onClick={() => onSelectTab(secondaryNavItem.id)}
                className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[10px] font-bold transition-colors min-w-0 ${
                  isActive
                    ? 'text-[#5B6CF9] bg-[#ECEEFF]/70 dark:bg-[#5B6CF9]/20 dark:text-indigo-200'
                    : 'text-[#7A8296] dark:text-slate-400'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span className="truncate max-w-full">{secondaryNavItem.label}</span>
              </button>
            );
          })()}

        <button
          type="button"
          onClick={onOpenCalendar}
          className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[10px] font-bold transition-colors min-w-0 ${
            rightPanelOpen
              ? 'text-[#5B6CF9] bg-[#ECEEFF]/70 dark:bg-[#5B6CF9]/20 dark:text-indigo-200'
              : 'text-[#7A8296] dark:text-slate-400'
          }`}
        >
          <CalendarDays className="w-[18px] h-[18px] shrink-0" />
          <span className="truncate max-w-full">
            {tr(lang, 'Təqvim', 'Календарь', 'Calendar')}
          </span>
          {selectedDayEventCount > 0 && (
            <span className="absolute top-1 right-[24%] h-2 w-2 rounded-full bg-emerald-500" />
          )}
        </button>

        {onOpenMessages && (
          <button
            type="button"
            onClick={onOpenMessages}
            className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[10px] font-bold transition-colors min-w-0 ${
              activeTab === 'chat'
                ? 'text-[#5B6CF9] bg-[#ECEEFF]/70 dark:bg-[#5B6CF9]/20 dark:text-indigo-200'
                : 'text-[#7A8296] dark:text-slate-400'
            }`}
          >
            <MessageSquare className="w-[18px] h-[18px] shrink-0" />
            <span className="truncate max-w-full">
              {tr(lang, 'Mesajlar', 'Чаты', 'Chat')}
            </span>
            {unreadChatCount > 0 && (
              <span className="absolute top-0.5 right-[20%] flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#5B6CF9] px-1 text-[9px] font-bold text-white">
                {unreadChatCount}
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onOpenMenu}
          className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[10px] font-bold transition-colors min-w-0 ${
            mobileMenuOpen
              ? 'text-[#5B6CF9] bg-[#ECEEFF]/70 dark:bg-[#5B6CF9]/20 dark:text-indigo-200'
              : 'text-[#7A8296] dark:text-slate-400'
          }`}
        >
          <Menu className="w-[18px] h-[18px] shrink-0" />
          <span className="truncate max-w-full">{tr(lang, 'Menyu', 'Меню', 'Menu')}</span>
        </button>
      </div>
    </nav>
  );
};
