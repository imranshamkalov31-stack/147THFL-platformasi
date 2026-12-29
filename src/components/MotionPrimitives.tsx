import React, { useEffect, useRef, useState } from 'react';
import { BookOpenCheck, GraduationCap, ShieldCheck, Users } from 'lucide-react';
import { motion, useInView } from 'motion/react';
import { useSchool } from '../context/SchoolContext';
import { tr } from '../i18n/localize';
import { UserRole } from '../types/school';

export const RevealSection: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
}> = ({ children, className = '', delay = 0 }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.45, delay, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export const AnimatedCounter: React.FC<{
  target: number;
  suffix?: string;
  durationMs?: number;
}> = ({ target, suffix = '', durationMs = 1200 }) => {
  const ref = useRef<HTMLSpanElement | null>(null);
  const isInView = useInView(ref, { once: true, amount: 0.3 });
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!isInView) return;
    let rafId = 0;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(eased * target));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isInView, target, durationMs]);

  return (
    <span ref={ref} className="tabular-nums font-mono">
      {value}
      {suffix}
    </span>
  );
};

export const SchoolEmblem: React.FC<{
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ size = 'md', className = '' }) => {
  const { lang } = useSchool();
  const dims =
    size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-16 h-16' : 'w-11 h-11';
  return (
    <div
      className={`${dims} rounded-full overflow-hidden bg-white dark:bg-white p-[1px] ring-1 ring-slate-200/80 dark:ring-slate-700/80 shrink-0 shadow-xs flex items-center justify-center ${className}`}
    >
      <img
        src="/src/assets/images/school_emblem_symmetric.svg"
        alt={tr(
          lang,
          '147 nömrəli Texniki-Humanitar Lisey gerbi',
          'Эмблема Технико-гуманитарного лицея № 147',
          'Emblem of Technical-Humanitarian Lyceum No. 147'
        )}
        decoding="async"
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain"
      />
    </div>
  );
};

export const CabinetLogo: React.FC<{
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ size = 'md', className = '' }) => {
  const { lang } = useSchool();
  const dims =
    size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-14 h-14' : 'w-10 h-10';
  const iconSize = size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-8 h-8' : 'w-6 h-6';

  return (
    <div
      className={`${dims} rounded-2xl bg-[#ECEEFF] dark:bg-[#222A42] flex items-center justify-center shrink-0 shadow-xs ring-1 ring-[#5B6CF9]/15 dark:ring-[#5B6CF9]/30 ${className}`}
      title={tr(lang, 'Elektron kabinet', 'Электронный кабинет', 'Electronic Cabinet')}
      aria-label={tr(lang, 'Elektron kabinet', 'Электронный кабинет', 'Electronic Cabinet')}
    >
      <svg
        viewBox="0 0 36 36"
        className={iconSize}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Layered dual-diamond Academy / Electronic Cabinet emblem */}
        <rect
          x="7.5"
          y="7.5"
          width="14"
          height="14"
          rx="4.2"
          transform="rotate(45 14.5 14.5)"
          fill="#9AA8FD"
          fillOpacity="0.75"
        />
        <rect
          x="14"
          y="14"
          width="14"
          height="14"
          rx="4.2"
          transform="rotate(45 21 21)"
          fill="#5B6CF9"
        />
        {/* White inner diamond mark */}
        <rect
          x="19"
          y="19"
          width="4"
          height="4"
          rx="1"
          transform="rotate(45 21 21)"
          fill="#FFFFFF"
        />
      </svg>
    </div>
  );
};

export const RoleCabinetLogo: React.FC<{
  role?: UserRole | 'portal';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ role = 'portal', size = 'sm', className = '' }) => {
  const { t } = useSchool();
  const dims =
    size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-14 h-14' : 'w-10 h-10';
  const iconSize =
    size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-8 h-8' : 'w-5.5 h-5.5';

  if (role === 'student') {
    return (
      <div
        className={`${dims} rounded-2xl bg-[#FFF0E1] dark:bg-amber-500/20 text-[#F59E0B] dark:text-amber-300 ring-1 ring-[#F59E0B]/30 flex items-center justify-center shrink-0 shadow-xs ${className}`}
        title={t('cabinetStudent')}
        aria-label={t('cabinetStudent')}
      >
        <GraduationCap className={iconSize} />
      </div>
    );
  }

  if (role === 'teacher') {
    return (
      <div
        className={`${dims} rounded-2xl bg-[#ECEEFF] dark:bg-[#5B6CF9]/20 text-[#5B6CF9] dark:text-indigo-300 ring-1 ring-[#5B6CF9]/30 flex items-center justify-center shrink-0 shadow-xs ${className}`}
        title={t('cabinetTeacher')}
        aria-label={t('cabinetTeacher')}
      >
        <BookOpenCheck className={iconSize} />
      </div>
    );
  }

  if (role === 'parent') {
    return (
      <div
        className={`${dims} rounded-2xl bg-[#E8F3FE] dark:bg-blue-500/20 text-[#3B82F6] dark:text-blue-300 ring-1 ring-[#3B82F6]/30 flex items-center justify-center shrink-0 shadow-xs ${className}`}
        title={t('cabinetParent')}
        aria-label={t('cabinetParent')}
      >
        <Users className={iconSize} />
      </div>
    );
  }

  if (role === 'admin') {
    return (
      <div
        className={`${dims} rounded-2xl bg-[#E6F7F0] dark:bg-emerald-500/20 text-[#10B981] dark:text-emerald-300 ring-1 ring-[#10B981]/30 flex items-center justify-center shrink-0 shadow-xs ${className}`}
        title={t('cabinetAdmin')}
        aria-label={t('cabinetAdmin')}
      >
        <ShieldCheck className={iconSize} />
      </div>
    );
  }

  return <CabinetLogo size={size} className={className} />;
};


