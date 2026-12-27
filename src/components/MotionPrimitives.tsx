import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'motion/react';
import { useSchool } from '../context/SchoolContext';
import { tr } from '../i18n/localize';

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
