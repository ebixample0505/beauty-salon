import { collection, doc, getDocs, getDocsFromServer, query, runTransaction, serverTimestamp, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Booked, durationMinutes, openSeats, StaffSchedule } from '@/lib/availability';

export class SlotTakenError extends Error {
  constructor() {
    super('選択した日時は埋まってしまいました。別の日時を選んでください。');
  }
}

type NewBooking = { date: string; slot: string; time: string; staffId: string; [key: string]: unknown };

async function hasSeat(booking: NewBooking, ownId?: string) {
  const [staff, booked] = await Promise.all([
    getDocs(query(collection(db, 'staff'), where('isActive', '==', true))),
    getDocsFromServer(query(collection(db, 'bookings'), where('date', '==', booking.date))),
  ]);
  return openSeats(
    staff.docs.map(d => ({ id: d.id, ...d.data() }) as StaffSchedule),
    booked.docs
      .filter(d => d.id !== ownId && d.data().status === 'confirmed')
      .map(d => d.data() as Booked),
    { date: booking.date, slot: booking.slot, duration: durationMinutes(booking.time), staffId: booking.staffId }
  ) > 0;
}

/** 決済の前などに、空きがあるかを確認する */
export async function assertSlotOpen(booking: NewBooking) {
  if (!(await hasSeat(booking))) throw new SlotTakenError();
}

/**
 * 空きを確認して予約を保存し、予約IDを返す。
 * 同じ日の予約は bookingDays/{日付} を介して直列化し、同時に押されても重ならないようにする。
 * paid を指定した場合（決済済み）は、重なっていても保存して要確認の印を付ける。
 */
export async function createBooking(booking: NewBooking, paid?: { paymentIntentId: string }) {
  const ref = paid ? doc(db, 'bookings', paid.paymentIntentId) : doc(collection(db, 'bookings'));
  const lock = doc(db, 'bookingDays', booking.date);
  await runTransaction(db, async tx => {
    await tx.get(lock);
    const open = await hasSeat(booking, ref.id);
    if (!open && !paid) throw new SlotTakenError();
    tx.set(ref, { ...booking, status: 'confirmed', createdAt: new Date(), ...(open ? {} : { needsReview: true }) });
    tx.set(lock, { updatedAt: serverTimestamp() });
  });
  return ref.id;
}
