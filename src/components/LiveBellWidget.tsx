import React, { useEffect, useState } from 'react';
import { Bell, Clock, ChevronDown, ChevronUp } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { getBakuBellStatus } from '../utils/grading';
import { cn } from '../lib/utils';
import { Badge } from './ui/badge';
import { Button } from './ui/button';

export const LiveBellWidget: React.FC = () => {
  const { state, lang, t } = useSchool();
  const [now, setNow] = useState<Date>(() => new Date());
  const [showSchedule, setShowSchedule] = useState(false);

  useEffect(() => {
    const id = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const status = getBakuBellStatus(state.bellSchedule, now, lang);

  const badgeVariant =
    status.state === 'lesson' ? 'success' : status.state === 'break' ? 'warning' : 'secondary';

  const barColor =
    status.state === 'lesson'
      ? 'bg-emerald-600'
      : status.state === 'break'
      ? 'bg-amber-500'
      : 'bg-primary';

  const formatPeriodBadge = (period: number) => {
    if (lang === 'az') return `${period}-ci ${t('lessonWord')}`;
    if (lang === 'ru') return `${period}-й ${t('lessonWord')}`;
    return `Period ${period}`;
  };

  return (
    <section aria-label={t('bellScheduleBtn')} className="border-b border-border bg-card">
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex shrink-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-accent text-primary">
              <Clock className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <div className="text-xs text-muted-foreground">
                {t('bakuTime')} · {status.bakuDateFormatted}
              </div>
              <div className="font-mono text-xl font-semibold tabular-nums tracking-tight text-foreground">
                {status.bakuTimeFormatted}
              </div>
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-2 lg:border-x lg:border-border lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <Badge variant={badgeVariant} className="shrink-0">
                  <Bell className="h-3 w-3" />
                  {status.state === 'lesson' && status.currentPeriod
                    ? formatPeriodBadge(status.currentPeriod)
                    : status.state === 'break'
                    ? t('breakWord')
                    : status.state === 'before_school'
                    ? t('prepWord')
                    : t('offHoursWord')}
                </Badge>
                <span className="truncate text-sm font-medium text-foreground">
                  {status.headline}
                </span>
              </div>
              {status.periodTimeRange && (
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {status.periodTimeRange}
                </span>
              )}
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className={cn('h-full rounded-full transition-all duration-500', barColor)}
                style={{ width: `${status.progressPercent}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="truncate pr-2">{status.subline}</span>
              <span className="shrink-0 font-mono tabular-nums">{status.progressPercent}%</span>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-between gap-5 lg:justify-end">
            <div className="text-left leading-tight lg:text-right">
              <div className="text-xs text-muted-foreground">{t('remainingTime')}</div>
              <div className="font-mono text-xl font-semibold tabular-nums tracking-tight text-foreground">
                {status.remainingFormatted}
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              aria-expanded={showSchedule}
              onClick={() => setShowSchedule((prev) => !prev)}
            >
              <span>{t('bellScheduleBtn')}</span>
              {showSchedule ? <ChevronUp /> : <ChevronDown />}
            </Button>
          </div>
        </div>

        {showSchedule && (
          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-border pt-4 sm:grid-cols-4 lg:grid-cols-7">
            {state.bellSchedule.map((slot) => {
              const isCurrent = status.currentPeriod === slot.period;
              return (
                <div
                  key={slot.period}
                  className={cn(
                    'rounded-md border px-3 py-2.5 transition-colors',
                    isCurrent ? 'border-primary bg-accent' : 'border-border bg-muted/50'
                  )}
                >
                  <div
                    className={cn(
                      'text-xs font-medium',
                      isCurrent ? 'text-primary' : 'text-muted-foreground'
                    )}
                  >
                    {formatPeriodBadge(slot.period)}
                  </div>
                  <div className="mt-1 font-mono text-xs font-medium tabular-nums text-foreground sm:text-sm">
                    {slot.start} – {slot.end}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
