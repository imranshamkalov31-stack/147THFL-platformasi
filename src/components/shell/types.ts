import React from 'react';
import {
  AttendanceRecord,
  DirectorAppointment,
  DisciplinePraiseRecord,
  ExamItem,
  HomeworkItem,
  NewsItem,
  NotificationItem,
  TimetableSlot,
} from '../../types/school';

export interface SidebarItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group?: string;
  badge?: number;
}

export type SeasonKey = 'autumn' | 'winter' | 'spring' | 'summer';

export interface SeasonMeta {
  key: SeasonKey;
  label: string;
  termLabel: string;
  targetMonth: number;
  Icon: React.ComponentType<{ className?: string }>;
  containerClass: string;
  badgeClass: string;
  activeBtnClass: string;
  accentDotClass: string;
}

export interface CalendarCell {
  day: number;
  dateStr: string;
  currentMonth: boolean;
  monthOffset: -1 | 0 | 1;
  isToday: boolean;
}

export interface CalendarData {
  year: number;
  month: number;
  label: string;
  season: SeasonMeta;
  cells: CalendarCell[];
}

export interface EventDots {
  exam: boolean;
  homework: boolean;
  activity: boolean;
}

export interface DayDailyGradeItem {
  id: string;
  subject: string;
  studentName: string;
  className: string;
  value: number | null | undefined;
  note?: string;
}

export interface SelectedDayDetails {
  dateFormatted: string;
  weekdayName: string;
  isSunday: boolean;
  season: SeasonMeta;
  exams: ExamItem[];
  homeworks: HomeworkItem[];
  dailyGrades: DayDailyGradeItem[];
  attendance: AttendanceRecord[];
  discipline: DisciplinePraiseRecord[];
  appointments: DirectorAppointment[];
  news: NewsItem[];
  notifications: NotificationItem[];
  lessons: TimetableSlot[];
  totalEvents: number;
}
