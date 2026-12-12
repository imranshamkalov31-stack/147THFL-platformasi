import React, { useMemo, useState, useEffect } from 'react';
import {
  Target,
  CheckCircle2,
  AlertCircle,
  BookmarkPlus,
  Trash2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { localizeSubject, tr } from '../i18n/localize';

export type DimGroup = 'I' | 'II' | 'III' | 'IV';

interface UniversityMajor {
  id: string;
  nameAz: string;
  nameRu: string;
  nameEn: string;
  cutoff: number;
}

interface SavedAttempt {
  id: string;
  date: string;
  group: DimGroup;
  graduationScore: number;
  blockScore: number;
  totalScore: number;
  targetMajor: string;
  targetCutoff: number;
  passed: boolean;
}

const MAJORS_BY_GROUP: Record<DimGroup, UniversityMajor[]> = {
  I: [
    {
      id: 'banm_it',
      nameAz: 'BANM – İnformasiya təhlükəsizliyi',
      nameRu: 'БВШН – Информационная безопасность',
      nameEn: 'BHOS – Information security',
      cutoff: 682,
    },
    {
      id: 'ada_cs',
      nameAz: 'ADA – Kompüter elmləri',
      nameRu: 'ADA – Компьютерные науки',
      nameEn: 'ADA – Computer science',
      cutoff: 655,
    },
    {
      id: 'ufaz_cs',
      nameAz: 'UFAZ – Kompüter elmləri',
      nameRu: 'UFAZ – Компьютерные науки',
      nameEn: 'UFAZ – Computer science',
      cutoff: 630,
    },
    {
      id: 'bmu_ce',
      nameAz: 'BMU – Kompüter mühəndisliyi',
      nameRu: 'BMU – Компьютерная инженерия',
      nameEn: 'BEU – Computer engineering',
      cutoff: 580,
    },
    {
      id: 'aztu_it',
      nameAz: 'AzTU – İnformasiya texnologiyaları',
      nameRu: 'АзТУ – Информационные технологии',
      nameEn: 'AzTU – Information technology',
      cutoff: 520,
    },
  ],
  II: [
    {
      id: 'unec_fin_en',
      nameAz: 'UNEC – Maliyyə, ingilis bölməsi',
      nameRu: 'UNEC – Финансы (англ. сектор)',
      nameEn: 'UNEC – Finance (English track)',
      cutoff: 625,
    },
    {
      id: 'ada_fin',
      nameAz: 'ADA – Maliyyə',
      nameRu: 'ADA – Финансы',
      nameEn: 'ADA – Finance',
      cutoff: 615,
    },
    {
      id: 'unec_econ',
      nameAz: 'UNEC – İqtisadiyyat',
      nameRu: 'UNEC – Экономика',
      nameEn: 'UNEC – Economics',
      cutoff: 560,
    },
    {
      id: 'bdu_ir',
      nameAz: 'BDU – Beynəlxalq münasibətlər',
      nameRu: 'БГУ – Международные отношения',
      nameEn: 'BSU – International relations',
      cutoff: 540,
    },
  ],
  III: [
    {
      id: 'bdu_law_en',
      nameAz: 'BDU – Hüquqşünaslıq, ingilis bölməsi',
      nameRu: 'БГУ – Правоведение (англ. сектор)',
      nameEn: 'BSU – Law (English track)',
      cutoff: 650,
    },
    {
      id: 'bdu_law',
      nameAz: 'BDU – Hüquqşünaslıq',
      nameRu: 'БГУ – Правоведение',
      nameEn: 'BSU – Law',
      cutoff: 625,
    },
    {
      id: 'dia_gov',
      nameAz: 'DİA – Dövlət və bələdiyyə idarəetməsi',
      nameRu: 'АГУ – Государственное управление',
      nameEn: 'APA – Public administration',
      cutoff: 610,
    },
    {
      id: 'adu_en_teach',
      nameAz: 'ADU – İngilis dili müəllimliyi',
      nameRu: 'АУЯ – Преподавание английского языка',
      nameEn: 'AUL – English language teaching',
      cutoff: 550,
    },
  ],
  IV: [
    {
      id: 'atu_med',
      nameAz: 'ATU – Tibb / Müalicə işi',
      nameRu: 'АМУ – Лечебное дело',
      nameEn: 'AMU – General medicine',
      cutoff: 635,
    },
    {
      id: 'atu_dent',
      nameAz: 'ATU – Stomatologiya',
      nameRu: 'АМУ – Стоматология',
      nameEn: 'AMU – Dentistry',
      cutoff: 605,
    },
    {
      id: 'atu_pharm',
      nameAz: 'ATU – Əczaçılıq',
      nameRu: 'АМУ – Фармация',
      nameEn: 'AMU – Pharmacy',
      cutoff: 530,
    },
    {
      id: 'bdu_psych',
      nameAz: 'BDU – Psixologiya',
      nameRu: 'БГУ – Психология',
      nameEn: 'BSU – Psychology',
      cutoff: 510,
    },
  ],
};

const BLOCK_SUBJECTS_BY_GROUP: Record<
  DimGroup,
  { sub1: string; max1: number; sub2: string; max2: number; sub3: string; max3: number }
> = {
  I: {
    sub1: 'Riyaziyyat',
    max1: 150,
    sub2: 'Fizika',
    max2: 150,
    sub3: 'İnformatika / Kimya',
    max3: 100,
  },
  II: {
    sub1: 'Riyaziyyat',
    max1: 150,
    sub2: 'Coğrafiya',
    max2: 150,
    sub3: 'Tarix',
    max3: 100,
  },
  III: {
    sub1: 'Azərbaycan dili',
    max1: 150,
    sub2: 'Tarix',
    max2: 150,
    sub3: 'Ədəbiyyat',
    max3: 100,
  },
  IV: {
    sub1: 'Biologiya',
    max1: 150,
    sub2: 'Kimya',
    max2: 150,
    sub3: 'Fizika',
    max3: 100,
  },
};

const STORAGE_ATTEMPTS_KEY = 'thfl147_dim_simulator_history_v1';

export const DimScoreSimulator: React.FC = () => {
  const { lang } = useSchool();
  const [selectedGroup, setSelectedGroup] = useState<DimGroup>('I');

  // Graduation Exam (Max 300)
  const [gradAze, setGradAze] = useState<number>(85);
  const [gradMath, setGradMath] = useState<number>(80);
  const [gradForeign, setGradForeign] = useState<number>(75);

  // Block Exam (Max 400: sub1=150, sub2=150, sub3=100)
  const [blockSub1, setBlockSub1] = useState<number>(120);
  const [blockSub2, setBlockSub2] = useState<number>(115);
  const [blockSub3, setBlockSub3] = useState<number>(75);

  const majors = useMemo(() => MAJORS_BY_GROUP[selectedGroup], [selectedGroup]);
  const [selectedMajorId, setSelectedMajorId] = useState<string>(majors[0]?.id || 'custom');
  const [customMajorName, setCustomMajorName] = useState<string>('');
  const [customMajorCutoff, setCustomMajorCutoff] = useState<number>(600);

  const [history, setHistory] = useState<SavedAttempt[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ATTEMPTS_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [
      {
        id: 'hist_demo_1',
        date: '2026-12-05 16:30',
        group: 'I',
        graduationScore: 240,
        blockScore: 310,
        totalScore: 550,
        targetMajor: 'BMU – Kompüter mühəndisliyi',
        targetCutoff: 580,
        passed: false,
      },
      {
        id: 'hist_demo_2',
        date: '2026-12-08 11:20',
        group: 'I',
        graduationScore: 265,
        blockScore: 345,
        totalScore: 610,
        targetMajor: 'BMU – Kompüter mühəndisliyi',
        targetCutoff: 580,
        passed: true,
      },
    ];
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ATTEMPTS_KEY, JSON.stringify(history));
    } catch {
      // ignore
    }
  }, [history]);

  useEffect(() => {
    const groupMajors = MAJORS_BY_GROUP[selectedGroup];
    if (selectedMajorId !== 'custom') {
      setSelectedMajorId(groupMajors[0]?.id || 'custom');
    }
  }, [selectedGroup, selectedMajorId]);

  const getMajorLabel = (m: UniversityMajor) => {
    if (lang === 'ru') return m.nameRu;
    if (lang === 'en') return m.nameEn;
    return m.nameAz;
  };

  const blockConfig = BLOCK_SUBJECTS_BY_GROUP[selectedGroup];

  const graduationTotal = useMemo(
    () => Math.min(300, Math.max(0, gradAze + gradMath + gradForeign)),
    [gradAze, gradMath, gradForeign]
  );

  const blockTotal = useMemo(
    () => Math.min(400, Math.max(0, blockSub1 + blockSub2 + blockSub3)),
    [blockSub1, blockSub2, blockSub3]
  );

  const totalScore = graduationTotal + blockTotal;

  const currentTarget = useMemo(() => {
    if (selectedMajorId === 'custom') {
      return {
        name: customMajorName.trim() || tr(lang, 'Fərdi hədəf', 'Своя цель', 'Custom target'),
        cutoff: Math.min(700, Math.max(150, customMajorCutoff || 150)),
      };
    }
    const found = majors.find((m) => m.id === selectedMajorId);
    return found
      ? { name: getMajorLabel(found), cutoff: found.cutoff }
      : {
          name: majors[0] ? getMajorLabel(majors[0]) : tr(lang, 'İxtisas', 'Специальность', 'Major'),
          cutoff: majors[0]?.cutoff || 600,
        };
  }, [selectedMajorId, majors, customMajorName, customMajorCutoff, lang]);

  const scoreDifference = totalScore - currentTarget.cutoff;
  const isPassed = scoreDifference >= 0;
  const progressPercent = Math.min(100, Math.round((totalScore / currentTarget.cutoff) * 100));

  const ptsWord = tr(lang, 'bal', 'б.', 'pts');
  const groupWord = tr(lang, 'qrup', 'группа', 'group');

  const handleSaveResult = () => {
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    const newAttempt: SavedAttempt = {
      id: `sim_${Date.now()}`,
      date: dateStr,
      group: selectedGroup,
      graduationScore: graduationTotal,
      blockScore: blockTotal,
      totalScore,
      targetMajor: currentTarget.name,
      targetCutoff: currentTarget.cutoff,
      passed: isPassed,
    };

    setHistory((prev) => [newAttempt, ...prev]);
  };

  const handleDeleteHistory = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#2563EB] dark:text-blue-400 mb-1">
            <Target className="w-4 h-4" />
            <span>
              {tr(
                lang,
                'DİM qəbul imtahanı simulyatoru (maks. 700 bal)',
                'Симулятор вступительного экзамена ГЭЦ (макс. 700 б.)',
                'SEC (DIM) university admission simulator (max 700 pts)'
              )}
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white">
            {tr(
              lang,
              'DİM bal simulyatoru və ixtisas proqnozu',
              'Симулятор баллов ГЭЦ и прогноз поступления',
              'Admission score simulator and major forecast'
            )}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {tr(
              lang,
              'Buraxılış (300 bal) və blok (400 bal) imtahanı nəticələrinizi daxil edin, hədəf universitetinizin keçid balına uyğunluğunu dərhal hesablayın.',
              'Введите баллы выпускного (300) и блочного (400) экзаменов, чтобы мгновенно сравнить результат с проходным баллом вуза.',
              'Enter your graduation (300 pts) and subject block (400 pts) scores to evaluate admission eligibility against target cutoffs.'
            )}
          </p>
        </div>
      </div>

      {/* 1. Group Selector Tabs */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 sm:p-2.5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {(
            [
              {
                group: 'I',
                title: `I ${groupWord}`,
                desc: `${localizeSubject('Riyaziyyat', lang)}, ${localizeSubject('Fizika', lang)}, ${localizeSubject('İnformatika / Kimya', lang)}`,
              },
              {
                group: 'II',
                title: `II ${groupWord}`,
                desc: `${localizeSubject('Riyaziyyat', lang)}, ${localizeSubject('Coğrafiya', lang)}, ${localizeSubject('Tarix', lang)}`,
              },
              {
                group: 'III',
                title: `III ${groupWord}`,
                desc: `${localizeSubject('Azərbaycan dili', lang)}, ${localizeSubject('Tarix', lang)}, ${localizeSubject('Ədəbiyyat', lang)}`,
              },
              {
                group: 'IV',
                title: `IV ${groupWord}`,
                desc: `${localizeSubject('Biologiya', lang)}, ${localizeSubject('Kimya', lang)}, ${localizeSubject('Fizika', lang)}`,
              },
            ] as const
          ).map((item) => {
            const isSelected = selectedGroup === item.group;
            return (
              <button
                key={item.group}
                type="button"
                onClick={() => setSelectedGroup(item.group)}
                className={`text-left p-3.5 rounded-xl border transition-all ${
                  isSelected
                    ? 'border-[#2563EB] bg-[#1E3A8A] text-white shadow-md'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-base">{item.title}</span>
                </div>
                <p
                  className={`text-xs mt-1 truncate ${
                    isSelected ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {item.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Main Simulation Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Graduation Exam (300) */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-[#2563EB] dark:text-blue-400 flex items-center justify-center font-bold text-xs">
                  300
                </div>
                <div>
                  <h2 className="font-display font-bold text-base text-[#0F172A] dark:text-white">
                    {tr(lang, 'Buraxılış imtahanı', 'Выпускной экзамен', 'Graduation exam')}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {tr(
                      lang,
                      'Maksimum 300 bal (hər fənn 0–100 bal)',
                      'Максимум 300 баллов (по 0–100 за предмет)',
                      'Max 300 points (0–100 per subject)'
                    )}
                  </p>
                </div>
              </div>
              <span className="font-mono tabular-nums text-base font-bold text-[#1E3A8A] dark:text-blue-400">
                {graduationTotal} / 300
              </span>
            </div>

            <div className="space-y-4">
              {/* Language of instruction */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs sm:text-sm font-semibold">
                  <label className="text-[#0F172A] dark:text-slate-200">
                    {tr(
                      lang,
                      'Azərbaycan dili (tədris dili)',
                      'Язык обучения (азербайджанский / русский)',
                      'Language of instruction'
                    )}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={gradAze}
                      onChange={(e) =>
                        setGradAze(Math.min(100, Math.max(0, Number(e.target.value) || 0)))
                      }
                      className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-right font-mono tabular-nums text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                    <span className="text-xs text-slate-400 font-mono">/ 100</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={gradAze}
                  onChange={(e) => setGradAze(Number(e.target.value))}
                  className="w-full accent-[#2563EB] cursor-pointer"
                />
              </div>

              {/* Math */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs sm:text-sm font-semibold">
                  <label className="text-[#0F172A] dark:text-slate-200">
                    {localizeSubject('Riyaziyyat', lang)}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={gradMath}
                      onChange={(e) =>
                        setGradMath(Math.min(100, Math.max(0, Number(e.target.value) || 0)))
                      }
                      className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-right font-mono tabular-nums text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                    <span className="text-xs text-slate-400 font-mono">/ 100</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={gradMath}
                  onChange={(e) => setGradMath(Number(e.target.value))}
                  className="w-full accent-[#2563EB] cursor-pointer"
                />
              </div>

              {/* Foreign Language */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs sm:text-sm font-semibold">
                  <label className="text-[#0F172A] dark:text-slate-200">
                    {tr(
                      lang,
                      'Xarici dil (ingilis dili)',
                      'Иностранный язык (английский)',
                      'Foreign language (English)'
                    )}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={gradForeign}
                      onChange={(e) =>
                        setGradForeign(Math.min(100, Math.max(0, Number(e.target.value) || 0)))
                      }
                      className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-right font-mono tabular-nums text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                    <span className="text-xs text-slate-400 font-mono">/ 100</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={gradForeign}
                  onChange={(e) => setGradForeign(Number(e.target.value))}
                  className="w-full accent-[#2563EB] cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Block Exam (400) */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-xs">
                  400
                </div>
                <div>
                  <h2 className="font-display font-bold text-base text-[#0F172A] dark:text-white">
                    {tr(
                      lang,
                      `İxtisas qrupu blok imtahanı (${selectedGroup} qrup)`,
                      `Блочный экзамен (${selectedGroup} группа)`,
                      `Major block exam (Group ${selectedGroup})`
                    )}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {tr(
                      lang,
                      'Maksimum 400 bal (1-ci fənn: 150 bal, 2-ci fənn: 150 bal, 3-cü fənn: 100 bal)',
                      'Максимум 400 баллов (1-й предмет: 150, 2-й: 150, 3-й: 100)',
                      'Max 400 points (1st subject: 150, 2nd: 150, 3rd: 100)'
                    )}
                  </p>
                </div>
              </div>
              <span className="font-mono tabular-nums text-base font-bold text-emerald-600 dark:text-emerald-400">
                {blockTotal} / 400
              </span>
            </div>

            <div className="space-y-4">
              {/* Sub 1 */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs sm:text-sm font-semibold">
                  <label className="text-[#0F172A] dark:text-slate-200">
                    1. {localizeSubject(blockConfig.sub1, lang)} ({tr(lang, 'əsas fənn', 'профильный', 'core')})
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={blockConfig.max1}
                      value={blockSub1}
                      onChange={(e) =>
                        setBlockSub1(
                          Math.min(blockConfig.max1, Math.max(0, Number(e.target.value) || 0))
                        )
                      }
                      className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-right font-mono tabular-nums text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                    <span className="text-xs text-slate-400 font-mono">/ {blockConfig.max1}</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={blockConfig.max1}
                  step={1}
                  value={blockSub1}
                  onChange={(e) => setBlockSub1(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>

              {/* Sub 2 */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs sm:text-sm font-semibold">
                  <label className="text-[#0F172A] dark:text-slate-200">
                    2. {localizeSubject(blockConfig.sub2, lang)} ({tr(lang, 'əsas fənn', 'профильный', 'core')})
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={blockConfig.max2}
                      value={blockSub2}
                      onChange={(e) =>
                        setBlockSub2(
                          Math.min(blockConfig.max2, Math.max(0, Number(e.target.value) || 0))
                        )
                      }
                      className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-right font-mono tabular-nums text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                    <span className="text-xs text-slate-400 font-mono">/ {blockConfig.max2}</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={blockConfig.max2}
                  step={1}
                  value={blockSub2}
                  onChange={(e) => setBlockSub2(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>

              {/* Sub 3 */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs sm:text-sm font-semibold">
                  <label className="text-[#0F172A] dark:text-slate-200">
                    3. {localizeSubject(blockConfig.sub3, lang)}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={blockConfig.max3}
                      value={blockSub3}
                      onChange={(e) =>
                        setBlockSub3(
                          Math.min(blockConfig.max3, Math.max(0, Number(e.target.value) || 0))
                        )
                      }
                      className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-right font-mono tabular-nums text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                    <span className="text-xs text-slate-400 font-mono">/ {blockConfig.max3}</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={blockConfig.max3}
                  step={1}
                  value={blockSub3}
                  onChange={(e) => setBlockSub3(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Result & Target Card */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 shadow-sm">
            <div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wide">
                {tr(lang, 'Toplanan yekun bal', 'Итоговый набранный балл', 'Projected total score')}
              </div>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="font-mono tabular-nums text-4xl sm:text-5xl font-black text-[#1E3A8A] dark:text-blue-400">
                  {totalScore}
                </span>
                <span className="font-mono text-lg font-bold text-slate-400">/ 700</span>
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 mt-2 font-mono">
                <span>
                  {tr(lang, 'Buraxılış', 'Выпускной', 'Graduation')}: {graduationTotal} {ptsWord}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {tr(lang, 'Blok', 'Блок', 'Block')}: {blockTotal} {ptsWord}
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <label className="block text-xs font-bold text-[#0F172A] dark:text-slate-200">
                {tr(
                  lang,
                  'Hədəf universitet və ixtisas seçimi:',
                  'Выбор целевого вуза и специальности:',
                  'Target university and major:'
                )}
              </label>
              <select
                value={selectedMajorId}
                onChange={(e) => setSelectedMajorId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-medium text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                {majors.map((m) => (
                  <option key={m.id} value={m.id}>
                    {getMajorLabel(m)} ({m.cutoff} {ptsWord})
                  </option>
                ))}
                <option value="custom">
                  {tr(
                    lang,
                    '— Öz hədəf balımı daxil et —',
                    '— Указать свой целевой балл —',
                    '— Enter custom target score —'
                  )}
                </option>
              </select>

              {selectedMajorId === 'custom' && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="text-[11px] text-slate-500">
                      {tr(lang, 'İxtisas adı', 'Специальность', 'Major name')}
                    </label>
                    <input
                      type="text"
                      value={customMajorName}
                      onChange={(e) => setCustomMajorName(e.target.value)}
                      placeholder={tr(lang, 'Məs: BANM Kimya', 'Напр.: БВШН Химия', 'e.g. BHOS Chemistry')}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500">
                      {tr(lang, 'Keçid balı (150–700)', 'Проходной балл (150–700)', 'Cutoff (150–700)')}
                    </label>
                    <input
                      type="number"
                      min={150}
                      max={700}
                      value={customMajorCutoff}
                      onChange={(e) => setCustomMajorCutoff(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono font-bold"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-slate-600 dark:text-slate-400 truncate max-w-[200px]">
                  {currentTarget.name}
                </span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                  {tr(lang, 'Keçid balı', 'Проходной', 'Cutoff')}: <strong>{currentTarget.cutoff}</strong>
                </span>
              </div>

              <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden relative">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isPassed ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(5, progressPercent))}%` }}
                />
              </div>

              <div
                className={`p-3.5 rounded-xl border flex items-start gap-2.5 ${
                  isPassed
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-200'
                    : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200'
                }`}
              >
                {isPassed ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                )}
                <div className="text-xs sm:text-sm font-medium leading-relaxed">
                  {isPassed ? (
                    <span>
                      {tr(
                        lang,
                        'Təbriklər! Seçdiyiniz ixtisasın keçid balını topladınız.',
                        'Поздравляем! Вы набрали проходной балл по выбранной специальности.',
                        'Congratulations! You meet the target cutoff score for this major.'
                      )}{' '}
                      <strong className="font-mono tabular-nums">
                        (+{scoreDifference} {ptsWord})
                      </strong>
                    </span>
                  ) : (
                    <span>
                      {tr(lang, 'Hədəfə çatmaq üçün', 'До цели не хватает', 'Needed to reach target:')}{' '}
                      <strong className="font-mono tabular-nums text-amber-900 dark:text-amber-100 font-bold">
                        +{Math.abs(scoreDifference)} {ptsWord}
                      </strong>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveResult}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#1E3A8A] hover:bg-[#1e40af] dark:bg-[#2563EB] text-white font-semibold text-sm transition-all shadow-xs"
            >
              <BookmarkPlus className="w-4 h-4" />
              <span>{tr(lang, 'Nəticəni yadda saxla', 'Сохранить результат', 'Save simulation')}</span>
            </button>
          </div>

          <div className="rounded-xl border border-blue-200/70 dark:border-blue-900/40 bg-blue-50/50 dark:bg-blue-950/20 p-4 text-xs text-slate-600 dark:text-slate-300 space-y-1 leading-relaxed">
            <div className="font-semibold text-[#1E3A8A] dark:text-blue-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{tr(lang, '147 THFL abituriyent qaydası:', 'Правило расчёта ГЭЦ (147 THFL):', '147 THFL admissions formula:')}</span>
            </div>
            <p>
              {tr(
                lang,
                'Simulyator Dövlət İmtahan Mərkəzinin (DİM) rəsmi ballar nisbətinə (buraxılış 300 + blok 400 = 700) və ötən ilin təsdiq olunmuş minimal keçid ballarına əsaslanır.',
                'Симулятор основан на официальной шкале ГЭЦ (выпускной 300 + блок 400 = 700) и утверждённых проходных баллах вузов.',
                'Based on the official SEC (DIM) scoring scale (graduation 300 + block 400 = 700) and previous-year admission thresholds.'
              )}
            </p>
          </div>
        </div>
      </div>

      {/* 3. Attempt History Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#2563EB]" />
            <h3 className="font-display font-bold text-base text-[#0F172A] dark:text-white">
              {tr(lang, 'Sınaq tarixçəsi', 'История симуляций', 'Simulation history')} ({history.length})
            </h3>
          </div>
          {history.length > 0 && (
            <span className="text-xs text-slate-400">
              {tr(lang, 'Brauzer yaddaşında saxlanılır', 'Сохраняется в браузере', 'Saved locally in browser')}
            </span>
          )}
        </div>

        {history.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {tr(
              lang,
              'Hələlik yadda saxlanılmış sınaq nəticəsi yoxdur.',
              'Сохранённых результатов симуляции пока нет.',
              'No saved simulations yet.'
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/60 dark:bg-slate-800/40">
                  <th className="py-3 px-5">{tr(lang, 'Tarix', 'Дата', 'Date')}</th>
                  <th className="py-3 px-4">{tr(lang, 'Qrup', 'Группа', 'Group')}</th>
                  <th className="py-3 px-4">{tr(lang, 'Buraxılış (300)', 'Выпускной (300)', 'Graduation (300)')}</th>
                  <th className="py-3 px-4">{tr(lang, 'Blok (400)', 'Блок (400)', 'Block (400)')}</th>
                  <th className="py-3 px-4">{tr(lang, 'Yekun bal (700)', 'Итого (700)', 'Total (700)')}</th>
                  <th className="py-3 px-4">{tr(lang, 'Hədəf ixtisas və keçid balı', 'Специальность и порог', 'Target major and cutoff')}</th>
                  <th className="py-3 px-4 text-center">{tr(lang, 'Status', 'Статус', 'Status')}</th>
                  <th className="py-3 px-4 text-right">{tr(lang, 'Sil', 'Удалить', 'Delete')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums text-xs sm:text-sm">
                {history.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors font-sans"
                  >
                    <td className="py-3.5 px-5 text-slate-500 font-mono text-xs whitespace-nowrap">
                      {row.date}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[#1E3A8A] dark:text-blue-400">
                      {row.group} {groupWord}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-medium">{row.graduationScore}</td>
                    <td className="py-3.5 px-4 font-mono font-medium">{row.blockScore}</td>
                    <td className="py-3.5 px-4 font-mono font-bold text-base text-[#0F172A] dark:text-white">
                      {row.totalScore}
                    </td>
                    <td className="py-3.5 px-4 font-sans text-xs">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {row.targetMajor}
                      </div>
                      <div className="text-slate-500 font-mono">
                        {tr(lang, 'Keçid', 'Порог', 'Cutoff')}: {row.targetCutoff} {ptsWord}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center font-sans">
                      {row.passed ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 font-bold text-xs">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{tr(lang, 'Çatır', 'Проходит', 'Meets')}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 font-bold text-xs">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>{tr(lang, 'Çatmır', 'Не хватает', 'Below')}</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteHistory(row.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                        title={tr(lang, 'Sil', 'Удалить', 'Delete')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
