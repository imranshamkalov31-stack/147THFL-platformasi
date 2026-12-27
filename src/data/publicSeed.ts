import { SchoolRoom, SchoolState } from '../types/school';

export const SCHOOL_EMBLEM_URL = '/src/assets/images/school_emblem_symmetric.svg';
export const STEM_LAB_IMAGE = '/src/assets/images/stem_robotics_lab_1796849847393.jpg';
export const OLYMPIAD_IMAGE = '/src/assets/images/olympiad_awards_ceremony_1796849847982.jpg';
export const LIBRARY_IMAGE = '/src/assets/images/academic_library_study_1796849847914.jpg';

export const DEFAULT_SCHOOL_ROOMS: SchoolRoom[] = [];

/**
 * Strictly public initial state for unauthenticated browser rendering.
 * Starts clean with zero demo announcements, classes, students, or league data.
 * All portal data is loaded from the backend when created by the director.
 */
export const INITIAL_PUBLIC_SCHOOL_STATE: SchoolState = {
  users: [],
  classes: [],
  rooms: [],
  bellSchedule: [
    { period: 1, start: '08:00', end: '08:45' },
    { period: 2, start: '08:55', end: '09:40' },
    { period: 3, start: '09:50', end: '10:35' },
    { period: 4, start: '10:50', end: '11:35' },
    { period: 5, start: '11:45', end: '12:30' },
    { period: 6, start: '12:40', end: '13:25' },
    { period: 7, start: '13:35', end: '14:20' },
  ],
  timetables: [],
  grades: [],
  attendance: [],
  homeworks: [],
  homeworkSubmissions: [],
  exams: [],
  library: [],
  news: [],
  honors: [],
  notifications: [],
  messages: [],
  chatMessages: [],
  quizzes: [],
  quizAttempts: [],
  olympiads: [],
  stemProjects: [],
  approvalRequests: [],
  substitutions: [],
  roomBookings: [],
  disciplineRecords: [],
  directorAppointments: [],
  auditLogs: [],
  proctoringRecordings: [],
  feedbacks: [],
};
