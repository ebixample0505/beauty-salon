// 次回来店の案内を誰に送るかを決める（Firestoreに依存しない部分）

/** 日本時間で、今日の days 日前の日付を YYYY-MM-DD で返す */
function daysAgoJst(now, days) {
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  jst.setUTCDate(jst.getUTCDate() - days);
  return jst.toISOString().slice(0, 10);
}

/** LINEのユーザーIDかどうか（WEB予約の利用者には送れない） */
const isLineUserId = id => /^U[0-9a-f]{32}$/.test(id || '');

/**
 * booking に案内を送るべきかを判定する。
 * history は同じ利用者のすべての予約。
 */
function shouldNotify(booking, menuName, history) {
  return booking.status === 'confirmed'
    && booking.menu === menuName
    && isLineUserId(booking.lineUserId)
    && !booking.revisitNotifiedAt
    // その後の予約がすでにある人には送らない
    && !history.some(b => b.status === 'confirmed' && b.date > booking.date);
}

module.exports = { daysAgoJst, isLineUserId, shouldNotify };
