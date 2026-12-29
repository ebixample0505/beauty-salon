'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useEffect, Suspense } from 'react';
import { db } from '@/lib/firebase';
import { addDoc, collection } from 'firebase/firestore';
import { getCustomer } from '@/lib/customer';
import { createBooking, SlotTakenError } from '@/lib/booking';
import liff from '@line/liff';
import BookingSteps from '@/components/BookingSteps';

// "¥4,000" のような文字列から数値だけ取り出す
const parsePriceToNumber = (priceStr: string): number => {
  const digits = priceStr.replace(/[^0-9]/g, '');
  return digits ? parseInt(digits, 10) : 0;
};

function ConfirmContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [lineUserId, setLineUserId] = useState('temp-user');
  const [pointsBalance, setPointsBalance] = useState(0);
  const [pointsToUse, setPointsToUse] = useState('');

  const salonId = searchParams.get('salonId') || '';
  const menu = searchParams.get('menu') || '';
  const time = searchParams.get('time') || '';
  const price = searchParams.get('price') || '';
  const date = searchParams.get('date') || '';
  const slot = searchParams.get('slot') || '';
  const name = searchParams.get('name') || '';
  const phone = searchParams.get('phone') || '';
  const email = searchParams.get('email') || '';
  const lineUserIdParam = searchParams.get('lineUserId') || '';
  const staffId = searchParams.get('staffId') || '';
  const staffName = searchParams.get('staffName') || 'お任せ';
  const nominationFee = parseInt(searchParams.get('nominationFee') || '0', 10);

  const priceNum = parsePriceToNumber(price);
  const maxUsablePoints = Math.min(pointsBalance, priceNum);
  const pointsToUseNum = Math.min(Math.max(parseInt(pointsToUse || '0', 10) || 0, 0), maxUsablePoints);
  const discountedPrice = priceNum - pointsToUseNum;

  const handleEditCustomer = () => {
    router.push(
      `/profile?salonId=${salonId}&menu=${encodeURIComponent(menu)}&time=${encodeURIComponent(time)}&price=${encodeURIComponent(price)}&date=${date}&slot=${slot}&staffId=${staffId}&staffName=${encodeURIComponent(staffName)}&nominationFee=${nominationFee}&name=${encodeURIComponent(name)}&phone=${encodeURIComponent(phone)}&email=${encodeURIComponent(email)}&lineUserId=${lineUserIdParam || lineUserId}&editCustomer=1`
    );
  };

  useEffect(() => {
    const init = async () => {
      let uid = '';
      // URLパラメータにlineUserIdがあればそれを使用
      if (lineUserIdParam) {
        uid = lineUserIdParam;
        setLineUserId(uid);
      } else {
        // ローカルホストでのテスト時はLIFF初期化をスキップ
        const isLocalhost = typeof window !== 'undefined' && window.location.hostname === 'localhost';
        
        if (!isLocalhost) {
          // なければLIFFから取得
          try {
            await liff.init({ liffId: '2010454791-miMuAYxd' });
            if (liff.isLoggedIn()) {
              const profile = await liff.getProfile();
              uid = profile.userId;
              setLineUserId(uid);
            }
          } catch (e) {
            console.log('LIFF初期化エラー:', e);
          }
        }
      }

      // ポイント残高を取得
      if (uid) {
        const customer = await getCustomer(uid);
        if (customer) {
          setPointsBalance(customer.points || 0);
        }
      }
    };
    init();
  }, [lineUserIdParam]);

  const handleConfirm = async () => {
    setLoading(true);
    try {
      const bookingId = await createBooking({
        salonId,
        lineUserId,
        name,
        phone,
        email,
        menu,
        date,
        slot,
        price,
        time,
        staffId,
        staffName,
        pointsRequested: pointsToUseNum,
        discountedPrice,
      });

      // LINE上ではメッセージ送信
      try {
        if (liff.isInClient()) {
          const pointsLine = pointsToUseNum > 0 ? `\n🎁 ポイント利用: ${pointsToUseNum}pt（${discountedPrice}円のお支払い予定）` : '';
          await liff.sendMessages([{
            type: 'text',
            text: `✅ 予約が確定しました！\n\n👤 お名前: ${name}\n📋 メニュー: ${menu}\n💇 担当: ${staffName}\n📅 日付: ${date}\n🕐 時間: ${slot}\n💴 料金: ${price}${pointsLine}`,
          }]);
        }
      } catch (e) {
        console.log('メッセージ送信エラー:', e);
      }

      router.push(
        `/complete?salonId=${salonId}&menu=${encodeURIComponent(menu)}&time=${encodeURIComponent(time)}&price=${encodeURIComponent(price)}&date=${date}&slot=${slot}&staffName=${encodeURIComponent(staffName)}&phone=${encodeURIComponent(phone)}&email=${encodeURIComponent(email)}&bookingId=${bookingId}&finalAmount=${discountedPrice}&lineUserId=${lineUserId}`
      );
    } catch (e) {
      console.error('保存エラー:', e);
      alert(e instanceof SlotTakenError ? e.message : '保存に失敗しました。もう一度お試しください。');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="bg-main text-gray-800 p-6">
        <button onClick={() => router.back()} className="text-sm mb-2 cursor-pointer">← 戻る</button>
        <h1 className="text-xl font-bold">予約内容の確認</h1>
      </div>

      <BookingSteps current={5} />

      <div className="p-4">
        <div className="bg-white rounded-xl shadow p-6 mb-6">
          <h2 className="font-bold text-lg mb-4 text-gray-700">予約内容</h2>
          <div className="space-y-3">
            <div className="flex justify-between border-b pb-2">
              <span className="text-gray-500">お名前</span>
              <span className="font-bold">{name}</span>
            </div>
            <div className="flex justify-between border-b pb-2">
              <span className="text-gray-500">電話番号</span>
              <span className="font-bold">{phone}</span>
            </div>
            {email && (
              <div className="flex justify-between border-b pb-2">
                <span className="text-gray-500">メール</span>
                <span className="font-bold">{email}</span>
              </div>
            )}
            <div className="flex justify-between border-b pb-2">
              <span className="text-gray-500">メニュー</span>
              <span className="font-bold">{menu}</span>
            </div>
            <div className="flex justify-between border-b pb-2">
              <span className="text-gray-500">担当スタッフ</span>
              <span className="font-bold">{staffName}</span>
            </div>
            {nominationFee > 0 && (
              <div className="flex justify-between border-b pb-2">
                <span className="text-gray-500">指名料</span>
                <span className="font-bold text-orange-600">¥{nominationFee.toLocaleString()}</span>
              </div>
            )}
            <div className="flex justify-between border-b pb-2">
              <span className="text-gray-500">所要時間</span>
              <span className="font-bold">{time}</span>
            </div>
            <div className="flex justify-between border-b pb-2">
              <span className="text-gray-500">日付</span>
              <span className="font-bold">{date}</span>
            </div>
            <div className="flex justify-between border-b pb-2">
              <span className="text-gray-500">時間</span>
              <span className="font-bold">{slot}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">料金</span>
              <span className="font-bold text-accent text-lg">{price}</span>
            </div>
          </div>
        </div>

        {/* ポイント利用 */}
        {pointsBalance > 0 && (
          <div className="bg-white rounded-xl shadow p-6 mb-6">
            <h2 className="font-bold text-lg mb-3 text-gray-700">ポイントを利用する</h2>
            <p className="text-sm text-gray-500 mb-3">
              保有ポイント：<span className="font-bold text-accent">{pointsBalance}pt</span>
            </p>
            <div className="flex items-center gap-2 mb-2">
              <input
                type="number"
                min={0}
                max={maxUsablePoints}
                value={pointsToUse}
                onChange={e => setPointsToUse(e.target.value)}
                placeholder="0"
                className="flex-1 border rounded-lg p-3 text-lg"
              />
              <span className="text-gray-500 font-bold">pt 利用</span>
              <button
                onClick={() => setPointsToUse(String(maxUsablePoints))}
                className="text-xs text-accent font-bold border border-accent rounded-lg px-2 py-1 cursor-pointer"
              >
                全部使う
              </button>
            </div>
            <p className="text-xs text-gray-400 mb-3">
              最大{maxUsablePoints}ptまで利用できます（1pt = 1円）
            </p>
            {pointsToUseNum > 0 && (
              <div className="bg-main-light rounded-lg p-3 flex justify-between items-center">
                <span className="text-sm text-gray-600">お支払い予定額</span>
                <div className="text-right">
                  <span className="text-sm text-gray-400 line-through mr-2">{price}</span>
                  <span className="font-bold text-accent text-lg">¥{discountedPrice.toLocaleString()}</span>
                </div>
              </div>
            )}
            <p className="text-xs text-gray-400 mt-2">
              ※ 実際の割引はご来店時のお会計で適用されます
            </p>
          </div>
        )}

        <p className="text-sm text-gray-500 text-center mb-4">
          上記の内容で予約を確定します
        </p>

        <button
          onClick={handleConfirm}
          disabled={loading}
          className="w-full bg-accent text-white rounded-xl p-4 font-bold text-lg disabled:opacity-50 cursor-pointer"
        >
          {loading ? '処理中...' : '予約を確定する'}
        </button>

        <button
          onClick={handleEditCustomer}
          className="w-full mt-3 border border-gray-300 text-gray-600 rounded-xl p-4 font-bold cursor-pointer"
        >
          修正する
        </button>
      </div>
    </div>
  );
}

export default function ConfirmPage() {
  return (
    <Suspense>
      <ConfirmContent />
    </Suspense>
  );
}