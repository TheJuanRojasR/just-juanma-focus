import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Pencil,
  Target,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import type { Category, Language, SessionRecord } from '../types';
import { t, translations } from '../i18n/translations';
import {
  aggregateByDay,
  calculateCategoryDistribution,
  calculateCompletionRate,
  calculateConsistency,
  calculateMilestoneProjection,
  calculateMonthlyGoalProbability,
  calculateProductiveSlot,
  calculateStreaks,
  getEarliestSessionMonth,
  getMonthSessions,
} from '../utils/stats';

interface StatsDashboardProps {
  sessions: SessionRecord[];
  categories: Category[];
  dailyGoalMinutes: number;
  language: Language;
  today: string;
  onUpdateSessionMinutes: (sessionId: string, minutes: number) => void;
  onDeleteSession: (sessionId: string) => void;
}

export const StatsDashboard = memo(function StatsDashboard({
  sessions,
  categories,
  dailyGoalMinutes,
  language,
  today,
  onUpdateSessionMinutes,
  onDeleteSession,
}: StatsDashboardProps) {
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [sessionMinutesDraft, setSessionMinutesDraft] = useState('');
  const chartWrapRef = useRef<HTMLDivElement | null>(null);
  const [chartWidth, setChartWidth] = useState(680);

  useEffect(() => {
    const el = chartWrapRef.current;
    if (!el) return;
    const update = () => {
      const next = Math.max(260, Math.min(680, Math.floor(el.clientWidth)));
      setChartWidth((prev) => (prev === next ? prev : next));
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const isCurrentMonth = selectedYear === now.getFullYear() && selectedMonth === now.getMonth();
  const isFutureMonth =
    selectedYear > now.getFullYear() ||
    (selectedYear === now.getFullYear() && selectedMonth > now.getMonth());
  const earliestSessionMonth = useMemo(() => getEarliestSessionMonth(sessions), [sessions]);
  const selectedMonthKey = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
  const canGoPrevious = earliestSessionMonth !== null && selectedMonthKey > earliestSessionMonth;

  function shiftMonth(delta: number) {
    const d = new Date(selectedYear, selectedMonth + delta, 1);
    const nextIsFuture =
      d.getFullYear() > now.getFullYear() ||
      (d.getFullYear() === now.getFullYear() && d.getMonth() > now.getMonth());
    if (nextIsFuture) return;
    const nextMonthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (delta < 0 && (earliestSessionMonth === null || nextMonthKey < earliestSessionMonth)) {
      return;
    }
    setSelectedYear(d.getFullYear());
    setSelectedMonth(d.getMonth());
    setHoveredDay(null);
  }

  function goToCurrentMonth() {
    const current = new Date();
    setSelectedYear(current.getFullYear());
    setSelectedMonth(current.getMonth());
    setHoveredDay(null);
  }

  const monthSessions = useMemo(
    () => getMonthSessions(sessions, selectedYear, selectedMonth),
    [sessions, selectedYear, selectedMonth]
  );

  const dayAggs = useMemo(
    () => aggregateByDay(sessions, selectedYear, selectedMonth),
    [sessions, selectedYear, selectedMonth]
  );

  const monthFocusSessions = useMemo(
    () => monthSessions.filter((s) => s.actualMinutes > 0),
    [monthSessions]
  );

  const monthHours = useMemo(() => {
    const mins = monthFocusSessions.reduce((acc, s) => acc + s.actualMinutes, 0);
    return Number((mins / 60).toFixed(1));
  }, [monthFocusSessions]);

  const streaks = useMemo(() => calculateStreaks(sessions), [sessions]);
  const completion = useMemo(() => calculateCompletionRate(monthSessions), [monthSessions]);
  const slot = useMemo(() => calculateProductiveSlot(monthSessions), [monthSessions]);
  const probability = useMemo(
    () => calculateMonthlyGoalProbability(sessions, dailyGoalMinutes, selectedYear, selectedMonth),
    [sessions, dailyGoalMinutes, selectedYear, selectedMonth]
  );
  const consistency = useMemo(
    () => calculateConsistency(sessions, selectedYear, selectedMonth),
    [sessions, selectedYear, selectedMonth]
  );
  const milestone = useMemo(() => calculateMilestoneProjection(sessions), [sessions]);
  const catDist = useMemo(
    () => calculateCategoryDistribution(monthSessions, categories, language),
    [monthSessions, categories, language]
  );
  const categoryNameMap = useMemo(
    () => new Map(categories.map((category) => [category.id, category.name])),
    [categories]
  );
  const todaySessions = useMemo(
    () =>
      sessions
        .filter((session) => session.date === today)
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
    [sessions, today]
  );

  function formatSessionTime(iso: string) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '--:--';
    return date.toLocaleTimeString(language === 'es' ? 'es-CO' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function saveSessionEdit(sessionId: string) {
    const parsed = parseInt(sessionMinutesDraft, 10);
    if (Number.isFinite(parsed)) {
      onUpdateSessionMinutes(sessionId, parsed);
    }
    setEditingSessionId(null);
  }

  // Leading empty cells for Monday-first calendar grid
  const firstDayOfWeek = (new Date(selectedYear, selectedMonth, 1).getDay() + 6) % 7;

  const maxMinutes = Math.max(dailyGoalMinutes * 1.25, ...dayAggs.map((d) => d.minutes), 60);
  const hoveredInfo = hoveredDay ? dayAggs.find((d) => d.date === hoveredDay) : null;

  const slotLabel =
    slot === 'morning'
      ? t(language, 'slotMorning')
      : slot === 'afternoon'
        ? t(language, 'slotAfternoon')
        : slot === 'night'
          ? t(language, 'slotNight')
          : t(language, 'noDataYet');

  const slotRange =
    slot === 'morning'
      ? t(language, 'slotMorningRange')
      : slot === 'afternoon'
        ? t(language, 'slotAfternoonRange')
        : slot === 'night'
          ? t(language, 'slotNightRange')
          : '—';

  function getHeatLevel(minutes: number): number {
    if (minutes <= 0) return 0;
    const ratio = minutes / Math.max(1, dailyGoalMinutes);
    if (ratio < 0.35) return 1;
    if (ratio < 0.7) return 2;
    if (ratio < 1.0) return 3;
    return 4;
  }

  const monthName = translations[language].months[selectedMonth];
  const weekdays = translations[language].weekdaysShort;

  // Responsive bar chart dimensions
  const chartW = chartWidth;
  const chartH = chartWidth < 420 ? 170 : 190;
  const padLeft = 36;
  const padBottom = 26;
  const padTop = 14;
  const plotW = chartW - padLeft - 12;
  const plotH = chartH - padTop - padBottom;
  const goalY = padTop + plotH * (1 - dailyGoalMinutes / maxMinutes);
  const barStep = plotW / dayAggs.length;
  const barW = Math.max(3, barStep * 0.68);

  return (
    <div className="stats-stack">
      <div className="stats-header">
        <div>
          <h1 className="stats-title">{t(language, 'statsTitle')}</h1>
          <p className="stats-subtitle">{t(language, 'statsSubtitle')}</p>
        </div>
        <div className="stats-header-controls">
          {!isCurrentMonth && (
            <button
              type="button"
              className="btn-small outline month-current-btn"
              onClick={goToCurrentMonth}
            >
              {t(language, 'currentMonth')}
            </button>
          )}
          <div className="month-switcher">
            <button
              type="button"
              className="task-icon-btn"
              onClick={() => shiftMonth(-1)}
              aria-label={t(language, 'previousMonth')}
              title={canGoPrevious ? t(language, 'previousMonth') : t(language, 'noEarlierHistory')}
              disabled={!canGoPrevious}
            >
              <ChevronLeft size={18} />
            </button>
            <span className="month-label" aria-live="polite">
              {monthName} {selectedYear}
            </span>
            <button
              type="button"
              className="task-icon-btn"
              onClick={() => shiftMonth(1)}
              aria-label={t(language, 'nextMonth')}
              title={t(language, 'nextMonth')}
              disabled={isCurrentMonth || isFutureMonth}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">
            <Clock size={14} /> {t(language, 'monthHours')}
          </span>
          <span className="kpi-value mono">{monthHours}h</span>
          <span className="kpi-detail">
            {t(language, 'monthSessions', { count: monthFocusSessions.length })}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">
            <Flame size={14} /> {t(language, 'streakLabel')}
          </span>
          <span className="kpi-value mono">
            {t(language, 'streakDays', { count: streaks.currentStreak })}
          </span>
          <span className="kpi-detail">
            {t(language, 'bestStreak', { count: streaks.bestStreak })}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">
            <Target size={14} /> {t(language, 'completionRate')}
          </span>
          <span className="kpi-value mono">{completion.rate}%</span>
          <span className="kpi-detail">
            {t(language, 'completionDetail', {
              done: completion.completed,
              cancelled: completion.cancelled,
            })}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">
            <TrendingUp size={14} /> {t(language, 'productiveSlot')}
          </span>
          <span className="kpi-value kpi-value-slot">{slotLabel}</span>
          <span className="kpi-detail mono">{slotRange}</span>
        </div>
      </div>

      {/* Probabilities & Projections */}
      <section className="card">
        <h2 className="card-title">{t(language, 'probSectionTitle')}</h2>
        <div className="prob-grid">
          <div className="prob-block">
            <div className="prob-top">
              <span className="kpi-label">{t(language, 'goalProbability')}</span>
              <span className="prob-value mono">{probability.probability}%</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${probability.probability}%` }} />
            </div>
            <p className="prob-desc">
              {t(language, 'goalTargetDetail', {
                target: probability.targetHours,
                current: probability.currentHours,
              })}
              <br />
              {probability.status === 'achieved'
                ? t(language, 'goalAlreadyMet')
                : probability.status === 'closed_met'
                  ? t(language, 'monthClosedMet')
                  : probability.status === 'closed_missed'
                    ? t(language, 'monthClosedMissed', { missing: probability.missingHours })
                    : t(language, 'paceDetail', {
                        avg: probability.currentDailyAvg,
                        req: probability.requiredDailyMinutes,
                      })}
            </p>
          </div>

          <div className="prob-block">
            <div className="prob-top">
              <span className="kpi-label">{t(language, 'consistencyLabel')}</span>
              <span className="prob-value mono">{consistency.percentage}%</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${consistency.percentage}%` }} />
            </div>
            <p className="prob-desc">
              {t(language, 'consistencyDetail', {
                active: consistency.activeDays,
                elapsed: consistency.elapsedDays,
              })}
            </p>
          </div>

          <div className="prob-block">
            <div className="prob-top">
              <span className="kpi-label">
                {t(language, 'milestoneLabel', { target: milestone.targetHours })}
              </span>
              <span className="prob-value mono prob-value-milestone">
                {milestone.daysAway !== null
                  ? t(language, 'milestoneDaysAway', { days: milestone.daysAway })
                  : '—'}
              </span>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${milestone.progressPercentage}%`,
                }}
              />
            </div>
            <p className="prob-desc">
              {t(language, 'milestoneCurrent', {
                total: milestone.totalHours,
                remaining: milestone.remainingHours,
              })}
              <br />
              {milestone.estimatedDate
                ? t(language, 'milestoneDate', {
                    date: milestone.estimatedDate.toLocaleDateString(
                      language === 'es' ? 'es-CO' : 'en-US',
                      { year: 'numeric', month: 'short', day: 'numeric' }
                    ),
                  })
                : t(language, 'milestoneNeedsPace')}
            </p>
          </div>
        </div>
      </section>

      {/* Heatmap + Categories */}
      <div className="charts-grid">
        <section className="card">
          <div className="card-header heatmap-card-header">
            <h2 className="card-title">{t(language, 'heatmapTitle')}</h2>
            <span className="card-meta mono">
              {hoveredInfo
                ? t(language, 'dayTooltip', {
                    date: hoveredInfo.date,
                    min: Math.round(hoveredInfo.minutes),
                    count: hoveredInfo.completedCount,
                  })
                : `${monthName} ${selectedYear}`}
            </span>
          </div>

          <div className="heatmap-weekdays">
            {weekdays.map((wd) => (
              <span key={wd}>{wd}</span>
            ))}
          </div>

          <div className="heatmap-grid">
            {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
              <div key={`empty-${idx}`} className="heat-cell empty" />
            ))}
            {dayAggs.map((d) => {
              const label = t(language, 'dayTooltip', {
                date: d.date,
                min: Math.round(d.minutes),
                count: d.completedCount,
              });
              const isHover = hoveredDay === d.date;
              return (
                <button
                  key={d.date}
                  type="button"
                  className={`heat-cell lvl-${getHeatLevel(d.minutes)} mono ${isHover ? 'is-hover' : ''}`}
                  title={label}
                  aria-label={label}
                  onMouseEnter={() => setHoveredDay(d.date)}
                  onMouseLeave={() => setHoveredDay(null)}
                  onFocus={() => setHoveredDay(d.date)}
                  onBlur={() => setHoveredDay(null)}
                  onClick={() => setHoveredDay(d.date)}
                >
                  {d.day}
                </button>
              );
            })}
          </div>

          <div className="heat-legend">
            <span>{t(language, 'heatmapLess')}</span>
            {[0, 1, 2, 3, 4].map((lvl) => (
              <span
                key={lvl}
                className="heat-swatch"
                style={{ background: `var(--heat-${lvl})` }}
              />
            ))}
            <span>{t(language, 'heatmapMore')}</span>
          </div>
        </section>

        <section className="card">
          <h2 className="card-title">{t(language, 'categoryDistTitle')}</h2>
          {catDist.length === 0 ? (
            <div className="empty-state stats-empty-state">{t(language, 'noSessionsMonth')}</div>
          ) : (
            <div className="cat-dist-list">
              {catDist.map((item, idx) => (
                <div key={item.categoryId} className="cat-dist-row">
                  <div className="cat-dist-top">
                    <span>{item.name}</span>
                    <span className="mono cat-dist-value">
                      {item.hours}h · {item.percentage}%
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${item.percentage}%`,
                        opacity: Math.max(0.35, 1 - idx * 0.16),
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Daily Bar Chart */}
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">{t(language, 'dailyChartTitle')}</h2>
          <span className="card-meta mono">
            {t(language, 'goalLineLabel', { min: dailyGoalMinutes })}
          </span>
        </div>

        <div className="bar-chart-wrap" ref={chartWrapRef}>
          <svg
            className="bar-chart-svg"
            viewBox={`0 0 ${chartW} ${chartH}`}
            role="img"
            aria-label={t(language, 'dailyChartTitle')}
          >
            {/* Horizontal grid lines */}
            {[0, 0.5, 1].map((frac) => {
              const y = padTop + plotH * (1 - frac);
              const val = Math.round(maxMinutes * frac);
              return (
                <g key={frac}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={chartW - 12}
                    y2={y}
                    stroke="var(--border)"
                    strokeWidth={1}
                  />
                  <text
                    x={padLeft - 6}
                    y={y + 4}
                    textAnchor="end"
                    fontSize={10}
                    fill="var(--text-muted)"
                    className="mono"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {/* Daily goal dashed line */}
            <line
              x1={padLeft}
              y1={goalY}
              x2={chartW - 12}
              y2={goalY}
              stroke="var(--text-muted)"
              strokeDasharray="4 4"
              strokeWidth={1}
            />

            {/* Bars */}
            {dayAggs.map((d, i) => {
              const barH = (d.minutes / maxMinutes) * plotH;
              const x = padLeft + i * barStep + (barStep - barW) / 2;
              const y = padTop + plotH - barH;
              const isHover = hoveredDay === d.date;
              const showLabel =
                d.day === 1 ||
                d.day % 5 === 0 ||
                (d.day === dayAggs.length && d.day % 5 !== 0 && barStep >= 12);
              const label = t(language, 'dayTooltip', {
                date: d.date,
                min: Math.round(d.minutes),
                count: d.completedCount,
              });
              const bandPad = Math.max(2, Math.min(4, barStep * 0.15));
              const bandX = x - bandPad;
              const bandW = barW + bandPad * 2;

              return (
                <g
                  key={d.date}
                  className="bar-group"
                  role="img"
                  tabIndex={0}
                  aria-label={label}
                  onMouseEnter={() => setHoveredDay(d.date)}
                  onMouseLeave={() => setHoveredDay(null)}
                  onFocus={() => setHoveredDay(d.date)}
                  onBlur={() => setHoveredDay(null)}
                  onClick={() => setHoveredDay(d.date)}
                >
                  <rect
                    className="bar-hover-bg"
                    x={bandX}
                    y={padTop}
                    width={bandW}
                    height={plotH}
                    rx={4}
                    fill={isHover ? 'var(--surface-elevated)' : 'transparent'}
                  />
                  <rect
                    className="bar-fill"
                    x={x}
                    y={y}
                    width={barW}
                    height={Math.max(0, barH)}
                    rx={2}
                    fill={
                      d.minutes >= dailyGoalMinutes || isHover
                        ? 'var(--accent)'
                        : 'var(--text-muted)'
                    }
                    opacity={isHover ? 1 : d.minutes > 0 ? 0.85 : 0.15}
                  />
                  {showLabel && (
                    <text
                      x={x + barW / 2}
                      y={chartH - 8}
                      textAnchor="middle"
                      fontSize={10}
                      fill="var(--text-muted)"
                      className="mono"
                    >
                      {d.day}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        <div className="chart-tooltip mono" role="status" aria-live="polite">
          {hoveredInfo
            ? t(language, 'dayTooltip', {
                date: hoveredInfo.date,
                min: Math.round(hoveredInfo.minutes),
                count: hoveredInfo.completedCount,
              })
            : ''}
        </div>
      </section>

      <section className="card session-history-card">
        <div className="card-header">
          <h2 className="card-title">{t(language, 'sessionHistoryTitle')}</h2>
          <span className="card-meta mono">{todaySessions.length}</span>
        </div>
        {todaySessions.length === 0 ? (
          <div className="empty-state stats-empty-state">{t(language, 'sessionHistoryEmpty')}</div>
        ) : (
          <div className="session-list">
            {todaySessions.map((session) => {
              const isEditing = editingSessionId === session.id;
              const categoryName = session.categoryId
                ? (categoryNameMap.get(session.categoryId) ?? t(language, 'noTag'))
                : null;
              const metaParts = [
                `${formatSessionTime(session.startedAt)} – ${formatSessionTime(session.endedAt)}`,
                `${session.actualMinutes} min`,
                ...(categoryName ? [categoryName] : []),
              ];
              return (
                <div key={session.id} className="session-row">
                  <div className="session-main">
                    <div className="session-title-line">
                      <span className="session-title">
                        {session.taskTitle ?? t(language, 'sessionNoTask')}
                      </span>
                      <span
                        className={`session-status ${
                          session.status === 'completed' ? 'completed' : 'partial'
                        }`}
                      >
                        {t(
                          language,
                          session.status === 'completed'
                            ? 'sessionCompletedBadge'
                            : 'sessionPartialBadge'
                        )}
                      </span>
                    </div>
                    <span className="session-meta mono">{metaParts.join(' · ')}</span>
                  </div>
                  {isEditing ? (
                    <div className="session-edit-row">
                      <input
                        type="text"
                        inputMode="numeric"
                        className="input session-minutes-input mono"
                        value={sessionMinutesDraft}
                        aria-label={t(language, 'sessionMinutesLabel')}
                        autoFocus
                        onChange={(e) =>
                          setSessionMinutesDraft(e.target.value.replace(/[^\d]/g, ''))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveSessionEdit(session.id);
                          if (e.key === 'Escape') setEditingSessionId(null);
                        }}
                      />
                      <button
                        type="button"
                        className="task-icon-btn"
                        onClick={() => saveSessionEdit(session.id)}
                        title={t(language, 'saveEdit')}
                        aria-label={t(language, 'saveEdit')}
                      >
                        <Check size={14} />
                      </button>
                      <button
                        type="button"
                        className="task-icon-btn"
                        onClick={() => setEditingSessionId(null)}
                        title={t(language, 'cancelEdit')}
                        aria-label={t(language, 'cancelEdit')}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <div className="session-actions">
                      <button
                        type="button"
                        className="task-icon-btn"
                        onClick={() => {
                          setEditingSessionId(session.id);
                          setSessionMinutesDraft(String(session.actualMinutes));
                        }}
                        title={t(language, 'editSessionMinutes')}
                        aria-label={t(language, 'editSessionMinutes')}
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        className="task-icon-btn"
                        onClick={() => {
                          if (window.confirm(t(language, 'deleteSessionConfirm'))) {
                            onDeleteSession(session.id);
                          }
                        }}
                        title={t(language, 'deleteSession')}
                        aria-label={t(language, 'deleteSession')}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
});
