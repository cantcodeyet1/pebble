import React, { useState, useRef, useMemo } from "react";
import { usePebbleStore } from "../store";
import { quotes } from "../data/quotes";
import { LOTD } from "../components/LOTD";
import { localDateStr, shiftDays } from "../lib/dates";

const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];

export const Ecclesia = () => {
  const { streak, activityDates, logoi } = usePebbleStore();

  // Days of this week (Mon-Sun) in the user's own timezone:
  //  done = trained, today = still to do, missed = past day with no training, later = not yet
  const weekDays = useMemo(() => {
    const today = new Date();
    const todayStr = localDateStr(today);
    const monOffset = (today.getDay() + 6) % 7; // 0=Mon ... 6=Sun
    const trained = new Set(activityDates);
    // Only call a day "missed" once the user has actually started: first training day or first word added
    const startStr = [...activityDates, ...logoi.map((l) => localDateStr(new Date(l.dateAdded)))].sort()[0] ?? todayStr;
    return DAY_LABELS.map((lbl, i) => {
      const dateStr = localDateStr(shiftDays(today, i - monOffset));
      let state: "done" | "today" | "missed" | "later" = "later";
      if (trained.has(dateStr)) state = "done";
      else if (dateStr === todayStr) state = "today";
      else if (dateStr < todayStr && dateStr >= startStr) state = "missed";
      return { lbl, state, isToday: dateStr === todayStr };
    });
  }, [activityDates, logoi]);

  const quote = quotes[Math.floor(Date.now() / 3_600_000) % quotes.length];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18, height: "100%" }}>
      {/* Header */}
      <div className="ecclesia-header" style={{ flexShrink: 0 }}>
        <div>
          <div className="screen-title">Ecclesia</div>
          <div className="screen-sub">The Path of Demosthenes</div>
        </div>
        <div className="streak-pill">🔥 {streak}</div>
      </div>

      <LOTD />

      {/* Weekly streak card */}
      <div className="week-strip">
        <div className="week-row" style={{ marginBottom: 0 }}>
          {weekDays.map((d, i) => (
            <div className="week-day" key={i}>
              <div className="wlbl">{d.lbl}</div>
              <div className={`wdot ${d.state}${d.isToday ? " now" : ""}`}>
                {d.state === "done" ? "✓" : d.state === "today" ? "•" : d.state === "missed" ? "–" : ""}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quote card */}
      <div className="quote-card">
        <div
          style={{
            fontFamily: "'Cormorant Garamond', serif",
            fontSize: 21,
            fontStyle: "italic",
            fontWeight: 500,
            color: "var(--text)",
            lineHeight: 1.4,
            position: "relative",
            display: "-webkit-box",
            WebkitLineClamp: 5,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {quote.text}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            marginTop: 14,
            fontSize: 10,
            letterSpacing: "0.16em",
            color: "var(--gold-dim)",
            textTransform: "uppercase",
          }}
        >
          <span style={{ width: 18, height: 1, background: "var(--gold-dim)", opacity: 0.6 }} />
          {quote.author}
          <span style={{ width: 18, height: 1, background: "var(--gold-dim)", opacity: 0.6 }} />
        </div>
      </div>
    </div>
  );
};
