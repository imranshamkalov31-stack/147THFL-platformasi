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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      {/* Header row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBackHome}
            className="no-print inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 dark:text-blue-400 hover:underline mb-2.5"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('backHome')}</span>
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white tracking-tight">
            {t('ttHeading')}
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1 text-sm sm:text-base">
            {t('ttSubheading')}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={!activeClass}
            onClick={handleDownloadCSV}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>{t('downloadCsv')}</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 focus:ring-4 focus:ring-blue-300 dark:bg-blue-600 dark:hover:bg-blue-700 dark:focus:ring-blue-800 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            <span>{t('printPdf')}</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="no-print rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
            {t('sectionLabel')}
          </span>
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-gray-100 dark:bg-gray-700">
            {(['Hamısı', 'Az', 'Rus'] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setSectionFilter(sec)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  sectionFilter === sec
                    ? 'bg-white dark:bg-gray-900 text-blue-700 dark:text-white shadow-xs'
                    : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white'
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
          <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 mr-1">
            {t('chooseClass')}
          </span>
          {filteredClasses.length === 0 ? (
            <span className="text-xs text-gray-600 dark:text-gray-300">
              {tr(lang, 'Sinif yoxdur', 'Классы не добавлены', 'No classes added')}
            </span>
          ) : (
            filteredClasses.map((cls) => {
              const isSelected = activeClass?.id === cls.id;
              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => setSelectedClassId(cls.id)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'border-blue-700 bg-blue-700 text-white dark:border-blue-600 dark:bg-blue-600'
                      : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-600'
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
        <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-12 text-center shadow-xs">
          <Calendar className="w-8 h-8 text-gray-400 mx-auto mb-3" />
          <div className="font-semibold text-gray-900 dark:text-white">
            {tr(
              lang,
              'Dərs cədvəli hələ əlavə edilməyib',
              'Расписание уроков пока не добавлено',
              'No timetable published yet'
            )}
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            {tr(
              lang,
              'Siniflər və cədvəl əlavə edildikdə burada görünəcək.',
              'Расписание появится после добавления классов.',
              'Schedules will appear once classes are added.'
            )}
          </p>
        </div>
      ) : (
        <>
          {/* Selected Class Summary Strip */}
          {activeClass && (
            <div className="flex flex-wrap items-center gap-3 text-sm text-gray-600 dark:text-gray-400 px-1">
              <div className="inline-flex items-center gap-1.5 font-semibold text-gray-900 dark:text-white">
                <Calendar className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                <span>
                  {activeClass.name} · {t('classSuffix')}
                </span>
              </div>
              <span aria-hidden="true">·</span>
              <span className="px-2 py-0.5 rounded-2xl bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 text-xs font-medium">
                {activeClass.section === 'Az' ? t('azSection') : t('ruSection')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-gray-400" />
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
              className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 overflow-hidden shadow-xs"
            >
              <div className="px-5 py-3 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700 flex items-center justify-between">
                <h3 className="font-display font-semibold text-sm text-gray-900 dark:text-white uppercase tracking-wide">
                  {dayLabelMap[day]}
                </h3>
                <span className="px-2 py-0.5 rounded-2xl bg-gray-200 dark:bg-gray-600 font-mono tabular-nums text-xs font-medium text-gray-700 dark:text-gray-200">
                  {dayLessons.length} {t('lessonsCountWord')}
                </span>
              </div>

              <div className="divide-y divide-gray-200 dark:divide-gray-700">
                {dayLessons.length === 0 ? (
                  <div className="p-6 text-sm text-gray-500 dark:text-gray-400 text-center">
                    {t('noLessonsToday')}
                  </div>
                ) : (
                  dayLessons.map((lesson) => {
                    const bell = state.bellSchedule.find((b) => b.period === lesson.period);
                    return (
                      <div
                        key={lesson.id}
                        className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-7 h-7 rounded-md bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300 font-mono tabular-nums text-xs font-bold flex items-center justify-center shrink-0">
                            {lesson.period}
                          </span>
                          <div className="min-w-0">
                            <div className="font-medium text-sm text-gray-900 dark:text-white truncate">
                              {localizeSubject(lesson.subject, lang)}
                            </div>
                            <div className="text-xs text-gray-500 dark:text-gray-400 truncate">
                              {lesson.teacherName}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono tabular-nums text-xs font-semibold text-gray-700 dark:text-gray-300">
                            {t('roomLabel')} {lesson.room}
                          </div>
                          {bell && (
                            <div className="font-mono tabular-nums text-xs text-gray-500 dark:text-gray-400 flex items-center justify-end gap-1">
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
