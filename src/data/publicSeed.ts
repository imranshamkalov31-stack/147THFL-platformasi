import { DayOfWeek, SchoolRoom, SchoolState, TimetableSlot } from '../types/school';

export const SCHOOL_EMBLEM_URL = '/src/assets/images/school_emblem_symmetric.svg';
export const STEM_LAB_IMAGE = '/src/assets/images/stem_robotics_lab_1796849847393.jpg';
export const OLYMPIAD_IMAGE = '/src/assets/images/olympiad_awards_ceremony_1796849847982.jpg';
export const LIBRARY_IMAGE = '/src/assets/images/academic_library_study_1796849847914.jpg';

export const DEFAULT_SCHOOL_ROOMS: SchoolRoom[] = [
  { id: 'room_1', name: 'Kompüter Laboratoriyası', category: 'Laboratoriya', capacity: 24, floor: '2-ci mərtəbə' },
  { id: 'room_2', name: 'Akt Zalı', category: 'Zal', capacity: 180, floor: '1-ci mərtəbə' },
  { id: 'room_3', name: 'İdman Zalı', category: 'Zal', capacity: 60, floor: '1-ci mərtəbə' },
  { id: 'room_4', name: 'Fizika Laboratoriyası', category: 'Laboratoriya', capacity: 28, floor: '3-cü mərtəbə' },
  { id: 'room_5', name: 'Kimya Laboratoriyası', category: 'Laboratoriya', capacity: 26, floor: '3-cü mərtəbə' },
  { id: 'room_6', name: 'Lab-1', category: 'İnformatika', capacity: 20, floor: '2-ci mərtəbə' },
  { id: 'room_7', name: 'Lab-2', category: 'İnformatika', capacity: 20, floor: '2-ci mərtəbə' },
  { id: 'room_8', name: '204', category: 'Sinif Otağı', capacity: 30, floor: '2-ci mərtəbə' },
];

const buildPublicTimetableForClass = (
  classId: string,
  section: 'Az' | 'Rus',
  gradeLevel: number
): TimetableSlot[] => {
  const azSubjects = [
    { subject: 'Riyaziyyat', teacher: 'Quliyeva Sevinc', room: '204' },
    { subject: 'Fizika', teacher: 'Məmmədov Elçin', room: '308' },
    { subject: 'Azərbaycan dili', teacher: 'Əliyeva Nərgiz', room: '112' },
    { subject: 'İnformatika', teacher: 'Həsənov Tural', room: 'Lab-2' },
    { subject: 'İngilis dili', teacher: 'İsmayılova Ləman', room: '215' },
    { subject: 'Tarix', teacher: 'Babayev Vüqar', room: '105' },
    { subject: 'Kimya', teacher: 'Rəhimova Günel', room: '302' },
    { subject: 'Biologiya', teacher: 'Səfərova Aynur', room: '305' },
    { subject: 'Ədəbiyyat', teacher: 'Əliyeva Nərgiz', room: '112' },
    { subject: 'Coğrafiya', teacher: 'Kərimov Orxan', room: '109' },
  ];

  const rusSubjects = [
    { subject: 'Математика', teacher: 'Quliyeva Sevinc', room: '206' },
    { subject: 'Физика', teacher: 'Məmmədov Elçin', room: '308' },
    { subject: 'Русский язык', teacher: 'Nəsirova Yelena', room: '118' },
    { subject: 'Информатика', teacher: 'Həsənov Tural', room: 'Lab-1' },
    { subject: 'Azərbaycan dili', teacher: 'Əliyeva Nərgiz', room: '112' },
    { subject: 'Английский язык', teacher: 'İsmayılova Ləman', room: '215' },
    { subject: 'История', teacher: 'Babayev Vüqar', room: '105' },
    { subject: 'Химия', teacher: 'Rəhimova Günel', room: '302' },
  ];

  const pool = section === 'Rus' ? rusSubjects : azSubjects;
  const days: DayOfWeek[] = [
    'Bazar ertəsi',
    'Çərşənbə axşamı',
    'Çərşənbə',
    'Cümə axşamı',
    'Cümə',
    'Şənbə',
  ];

  const slots: TimetableSlot[] = [];
  days.forEach((day, dayIdx) => {
    const periodsCount = day === 'Şənbə' ? 4 : gradeLevel >= 9 ? 6 : 5;
    for (let p = 1; p <= periodsCount; p++) {
      const item = pool[(dayIdx * 3 + p + gradeLevel) % pool.length];
      slots.push({
        id: `${classId}-${dayIdx}-${p}`,
        classId,
        day,
        period: p,
        subject: item.subject,
        teacherName: item.teacher,
        room: item.room,
      });
    }
  });

  return slots;
};

const publicClasses = [
  { id: '5A_Az', name: '5A Az', gradeLevel: 5, section: 'Az' as const, room: '101' },
  { id: '6A_Az', name: '6A Az', gradeLevel: 6, section: 'Az' as const, room: '104' },
  { id: '7A_Az', name: '7A Az', gradeLevel: 7, section: 'Az' as const, room: '108' },
  {
    id: '8B_Az',
    name: '8B Az',
    gradeLevel: 8,
    section: 'Az' as const,
    homeroomTeacherId: 'u_teacher_2',
    room: '201',
  },
  { id: '9A_Az', name: '9A Az', gradeLevel: 9, section: 'Az' as const, room: '202' },
  {
    id: '10A_Az',
    name: '10A Az',
    gradeLevel: 10,
    section: 'Az' as const,
    homeroomTeacherId: 'u_teacher_1',
    room: '204',
  },
  { id: '10B_Az', name: '10B Az', gradeLevel: 10, section: 'Az' as const, room: '207' },
  { id: '10R_Rus', name: '10R Rus', gradeLevel: 10, section: 'Rus' as const, room: '209' },
  { id: '11A_Az', name: '11A Az', gradeLevel: 11, section: 'Az' as const, room: '301' },
  { id: '11R_Rus', name: '11R Rus', gradeLevel: 11, section: 'Rus' as const, room: '304' },
];

/**
 * Strictly public initial state for unauthenticated browser rendering.
 * Never includes user PII, credentials, grades, attendance, private chats,
 * quiz answer keys, quiz PINs, or audit logs. All private state is loaded
 * from the authenticated backend after sign-in.
 */
export const INITIAL_PUBLIC_SCHOOL_STATE: SchoolState = {
  users: [],
  classes: publicClasses,
  rooms: DEFAULT_SCHOOL_ROOMS,
  bellSchedule: [
    { period: 1, start: '08:00', end: '08:45' },
    { period: 2, start: '08:55', end: '09:40' },
    { period: 3, start: '09:50', end: '10:35' },
    { period: 4, start: '10:50', end: '11:35' },
    { period: 5, start: '11:45', end: '12:30' },
    { period: 6, start: '12:40', end: '13:25' },
    { period: 7, start: '13:35', end: '14:20' },
  ],
  timetables: publicClasses.flatMap((c) =>
    buildPublicTimetableForClass(c.id, c.section, c.gradeLevel)
  ),
  grades: [],
  attendance: [],
  homeworks: [],
  homeworkSubmissions: [],
  exams: [],
  library: [],
  news: [
    {
      id: 'n_1',
      title: '147 THFL şagirdləri Respublika Fənn Olimpiadasında 4 qızıl və 3 gümüş medal qazandı',
      titleRu: 'Учащиеся 147 ТГФЛ завоевали 4 золотые и 3 серебряные медали на Республиканской олимпиаде',
      titleEn: '147 THFL Students Win 4 Gold and 3 Silver Medals at the National Subject Olympiad',
      category: 'Nailiyyətlər',
      date: '2026-12-06',
      summary:
        'Riyaziyyat, fizika və informatika fənləri üzrə final mərhələsində liseyimizin 7 şagirdi mükafatçılar sırasına daxil oldu.',
      summaryRu:
        'В финальном этапе по математике, физике и информатике 7 учеников нашего лицея вошли в число призёров.',
      summaryEn:
        'Seven students of our lyceum earned awards in the national finals in mathematics, physics, and computer science.',
      content:
        'Azərbaycan Respublikası Elm və Təhsil Nazirliyinin təşkilatçılığı ilə keçirilən Respublika Fənn Olimpiadalarının final mərhələsində 147 nömrəli Texniki-Humanitar Liseyin komandası möhtəşəm nəticə göstərib. 10A sinif şagirdi Məmmədova Aylin riyaziyyat üzrə, Əliyev Murad isə informatika üzrə qızıl medala layiq görülüb. Liseyin direktoru və pedaqoji kollektivi qalibləri və onların mentor müəllimlərini təbrik edir.',
      contentRu:
        'На финальном этапе Республиканских предметных олимпиад, организованных Министерством науки и образования Азербайджанской Республики, команда Технико-гуманитарного лицея №147 продемонстрировала выдающийся результат. Ученица 10А класса Мамедова Айлин завоевала золотую медаль по математике, а Алиев Мурад — по информатике. Директор и педагогический коллектив лицея поздравляют победителей и их наставников.',
      contentEn:
        'At the national finals organized by the Ministry of Science and Education of the Republic of Azerbaijan, the team of Technical-Humanitarian Lyceum No. 147 achieved outstanding results. Grade 10A student Aylin Mammadova claimed the gold medal in mathematics, and Murad Aliyev won gold in computer science. The lyceum director and faculty congratulate the winners and their mentor teachers.',
      imageUrl: OLYMPIAD_IMAGE,
      author: 'Lisey Rəhbərliyi',
      featured: true,
    },
    {
      id: 'n_2',
      title: 'Yeni STEM və Robototexnika Laboratoriyası istifadəyə verildi',
      titleRu: 'Открыта новая лаборатория STEM и робототехники',
      titleEn: 'New STEM and Robotics Innovation Laboratory Inaugurated',
      category: 'Xəbərlər',
      date: '2026-12-02',
      summary:
        '147 THFL-də müasir 3D printerlər, Arduino və robot qolları ilə təchiz olunmuş yeni innovasiya laboratoriyası açılıb.',
      summaryRu:
        'В 147 ТГФЛ открылась новая лаборатория инноваций, оснащённая 3D-принтерами, платформами Arduino и роботизированными манипуляторами.',
      summaryEn:
        'A new innovation laboratory equipped with modern 3D printers, Arduino hardware, and robotic arms has opened at 147 THFL.',
      content:
        'Liseyimizin texniki təmayül istiqamətini gücləndirmək məqsədilə 24 nəfərlik yeni STEM və Robototexnika laboratoriyası şagirdlərin istifadəsinə təqdim olunub. Laboratoriyada həftədə 4 dəfə beynəlxalq FIRST Robotics və Teknofest müsabiqələrinə hazırlıq məşğələləri keçiriləcək.',
      contentRu:
        'С целью укрепления технического профиля нашего лицея для учащихся открыта новая лаборатория STEM и робототехники на 24 рабочих места. В лаборатории четыре раза в неделю будут проходить практические занятия и подготовка к международным соревнованиям FIRST Robotics и Teknofest.',
      contentEn:
        'To reinforce our technical specialization, a new 24-station STEM and Robotics laboratory is now open to students. The laboratory will host regular training sessions 4 times a week for international competitions including FIRST Robotics and Teknofest.',
      imageUrl: STEM_LAB_IMAGE,
      author: 'Tədris Hissəsi',
    },
    {
      id: 'n_3',
      title: 'I Yarımil KSQ və BSQ İmtahan Həftəsi üzrə Rəsmi Qrafik',
      titleRu: 'Официальный график недели суммативного оценивания (МСО и БСО) за I полугодие',
      titleEn: 'Official Schedule for First-Semester Summative Exams (KSQ & BSQ)',
      category: 'Elanlar',
      date: '2026-12-08',
      summary:
        '5–11-ci siniflər üzrə I yarımil Böyük Summativ Qiymətləndirmə imtahanları 18–26 dekabr tarixlərində keçiriləcək.',
      summaryRu:
        'Большое суммативное оценивание (БСО) за I полугодие для 5–11 классов пройдёт с 18 по 26 декабря.',
      summaryEn:
        'First-semester Big Summative Assessments (BSQ) for grades 5–11 will take place from December 18 to 26.',
      content:
        'Bütün şagirdlərin və valideynlərin nəzərinə çatdırılır ki, I yarımil üzrə BSQ imtahan cədvəli elektron kabinetlərə əlavə edilmişdir. Şagirdlər imtahan günlərində dərs başlanmazdan 15 dəqiqə əvvəl məktəb formasında sinif otaqlarında olmalıdırlar. Elektron Jurnalda KSQ ədədi ortasının 40%-i və BSQ balının 60%-i avtomatik hesablanacaqdır.',
      contentRu:
        'Доводим до сведения учащихся и родителей, что расписание экзаменов БСО за I полугодие добавлено в электронные кабинеты. В дни экзаменов ученики должны прибыть в школьной форме за 15 минут до начала. В электронном журнале итоговый балл автоматически рассчитывается по формуле: 40% среднего балла МСО + 60% балла БСО.',
      contentEn:
        'Please be advised that the first-semester BSQ exam timetable is now published in user cabinets. Students must arrive in school uniform 15 minutes before the start of examinations. In the Electronic Journal, semester scores are computed automatically: 40% of the KSQ average plus 60% of the BSQ score.',
      imageUrl: LIBRARY_IMAGE,
      author: 'İmtahan Komissiyası',
    },
    {
      id: 'n_4',
      title: 'DİM Buraxılış İmtahanlarında 147 THFL məzunlarından rekord göstərici: 98% qəbul',
      titleRu: 'Рекордный показатель выпускников 147 ТГФЛ на выпускных экзаменах ГЭЦ: 98% поступления',
      titleEn: 'Record Success for 147 THFL Graduates in SEC Exams: 98% University Admission',
      category: 'Nailiyyətlər',
      date: '2026-11-24',
      summary:
        'Ötən tədris ilinin məzunlarından 14 nəfəri 650-dən yuxarı bal toplayaraq ölkənin və dünyanın nüfuzlu ali məktəblərinə qəbul olub.',
      summaryRu:
        '14 выпускников прошлого учебного года набрали более 650 баллов и поступили в ведущие университеты страны и мира.',
      summaryEn:
        '14 graduates from the previous school year scored over 650 points, gaining admission to premier national and international universities.',
      content:
        'Dövlət İmtahan Mərkəzinin rəsmi statistikasına əsasən, 147 nömrəli Texniki-Humanitar Fənlər Liseyinin məzunları 98% ali məktəbə qəbul göstəricisi ilə respublika üzrə ön sıralarda qərarlaşıb. Məzunlarımızın orta buraxılış balı 264.5 təşkil edib.',
      contentRu:
        'Согласно официальной статистике Государственного экзаменационного центра, выпускники Технико-гуманитарного лицея №147 заняли лидирующие позиции по стране с показателем поступления в вузы 98%. Средний выпускной балл составил 264.5.',
      contentEn:
        'According to official State Examination Center statistics, graduates of Technical-Humanitarian Lyceum No. 147 ranked among the top nationwide with a 98% higher-education admission rate. The average graduation score was 264.5 points.',
      author: 'Analitika Mərkəzi',
    },
  ],
  honors: [
    {
      id: 'h_1',
      fullName: 'Məmmədova Aylin',
      className: '10A Az',
      achievement: 'RFO Riyaziyyat — Qızıl Medal',
      metric: 'Orta bal: 96.4 / 100',
      category: 'Texniki təmayül',
    },
    {
      id: 'h_2',
      fullName: 'Əliyev Murad',
      className: '10A Az',
      achievement: 'RFO İnformatika — Qızıl Medal',
      metric: 'Orta bal: 94.8 / 100',
      category: 'İnformatika və STEM',
    },
    {
      id: 'h_3',
      fullName: 'Abdullayeva Zəhra',
      className: '9A Az',
      achievement: 'Azərbaycan dili üzrə Respublika Müsabiqəsi — I yer',
      metric: 'Orta bal: 93.2 / 100',
      category: 'Humanitar təmayül',
    },
    {
      id: 'h_4',
      fullName: 'Həsənli Ömər',
      className: '8B Az',
      achievement: 'Kenquru Beynəlxalq Riyaziyyat Müsabiqəsi — Gümüş Sertifikat',
      metric: 'Orta bal: 91.5 / 100',
      category: 'Riyaziyyat',
    },
  ],
  notifications: [],
  messages: [],
  chatMessages: [],
  quizzes: [],
  quizAttempts: [],
  olympiads: [
    {
      id: 'oly_1',
      studentId: 'u_student_2',
      studentName: 'Məmmədova Aylin',
      classId: '10A_Az',
      className: '10A Az',
      competition: 'Respublika Fənn Olimpiadası (Final)',
      subject: 'Riyaziyyat',
      medal: 'Qızıl',
      points: 50,
      date: '2026-12-06',
      mentorTeacher: 'Quliyeva Sevinc',
    },
    {
      id: 'oly_2',
      studentId: 'u_student_1',
      studentName: 'Əliyev Murad',
      classId: '10A_Az',
      className: '10A Az',
      competition: 'Respublika İnformatika Olimpiadası (RFO)',
      subject: 'İnformatika',
      medal: 'Qızıl',
      points: 50,
      date: '2026-12-06',
      mentorTeacher: 'Həsənov Tural',
    },
    {
      id: 'oly_3',
      studentId: 'u_student_7',
      studentName: 'Abdullayeva Zəhra',
      classId: '9A_Az',
      className: '9A Az',
      competition: 'Azərbaycan dili Respublika Müsabiqəsi',
      subject: 'Azərbaycan dili',
      medal: 'Qızıl',
      points: 50,
      date: '2026-11-29',
      mentorTeacher: 'Əliyeva Nərgiz',
    },
    {
      id: 'oly_4',
      studentId: 'u_student_4',
      studentName: 'Həsənli Ömər',
      classId: '8B_Az',
      className: '8B Az',
      competition: 'Kenquru Beynəlxalq Riyaziyyat Müsabiqəsi',
      subject: 'Riyaziyyat',
      medal: 'Gümüş',
      points: 35,
      date: '2026-11-22',
      mentorTeacher: 'Quliyeva Sevinc',
    },
    {
      id: 'oly_5',
      studentId: 'u_student_3',
      studentName: 'Həsənli Leyla',
      classId: '10A_Az',
      className: '10A Az',
      competition: 'Bakı Şəhər Fizika Turniri',
      subject: 'Fizika',
      medal: 'Bürünc',
      points: 20,
      date: '2026-11-18',
      mentorTeacher: 'Məmmədov Elçin',
    },
  ],
  stemProjects: [
    {
      id: 'stem_1',
      title: 'Arduino Ağıllı Lisey İstixanası (IoT Sensor)',
      category: 'Robototexnika',
      classId: '10A_Az',
      className: '10A Az',
      teamMembers: 'Əliyev Murad, Məmmədova Aylin',
      mentorName: 'Həsənov Tural',
      status: 'Mükafatlı',
      score: 96,
      summary:
        'Torpaq rütubəti və temperaturunu real vaxtda ölçüb avtomatik suvarma edən STEM prototipi.',
      createdAt: '2026-12-03',
    },
    {
      id: 'stem_2',
      title: 'Qraf Alqoritmləri İnteraktiv Vizualizatoru',
      category: 'Proqramlaşdırma',
      classId: '10A_Az',
      className: '10A Az',
      teamMembers: 'Əliyev Murad, Həsənli Leyla',
      mentorName: 'Həsənov Tural',
      status: 'Təqdimata hazır',
      score: 92,
      summary:
        'BFS, DFS və Dijkstra alqoritmlərini şagirdlər üçün addım-addım animasiya ilə göstərən veb alət.',
      createdAt: '2026-12-05',
    },
    {
      id: 'stem_3',
      title: 'Günəş İzləyən Mikro-Enerji Stansiyası',
      category: 'Yaşıl Enerji',
      classId: '8B_Az',
      className: '8B Az',
      teamMembers: 'Həsənli Ömər',
      mentorName: 'Məmmədov Elçin',
      status: 'Mükafatlı',
      score: 89,
      summary:
        'İşıq sensorları ilə günəş bucağını izləyərək enerji səmərəliliyini 28% artıran fizika modeli.',
      createdAt: '2026-12-01',
    },
    {
      id: 'stem_4',
      title: 'Səs Dalğaları ilə Məsafə Ölçən Ultrasonik Radar',
      category: 'Fizika/Mühəndislik',
      classId: '9A_Az',
      className: '9A Az',
      teamMembers: 'Abdullayeva Zəhra',
      mentorName: 'Məmmədov Elçin',
      status: 'Hazırlanır',
      score: 84,
      summary:
        'Ultrasonik sensor və servo mühərriklə 180 dərəcə maneə xəritəsi çıxaran mühəndislik işi.',
      createdAt: '2026-12-07',
    },
  ],
  approvalRequests: [],
  substitutions: [],
  roomBookings: [],
  disciplineRecords: [],
  directorAppointments: [],
  auditLogs: [],
  proctoringRecordings: [],
  feedbacks: [],
};
