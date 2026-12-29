import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Cpu,
  FlaskConical,
  Medal,
  Plus,
  Rocket,
  Trophy,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { OlympiadMedal, StemCategory, StemProjectStatus } from '../types/school';
import {
  localizeMedal,
  localizeStemCategory,
  localizeStemStatus,
  localizeSubject,
  tr,
} from '../i18n/localize';

interface OlympiadStemLeagueProps {
  mode: 'admin' | 'teacher' | 'student' | 'public';
  onOpenPortal?: () => void;
}

const MEDAL_BADGE_CLASS: Record<OlympiadMedal, string> = {
  Qızıl: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35',
  Gümüş: 'bg-slate-400/15 text-slate-700 dark:text-slate-200 border-slate-400/35',
  Bürünc: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/35',
  Fərqlənmə: 'bg-blue-500/12 text-[#1B6B4F] dark:text-blue-300 border-blue-500/25',
};

const STEM_STATUS_CLASS: Record<StemProjectStatus, string> = {
  Mükafatlı: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  'Təqdimata hazır': 'bg-blue-500/12 text-[#1B6B4F] dark:text-blue-300 border-blue-500/25',
  Hazırlanır: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25',
};

export const OlympiadStemLeague: React.FC<OlympiadStemLeagueProps> = ({
  mode,
  onOpenPortal,
}) => {
  const { state, currentUser, addOlympiadEntry, addStemProject, lang, t } = useSchool();
  const [medalFilter, setMedalFilter] = useState<'ALL' | OlympiadMedal>('ALL');
  const [showMedalForm, setShowMedalForm] = useState(false);
  const [showStemForm, setShowStemForm] = useState(false);

  const students = useMemo(
    () => state.users.filter((u) => u.role === 'student'),
    [state.users]
  );

  // Add Olympiad Medal form state
  const [olyStudentId, setOlyStudentId] = useState(() => students[0]?.id || '');
  const [olySubject, setOlySubject] = useState('Riyaziyyat');
  const [olyCompetition, setOlyCompetition] = useState('');
  const [olyMedal, setOlyMedal] = useState<OlympiadMedal>('Qızıl');
  const [olyMentor, setOlyMentor] = useState(currentUser?.fullName || 'Quliyeva Sevinc');

  // Add STEM Project form state
  const [stemTitle, setStemTitle] = useState('');
  const [stemCategory, setStemCategory] = useState<StemCategory>('Robototexnika');
  const [stemClassId, setStemClassId] = useState(
    currentUser?.classId || state.classes[0]?.id || ''
  );
  const [stemTeam, setStemTeam] = useState(
    mode === 'student' && currentUser ? currentUser.fullName : ''
  );
  const [stemMentor, setStemMentor] = useState('Həsənov Tural');
  const [stemStatus, setStemStatus] = useState<StemProjectStatus>('Hazırlanır');
  const [stemScore, setStemScore] = useState('88');
  const [stemSummary, setStemSummary] = useState('');

  // Compute class leaderboard combining Olympiad points + STEM project scores
  const classLeaderboard = useMemo(() => {
    const map = new Map<
      string,
      {
        classId: string;
        className: string;
        olympiadPoints: number;
        stemPoints: number;
        totalPoints: number;
        medalsCount: number;
        projectsCount: number;
        goldCount: number;
      }
    >();

    state.classes.forEach((cls) => {
      map.set(cls.id, {
        classId: cls.id,
        className: cls.name,
        olympiadPoints: 0,
        stemPoints: 0,
        totalPoints: 0,
        medalsCount: 0,
        projectsCount: 0,
        goldCount: 0,
      });
    });

    state.olympiads.forEach((entry) => {
      const item = map.get(entry.classId) || {
        classId: entry.classId,
        className: entry.className,
        olympiadPoints: 0,
        stemPoints: 0,
        totalPoints: 0,
        medalsCount: 0,
        projectsCount: 0,
        goldCount: 0,
      };
      item.olympiadPoints += entry.points;
      item.medalsCount += 1;
      if (entry.medal === 'Qızıl') item.goldCount += 1;
      item.totalPoints = item.olympiadPoints + item.stemPoints;
      map.set(entry.classId, item);
    });

    state.stemProjects.forEach((proj) => {
      const item = map.get(proj.classId) || {
        classId: proj.classId,
        className: proj.className,
        olympiadPoints: 0,
        stemPoints: 0,
        totalPoints: 0,
        medalsCount: 0,
        projectsCount: 0,
        goldCount: 0,
      };
      item.stemPoints += proj.score;
      item.projectsCount += 1;
      item.totalPoints = item.olympiadPoints + item.stemPoints;
      map.set(proj.classId, item);
    });

    return Array.from(map.values())
      .filter((r) => r.totalPoints > 0 || r.medalsCount > 0 || r.projectsCount > 0)
      .sort((a, b) => b.totalPoints - a.totalPoints);
  }, [state.classes, state.olympiads, state.stemProjects]);

  const filteredOlympiads = useMemo(
    () =>
      state.olympiads.filter(
        (o) => medalFilter === 'ALL' || o.medal === medalFilter
      ),
    [state.olympiads, medalFilter]
  );

  const effectiveOlyStudentId = olyStudentId || students[0]?.id || '';
  const effectiveStemClassId =
    stemClassId || currentUser?.classId || state.classes[0]?.id || '';

  const handleAddMedal = (e: React.FormEvent) => {
    e.preventDefault();
    const targetStudentId = effectiveOlyStudentId;
    if (!targetStudentId || !olyCompetition.trim()) return;
    addOlympiadEntry({
      studentId: targetStudentId,
      subject: olySubject,
      competition: olyCompetition.trim(),
      medal: olyMedal,
      mentorTeacher: olyMentor.trim() || currentUser?.fullName || tr(lang, 'Fənn müəllimi', 'Учитель-предметник', 'Subject teacher'),
    });
    setOlyCompetition('');
    setShowMedalForm(false);
  };

  const handleAddStem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stemTitle.trim() || !stemSummary.trim()) return;
    addStemProject({
      title: stemTitle.trim(),
      category: stemCategory,
      classId: effectiveStemClassId,
      teamMembers: stemTeam.trim() || currentUser?.fullName || tr(lang, 'Komanda', 'Команда', 'Team'),
      mentorName: stemMentor.trim() || 'Həsənov Tural',
      status: mode === 'student' ? 'Hazırlanır' : stemStatus,
      score: mode === 'student' ? 85 : Number(stemScore) || 88,
      summary: stemSummary.trim(),
    });
    setStemTitle('');
    setStemSummary('');
    setShowStemForm(false);
  };

  const canManageMedals = mode === 'admin' || mode === 'teacher';
  const canSubmitStem = mode !== 'public';

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Trophy className="w-6 h-6 text-amber-500 shrink-0" />
            <h2 className="font-display text-2xl font-bold text-[#101412] dark:text-white">
              {t('leagueTitle')}
            </h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {t('leagueSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManageMedals && (
            <button
              type="button"
              onClick={() => {
                setShowMedalForm((p) => !p);
                setShowStemForm(false);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{t('leagueAddMedal')}</span>
            </button>
          )}
          {canSubmitStem && (
            <button
              type="button"
              onClick={() => {
                setShowStemForm((p) => !p);
                setShowMedalForm(false);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F3D2E] dark:bg-[#1B6B4F] hover:opacity-95 text-white text-xs font-semibold transition-opacity"
            >
              <Rocket className="w-4 h-4" />
              <span>{t('leagueAddStem')}</span>
            </button>
          )}
          {mode === 'public' && onOpenPortal && (
            <button
              type="button"
              onClick={onOpenPortal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-[#0F3D2E] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <span>{t('portalLogin')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Add Olympiad Medal Form */}
      {canManageMedals && showMedalForm && (
        <form
          onSubmit={handleAddMedal}
          className="rounded-2xl border border-amber-300/60 dark:border-amber-800/50 bg-amber-50/40 dark:bg-amber-950/20 p-5 space-y-4"
        >
          <div className="font-display font-bold text-base text-[#101412] dark:text-white flex items-center gap-2">
            <Medal className="w-4 h-4 text-amber-500" />
            <span>{t('leagueAddMedal')}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <select
              value={effectiveOlyStudentId}
              onChange={(e) => setOlyStudentId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium"
            >
              {students.map((st) => {
                const cls = state.classes.find((c) => c.id === st.classId);
                return (
                  <option key={st.id} value={st.id}>
                    {st.fullName} ({cls?.name})
                  </option>
                );
              })}
            </select>

            <input
              type="text"
              required
              value={olySubject}
              onChange={(e) => setOlySubject(e.target.value)}
              placeholder={tr(lang, 'Fənn (məs: Fizika)', 'Предмет (напр. Физика)', 'Subject (e.g. Physics)')}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />

            <input
              type="text"
              required
              value={olyCompetition}
              onChange={(e) => setOlyCompetition(e.target.value)}
              placeholder={tr(lang, 'Olimpiada / müsabiqə adı', 'Название олимпиады / конкурса', 'Olympiad / competition name')}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm lg:col-span-2"
            />

            <select
              value={olyMedal}
              onChange={(e) => setOlyMedal(e.target.value as OlympiadMedal)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold"
            >
              <option value="Qızıl">{localizeMedal('Qızıl', lang)} (50 {t('leaguePointsWord')})</option>
              <option value="Gümüş">{localizeMedal('Gümüş', lang)} (35 {t('leaguePointsWord')})</option>
              <option value="Bürünc">{localizeMedal('Bürünc', lang)} (20 {t('leaguePointsWord')})</option>
              <option value="Fərqlənmə">{localizeMedal('Fərqlənmə', lang)} (10 {t('leaguePointsWord')})</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={olyMentor}
              onChange={(e) => setOlyMentor(e.target.value)}
              placeholder={tr(lang, 'Mentor müəllim', 'Учитель-наставник', 'Mentor teacher')}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm w-full sm:w-64"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowMedalForm(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                {t('cancelBtn')}
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
              >
                {t('sendBtn')}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Submit STEM Project Form */}
      {canSubmitStem && showStemForm && (
        <form
          onSubmit={handleAddStem}
          className="rounded-2xl border border-blue-300/60 dark:border-blue-800/50 bg-blue-50/40 dark:bg-blue-950/20 p-5 space-y-4"
        >
          <div className="font-display font-bold text-base text-[#101412] dark:text-white flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#1B6B4F]" />
            <span>{t('leagueAddStem')}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={stemTitle}
              onChange={(e) => setStemTitle(e.target.value)}
              placeholder={tr(lang, 'Layihənin adı', 'Название проекта', 'Project title')}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm sm:col-span-2"
            />
            <select
              value={stemCategory}
              onChange={(e) => setStemCategory(e.target.value as StemCategory)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium"
            >
              <option value="Robototexnika">{localizeStemCategory('Robototexnika', lang)}</option>
              <option value="Proqramlaşdırma">{localizeStemCategory('Proqramlaşdırma', lang)}</option>
              <option value="Fizika/Mühəndislik">{localizeStemCategory('Fizika/Mühəndislik', lang)}</option>
              <option value="Yaşıl Enerji">{localizeStemCategory('Yaşıl Enerji', lang)}</option>
            </select>
            <select
              value={effectiveStemClassId}
              onChange={(e) => setStemClassId(e.target.value)}
              disabled={mode === 'student' && Boolean(currentUser?.classId)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium disabled:opacity-70"
            >
              {state.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={stemTeam}
              onChange={(e) => setStemTeam(e.target.value)}
              placeholder={tr(lang, 'Komanda üzvləri', 'Участники команды', 'Team members')}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
            <input
              type="text"
              value={stemMentor}
              onChange={(e) => setStemMentor(e.target.value)}
              placeholder={tr(lang, 'Mentor müəllim', 'Учитель-наставник', 'Mentor teacher')}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
            {mode !== 'student' && (
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={stemStatus}
                  onChange={(e) => setStemStatus(e.target.value as StemProjectStatus)}
                  className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                >
                  <option value="Hazırlanır">{localizeStemStatus('Hazırlanır', lang)}</option>
                  <option value="Təqdimata hazır">{localizeStemStatus('Təqdimata hazır', lang)}</option>
                  <option value="Mükafatlı">{localizeStemStatus('Mükafatlı', lang)}</option>
                </select>
                <input
                  type="number"
                  min={20}
                  max={100}
                  value={stemScore}
                  onChange={(e) => setStemScore(e.target.value)}
                  placeholder={tr(lang, 'Bal', 'Балл', 'Score')}
                  className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
                />
              </div>
            )}
          </div>
          <textarea
            rows={2}
            required
            value={stemSummary}
            onChange={(e) => setStemSummary(e.target.value)}
            placeholder={tr(
              lang,
              'Layihənin texniki xülasəsi və həll etdiyi problem...',
              'Техническое описание проекта и решаемая задача...',
              'Technical summary and problem solved by the project...'
            )}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowStemForm(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              {t('cancelBtn')}
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#1B6B4F] text-white text-xs font-semibold"
            >
              {t('sendBtn')}
            </button>
          </div>
        </form>
      )}

      {/* Main Grid: Class Leaderboard + Olympiad Medals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Leaderboard */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h3 className="font-display font-bold text-base text-[#101412] dark:text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-[#1B6B4F]" />
              <span>{t('leagueLeaderboard')}</span>
            </h3>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {classLeaderboard.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                {tr(
                  lang,
                  'Liqa cədvəli üzrə hələlik nəticə qeydə alınmayıb.',
                  'В таблице лиги пока нет результатов.',
                  'No league standings recorded yet.'
                )}
              </div>
            ) : (
              classLeaderboard.map((row, idx) => (
                <div
                  key={row.classId}
                  className="px-5 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg font-mono tabular-nums text-xs font-bold flex items-center justify-center shrink-0 ${
                        idx === 0
                          ? 'bg-amber-500 text-white'
                          : idx === 1
                          ? 'bg-slate-400 text-white'
                          : idx === 2
                          ? 'bg-orange-500 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[#101412] dark:text-white">
                        {row.className}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {row.medalsCount} {tr(lang, 'medal', 'медаль', 'medal')} · {row.projectsCount} STEM
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="font-bold text-sm text-[#0F3D2E] dark:text-blue-400">
                      {row.totalPoints} {t('leaguePointsWord')}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {row.olympiadPoints} + {row.stemPoints}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Olympiad Medals List */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display font-bold text-base text-[#101412] dark:text-white flex items-center gap-2">
              <Medal className="w-4 h-4 text-amber-500" />
              <span>{t('leagueMedals')}</span>
            </h3>
            <div className="flex flex-wrap items-center gap-1">
              {(['ALL', 'Qızıl', 'Gümüş', 'Bürünc'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMedalFilter(m)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                    medalFilter === m
                      ? 'bg-[#1B6B4F] text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {m === 'ALL' ? t('catAll') : localizeMedal(m, lang)}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredOlympiads.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                {tr(
                  lang,
                  'Hələlik olimpiada medalı əlavə edilməyib.',
                  'Олимпиадные медали пока не добавлены.',
                  'No olympiad medals added yet.'
                )}
              </div>
            ) : (
              filteredOlympiads.map((entry) => (
                <div
                  key={entry.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-[#101412] dark:text-white">
                        {entry.studentName}
                      </span>
                      <span className="text-xs font-mono text-slate-500">
                        {entry.className}
                      </span>
                      <span className="text-xs font-semibold text-[#1B6B4F] dark:text-blue-400">
                        {localizeSubject(entry.subject, lang)}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      {entry.competition} · {tr(lang, 'Mentor', 'Наставник', 'Mentor')}: {entry.mentorTeacher}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className={`px-2.5 py-1 rounded-md border text-xs font-semibold ${
                        MEDAL_BADGE_CLASS[entry.medal]
                      }`}
                    >
                      {localizeMedal(entry.medal, lang)}
                    </span>
                    <span className="font-mono tabular-nums text-xs font-bold text-slate-700 dark:text-slate-300">
                      +{entry.points}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* STEM & Robotics Showcase */}
      <div className="space-y-4">
        <h3 className="font-display font-bold text-lg text-[#101412] dark:text-white flex items-center gap-2">
          <FlaskConical className="w-5 h-5 text-emerald-500" />
          <span>{t('leagueStemProjects')}</span>
        </h3>
        {state.stemProjects.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            {tr(
              lang,
              'Hələlik STEM layihəsi əlavə edilməyib.',
              'STEM-проекты пока не добавлены.',
              'No STEM projects added yet.'
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {state.stemProjects.map((proj) => (
              <div
                key={proj.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs mb-2">
                    <span className="font-semibold text-[#1B6B4F] dark:text-blue-400">
                      {localizeStemCategory(proj.category, lang)} · {proj.className}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md border font-semibold ${
                        STEM_STATUS_CLASS[proj.status]
                      }`}
                    >
                      {localizeStemStatus(proj.status, lang)}
                    </span>
                  </div>
                  <h4 className="font-display font-bold text-base text-[#101412] dark:text-white">
                    {proj.title}
                  </h4>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                    {proj.summary}
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    {proj.teamMembers} · {tr(lang, 'Mentor', 'Наставник', 'Mentor')}: {proj.mentorName}
                  </span>
                  <span className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                    {proj.score} {t('leaguePointsWord')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
