import React, { useState, useEffect, useRef } from "react";
import { usePebbleStore, Tier, Register } from "../store";
import { addLogos as dbAddLogos } from "../db/logoi";
import { classify } from "../services/ai.service";

const tiers: Tier[] = ["Word", "Phrase"];
const registers: Register[] = ["Formal", "Academic", "Literary", "Informal", "Idiomatic"];


export const AddEntry = () => {
  const addOpen = usePebbleStore((s) => s.addOpen);
  const setAddOpen = usePebbleStore((s) => s.setAddOpen);
  const addLogos = usePebbleStore((s) => s.addLogos);
  const appendLogos = usePebbleStore((s) => s.appendLogos);

  const [text, setText] = useState("");
  const [contextSentence, setContextSentence] = useState("");
  const [source, setSource] = useState("");
  const [tier, setTier] = useState<Tier | ''>('');
  const [register, setRegister] = useState<Register | ''>('');
  const [aiDef, setAiDef] = useState('');
  const [aiEx, setAiEx] = useState('');
  const [aiSyns, setAiSyns] = useState<string[]>([]);
  const [aiPos, setAiPos] = useState('');
  const [aiPhonetic, setAiPhonetic] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [offline, setOffline] = useState(false);
  const [showMore, setShowMore] = useState(false);

  // The result card scrolls on its own; fade the edges that still have content beyond them
  const scrollRef = useRef<HTMLDivElement>(null);
  const [fade, setFade] = useState({ top: false, bottom: false });
  const updateFades = () => {
    const el = scrollRef.current;
    if (!el) return setFade((f) => (f.top || f.bottom ? { top: false, bottom: false } : f));
    const top = el.scrollTop > 4;
    const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 4;
    setFade((f) => (f.top === top && f.bottom === bottom ? f : { top, bottom }));
  };

  // Reset state when sheet opens
  useEffect(() => {
    if (addOpen) {
      setText("");
      setContextSentence("");
      setSource("");
      setTier('');
      setRegister('');
      setAiDef('');
      setAiEx('');
      setAiSyns([]);
      setAiPos('');
      setAiPhonetic('');
      setAnalyzing(false);
      setOffline(false);
      setShowMore(false);
    }
  }, [addOpen]);

  useEffect(() => {
    if (text.trim().length < 3) {
      setAnalyzing(false);
      return;
    }
    setOffline(false);
    // Show the loading card straight away (and drop the previous word's result) instead of waiting out the typing pause
    setAnalyzing(true);
    setTier('');
    setRegister('');
    setAiDef('');
    setAiEx('');
    setAiSyns([]);
    setAiPos('');
    setAiPhonetic('');
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const logos = await classify(text, contextSentence || undefined);
        if (cancelled) return;
        setTier(logos.tier as Tier);
        setRegister(logos.register as Register);
        setAiDef(logos.definition ?? '');
        setAiEx(logos.sentence ?? '');
        setAiSyns(logos.synonyms ?? []);
        setAiPos(logos.pos ?? '');
        setAiPhonetic(logos.phonetic ?? '');
      } catch (error) {
        if (cancelled) return;
        const isNetworkError = !navigator.onLine
          || (error instanceof TypeError && /fetch|network|failed/i.test((error as Error).message));
        if (isNetworkError) {
          setOffline(true);
        } else {
          console.log(error);
        }
      } finally {
        if (!cancelled) setAnalyzing(false);
      }
    }, 900);
    return () => { cancelled = true; clearTimeout(t); };
  }, [text, contextSentence]);

  // New result: start at the top
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [analyzing, aiDef]);

  useEffect(() => {
    const id = requestAnimationFrame(updateFades);
    window.addEventListener("resize", updateFades);
    return () => { cancelAnimationFrame(id); window.removeEventListener("resize", updateFades); };
  });

  const close = () => setAddOpen(false);

  const aiLocked = !analyzing && !!tier && !!register;

  const handleSave = async () => {
    if (!text) return;
    const entry = text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
    const definition = (aiDef || '').replace(/^"|"$/g, "");
    const exampleSentence = (aiEx || '').replace(/^"|"$/g, "");

    try {
      const saved = await dbAddLogos(offline ? {
        entry,
        tier: '',
        definition: '',
        example: '',
        source: source || null,
        contextSentence: contextSentence || null,
        register: '',
        phonetic: '',
        pos: '',
        synonyms: [],
        enriched: false,
      } : {
        entry,
        tier: (tier || '').toLowerCase(),
        definition,
        example: exampleSentence,
        source: source || null,
        contextSentence: contextSentence || null,
        register: (register || '').toLowerCase(),
        phonetic: aiPhonetic,
        pos: aiPos,
        synonyms: aiSyns,
        enriched: true,
      });
      appendLogos(saved);
    } catch (err) {
      console.warn("[Pebble] DB write failed - in-memory only:", err);
      addLogos({ text: entry, tier: tier || "Word", definition, exampleSentence, contextSentence: contextSentence || undefined, source: source || undefined, register: register || "Formal" });
    }

    close();
  };

  const hasText = text.trim().length > 0;
  const ready = text.trim().length >= 3;
  const moreOpen = showMore || !!contextSentence || !!source;

  const statusPill = !hasText ? null : offline ? (
    <span className="ae-pill warn">Offline</span>
  ) : analyzing ? (
    <span className="ae-pill"><i className="ae-spin" />Reading</span>
  ) : ready && tier ? (
    <span className="ae-pill ok">{tier}</span>
  ) : null;

  return (
    <div
      className={`ae-backdrop${addOpen ? " open" : ""}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="ae-sheet">
        <div className="ae-body">
          <div className="sheet-handle" />

          <div className="ae-hdr">
            <div>
              <div className="ae-ttl">New Logos</div>
              <div className="ae-sub">A word or phrase worth keeping</div>
            </div>
            <button className="ae-x" onClick={close} aria-label="Close">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
            </button>
          </div>

          <div className="ae-field">
            <div className="ae-lbl">Word or phrase</div>
            <div className="ae-input-wrap">
              <input
                className="ae-input"
                placeholder="e.g. ephemeral"
                value={text}
                onChange={(e) => setText(e.target.value)}
                autoFocus={addOpen}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
              {statusPill}
            </div>
          </div>

          {/* Optional context */}
          <button className={`ae-more${moreOpen ? " open" : ""}`} onClick={() => setShowMore((v) => !v)} type="button">
            <span className="ae-more-plus">{moreOpen ? "−" : "+"}</span>
            <span>Context &amp; source</span>
            <span className="ae-more-hint">Optional, helps the classifier</span>
          </button>
          {moreOpen && (
            <div className="ae-more-body">
              <textarea
                className="ae-area"
                placeholder="The sentence where you came across it…"
                value={contextSentence}
                onChange={(e) => setContextSentence(e.target.value)}
              />
              <input
                className="ae-small"
                placeholder="Source, e.g. Crime and Punishment"
                value={source}
                onChange={(e) => setSource(e.target.value)}
              />
            </div>
          )}

          {/* Offline notice */}
          {offline && (
            <div className="ae-offline">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              No connection. It will be saved now and classified when you reconnect.
            </div>
          )}

          {/* Classification card - hidden when offline */}
          {!offline && (
            <div className={`ae-card${analyzing ? " busy" : ""}${ready && !analyzing && tier ? " done" : ""}${fade.top ? " fade-t" : ""}${fade.bottom ? " fade-b" : ""}`}>
              <div className="ae-scroll" ref={scrollRef} onScroll={updateFades}>
              {!ready ? (
                <div className="ae-empty">
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
                    <path d="M19 16l.7 1.8L21.5 18.5l-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7L19 16z" />
                  </svg>
                  <span>Type a word and I will define and classify it</span>
                </div>
              ) : analyzing ? (
                <div className="ae-skel">
                  <div className="skel-line" style={{ width: 110, height: 10 }} />
                  <div>
                    <div className="skel-line" style={{ width: 34, height: 8, marginBottom: 8 }} />
                    <div className="ae-skel-seg">
                      <div className="skel-btn" />
                      <div className="skel-btn" style={{ animationDelay: "0.1s" }} />
                    </div>
                  </div>
                  <div>
                    <div className="skel-line" style={{ width: 56, height: 8, marginBottom: 8 }} />
                    <div className="ae-skel-row" style={{ flexWrap: "wrap" }}>
                      {[58, 76, 64, 66, 72].map((w, i) => (
                        <div key={i} className="skel-chip" style={{ width: w, height: 28, animationDelay: `${i * 0.08}s` }} />
                      ))}
                    </div>
                  </div>
                  <div className="skel-line" style={{ width: "88%", height: 13 }} />
                  <div className="ae-skel-ex">
                    <div className="skel-line" style={{ width: "96%" }} />
                    <div className="skel-line" style={{ width: "70%" }} />
                  </div>
                  <div className="ae-skel-row">
                    <div className="skel-chip" style={{ width: 56 }} />
                    <div className="skel-chip" style={{ width: 48 }} />
                    <div className="skel-chip" style={{ width: 60 }} />
                  </div>
                </div>
              ) : (
                <>
                  {(aiPos || aiPhonetic) && (
                    <div className="ae-meta">
                      {aiPos && <span className="lotd-pos">{aiPos}</span>}
                      {aiPhonetic && <span className="lotd-sub">{aiPhonetic}</span>}
                    </div>
                  )}

                  <div className="ae-group">
                    <div className="ae-lbl">Type</div>
                    <div className="ae-seg">
                      {tiers.map((t) => (
                        <button key={t} className={`ae-seg-b${tier === t ? " sel" : ""}`} onClick={() => setTier(t)} disabled={aiLocked && tier !== t}>
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="ae-group">
                    <div className="ae-lbl">Register</div>
                    <div className="ae-chips">
                      {registers.map((r) => (
                        <button key={r} className={`ae-chip${register === r ? " sel" : ""}`} onClick={() => setRegister(r)} disabled={aiLocked && register !== r}>
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>

                  {aiDef && <div className="ae-def">{aiDef}</div>}
                  {aiEx && <div className="ae-ex">{aiEx}</div>}
                  {aiSyns.length > 0 && (
                    <div className="syn-row">
                      {aiSyns.map((syn) => (
                        <span className="syn-chip" key={syn}>{syn}</span>
                      ))}
                    </div>
                  )}
                </>
              )}
              </div>
            </div>
          )}
        </div>

        <div className="ae-foot">
          <button className="ae-save" onClick={() => { void handleSave(); }} disabled={!hasText || (analyzing && !offline)}>
            {analyzing && !offline ? "Reading…" : offline ? "Save and classify later" : "Add to library"}
          </button>
        </div>
      </div>
    </div>
  );
};
