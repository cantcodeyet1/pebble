import React, { useMemo } from 'react';
import { usePebbleStore, Logos } from '../store';
import { addDays, startOfDay, startOfWeek, subWeeks } from 'date-fns';
import { localDateStr, shiftDays } from '../lib/dates';
import { longestStreak } from '../lib/streak';
import { isDue, MASTERED_LEVEL } from '../lib/srs';

const SectionHeader = ({ icon, title }: { icon: React.ReactNode; title: string }) => (
  <div className="phil-section-hdr">
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--gold-dim)', flexShrink: 0 }}>
      {icon}
    </svg>
    <span>{title}</span>
  </div>
);

/** 15 weeks x 7 days. Brighter = more happened that day (trained, or words added). */
function buildGrid(logoi: Logos[], activityDates: string[]) {
  const activitySet = new Set(activityDates);
  const addedPerDay = new Map<string, number>();
  logoi.forEach(l => {
    const k = localDateStr(new Date(l.dateAdded));
    addedPerDay.set(k, (addedPerDay.get(k) ?? 0) + 1);
  });
  const now = new Date();
  const todayStr = localDateStr(now);
  const cells: { cls: string; today: boolean }[] = [];
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 15; col++) {
      const weekStart = startOfWeek(subWeeks(now, 14 - col), { weekStartsOn: 1 });
      const cellDate = startOfDay(addDays(weekStart, row));
      if (cellDate > now) { cells.push({ cls: '', today: false }); continue; }
      const dateStr = localDateStr(cellDate);
      const score = (activitySet.has(dateStr) ? 2 : 0) + (addedPerDay.get(dateStr) ?? 0);
      const cls = score >= 5 ? 'l4' : score >= 4 ? 'l3' : score >= 2 ? 'l2' : score >= 1 ? 'l1' : '';
      cells.push({ cls, today: dateStr === todayStr });
    }
  }
  return cells;
}

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const Philippics = () => {
  const { logoi, streak, activityDates } = usePebbleStore();

  const words   = useMemo(() => logoi.filter(l => l.tier === 'Word'),   [logoi]);
  const phrases = useMemo(() => logoi.filter(l => l.tier === 'Phrase'), [logoi]);

  const masteredWords   = words.filter(l => l.masteryLevel >= MASTERED_LEVEL).length;
  const masteredPhrases = phrases.filter(l => l.masteryLevel >= MASTERED_LEVEL).length;
  const mastered        = masteredWords + masteredPhrases;

  const pct = (n: number, of: number) => (of > 0 ? Math.round((n / of) * 100) : 0);
  const wordPct   = pct(masteredWords, words.length);
  const phrasePct = pct(masteredPhrases, phrases.length);

  const best = useMemo(() => Math.max(longestStreak(activityDates), streak), [activityDates, streak]);

  // Spaced repetition: what is due now, and what lands on each of the next days
  const dueNow = useMemo(() => logoi.filter(l => isDue(l)).length, [logoi]);
  const forecast = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const day = shiftDays(today, i);
      const dayStr = localDateStr(day);
      const count = i === 0
        ? dueNow
        : logoi.filter(l => !!l.lastDrilledAt && localDateStr(new Date(l.nextReviewDate)) === dayStr).length;
      return { label: i === 0 ? 'Today' : i === 1 ? 'Tmrw' : WEEKDAY[day.getDay()], count };
    });
  }, [logoi, dueNow]);
  const forecastMax = Math.max(1, ...forecast.map(f => f.count));

  // Mastery levels 0-5, grouped the same way the Palaestra filters are
  const levels = useMemo(() => {
    const counts = [0, 0, 0, 0, 0, 0];
    logoi.forEach(l => { counts[Math.min(Math.max(l.masteryLevel, 0), 5)]++; });
    return counts;
  }, [logoi]);
  const levelMax = Math.max(1, ...levels);

  const oneWeekAgo   = useMemo(() => { const d = new Date(); d.setDate(d.getDate() - 7); return d; }, []);
  const newThisWeek  = useMemo(() => logoi.filter(l => new Date(l.dateAdded) >= oneWeekAgo), [logoi, oneWeekAgo]);
  const newWords     = newThisWeek.filter(l => l.tier === 'Word').length;
  const newPhrases   = newThisWeek.filter(l => l.tier === 'Phrase').length;

  // Forgotten = has been drilled, is back at mastery 0, and is now overdue
  const forgotten        = useMemo(() => logoi.filter(l => l.masteryLevel === 0 && !!l.lastDrilledAt && new Date(l.nextReviewDate) < new Date()), [logoi]);
  const forgottenWords   = forgotten.filter(l => l.tier === 'Word').length;
  const forgottenPhrases = forgotten.filter(l => l.tier === 'Phrase').length;

  const gridCells = useMemo(() => buildGrid(logoi, activityDates), [logoi, activityDates]);

  const split = (w: number, p: number) => (
    <div className="cc-sub" style={{ marginTop: 5 }}>
      <span style={{ color: '#60a5fa', fontSize: 10 }}>{w}W</span>
      <span style={{ color: 'var(--text-dim)', fontSize: 10 }}> · </span>
      <span style={{ color: 'var(--gold-dim)', fontSize: 10 }}>{p}P</span>
    </div>
  );

  return (
    <>
      <div>
        <div className="screen-title">Philippics</div>
        <div className="screen-sub">Mastery &amp; Progress</div>
      </div>

      {/* At a glance */}
      <div className="phil-tiles">
        <div className="phil-tile">
          <div className="pt-num">🔥 {streak}</div>
          <div className="pt-label">Day streak</div>
          <div className="pt-sub">Best {best}</div>
        </div>
        <div className="phil-tile">
          <div className="pt-num" style={{ color: dueNow > 0 ? 'var(--gold-bright)' : 'var(--text)' }}>{dueNow}</div>
          <div className="pt-label">Due now</div>
          <div className="pt-sub">of {logoi.length} logoi</div>
        </div>
        <div className="phil-tile">
          <div className="pt-num">{pct(mastered, logoi.length)}%</div>
          <div className="pt-label">Mastered</div>
          <div className="pt-sub">{mastered} logoi</div>
        </div>
      </div>

      {/* Review forecast */}
      <SectionHeader title="Review Forecast" icon={<><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></>} />
      <div className="card" style={{ padding: '16px 14px 12px' }}>
        <div className="bar-chart">
          {forecast.map((f, i) => (
            <div className="bc-col" key={i}>
              <div className="bc-count">{f.count}</div>
              <div className="bc-track">
                <div className={`bc-fill${i === 0 ? ' now' : ''}`} style={{ height: `${(f.count / forecastMax) * 100}%` }} />
              </div>
              <div className="bc-label">{f.label}</div>
            </div>
          ))}
        </div>
        <div className="chart-note">Words coming back for review. Getting one right when it is due pushes it further out.</div>
      </div>

      {/* Mastery levels */}
      <SectionHeader title="Mastery Levels" icon={<><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="3" /><line x1="12" y1="2" x2="12" y2="5" /><line x1="12" y1="19" x2="12" y2="22" /><line x1="2" y1="12" x2="5" y2="12" /><line x1="19" y1="12" x2="22" y2="12" /></>} />
      <div className="card" style={{ padding: '16px 14px 12px' }}>
        <div className="bar-chart six">
          {levels.map((n, lvl) => (
            <div className="bc-col" key={lvl}>
              <div className="bc-count">{n}</div>
              <div className="bc-track">
                <div className={`bc-fill${lvl >= MASTERED_LEVEL ? ' now' : ''}`} style={{ height: `${(n / levelMax) * 100}%` }} />
              </div>
              <div className="bc-label">{lvl}</div>
            </div>
          ))}
        </div>
        <div className="lvl-groups">
          <span style={{ flex: 3 }}>Weak</span>
          <span style={{ flex: 1 }}>Mild</span>
          <span style={{ flex: 2 }}>Strong</span>
        </div>
        <div className="tbr" style={{ marginTop: 14 }}>
          <div className="tbr-h"><span className="tbr-n">WORDS</span><span className="tbr-p">{wordPct}%</span></div>
          <div className="tbr-bg"><div className="tbr-f" style={{ width: `${wordPct}%` }} /></div>
          <div style={{ fontSize: 10, color: 'var(--text-dim)', marginTop: 4 }}>{masteredWords} of {words.length} mastered</div>
        </div>
        <div className="tbr">
          <div className="tbr-h"><span className="tbr-n">PHRASES</span><span className="tbr-p">{phrasePct}%</span></div>
          <div className="tbr-bg"><div className="tbr-f" style={{ width: `${phrasePct}%` }} /></div>
          <div style={{ fontSize: 10, color: 'var(--text-dim)', marginTop: 4 }}>{masteredPhrases} of {phrases.length} mastered</div>
        </div>
      </div>

      {/* Training history */}
      <SectionHeader title="Training History" icon={<><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></>} />
      <div className="card" style={{ padding: 14 }}>
        <div className="contrib-grid">
          {gridCells.map((c, i) => (
            <div key={i} className={`cc${c.cls ? ' ' + c.cls : ''}${c.today ? ' today' : ''}`} />
          ))}
        </div>
        <div className="grid-meta">
          <span>Last 15 weeks</span>
          <div className="g-legend">
            <span>Less</span>
            <div className="ld" style={{ background: 'rgba(255,255,255,.07)' }} />
            <div className="ld" style={{ background: 'rgba(212,160,23,.2)' }} />
            <div className="ld" style={{ background: 'rgba(212,160,23,.5)' }} />
            <div className="ld" style={{ background: 'var(--gold-bright)' }} />
            <span>More</span>
          </div>
        </div>
      </div>

      {/* Campaign record */}
      <SectionHeader title="Campaign Record" icon={<><circle cx="12" cy="8" r="6" /><path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11" /></>} />
      <div className="campaign-grid">
        <div className="camp-card">
          <div className="cc-num">{logoi.length}</div>
          <div className="cc-label">Total Logoi</div>
          {split(words.length, phrases.length)}
        </div>
        <div className="camp-card">
          <div className="cc-num">{mastered}</div>
          <div className="cc-label">Mastered</div>
          {split(masteredWords, masteredPhrases)}
        </div>
        <div className="camp-card">
          <div className="cc-num" style={{ color: 'var(--gold-bright)' }}>+{newThisWeek.length}</div>
          <div className="cc-label">New This Week</div>
          {split(newWords, newPhrases)}
        </div>
        <div className="camp-card">
          <div className="cc-num" style={{ color: '#f87171' }}>{forgotten.length}</div>
          <div className="cc-label">Forgotten</div>
          {split(forgottenWords, forgottenPhrases)}
        </div>
      </div>
    </>
  );
};
