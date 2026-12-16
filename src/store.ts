import { create } from 'zustand'
import { addDays } from 'date-fns'
import { getTodayLOTD } from './db/wotd'

import { localDateStr } from './lib/dates'
import { computeStreak } from './lib/streak'
import type { Schedule } from './lib/srs'

export type Tier = 'Word' | 'Phrase'

export type SlideData = {
  tier: Tier
  tc: 'tb-word' | 'tb-phrase'
  word: string
  ipa: string
  pos: string
  register: string
  def: string
  ex: string
  syns: string[]
  btnLabel: string
}
export type Register =
  | 'Formal'
  | 'Informal'
  | 'Literary'
  | 'Academic'
  | 'Idiomatic'

export interface Logos {
  id: string
  text: string
  tier: Tier
  definition: string
  exampleSentence: string
  contextSentence?: string
  source?: string
  register: Register
  phonetic?: string
  pos?: string
  synonyms?: string[]
  masteryLevel: number // 0 to 5
  nextReviewDate: Date
  dateAdded: Date
  lastDrilledAt?: Date
  enriched?: boolean
  starred?: boolean
  structuralSplit?: {
    part1: string
    part2: string
    type: string
  }
}

type Status = 'idle' | 'loading' | 'success' | 'error'

interface PebbleStore {
  status: Status
  logoi: Logos[]
  streak: number
  activityDates: string[]
  slidesStatus: Status
  todaySlides: SlideData[] | null
  setTodaySlides: (slides: SlideData[]) => void
  boutOpen: boolean
  setBoutOpen: (v: boolean) => void
  addOpen: boolean
  setAddOpen: (v: boolean) => void
  setLogoi: (logoi: Logos[]) => void
  setActivityDates: (dates: string[]) => void
  recordActivity: () => void
  addLogos: (
    logos: Omit<Logos, 'id' | 'dateAdded' | 'nextReviewDate' | 'masteryLevel'>
  ) => void
  appendLogos: (logos: Logos) => void
  removeLogos: (id: string) => void
  setSchedule: (id: string, schedule: Schedule) => void
}

export const usePebbleStore = create<PebbleStore>(set => ({
  logoi: [],
  status: 'idle',
  slidesStatus: 'idle',
  streak: 0,
  activityDates: [],
  todaySlides: null,
  setTodaySlides: slides => set({ todaySlides: slides }),
  boutOpen: false,
  setBoutOpen: v => set({ boutOpen: v }),
  addOpen: false,
  setAddOpen: v => set({ addOpen: v }),
  setLogoi: logoi => set({ logoi }),
  setActivityDates: dates =>
    set({ activityDates: dates, streak: computeStreak(dates) }),
  recordActivity: () =>
    set(state => {
      const today = localDateStr()
      if (state.activityDates.includes(today)) return state
      const newDates = [...state.activityDates, today]
      return { activityDates: newDates, streak: computeStreak(newDates) }
    }),
  // Adding a word is not training, so it doesn't touch the streak
  appendLogos: logos => set(state => ({ logoi: [logos, ...state.logoi] })),
  removeLogos: id =>
    set(state => ({ logoi: state.logoi.filter(l => l.id !== id) })),
  addLogos: newLogos =>
    set(state => ({
      logoi: [
        ...state.logoi,
        {
          ...newLogos,
          id: Math.random().toString(36).substring(7),
          dateAdded: new Date(),
          nextReviewDate: addDays(new Date(), 1),
          masteryLevel: 0
        }
      ]
    })),
  setSchedule: (id, schedule) =>
    set(state => ({
      logoi: state.logoi.map(l =>
        l.id === id
          ? {
              ...l,
              masteryLevel: schedule.level,
              nextReviewDate: schedule.nextReviewDate,
              lastDrilledAt: schedule.lastDrilledAt
            }
          : l
      )
    }))
}))
