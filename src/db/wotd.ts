import { getConn } from './client'
import type { ClassifyResult } from '../services/ai.service'
import { localDateStr } from '../lib/dates'

export type WotdEntry = {
  date: string
  word: ClassifyResult
  phrase: ClassifyResult
}

export async function getTodayLOTD (): Promise<WotdEntry | null> {
  const conn = getConn()
  const today = localDateStr()
  const result = await conn.query('SELECT * FROM wotd_log WHERE date = ?', [
    today
  ])
  const row = (result.values ?? [])[0] as Record<string, unknown> | undefined
  if (!row) return null
  return {
    date: row.date as string,
    word: JSON.parse(row.word_data as string) as ClassifyResult,
    phrase: JSON.parse(row.phrase_data as string) as ClassifyResult
  }
}

export async function saveLOTD (entries: WotdEntry[]): Promise<void> {
  const conn = getConn()
  for (const i of entries) {
    await conn.run(
      'INSERT OR REPLACE INTO wotd_log (date, word_data, phrase_data) VALUES (?, ?, ?)',
      [i.date, JSON.stringify(i.word), JSON.stringify(i.phrase)]
    )
  }
}

/** Every stored pick from `fromDate` on, oldest first (pass nothing for all of them). */
export async function getLOTDFrom (fromDate = '0000-00-00'): Promise<WotdEntry[]> {
  const conn = getConn()
  const result = await conn.query(
    'SELECT * FROM wotd_log WHERE date >= ? ORDER BY date ASC',
    [fromDate]
  )
  const out: WotdEntry[] = []
  for (const row of (result.values ?? []) as Record<string, unknown>[]) {
    try {
      out.push({
        date: row.date as string,
        word: JSON.parse(row.word_data as string) as ClassifyResult,
        phrase: JSON.parse(row.phrase_data as string) as ClassifyResult
      })
    } catch {
      /* skip unreadable rows */
    }
  }
  return out
}

export async function deleteLOTDDates (dates: string[]): Promise<void> {
  const conn = getConn()
  for (const d of dates) {
    await conn.run('DELETE FROM wotd_log WHERE date = ?', [d])
  }
}
