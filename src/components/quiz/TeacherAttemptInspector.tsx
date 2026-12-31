import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Download, Users } from 'lucide-react';
import { OnlineQuiz } from '../../types/school';
import { getGradeColorClasses } from '../../utils/grading';
import { localizeSubject, tr } from '../../i18n/localize';
import { useSchool } from '../../context/SchoolContext';

interface TeacherAttemptInspectorProps {
  quiz: OnlineQuiz;
  attemptId: string | null;
  onSelectAttempt: (attemptId: string) => void;
  onBack: () => void;
}

export const TeacherAttemptInspector: React.FC<TeacherAttemptInspectorProps> = ({
  quiz: inspectedQuiz,
  attemptId,
  onSelectAttempt,
  onBack,
}) => {
  const { state, gradeQuizAttempt, downloadProtectedFile, lang, t } = useSchool();
  const [openScoresDraft, setOpenScoresDraft] = useState<Record<string, string>>({});
  const [openFeedbackDraft, setOpenFeedbackDraft] = useState<Record<string, string>>({});
  const [savingGrade, setSavingGrade] = useState(false);

  const quizAttempts = useMemo(
    () => state.quizAttempts.filter((a) => a.quizId === inspectedQuiz.id),
    [state.quizAttempts, inspectedQuiz.id]
  );

  const activeInspectedAttempt = useMemo(() => {
    if (!attemptId) return null;
    return state.quizAttempts.find((a) => a.id === attemptId) || null;
  }, [attemptId, state.quizAttempts]);

  useEffect(() => {
    if (!activeInspectedAttempt) {
      setOpenScoresDraft({});
      setOpenFeedbackDraft({});
      return;
    }
    const scoresInit: Record<string, string> = {};
    const fbInit: Record<string, string> = {};
    inspectedQuiz.questions.forEach((q) => {
      if (q.type === 'open') {
        const s = activeInspectedAttempt.openScores?.[q.id];
        scoresInit[q.id] = s !== undefined ? String(s) : '0';
        fbInit[q.id] = activeInspectedAttempt.openFeedback?.[q.id] || '';
      }
    });
    setOpenScoresDraft(scoresInit);
    setOpenFeedbackDraft(fbInit);
  }, [inspectedQuiz, activeInspectedAttempt]);

  const handleSaveManualGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInspectedAttempt) return;

    const scoresPayload: Record<string, number> = {};
    const feedbackPayload: Record<string, string> = {};
    inspectedQuiz.questions.forEach((q) => {
      if (q.type === 'open') {
        const rawNum = Number(openScoresDraft[q.id] ?? 0);
        const maxPts = q.points ?? 1;
        scoresPayload[q.id] = Number.isFinite(rawNum)
          ? Math.min(maxPts, Math.max(0, rawNum))
          : 0;
        const fb = (openFeedbackDraft[q.id] || '').trim();
        if (fb) feedbackPayload[q.id] = fb;
      }
    });

    setSavingGrade(true);
    await gradeQuizAttempt({
      attemptId: activeInspectedAttempt.id,
      openScores: scoresPayload,
      openFeedback: feedbackPayload,
    });
    setSavingGrade(false);
  };

  const clsName = state.classes.find((c) => c.id === inspectedQuiz.classId)?.name || '';
  const hasOpenQuestions = inspectedQuiz.questions.some((q) => q.type === 'open');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t('backToQuizCenter')}</span>
        </button>

        {inspectedQuiz.attachmentFileId && inspectedQuiz.attachmentFileName && (
          <button
            type="button"
            onClick={() =>
              void downloadProtectedFile(
                inspectedQuiz.attachmentFileId!,
                inspectedQuiz.attachmentFileName!
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>{inspectedQuiz.attachmentFileName}</span>
          </button>
        )}
      </div>

      <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[#2563EB] dark:text-blue-400">
              {clsName} · {localizeSubject(inspectedQuiz.subject, lang)} ·{' '}
              {inspectedQuiz.assessmentType || 'Practice'} · {inspectedQuiz.questions.length}{' '}
              {t('quizQuestionWord')}
            </div>
            <h2 className="font-display text-2xl font-bold mt-1">{inspectedQuiz.title}</h2>
          </div>
          <div className="text-xs tabular-nums text-[#7A8296]">
            {tr(lang, 'Təhvil verən şagirdlər:', 'Сдали тест:', 'Submissions:')}{' '}
            <strong className="text-[#1F2430] dark:text-white">{quizAttempts.length}</strong>
          </div>
        </div>

        {quizAttempts.length === 0 ? (
          <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-[#F7F8FC] dark:bg-slate-950 p-8 text-center text-sm text-[#7A8296]">
            {tr(
              lang,
              'Bu test üzrə hələ heç bir şagird cavab göndərməyib.',
              'Ни один ученик еще не сдал этот тест.',
              'No student has submitted this quiz yet.'
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#7A8296] dark:text-slate-300">
              <Users className="w-4 h-4 text-[#2563EB]" />
              <span>
                {tr(lang, 'Şagirdi seçin:', 'Выберите ученика:', 'Select student attempt:')}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {quizAttempts.map((att) => {
                const isSelected = activeInspectedAttempt?.id === att.id;
                return (
                  <button
                    key={att.id}
                    type="button"
                    onClick={() => onSelectAttempt(att.id)}
                    className={`px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors flex items-center gap-2 ${
                      isSelected
                        ? 'bg-[#5B6CF9] dark:bg-[#2563EB] border-transparent text-white'
                        : 'border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{att.studentName}</span>
                    <span className="tabular-nums opacity-90">
                      {att.percentage}% ({att.grade5})
                    </span>
                    {att.pendingManualReview && (
                      <span className="text-xs underline">
                        {tr(lang, 'Yoxla', 'Проверить', 'Grade')}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {activeInspectedAttempt && (
        <form onSubmit={handleSaveManualGrade} className="space-y-4">
          <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-lg font-bold">
                {activeInspectedAttempt.studentName}
              </h3>
              <div className="text-xs text-[#7A8296] mt-0.5 flex flex-wrap items-center gap-2">
                <span>
                  {tr(lang, 'Tamamlandı:', 'Завершено:', 'Completed:')}{' '}
                  {activeInspectedAttempt.completedAt}
                </span>
                {activeInspectedAttempt.kioskUsed && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {t('kioskFocusLossLabel')}: {activeInspectedAttempt.tabSwitchCount ?? 0}
                    </span>
                  </>
                )}
                {activeInspectedAttempt.reviewedByTeacher && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      {tr(lang, 'Yoxladı:', 'Проверил:', 'Graded by:')}{' '}
                      {activeInspectedAttempt.reviewedByTeacher}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-xs text-[#7A8296]">
                  {activeInspectedAttempt.pendingManualReview
                    ? tr(lang, 'Yoxlama gözləyir', 'Ожидает проверки', 'Awaiting review')
                    : tr(lang, 'Yekun bal', 'Итоговый балл', 'Total score')}
                </div>
                <div className="tabular-nums text-xl font-bold">
                  {activeInspectedAttempt.score} / {activeInspectedAttempt.maxScore} (
                  {activeInspectedAttempt.percentage}%)
                </div>
              </div>
              <span
                className={`w-11 h-11 rounded-lg border tabular-nums text-lg font-bold flex items-center justify-center ${getGradeColorClasses(
                  activeInspectedAttempt.grade5
                )}`}
              >
                {activeInspectedAttempt.grade5}
              </span>
            </div>
          </div>

          {inspectedQuiz.questions.map((q, idx) => {
            const maxPts = q.points ?? 1;
            if (q.type === 'open') {
              const studentText = activeInspectedAttempt.openAnswers?.[q.id] || '';
              return (
                <div
                  key={q.id}
                  className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="font-semibold text-sm sm:text-base whitespace-pre-line">
                      {idx + 1}. {q.text}
                    </h4>
                    <span className="text-xs tabular-nums text-[#7A8296] shrink-0">
                      {tr(lang, 'Açıq sual', 'Открытый', 'Open')} · max {maxPts} {tr(lang, 'bal', 'б.', 'pt')}
                    </span>
                  </div>

                  <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-[#F7F8FC] dark:bg-slate-950 p-3.5 text-xs space-y-1">
                    <div className="font-semibold text-[#7A8296]">
                      {tr(lang, 'Şagirdin cavabı:', 'Ответ ученика:', 'Student answer:')}
                    </div>
                    <div className="text-sm text-[#1F2430] dark:text-white whitespace-pre-line">
                      {studentText || tr(lang, 'Cavab yazılmayıb.', 'Ответ не дан.', 'No answer submitted.')}
                    </div>
                  </div>

                  {q.expectedAnswer && (
                    <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs space-y-1">
                      <div className="font-semibold text-emerald-700 dark:text-emerald-300">
                        {tr(lang, 'Nümunə cavab:', 'Эталон:', 'Model answer:')}
                      </div>
                      <div className="whitespace-pre-line">{q.expectedAnswer}</div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1">
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-semibold mb-1">
                        {tr(lang, `Verilən bal (0–${maxPts})`, `Балл (0–${maxPts})`, `Score (0–${maxPts})`)}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={maxPts}
                        step={0.5}
                        value={openScoresDraft[q.id] ?? '0'}
                        onChange={(e) =>
                          setOpenScoresDraft((p) => ({ ...p, [q.id]: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-9">
                      <label className="block text-xs font-semibold mb-1">
                        {tr(lang, 'Müəllim rəyi (istəyə bağlı)', 'Комментарий (необяз.)', 'Teacher feedback (optional)')}
                      </label>
                      <input
                        type="text"
                        value={openFeedbackDraft[q.id] || ''}
                        onChange={(e) =>
                          setOpenFeedbackDraft((p) => ({ ...p, [q.id]: e.target.value }))
                        }
                        placeholder={tr(
                          lang,
                          'Şagirdə izah və ya qeyd yazın...',
                          'Пояснение для ученика...',
                          'Add feedback for the student...'
                        )}
                        className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs"
                      />
                    </div>
                  </div>
                </div>
              );
            }

            const chosen = activeInspectedAttempt.answers[q.id];
            const isCorrect = chosen === q.correctIndex;
            return (
              <div
                key={q.id}
                className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <h4 className="font-semibold text-sm sm:text-base">
                    {idx + 1}. {q.text}
                  </h4>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs tabular-nums font-semibold shrink-0 ${
                      isCorrect
                        ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {isCorrect ? `${maxPts}/${maxPts}` : `0/${maxPts}`}{' '}
                    {tr(lang, 'bal', 'б.', 'pt')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {q.options.map((opt, oIdx) => {
                    const isRightOpt = oIdx === q.correctIndex;
                    const isUserOpt = oIdx === chosen;
                    let cls =
                      'border-[#E8ECF5] dark:border-[#28324A] text-[#7A8296] dark:text-slate-300';
                    if (isRightOpt) {
                      cls =
                        'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 font-semibold';
                    } else if (isUserOpt && !isRightOpt) {
                      cls =
                        'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200 font-semibold';
                    }
                    return (
                      <div key={oIdx} className={`px-3 py-2 rounded-lg border ${cls}`}>
                        {['A', 'B', 'C', 'D', 'E', 'F'][oIdx] || oIdx + 1}. {opt}
                        {isUserOpt &&
                          ` · (${tr(lang, 'Şagirdin seçimi', 'Выбор ученика', 'Student choice')})`}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {hasOpenQuestions && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingGrade}
                className="px-6 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold"
              >
                {savingGrade
                  ? tr(lang, 'Yadda saxlanılır...', 'Сохранение...', 'Saving...')
                  : tr(
                      lang,
                      'Yoxlamanı təsdiqlə və balı yenilə',
                      'Подтвердить проверку и обновить балл',
                      'Confirm grading & update score'
                    )}
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );
};
