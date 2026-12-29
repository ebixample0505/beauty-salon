'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, Suspense } from 'react';
import BookingSteps from '@/components/BookingSteps';
import BookingCalendarWidget from '@/components/BookingCalendarWidget';

function BookingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();  // URLのクエリパラメータを取得するためのフック
  const salonId = searchParams.get('salonId') || '';
  const menu = searchParams.get('menu') || '';
  const time = searchParams.get('time') || '';
  const price = searchParams.get('price') || '';
  const staffId = searchParams.get('staffId') || ''; // ''=お任せ
  const staffName = searchParams.get('staffName') || 'お任せ';
  const nominationFee = searchParams.get('nominationFee') || '0';

  const [selectedDate, setSelectedDate] = useState('');  // 選択した日付を一時的に保持して、次ページへの遷移に使用するための状態管理
  const [selectedTime, setSelectedTime] = useState('');

  const handleNext = () => {
    if (!selectedDate || !selectedTime) {
      alert('カレンダーから日時を選択してください');
      return;
    }
    router.push(
      `/profile?salonId=${salonId}&menu=${menu}&time=${time}&price=${price}&date=${selectedDate}&slot=${selectedTime}&staffId=${staffId}&staffName=${encodeURIComponent(staffName)}&nominationFee=${nominationFee}`
    );
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="bg-main text-gray-800 p-6">
        <button onClick={() => router.back()} className="text-sm mb-2 cursor-pointer">← 戻る</button>
        <h1 className="text-xl font-bold">日時を選択</h1>
        <p className="text-sm mt-1">{menu} / {time} / {price}</p>
        <p className="text-sm mt-1 text-gray-600">担当：{staffName}</p>
      </div>

      <BookingSteps current={3} />

      <div className="p-4">
        <BookingCalendarWidget
          staffId={staffId}
          menuTime={time}
          selectedDate={selectedDate}
          selectedTime={selectedTime}
          onSelectSlot={(date, slot) => { setSelectedDate(date); setSelectedTime(slot); }}
        />

        <button
          onClick={handleNext}
          className="w-full bg-accent text-white rounded-xl p-4 font-bold text-lg cursor-pointer"
        >
          次へ（お客様情報入力）
        </button>
      </div>
    </div>
  );
}

export default function BookingPage() {
  return (
    <Suspense>
      <BookingContent />
    </Suspense>
  );
}