import React, { useEffect, useRef, useState } from "react";
import type { Logos } from "../store";
import type { ChallengeResult } from "../services/ai.service";
import { Arrow } from "./Arrow";
import LogoiAudio from "./LogoiAudio";

type QType = "blank" | "synonym" | "usage" | "write";

interface Props {
  logos: Logos;
  qType: QType;
  outcome: "correct" | "wrong";
  peeked: boolean;
  prompt: string;
  /** What the learner picked, or the sentence they wrote */
  chosen: string;
  /** The right option (empty when the question was written) */
  answer: string;
  why: string;
  challenge: ChallengeResult | null;
  canChallenge: boolean;
  retryQueued: boolean;
  isLast: boolean;
  onChallenge: () => void;
  onContinue: () => void;
}

const Tick = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);
const Cross = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

export const BoutResult = ({
  logos, qType, outcome, peeked, prompt, chosen, answer, why, challenge, canChallenge, retryQueued, isLast, onChallenge, onContinue,
}: Props) => {
  const ok = outcome === "correct";
  const isWrite = qType === "write";

  // Headline + one line of consequence
  let title = ok ? "Correct" : isWrite ? "Needs work" : "Not quite";
  let sub = "";
  if (challenge?.accepted) {
    title = "Challenge accepted";
    sub = "Your sentence counts as correct.";
  } else if (ok && peeked) sub = "You peeked at this one, so it won't count towards mastery.";
  else if (ok) sub = "That one is yours.";
  else if (retryQueued) sub = "We'll ask this one again at the end of the session.";
  else sub = "It will be back for review soon.";

  // Scroll area with fading edges (only where there is more to see)
  const scrollRef = useRef<HTMLDivElement>(null);
  const [fade, setFade] = useState({ top: false, bottom: false });
  const update = () => {
    const el = scrollRef.current;
    if (!el) return;
    const top = el.scrollTop > 4;
    const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 4;
    setFade((f) => (f.top === top && f.bottom === bottom ? f : { top, bottom }));
  };
  useEffect(() => {
    const id = requestAnimationFrame(update);
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("resize", update);
    };
  });

  const [before, after = ""] = prompt.split("______");
  const syns = logos.synonyms ?? [];

  return (
    <div className={`res-wrap ${ok ? "ok" : "bad"}`}>
      <div className="res-banner">
        <div className="res-ic">{ok ? <Tick /> : <Cross />}</div>
        <div>
          <div className="res-title">{title}</div>
          <div className="res-sub">{sub}</div>
        </div>
      </div>

      <div className={`res-scroll${fade.top ? " fade-t" : ""}${fade.bottom ? " fade-b" : ""}`} ref={scrollRef} onScroll={update}>
        {/* What happened */}
        {isWrite ? (
          <div className="res-block">
            <div className="res-lbl">Your sentence</div>
            <div className={`res-quote ${ok ? "ok" : "bad"}`}>{chosen}</div>
          </div>
        ) : !ok ? (
          <div className="res-block">
            <div className="res-lbl">You chose</div>
            <div className="res-pick bad">{chosen}</div>
            <div className="res-lbl" style={{ marginTop: 10 }}>The answer</div>
            <div className="res-pick ok">{answer}</div>
          </div>
        ) : null}

        {/* Fill in the blank: the sentence with the right word in place */}
        {qType === "blank" && (
          <div className="res-block">
            <div className="res-lbl">In context</div>
            <div className="res-sentence">
              {before}
              <mark>{answer}</mark>
              {after}
            </div>
          </div>
        )}

        {/* The word, in full: always shown, right or wrong */}
        <div className="res-word">
          <div className="res-word-top">
            <div className="res-word-t">{logos.text}</div>
            <LogoiAudio logos={logos.text} />
          </div>
          <div className="res-word-meta">
            {logos.phonetic && <span className="lotd-sub">{logos.phonetic}</span>}
            {logos.pos && <span className="lotd-pos">{logos.pos}</span>}
            {logos.register && <span className="res-reg">{logos.register}</span>}
          </div>
          <div className="res-def">{logos.definition}</div>
          {logos.exampleSentence && <div className="res-ex">{logos.exampleSentence}</div>}
          {syns.length > 0 && (
            <div className="syn-row">
              {syns.map((s) => (
                <span className="syn-chip" key={s}>{s}</span>
              ))}
            </div>
          )}
        </div>

        {/* Why */}
        {(why || challenge) && !(why === logos.definition && !isWrite) && (
          <div className="res-block">
            <div className="res-lbl">{challenge ? "On your challenge" : isWrite ? "Feedback" : "Why"}</div>
            {challenge ? (
              <>
                <div className="res-note">{challenge.verdict}</div>
                <div className="res-note dim">{challenge.learning}</div>
              </>
            ) : (
              <div className="res-note">{why}</div>
            )}
          </div>
        )}

        {canChallenge && (
          <button className="res-challenge" onClick={onChallenge} type="button">
            Disagree? Challenge this <Arrow size={13} />
          </button>
        )}
      </div>

      <button className="bout-continue" onClick={onContinue}>
        {isLast ? "Finish Session" : <>Continue <Arrow size={15} /></>}
      </button>
    </div>
  );
};
