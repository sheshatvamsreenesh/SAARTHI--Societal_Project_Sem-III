/** Today's calendar date in India as YYYY-MM-DD: the same day the database uses for deadlines (india_today()). */
export function todayInIndia(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** A role stays open on its deadline day and is expired from the next day (India time). */
export function isPastDeadline(deadline: string | null | undefined, now: Date = new Date()): boolean {
  return Boolean(deadline) && deadline! < todayInIndia(now);
}
