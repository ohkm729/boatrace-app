/**
 * ui/ledgerView.js (v2)
 * 「12R収支」タブ：1日の振り返り＆データ管理
 * ① 当日サマリーカード（総投資・総払戻・純収支・回収率・軍資金残高＋使用率メーター）
 * ② 1R〜12R一覧表（各Rの点数・投資・払戻・収支。行タップでそのRの「予想・買目」タブへ即ジャンプ）
 * ③ [Gemini JSON読込] [バックアップ書き出し／復元] [開催日・場切替]
 */

import { RACE_NUMBERS } from '../core/ledger.js';
import { animateNumberRoll } from './motion.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatYen(amount) {
  return `¥${Math.round(Math.abs(Number(amount) || 0)).toLocaleString('ja-JP')}`;
}

function formatSignedYen(amount) {
  const n = Math.round(Number(amount) || 0);
  if (n > 0) return `+¥${n.toLocaleString('ja-JP')}`;
  if (n < 0) return `-¥${Math.abs(n).toLocaleString('ja-JP')}`;
  return '¥0';
}

/**
 * 12R収支タブを描画する
 * @param {HTMLElement} container
 * @param {{ currentSession: object, ledger: object }} state
 * @param {{
 *   onJumpToRace: Function,
 *   onOpenModal: Function,
 * }} actions
 */
export function renderLedgerView(container, state, actions) {
  const { currentSession, ledger } = state;
  const profitClass =
    ledger.totalProfit > 0 ? 'val-plus' : ledger.totalProfit < 0 ? 'val-minus' : '';
  const roiClass = ledger.roi >= 100 ? 'val-plus' : '';
  const budgetRatio =
    ledger.dailyBudget > 0 ? Math.min(1, ledger.totalBet / ledger.dailyBudget) : 0;
  const isOverBudget = ledger.dailyBudget > 0 && ledger.totalBet > ledger.dailyBudget;

  const rowsHtml = RACE_NUMBERS.map((no) => {
    const rSum = ledger.byRace[no];
    const raceObj = currentSession.races[String(no)] || {};
    const isActive = currentSession.activeRaceNo === no;
    const pClass =
      rSum.raceProfit > 0 ? 'val-plus' : rSum.raceProfit < 0 ? 'val-minus' : '';
    const statusBadge = rSum.isSettled
      ? `<span class="ledger-status-pill ${rSum.raceProfit >= 0 ? 'is-plus' : 'is-minus'}">${rSum.raceProfit >= 0 ? '的中' : '確定'}</span>`
      : rSum.ticketCount > 0
        ? `<span class="ledger-status-pill">購入予定</span>`
        : `<span class="ledger-status-pill is-empty">—</span>`;

    return `
      <button
        type="button"
        class="ledger-table-row ${isActive ? 'is-active' : ''}"
        data-jump-race="${no}"
      >
        <div class="ltr-race">
          <span class="ltr-no num">${no}R</span>
          <div class="ltr-meta">
            <span class="ltr-title">${escapeHtml(raceObj.title || `${no}R`)}</span>
            <span class="ltr-sub num">${rSum.ticketCount}点 ${statusBadge}</span>
          </div>
        </div>
        <div class="ltr-nums num">
          <span class="ltr-bet">${formatYen(rSum.raceBet)}</span>
          <span class="ltr-payout">${formatYen(rSum.racePayout)}</span>
          <span class="ltr-profit ${pClass}">${formatSignedYen(rSum.raceProfit)}</span>
        </div>
      </button>
    `;
  }).join('');

  container.innerHTML = `
    <section class="surface">
      <div class="section-header">
        <h2 class="section-title">DAILY SUMMARY（${escapeHtml(currentSession.date)} ${escapeHtml(currentSession.venue)}）</h2>
        <span class="num" style="font-size:11.5px; color:var(--text-muted); font-weight:700;">
          確定 ${ledger.settledCount}/${ledger.totalRaces}R
        </span>
      </div>

      <div class="ledger-summary-grid">
        <div class="summary-stat-box">
          <span class="ledger-label">総投資</span>
          <strong class="summary-stat-val num" data-roll-lv="bet"></strong>
        </div>
        <div class="summary-stat-box">
          <span class="ledger-label">総払戻</span>
          <strong class="summary-stat-val num" data-roll-lv="payout"></strong>
        </div>
        <div class="summary-stat-box">
          <span class="ledger-label">純収支</span>
          <strong class="summary-stat-val num ${profitClass}" data-roll-lv="profit"></strong>
        </div>
        <div class="summary-stat-box">
          <span class="ledger-label">回収率</span>
          <strong class="summary-stat-val num ${roiClass}" data-roll-lv="roi"></strong>
        </div>
      </div>

      <div class="budget-meter-wrap" style="margin-top:12px;">
        <div class="ledger-subbar">
          <span>軍資金残高 <strong class="num" data-roll-lv="rem"></strong></span>
          <span class="num">予算 ${formatYen(ledger.dailyBudget)}（投資残 ${formatSignedYen(ledger.remainingInvestmentBudget)}）</span>
        </div>
        <div class="meter-track">
          <div
            class="meter-fill ${isOverBudget ? 'meter-fill--over' : 'meter-fill--budget'}"
            style="transform: scaleX(${budgetRatio.toFixed(4)});"
          ></div>
        </div>
      </div>
    </section>

    <section class="surface">
      <div class="section-header">
        <h2 class="section-title">1R〜12R 収支一覧（行タップで予想・買目へ）</h2>
      </div>
      <div class="ledger-table-head num">
        <span>レース / 点数</span>
        <div class="ltr-nums">
          <span>投資</span>
          <span>払戻</span>
          <span>収支</span>
        </div>
      </div>
      <div class="ledger-table-list">
        ${rowsHtml}
      </div>
    </section>

    <section class="surface">
      <div class="section-header">
        <h2 class="section-title">データ管理・インポート</h2>
      </div>
      <div class="ledger-actions-stack">
        <button type="button" class="btn btn-primary" data-lv-modal="gemini">
          Gemini JSON読込
        </button>
        <div class="result-actions-row">
          <button type="button" class="btn btn-secondary" data-lv-modal="history">
            バックアップ書き出し／復元
          </button>
          <button type="button" class="btn btn-secondary" data-lv-modal="history">
            開催日・場切替
          </button>
        </div>
      </div>
    </section>
  `;

  animateNumberRoll(container.querySelector('[data-roll-lv="bet"]'), formatYen(ledger.totalBet), 'lv-bet');
  animateNumberRoll(container.querySelector('[data-roll-lv="payout"]'), formatYen(ledger.totalPayout), 'lv-payout');
  animateNumberRoll(container.querySelector('[data-roll-lv="profit"]'), formatSignedYen(ledger.totalProfit), 'lv-profit');
  animateNumberRoll(container.querySelector('[data-roll-lv="roi"]'), `${Math.round(ledger.roi)}%`, 'lv-roi');
  animateNumberRoll(container.querySelector('[data-roll-lv="rem"]'), formatSignedYen(ledger.remainingBudget), 'lv-rem');

  container.querySelectorAll('[data-jump-race]').forEach((rowBtn) => {
    rowBtn.addEventListener('click', () => {
      actions.onJumpToRace(Number(rowBtn.dataset.jumpRace));
    });
  });

  container.querySelectorAll('[data-lv-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.onOpenModal(btn.dataset.lvModal);
    });
  });
}
