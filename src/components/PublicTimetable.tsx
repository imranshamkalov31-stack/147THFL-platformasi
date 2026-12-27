import React, { useMemo, useState } from 'react';
import { Printer, Download, ArrowLeft, Calendar, Clock, MapPin } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { SectionType } from '../types/school';
import { DAYS_OF_WEEK, downloadCSV } from '../utils/grading';
import { localizeSubject, tr } from '../i18n/localize';

interface PublicTimetableProps {
  onBackHome: () => void;
}

export const PublicTimetable: React.FC<PublicTimetableProps> = ({ onBackHome }) => {
  const { state, showToast, lang, t } = useSchool();
  const [sectionFilter, setSectionFilter] = useState<'Hamısı' | SectionType>('Hamısı');

  const dayLabelMap: Record<(typeof DAYS_OF_WEEK)[number], string> = {
    'Bazar ertəsi': t('dayMon'),
    'Çərşənbə axşamı': t('dayTue'),
    'Çərşənbə': t('dayWed'),
    'Cümə axşamı': t('dayThu'),
    'Cümə': t('dayFri'),
    'Şənbə': t('daySat'),
  };

  const filteredClasses = useMemo(() => {
    return state.classes.filter((c) =>
      sectionFilter === 'Hamısı' ? true : c.section === sectionFilter
    );
  }, [state.classes, sectionFilter]);

  const [selectedClassId, setSelectedClassId] = useState<string>(
    () => state.classes.find((c) => c.id === '10A_Az')?.id || state.classes[0]?.id || ''
  );

  const activeClass =
    filteredClasses.find((c) => c.id === selectedClassId) || filteredClasses[0];

  const classSlots = useMemo(() => {
    if (!activeClass) return [];
    return state.timetables.filter((t) => t.classId === activeClass.id);
  }, [state.timetables, activeClass]);

  const maxPeriods = useMemo(() => {
    const maxP = classSlots.reduce((m, s) => Math.max(m, s.period), 6);
    return Array.from({ length: maxP }, (_, i) => i + 1);
  }, [classSlots]);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadCSV = () => {
    if (!activeClass) return;
    const rows: string[][] = [
      ['Class', 'Day', 'Period', 'Time', 'Subject', 'Teacher', 'Room'],
    ];
    DAYS_OF_WEEK.forEach((day) => {
      maxPeriods.forEach((period) => {
        const slot = classSlots.find((s) => s.day === day && s.period === period);
        const bell = state.bellSchedule.find((b) => b.period === period);
        if (slot) {
          rows.push([
            activeClass.name,
            dayLabelMap[day],
            String(period),
            bell ? `${bell.start}-${bell.end}` : '-',
            localizeSubject(slot.subject, lang),
            slot.teacherName,
            slot.room,
          ]);
        }
      });
    });
    downloadCSV(`147THFL_Schedule_${activeClass.name.replace(/\s+/g, '_')}.csv`, rows);
    showToast(`${activeClass.name} CSV`, 'success');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBackHome}
            className="no-print inline-flex items-center gap-1.5 text-sm font-medium text-[#2563EB] dark:text-blue-400 hover:underline mb-3"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('backHome')}</span>
          </button>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F172A] dark:text-white tracking-tight">
            {t('ttHeading')}
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1.5 text-sm sm:text-base">
            {t('ttSubheading')}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={!activeClass}
            onClick={handleDownloadCSV}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>{t('downloadCsv')}</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E3A8A] hover:bg-[#172E6E] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            <span>{t('printPdf')}</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {t('sectionLabel')}
          </span>
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            {(['Hamısı', 'Az', 'Rus'] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setSectionFilter(sec)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  sectionFilter === sec
                    ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {sec === 'Hamısı'
                  ? t('allSections')
                  : sec === 'Az'
                  ? t('azSection')
                  : t('ruSection')}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
            {t('chooseClass')}
          </span>
          {filteredClasses.length === 0 ? (
            <span className="text-xs text-slate-400">
              {tr(lang, 'Sinif əlavə edilməyib', 'Классы не добавлены', 'No classes added')}
            </span>
          ) : (
            filteredClasses.map((cls) => {
              const isSelected = activeClass?.id === cls.id;
              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => setSelectedClassId(cls.id)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'border-[#2563EB] bg-[#2563EB] text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {cls.name}
                </button>
              );
            })
          )}
        </div>
      </div>

      {state.classes.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center">
          <Calendar className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <div className="font-semibold text-[#0F172A] dark:text-white">
            {tr(
              lang,
              'Hələlik sinif və dərs cədvəli əlavə edilməyib',
              'Классы и расписание уроков пока не добавлены',
              'No classes or timetable published yet'
            )}
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {tr(
              lang,
              'Direktor kabinetindən sinif və dərs cədvəli əlavə edildikdə burada görünəcək.',
              'Расписание появится после добавления классов в кабинете директора.',
              'The schedule will appear here once classes are created in the director cabinet.'
            )}
          </p>
        </div>
      ) : (
        <>
          {/* Selected Class Summary Strip */}
          {activeClass && (
            <div className="flex flex-wrap items-center gap-4 text-sm text-slate-600 dark:text-slate-300 px-1">
              <div className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A] dark:text-white">
                <Calendar className="w-4 h-4 text-[#2563EB]" />
                <span>
                  {activeClass.name} · {t('classSuffix')}
                </span>
              </div>
              <span aria-hidden="true">·</span>
              <span>
                {activeClass.section === 'Az' ? t('azSection') : t('ruSection')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                {t('mainRoomLabel')}: {activeClass.room}
              </span>
            </div>
          )}

          {/* Desktop Grid Timetable */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {DAYS_OF_WEEK.map((day) => {
          const dayLessons = classSlots
            .filter((s) => s.day === day)
            .sort((a, b) => a.period - b.period);

          return (
            <div
              key={day}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 flex items-center justify-between">
                <h3 className="font-display font-bold text-[#0F172A] dark:text-white">
                  {dayLabelMap[day]}
                </h3>
                <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                  {dayLessons.length} {t('lessonsCountWord')}
                </span>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {dayLessons.length === 0 ? (
                  <div className="p-6 text-sm text-slate-500 dark:text-slate-400 text-center">
                    {t('noLessonsToday')}
                  </div>
                ) : (
                  dayLessons.map((lesson) => {
                    const bell = state.bellSchedule.find((b) => b.period === lesson.period);
                    return (
                      <div
                        key={lesson.id}
                        className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-7 h-7 rounded-lg bg-[#1E3A8A]/8 dark:bg-blue-500/15 text-[#1E3A8A] dark:text-blue-400 font-mono tabular-nums text-xs font-bold flex items-center justify-center shrink-0">
                            {lesson.period}
                          </span>
                          <div className="min-w-0">
                            <div className="font-semibold text-sm text-[#0F172A] dark:text-white truncate">
                              {localizeSubject(lesson.subject, lang)}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {lesson.teacherName}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono tabular-nums text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {t('roomLabel')} {lesson.room}
                          </div>
                          {bell && (
                            <div className="font-mono tabular-nums text-[11px] text-slate-400 flex items-center justify-end gap-1">
                              <Clock className="w-3 h-3" />
                              {bell.start}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
          </div>
        </>
      )}
    </div>
  );
};
