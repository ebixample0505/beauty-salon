export type DaySchedule = { isOff: boolean; startTime: string; endTime: string };
export type StaffSchedule = { id: string; schedule?: DaySchedule[]; isActive?: boolean };
export type Booked = { date: string; slot: string; time?: string; staffId?: string };

/** "150分" "2時間" "2時間30分" を分に変換する。読めない場合は60分 */
export function durationMinutes(text?: string): number {
  const hours = Number(text?.match(/(\d+(?:\.\d+)?)\s*時間/)?.[1] ?? 0);
  const minutes = Number(text?.match(/(\d+)\s*分/)?.[1] ?? 0);
  const total = hours * 60 + minutes || Number(text?.match(/\d+/)?.[0] ?? 0);
  return total > 0 ? total : 60;
}

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** 月曜始まりの曜日番号（スタッフの schedule の添字） */
export const scheduleIndex = (date: string) => (new Date(`${date}T00:00:00`).getDay() + 6) % 7;

const overlaps = (b: Booked, date: string, start: number, end: number) => {
  if (b.date !== date) return false;
  const from = toMinutes(b.slot);
  return from < end && start < from + durationMinutes(b.time);
};

/**
 * date の slot から duration 分の予約を、あと何件受けられるかを返す。
 * staffId が空なら指名なし。指名なしの既存予約は、誰か1人の枠を使うものとして数える。
 */
export function openSeats(
  staffList: StaffSchedule[],
  bookings: Booked[],
  { date, slot, duration, staffId }: { date: string; slot: string; duration: number; staffId?: string }
): number {
  const start = toMinutes(slot);
  const end = start + duration;
  const busy = bookings.filter(b => overlaps(b, date, start, end));
  const free = staffList.filter(s => {
    const day = s.schedule?.[scheduleIndex(date)];
    return day && !day.isOff
      && toMinutes(day.startTime) <= start && end <= toMinutes(day.endTime)
      && !busy.some(b => b.staffId === s.id);
  });
  const remaining = free.length - busy.filter(b => !b.staffId).length;
  if (staffId) return remaining > 0 && free.some(s => s.id === staffId) ? 1 : 0;
  return Math.max(remaining, 0);
}
