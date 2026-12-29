import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { tr } from '../i18n/localize';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const PWAInstallButton: React.FC = () => {
  const { lang } = useSchool();
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  if (isInstalled) return null;

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
    }
  };

  if (deferredPrompt) {
    return (
      <button
        type="button"
        onClick={handleInstall}
        title={tr(lang, 'Tətbiqi quraşdır', 'Установить приложение', 'Install app')}
        className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/50 text-[#1E3A8A] dark:text-blue-300 text-xs font-semibold hover:bg-[#1E3A8A] hover:text-white dark:hover:bg-[#2563EB] dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{tr(lang, 'Tətbiqi yüklə', 'Установить', 'Install App')}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title={tr(lang, 'Ana ekrana əlavə et', 'Добавить на экран «Домой»', 'Add to Home Screen')}
          className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">
            {tr(lang, 'Tətbiqi yüklə', 'Установить', 'Install')}
          </span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xl space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-white">
                  {tr(lang, 'iPhone / iPad üçün quraşdırma', 'Установка на iPhone / iPad', 'Install on iPhone / iPad')}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {tr(
                  lang,
                  '1. Safari alt panelində Paylaş (Share) düyməsinə toxunun.\n2. Aşağı sürüşdürüb «Ana ekrana əlavə et» (Add to Home Screen) seçin.',
                  '1. Нажмите кнопку «Поделиться» на панели Safari.\n2. Выберите «На экран „Домой“» (Add to Home Screen).',
                  '1. Tap the Share button in the Safari toolbar.\n2. Scroll down and tap Add to Home Screen.'
                )}
              </p>
              <div className="flex items-center gap-2 text-xs text-[#1E3A8A] dark:text-blue-400 font-medium">
                <Share className="w-4 h-4 shrink-0" />
                <span>147 THFL Elektron Məktəb Portalı</span>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
