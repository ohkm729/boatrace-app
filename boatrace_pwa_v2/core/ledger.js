/**
 * core/ledger.js
 * 1R〜12Rの投資・払戻・損益・回収率・軍資金残高集計
 * 純粋関数のみで構成（DOM依存なし）
 */

export const RACE_NUMBERS = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);

/**
 * 単一レースの収支を集計する
 * @param {object|null|undefined} race
 */
export function calculateRaceSummary(race) {
  const tickets = Array.isArray(race?.tickets) ? race.tickets : [];
  const raceBet = tickets.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const isSettled = Boolean(race?.result?.isSettled);
  const racePayout = Number(race?.result?.payout) || 0;
  const raceProfit = racePayout - raceBet;
  const roi = raceBet > 0 ? (racePayout / raceBet) * 100 : 0;

  return {
    raceNo: Number(race?.raceNo) || 0,
    ticketCount: tickets.length,
    raceBet,
    racePayout,
    raceProfit,
    roi,
    isSettled,
  };
}

/**
 * 1日全体（1R〜12R合算）の収支・軍資金残高を集計する
 * @param {object} session DaySession
 */
export function calculateDayLedger(session) {
  const races = session?.races || {};
  const dailyBudget = Math.max(0, Number(session?.dailyBudget) || 0);

  let totalBet = 0;
  let totalPayout = 0;
  let settledCount = 0;
  const byRace = {};

  for (const raceNo of RACE_NUMBERS) {
    const race = races[String(raceNo)] || races[raceNo] || { raceNo, tickets: [], result: { isSettled: false, payout: 0 } };
    const summary = calculateRaceSummary({ ...race, raceNo });
    byRace[raceNo] = summary;

    totalBet += summary.raceBet;
    totalPayout += summary.racePayout;
    if (summary.isSettled) {
      settledCount += 1;
    }
  }

  const totalProfit = totalPayout - totalBet;
  const roi = totalBet > 0 ? (totalPayout / totalBet) * 100 : 0;
  const remainingBudget = dailyBudget - totalBet + totalPayout;
  const remainingInvestmentBudget = dailyBudget - totalBet;

  return {
    dailyBudget,
    totalBet,
    totalPayout,
    totalProfit,
    roi,
    remainingBudget,
    remainingInvestmentBudget,
    settledCount,
    totalRaces: RACE_NUMBERS.length,
    byRace,
  };
}
