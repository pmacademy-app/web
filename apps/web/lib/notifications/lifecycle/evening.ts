import { getUserLocalTime } from '@/lib/notifications/timezone'

/** The evening emails go out in this local hour range, whatever the learner's reminder hour. */
export const isEveningHour = (localHour: number): boolean => localHour === 20 || localHour === 21

const QUARTER_HOUR_MS = 15 * 60 * 1000

/**
 * The instant a local date (YYYY-MM-DD) begins in a zone. Every offset is a multiple of 15
 * minutes and within 14 hours of UTC, so stepping from there finds it, DST days included.
 */
export function localDayStart(localDate: string, timezone: string): Date {
  let at = Date.parse(`${localDate}T00:00:00Z`) - 14 * 60 * 60 * 1000
  while (getUserLocalTime(timezone, new Date(at)).localDate < localDate) at += QUARTER_HOUR_MS
  return new Date(at)
}
