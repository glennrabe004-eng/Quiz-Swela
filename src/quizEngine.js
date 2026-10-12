/**
 * Quiz-Swela Interactive Quiz & Study Engine
 * Supports 5 modes: Flashcards, Matching Game, Multiple Choice, True or False, and Identification.
 * Features timer customization, scored vs free practice modes, and score sheet generation.
 */

import { escapeHtml } from "./utils.js";
import { t } from "./i18n.js";

export function createQuizState(deck, options = {}) {
  const cards = deck.cards || [];
  return {
    deck,
    cards: [...cards],
    mode: options.mode || "flashcard", // "flashcard" | "matching" | "mcq" | "tf" | "identification"
    scored: options.scored !== false, // true = scored, false = free practice
    hasTimer: options.hasTimer || false,
    timerSeconds: options.timerSeconds || 30,
    currentIndex: 0,
    userAnswers: [], // { question, answer, correctAnswer, isCorrect, timeSpent }
    score: 0,
    isFinished: false,
    startTime: Date.now(),
    endTime: null,
    // Matching mode state
    matchingCards: [],
    selectedTerm: null,
    selectedDef: null,
    matchedPairs: new Set(),
  };
}

export function renderScoreSheetModal({ quizState, onRetake, onBackHome }) {
  document.getElementById("scoresheet-modal")?.remove();

  const total = quizState.cards.length;
  const userAnswers = quizState.userAnswers || [];
  const correct = userAnswers.filter((a) => a.isCorrect).length;
  const wrong = Math.max(0, total - correct);
  const percentage = total > 0 ? Math.round((correct / total) * 100) : 0;

  const durationSec = quizState.endTime ? Math.round((quizState.endTime - quizState.startTime) / 1000) : 0;
  const minutes = Math.floor(durationSec / 60);
  const seconds = durationSec % 60;
  const timeFormatted = minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;

  let gradeBadge = t("gradeGoodJob") || "🏆 Magaling!";
  let badgeColor = "from-emerald-600 to-teal-600";
  if (percentage < 60) {
    gradeBadge = t("gradeKeepTrying") || "💪 Kaya Mo Yan!";
    badgeColor = "from-amber-500 to-orange-600";
  } else if (percentage >= 90) {
    gradeBadge = t("gradeExcellent") || "🌟 Napakahusay!";
    badgeColor = "from-blue-600 to-indigo-600";
  }

  const modal = document.createElement("div");
  modal.id = "scoresheet-modal";
  modal.className = "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fade-in";

  modal.innerHTML = `
    <div class="bg-[var(--bg-card)] text-[var(--text-main)] rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col border border-[var(--border-main)] overflow-hidden modal-card transform transition-all duration-300 scale-95 opacity-0">
      
      <!-- Top Header -->
      <div class="bg-gradient-to-r ${badgeColor} px-6 py-6 text-white text-center shrink-0 relative">
        <button id="close-scoresheet-btn" class="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white font-bold transition-colors cursor-pointer" aria-label="Close scoreboard">✕</button>
        <div class="inline-block px-3 py-1 rounded-full bg-white/20 font-extrabold text-xs uppercase tracking-widest mb-2">${t("scoreSheet") || "Scoreboard Result"}</div>
        <h2 class="text-3xl font-extrabold mb-1">${gradeBadge}</h2>
        <p class="text-xs text-white/90 font-medium">${escapeHtml(quizState.deck?.name || "Quiz Set")}</p>
      </div>

      <!-- Score Summary Grid -->
      <div class="grid grid-cols-3 gap-3 p-4 sm:p-6 bg-[var(--bg-subtle)] border-b border-[var(--border-main)] shrink-0">
        <div class="text-center p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] shadow-xs">
          <div class="text-xs font-bold text-[var(--text-muted)] uppercase">${t("score") || "Score"}</div>
          <div class="text-2xl font-black text-[var(--accent-primary)] mt-0.5">${percentage}%</div>
        </div>
        <div class="text-center p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] shadow-xs">
          <div class="text-xs font-bold text-[var(--text-muted)] uppercase">${t("correctAnswers") || "Tamang Sagot"}</div>
          <div class="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5">${correct} / ${total}</div>
        </div>
        <div class="text-center p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] shadow-xs">
          <div class="text-xs font-bold text-[var(--text-muted)] uppercase">${t("timeDuration") || "Tagal ng Oras"}</div>
          <div class="text-2xl font-black text-[var(--text-main)] mt-0.5">${timeFormatted}</div>
        </div>
      </div>

      <!-- Question Review Table -->
      <div class="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
        <h4 class="font-extrabold text-xs text-[var(--text-muted)] uppercase tracking-wider mb-2">${t("questionsAnswersList") || "Talaan ng mga Tanong & Sagot:"}</h4>
        ${userAnswers.length > 0 ? userAnswers.map((item, idx) => `
          <div class="p-3.5 rounded-xl border ${item.isCorrect ? 'border-emerald-500/30 bg-emerald-500/10' : 'border-red-500/30 bg-red-500/10'} text-xs">
            <div class="flex items-center justify-between font-bold mb-1">
              <span class="text-[var(--text-main)] font-extrabold">#${idx + 1}. ${escapeHtml(item.question)}</span>
              <span class="${item.isCorrect ? 'text-emerald-500' : 'text-red-500'} font-extrabold">
                ${item.isCorrect ? `✓ ${t("correctStatus") || "Tama"}` : `✕ ${t("incorrectStatus") || "Mali"}`}
              </span>
            </div>
            <div class="text-[var(--text-muted)]">
              ${t("yourAnswer") || "Iyong Sagot:"} <strong class="${item.isCorrect ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'}">${escapeHtml(item.answer || t("noAnswerProvided") || '(Walang sagot)')}</strong>
            </div>
            ${!item.isCorrect ? `
              <div class="text-[var(--text-main)] mt-0.5">
                ${t("correctAnswerLabel") || "Wastong Sagot:"} <strong class="text-emerald-500">${escapeHtml(item.correctAnswer)}</strong>
              </div>
            ` : ''}
          </div>
        `).join('') : `
          <div class="p-6 text-center text-xs text-[var(--text-muted)] font-medium">
            ${t("noRecordedAnswers") || "Walang na-record na sagot sa quiz na ito."}
          </div>
        `}
      </div>

      <!-- Footer Buttons -->
      <div class="p-4 sm:p-6 border-t border-[var(--border-main)] bg-[var(--bg-subtle)] flex items-center justify-between gap-3 shrink-0">
        <button id="scoresheet-retake-btn" class="flex-1 py-3 px-4 bg-[var(--bg-card)] border border-[var(--border-main)] text-[var(--text-main)] font-extrabold text-sm rounded-xl hover:opacity-90 active:scale-95 transition-all cursor-pointer">
          🔄 ${t("retakeQuiz") || "Subukan Ulit"}
        </button>
        <button id="scoresheet-home-btn" class="flex-1 py-3 px-4 bg-[var(--accent-primary)] text-white font-extrabold text-sm rounded-xl hover:opacity-90 active:scale-95 transition-all shadow-md cursor-pointer">
          🏠 ${t("backToHome") || "Bumalik sa Home"}
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  requestAnimationFrame(() => {
    const card = modal.querySelector(".modal-card");
    if (card) {
      card.classList.remove("scale-95", "opacity-0");
      card.classList.add("scale-100", "opacity-100");
    }
  });

  const closeModal = (navigateBack = true) => {
    modal.classList.add("opacity-0");
    setTimeout(() => {
      modal.remove();
      if (navigateBack && typeof onBackHome === "function") {
        onBackHome();
      }
    }, 200);
  };

  document.getElementById("close-scoresheet-btn")?.addEventListener("click", () => closeModal(true));
  document.getElementById("scoresheet-retake-btn")?.addEventListener("click", () => {
    modal.remove();
    if (typeof onRetake === "function") onRetake();
  });
  document.getElementById("scoresheet-home-btn")?.addEventListener("click", () => {
    modal.remove();
    if (typeof onBackHome === "function") onBackHome();
  });
}
