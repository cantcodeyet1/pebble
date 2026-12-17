import { usePebbleStore } from "../store";
import type { SlideData } from "../store";
import { generateLOTD } from "../services/ai.service";
import type { ClassifyResult } from "../services/ai.service";
import { getLOTDFrom, saveLOTD, deleteLOTDDates } from "../db/wotd";
import type { WotdEntry } from "../db/wotd";
import { localDateStr, shiftDays } from "./dates";

/** Entries the model keeps reaching for; never offered as a pick. */
const OVERUSED = ["ephemeral", "bite the bullet", "serendipity", "ubiquitous", "break the ice", "hit the nail on the head"];
const DAYS_AHEAD = 6;
const CACHE_KEY = "pebble.wotd";

const norm = (s: string) => s.trim().toLowerCase();

function toSlide(r: ClassifyResult): SlideData {
  const isWord = r.tier === "Word";
  return {
    tier: r.tier,
    tc: isWord ? "tb-word" : "tb-phrase",
    word: r.logos,
    ipa: r.phonetic || "",
    pos: r.pos,
    register: (r.register ?? "").toLowerCase(),
    def: `"${r.definition}"`,
    ex: `"${r.sentence}"`,
    syns: r.synonyms ?? [],
    btnLabel: isWord ? "Train this word" : "Train this phrase",
  };
}

// ── Remember today's pick on this device so the card is instant and survives a failed load ──
function readCache(): SlideData[] | null {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
    if (c?.date === localDateStr() && Array.isArray(c.slides) && c.slides.length === 2) return c.slides;
  } catch {
    /* ignore */
  }
  return null;
}
function writeCache(slides: SlideData[]) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ date: localDateStr(), slides }));
  } catch {
    /* ignore */
  }
}

/** Ask the AI for fresh picks, drop anything already used, and save them on the given dates. */
async function generateFor(dates: string[], avoid: Set<string>): Promise<WotdEntry[]> {
  const result = await generateLOTD([...avoid], dates.length);
  const fresh: { word: ClassifyResult; phrase: ClassifyResult }[] = [];
  const seen = new Set(avoid);
  for (const e of result.entries ?? []) {
    if (!e?.word?.logos || !e?.phrase?.logos) continue;
    const w = norm(e.word.logos);
    const p = norm(e.phrase.logos);
    if (seen.has(w) || seen.has(p) || w === p) continue;
    seen.add(w);
    seen.add(p);
    fresh.push({ word: e.word, phrase: e.phrase });
  }
  const rows: WotdEntry[] = fresh.slice(0, dates.length).map((e, i) => ({ date: dates[i], word: e.word, phrase: e.phrase }));
  if (rows.length) await saveLOTD(rows);
  return rows;
}

/** Everything that must not be picked again: library, past and kept picks, and the overused list. */
function avoidSet(libraryWords: string[], kept: WotdEntry[]): Set<string> {
  const s = new Set<string>(OVERUSED);
  libraryWords.forEach((w) => s.add(norm(w)));
  kept.forEach((e) => {
    s.add(norm(e.word.logos));
    s.add(norm(e.phrase.logos));
  });
  return s;
}

/** Keep the next few days stocked, replacing any upcoming pick that repeats something. */
async function topUpUpcoming(libraryWords: string[]) {
  const today = localDateStr();
  const all = await getLOTDFrom();
  const past = all.filter((e) => e.date <= today);
  const upcoming = all.filter((e) => e.date > today);

  // An upcoming pick is "bad" if it repeats the library, an earlier pick, the overused list, or another upcoming pick
  const seen = avoidSet(libraryWords, past);
  const keep: WotdEntry[] = [];
  const bad: string[] = [];
  for (const e of upcoming) {
    const w = norm(e.word.logos);
    const p = norm(e.phrase.logos);
    if (seen.has(w) || seen.has(p)) {
      bad.push(e.date);
      continue;
    }
    seen.add(w);
    seen.add(p);
    keep.push(e);
  }
  if (bad.length) await deleteLOTDDates(bad);

  const have = new Set(keep.map((e) => e.date));
  const missing: string[] = [];
  for (let i = 1; i <= DAYS_AHEAD; i++) {
    const d = localDateStr(shiftDays(new Date(), i));
    if (!have.has(d)) missing.push(d);
  }
  if (missing.length) await generateFor(missing, seen);
}

/** Load (or create) today's word and phrase into the store. Safe to call again to retry. */
export async function loadWordOfTheDay(): Promise<void> {
  const store = usePebbleStore;
  const cached = readCache();
  if (cached) store.setState({ todaySlides: cached, slidesStatus: "success" });
  else if (!store.getState().todaySlides) store.setState({ slidesStatus: "loading" });

  try {
    const today = localDateStr();
    const stored = (await getLOTDFrom(today)).find((e) => e.date === today);
    let entry: WotdEntry | undefined = stored;

    if (!entry) {
      const library = store.getState().logoi.map((l) => l.text);
      const history = await getLOTDFrom();
      const stocked = new Set(history.map((e) => e.date));
      // Fill today and any empty days ahead; picks already stored for later days are left alone
      const dates = Array.from({ length: DAYS_AHEAD + 1 }, (_, i) => localDateStr(shiftDays(new Date(), i))).filter((d) => d === today || !stocked.has(d));
      const rows = await generateFor(dates, avoidSet(library, history));
      entry = rows.find((r) => r.date === today) ?? rows[0];
    }
    if (!entry) throw new Error("No usable word of the day returned");

    const slides = [toSlide(entry.word), toSlide(entry.phrase)];
    store.setState({ todaySlides: slides, slidesStatus: "success" });
    writeCache(slides);

    // Background housekeeping; never blocks or breaks today's card
    setTimeout(() => {
      const library = usePebbleStore.getState().logoi.map((l) => l.text);
      topUpUpcoming(library).catch((err) => console.warn("[Pebble] WOTD top-up failed:", err));
    }, 4000);
  } catch (err) {
    console.warn("[Pebble] WOTD load failed:", err);
    // Keep whatever is already on screen (cached pick); only show the error when there is nothing to show
    if (!store.getState().todaySlides) store.setState({ slidesStatus: "error" });
  }
}
