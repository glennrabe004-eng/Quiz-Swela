import "./style.css";
import { createStore } from "./store.js";
import classroomBg from "./assets/classroom_backgroundSignIn.jpg";
import quizswelaLogo from "./assets/quizswela_logo.png";
import { sendRealEmailNotification, sendRealLoginEmailNotification } from "./emailService.js";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { supabase, isSupabaseConfigured, getVerifiedSession, signOutVerifiedUser } from "./supabase.js";
import { t, LANGUAGES, getLang, setLang } from "./i18n.js";
import { showDailyTriviaModal } from "./trivia.js";
import { getUserAvatar, updateStreakCount, getStreakCount, showProfileModal, getAvatarRenderHtml } from "./avatar.js";
import { showThemeModal } from "./themeModal.js";
import { renderScoreSheetModal } from "./quizEngine.js";
import { escapeHtml } from "./utils.js";
import { initGoogleIdentityServices, verifyGoogleIdToken, parseJwt, triggerGoogleSignIn, handleGoogleHashRedirect } from "./googleAuth.js";
import { extractDocumentContent, generateItemsFromText } from "./documentProcessor.js";
import { showUploadPreviewModal } from "./uploadPreviewModal.js";
import { showCreateQuizModal } from "./createQuizModal.js";
import { showTimerPickerModal } from "./timerPickerModal.js";

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export const store = createStore();
const app = document.getElementById("app");

// Global UI State
export const ui = {
  activeDeckId: null,
  mode: "study", // "study" | "manage" | "quiz"
  studyModeType: "flashcard", // "flashcard" | "matching" | "mcq" | "tf" | "identification"
  reviewOnly: false,
  searchQuery: "",
  hasTimer: false,
  timerSeconds: 30,
  isScored: true,
  currentTheme: localStorage.getItem("quizswela_theme") || "classic",
  // Quiz play state
  quizCurrentIndex: 0,
  quizAnswers: [],
  quizScore: 0,
  quizStartTime: null,
  quizTimerInterval: null,
  quizTimeLeft: 30,
  // Flashcard state
  queue: [],
  cursor: 0,
  flipped: false,
  editingCardId: null,
  isProcessingPdf: false,
  authMode: "signin",
  mobileSidebarOpen: false,
  isAuthenticated: localStorage.getItem("flashdeck_auth") === "true" || sessionStorage.getItem("flashdeck_auth") === "true",
  email: localStorage.getItem("flashdeck_email") || sessionStorage.getItem("flashdeck_email") || null,
  name: localStorage.getItem("flashdeck_name") || sessionStorage.getItem("flashdeck_name") || null,
};

export function openCreateQuizModal(initialDeck = null) {
  try {
    if (!ui.isAuthenticated) {
      ui.isAuthenticated = true;
    }
    const isRealDeck = initialDeck && typeof initialDeck === "object" && typeof initialDeck.id === "string";
    showCreateQuizModal({
      initialDeck: isRealDeck ? initialDeck : null,
      onSaveSuccess: (deck) => {
        ui.activeDeckId = deck.id;
        ui.studyModeType = deck.studyModeType || "flashcard";
        ui.cursor = 0;
        ui.flipped = false;
        ui.mode = "study";
        render(store.getDecks());
      }
    });
  } catch (err) {
    console.error("[Quiz-Swela] Error opening Create Quiz Modal:", err);
  }
}
window.openCreateQuizModal = openCreateQuizModal;

export function applyTheme(themeId, save = true, showToast = false) {
  const validThemes = ["classic", "emerald", "sunset", "cyber", "dark"];
  const targetTheme = validThemes.includes(themeId) ? themeId : "classic";

  document.documentElement.setAttribute("data-theme", targetTheme);
  document.body.className = `theme-${targetTheme}`;
  if (targetTheme === "dark") {
    document.documentElement.classList.add("dark");
  } else {
    document.documentElement.classList.remove("dark");
  }
  ui.currentTheme = targetTheme;

  if (save) {
    localStorage.setItem("quizswela_theme", targetTheme);
  }
  if (showToast) {
    const names = { classic: 'Classic Blue', emerald: 'Emerald Green', sunset: 'Sunset Rose', cyber: 'Cyber Violet', dark: 'Midnight Dark' };
    showToastNotification(`Bagong Theme: ${names[targetTheme] || targetTheme}!`);
  }
}

// Early theme initialization on module load
applyTheme(ui.currentTheme, false);

function showAccountActionNotificationModal({ type, email, onConfirm }) {
  document.getElementById("account-action-modal")?.remove();

  const isRemove = type === "remove";
  const title = isRemove ? "✖ Remove Account Credentials" : "🗑️ Delete Account & All Data";
  const notificationText = isRemove
    ? "Safely clears device credentials while leaving all quizzes/files 100% intact."
    : "Permanently purges user account credentials, registration, and all created study decks/files.";

  const detailText = isRemove
    ? `Are you sure you want to remove the login credentials for "${escapeHtml(email)}" from this device?`
    : `WARNING: Are you sure you want to permanently delete the account of "${escapeHtml(email)}"?`;

  const modal = document.createElement("div");
  modal.id = "account-action-modal";
  modal.className = "fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in";

  modal.innerHTML = `
    <div class="bg-[#1c212a] text-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-700/80 transform transition-all duration-300 scale-95 opacity-0 modal-card">
      <div class="flex items-center gap-3 mb-4">
        <div class="w-10 h-10 rounded-xl ${isRemove ? 'bg-amber-500/20 text-amber-400' : 'bg-red-500/20 text-red-400'} flex items-center justify-center font-black text-xl shrink-0">
          ${isRemove ? '✖' : '⚠️'}
        </div>
        <div class="min-w-0">
          <h3 class="font-extrabold text-base text-white leading-tight">${title}</h3>
          <p class="text-xs text-slate-400 font-semibold truncate">${escapeHtml(email)}</p>
        </div>
      </div>

      <!-- User Requested Notification Box -->
      <div class="p-4 rounded-xl ${isRemove ? 'bg-amber-950/60 border border-amber-800/80 text-amber-200' : 'bg-red-950/60 border border-red-800/80 text-red-200'} font-bold text-xs mb-4 leading-relaxed shadow-inner">
        🔔 <strong>Notification:</strong> ${notificationText}
      </div>

      <p class="text-xs font-medium text-slate-300 mb-6">
        ${detailText}
      </p>

      <div class="flex items-center justify-end gap-3">
        <button id="modal-cancel-btn" class="px-4 py-2 text-xs font-extrabold text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-xl transition-all cursor-pointer">
          Cancel
        </button>
        <button id="modal-confirm-btn" class="px-5 py-2 text-xs font-extrabold text-white ${isRemove ? 'bg-amber-600 hover:bg-amber-500 shadow-amber-600/30' : 'bg-red-600 hover:bg-red-500 shadow-red-600/30'} shadow-md rounded-xl transition-all cursor-pointer">
          OK, Confirm ${isRemove ? 'Remove' : 'Delete'}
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

  const closeModal = () => {
    modal.classList.add("opacity-0");
    setTimeout(() => modal.remove(), 200);
  };

  document.getElementById("modal-cancel-btn")?.addEventListener("click", closeModal);
  document.getElementById("modal-confirm-btn")?.addEventListener("click", () => {
    closeModal();
    if (typeof onConfirm === "function") onConfirm();
  });
}

window.handleRemoveAccount = function (email) {
  if (!email) return;
  showAccountActionNotificationModal({
    type: "remove",
    email: email,
    onConfirm: () => {
      removeSavedAccount(email);
      render(store.getDecks());
    }
  });
};

window.handleDeleteAccount = function (email) {
  if (!email) return;
  showAccountActionNotificationModal({
    type: "delete",
    email: email,
    onConfirm: () => {
      permanentlyDeleteAccount(email);
      render(store.getDecks());
    }
  });
};

function showDeleteQuizModal({ deckName, onConfirm }) {
  document.getElementById("delete-quiz-modal")?.remove();

  const modal = document.createElement("div");
  modal.id = "delete-quiz-modal";
  modal.className = "fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in";

  modal.innerHTML = `
    <div class="bg-white dark:bg-[#161b22] text-slate-900 dark:text-white rounded-2xl shadow-2xl max-w-sm w-full p-6 border border-slate-200 dark:border-slate-800 modal-card transform transition-all duration-300 scale-95 opacity-0 text-center">
      <div class="w-14 h-14 rounded-2xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/60 text-red-500 flex items-center justify-center mx-auto mb-4 text-2xl shadow-sm">
        🗑️
      </div>
      <h3 class="text-lg font-black text-slate-900 dark:text-white mb-1">${t("deleteQuizTitle")}</h3>
      <p class="text-xs text-slate-500 dark:text-slate-400 font-medium mb-6 leading-relaxed">
        ${t("deleteQuizConfirm")} <span class="font-bold text-slate-800 dark:text-white">"${escapeHtml(deckName)}"</span>? ${t("deleteQuizWarning")}
      </p>
      
      <div class="flex items-center gap-3">
        <button id="cancel-delete-quiz-btn" class="flex-1 py-2.5 px-4 text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-all cursor-pointer">
          ${t("cancel")}
        </button>
        <button id="confirm-delete-quiz-btn" class="flex-1 py-2.5 px-4 text-xs font-bold text-white bg-red-600 hover:bg-red-500 shadow-md shadow-red-600/30 rounded-xl transition-all cursor-pointer">
          ${t("confirmDelete")}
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

  const closeModal = () => {
    const card = modal.querySelector(".modal-card");
    if (card) {
      card.classList.remove("scale-100", "opacity-100");
      card.classList.add("scale-95", "opacity-0");
    }
    setTimeout(() => modal.remove(), 200);
  };

  modal.querySelector("#cancel-delete-quiz-btn")?.addEventListener("click", closeModal);
  modal.querySelector("#confirm-delete-quiz-btn")?.addEventListener("click", () => {
    closeModal();
    if (typeof onConfirm === "function") onConfirm();
  });
}

function handleGoogleLoginSuccess(googleUser) {
  if (!googleUser || !googleUser.email) return;

  const email = googleUser.email;
  const name = googleUser.name || email.split("@")[0];
  const picture = googleUser.picture || null;
  const sub = googleUser.sub || crypto.randomUUID();

  // 1. Register & save account credentials locally
  registerUser(email);
  saveAccount(email, name, picture, sub);

  if (picture) {
    localStorage.setItem("quizswela_custom_avatar", picture);
  }

  // 2. Persist session state across mobile devices & refreshes
  localStorage.setItem("flashdeck_auth", "true");
  localStorage.setItem("flashdeck_email", email);
  localStorage.setItem("flashdeck_name", name);
  sessionStorage.setItem("flashdeck_auth", "true");
  sessionStorage.setItem("flashdeck_email", email);
  sessionStorage.setItem("flashdeck_name", name);

  ui.email = email;
  ui.name = name;
  ui.isAuthenticated = true;

  // 3. Real-time Toast Verification Alert (Mobile & Desktop)
  showToastNotification(`✅ Google Account Verified! Welcome, ${name}`);

  // 4. Authenticate directly without interrupting modal popups
  updateStreakCount();
  render(store.getDecks());
  showDailyTriviaModal();
}

function showGoogleAuthConfigErrorModal(errorDetail) {
  document.getElementById("google-origin-modal")?.remove();

  const modal = document.createElement("div");
  modal.id = "google-origin-modal";
  modal.className = "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fade-in";

  const currentOrigin = window.location.origin;

  modal.innerHTML = `
    <div class="bg-slate-900 text-white rounded-2xl shadow-2xl max-w-lg w-full p-6 border border-slate-700/80 modal-card space-y-5 transform transition-all duration-300">
      
      <!-- Top Header -->
      <div class="flex items-center justify-between border-b border-slate-800 pb-3">
        <div class="flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-full bg-red-600/20 border border-red-500/40 flex items-center justify-center text-red-400 font-bold text-sm">
            G
          </div>
          <div>
            <h3 class="font-black text-base text-white">Google OAuth Authentication Status</h3>
            <p class="text-[11px] text-slate-400 font-medium">accounts.google.com</p>
          </div>
        </div>
        <button id="close-google-origin-modal" type="button" class="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white font-bold transition-colors cursor-pointer">✕</button>
      </div>

      <!-- Error Status Message (No bypass form!) -->
      <div class="bg-slate-800/80 p-4 rounded-xl border border-slate-700 space-y-2 text-xs">
        <div class="font-bold text-red-400 flex items-center gap-1.5">
          <span>❌</span> <span>Google Sign-In Error Notice:</span>
        </div>
        <p class="text-[11px] text-slate-300 leading-relaxed">
          ${escapeHtml(errorDetail || "Google authentication was blocked or could not be completed.")}
        </p>
      </div>

      <!-- Developer Assistance Information -->
      <div class="border border-amber-500/30 bg-amber-500/10 p-3.5 rounded-xl space-y-2 text-xs">
        <div class="font-extrabold text-amber-400 flex items-center gap-1.5">
          <span>⚙️</span> <span>Required Google Cloud Console Settings:</span>
        </div>
        <p class="text-[11px] text-amber-200/90 leading-relaxed">
          To enable authentic Google Sign-In for <code class="bg-black/40 px-1 py-0.5 rounded text-amber-300 font-mono">${currentOrigin}</code>, configure your Google Cloud Console Credentials:
        </p>
        <ol class="list-decimal list-inside space-y-1 mt-2 font-mono text-[10px] text-slate-300 bg-slate-950/80 p-3 rounded-lg border border-slate-800">
          <li>Go to <a href="https://console.cloud.google.com/apis/credentials" target="_blank" class="text-blue-400 underline font-bold">Google Cloud Console Credentials</a>.</li>
          <li>Under <strong>Authorized JavaScript origins</strong>, add: <br/><code class="text-emerald-400 font-bold">${currentOrigin}</code></li>
          <li>Under <strong>Authorized redirect URIs</strong>, add: <br/><code class="text-emerald-400 font-bold">${currentOrigin}</code></li>
          <li>Set environment variables <code class="text-blue-300 font-bold">VITE_SUPABASE_URL</code> and <code class="text-blue-300 font-bold">VITE_SUPABASE_ANON_KEY</code>.</li>
        </ol>
      </div>

      <button id="close-google-modal-btn" type="button" class="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition-colors cursor-pointer">
        Close (Authentication Remains Blocked)
      </button>
    </div>
  `;

  document.body.appendChild(modal);

  const closeModal = () => modal.remove();
  modal.querySelector("#close-google-origin-modal")?.addEventListener("click", closeModal);
  modal.querySelector("#close-google-modal-btn")?.addEventListener("click", closeModal);
}

// Perform clean logout
export function performLogout() {
  signOutVerifiedUser();
  localStorage.removeItem("flashdeck_auth");
  localStorage.removeItem("flashdeck_email");
  localStorage.removeItem("flashdeck_name");
  sessionStorage.clear();
  ui.isAuthenticated = false;
  ui.email = null;
  ui.name = null;
  render(store.getDecks());
  showToastNotification("🔒 Logged out safely.");
}

window.handleLogout = performLogout;

// Check active session on startup if Supabase is configured
if (isSupabaseConfigured()) {
  getVerifiedSession().then((session) => {
    if (session && session.user) {
      handleGoogleLoginSuccess({
        sub: session.user.id,
        email: session.user.email,
        name: session.user.user_metadata?.full_name || session.user.email?.split("@")[0],
        picture: session.user.user_metadata?.avatar_url || null,
      });
    }
  });

  supabase?.auth?.onAuthStateChange((event, session) => {
    if ((event === "SIGNED_IN" || event === "TOKEN_REFRESHED") && session?.user) {
      handleGoogleLoginSuccess({
        sub: session.user.id,
        email: session.user.email,
        name: session.user.user_metadata?.full_name || session.user.email?.split("@")[0],
        picture: session.user.user_metadata?.avatar_url || null,
      });
    } else if (event === "SIGNED_OUT") {
      performLogout();
    }
  });
}

// Check for Google OAuth hash redirect on page load
handleGoogleHashRedirect((googleUser) => {
  handleGoogleLoginSuccess(googleUser);
});

// Update daily streak on startup if authenticated
if (ui.isAuthenticated) {
  updateStreakCount();
  setTimeout(() => showDailyTriviaModal(), 600);
}

export function showToastNotification(message) {
  document.getElementById("quizswela-toast")?.remove();
  const toast = document.createElement("div");
  toast.id = "quizswela-toast";
  toast.className = "fixed bottom-6 right-6 z-50 px-5 py-3 rounded-2xl bg-slate-900/90 text-white font-extrabold text-xs shadow-2xl border border-white/20 backdrop-blur-md animate-fade-in flex items-center gap-2";
  toast.innerHTML = `<span>🎨</span> <span>${escapeHtml(message)}</span>`;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 2500);
}

function getDisplayName() {
  if (ui.name) return ui.name;
  const accounts = getSavedAccounts();
  const acc = accounts.find((a) => a.email.toLowerCase() === (ui.email || "").toLowerCase());
  return acc?.name || (ui.email ? ui.email.split("@")[0] : "Mag-aaral");
}

function pickInitialDeck(decks) {
  if (ui.activeDeckId && decks.some((d) => d.id === ui.activeDeckId)) return;
  ui.activeDeckId = decks[0]?.id ?? null;
}

function buildQueue(deck) {
  if (!deck) return [];
  const source = ui.reviewOnly ? deck.cards.filter((c) => !c.known) : deck.cards;
  return source.map((c) => c.id);
}

function currentCard(deck) {
  const id = ui.queue[ui.cursor];
  return deck?.cards.find((c) => c.id === id) || null;
}

function syncQueue(deck) {
  const freshIds = buildQueue(deck);
  const currentId = ui.queue[ui.cursor];
  ui.queue = freshIds;
  if (freshIds.length === 0) {
    ui.cursor = 0;
    return;
  }
  const holdIndex = freshIds.indexOf(currentId);
  ui.cursor = holdIndex >= 0 ? holdIndex : Math.min(ui.cursor, freshIds.length - 1);
}

function render(decks) {
  if (!ui.isAuthenticated) {
    app.innerHTML = renderAuthPortal();
    attachAuthHandlers();
    return;
  }

  pickInitialDeck(decks);
  const deck = decks.find((d) => d.id === ui.activeDeckId) || null;
  syncQueue(deck);

  if (ui.mobileSidebarOpen) {
    document.body.classList.add("overflow-hidden");
  } else {
    document.body.classList.remove("overflow-hidden");
  }

  app.innerHTML = `
    <div class="min-h-screen bg-[var(--bg-main)] text-[var(--text-main)] flex flex-col font-sans selection:bg-[var(--accent-primary)] selection:text-white max-w-full overflow-x-hidden transition-colors duration-300">
      ${renderHeader()}
      ${renderMobileDrawer(decks, deck)}
      
      <div class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 flex flex-col gap-6">
        ${renderGreeting()}
        
        <div class="flex-1 flex flex-col md:flex-row gap-6 items-start">
          ${renderSidebar(decks, deck)}
          <main class="flex-1 min-w-0 w-full">
            ${deck
      ? (ui.mode === "manage"
        ? renderManage(deck)
        : ui.mode === "quiz"
          ? renderQuizView(deck)
          : renderStudy(deck))
      : renderEmptyState(decks)}
          </main>
        </div>
      </div>
    </div>
  `;

  attachHandlers(decks, deck);
}

function renderMobileDrawer(decks, activeDeck) {
  if (!ui.mobileSidebarOpen) return "";

  const streak = getStreakCount();
  const avatarHtml = getAvatarRenderHtml("w-10 h-10 text-sm");
  const currentLang = getLang();

  const query = ui.searchQuery.toLowerCase().trim();
  const filteredDecks = query ? decks.filter((d) => d.name.toLowerCase().includes(query)) : decks;

  const rows = filteredDecks
    .map((d) => {
      const isActive = activeDeck?.id === d.id;
      return `
        <div class="flex items-center justify-between shrink-0 w-full group rounded-xl transition-all border ${isActive
          ? "bg-[var(--bg-card)] border-[var(--accent-primary)] text-[var(--text-main)] ring-1 ring-[var(--accent-primary)]/30 font-bold"
          : "bg-[var(--bg-subtle)] hover:bg-[var(--bg-card)] text-[var(--text-muted)] font-medium border-[var(--border-main)]"
        }">
          <button data-deck-id="${d.id}" class="flex-1 min-w-0 text-left px-3.5 py-3 flex items-center justify-between truncate cursor-pointer">
            <span class="text-xs sm:text-sm truncate pr-2 font-bold tracking-tight">${escapeHtml(d.name)}</span>
            <span class="text-[11px] font-bold ${isActive ? "text-[var(--accent-primary)]" : "text-[var(--text-muted)]"} shrink-0">${d.cards.length} ${t("cardsCount")}</span>
          </button>
          <button data-delete-deck="${d.id}" class="p-2 text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all shrink-0 cursor-pointer mr-1" title="${t("deleteQuizSet")}" aria-label="${t("deleteQuizSet")}">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
          </button>
        </div>
      `;
    })
    .join("");

  return `
    <!-- Mobile Drawer Backdrop Overlay -->
    <div id="mobile-drawer-backdrop" class="fixed inset-0 z-50 bg-[var(--overlay-bg)] backdrop-blur-xs transition-opacity duration-300 cursor-pointer" aria-hidden="true"></div>

    <!-- Mobile Drawer Off-Canvas Container -->
    <aside id="mobile-drawer-container" class="fixed top-0 left-0 bottom-0 z-50 w-[310px] max-w-[88vw] bg-[var(--bg-main)] border-r border-[var(--border-main)] shadow-2xl flex flex-col overflow-y-auto p-5 space-y-5 animate-in slide-in-from-left duration-200" role="dialog" aria-modal="true" aria-label="Mobile Navigation Drawer">
      
      <!-- Drawer Header: Brand Logo & Close Button -->
      <div class="flex items-center justify-between border-b border-[var(--border-main)] pb-4">
        <div class="flex items-center gap-2.5">
          <img src="${quizswelaLogo}" alt="Quiz-Swela Logo" class="h-8 w-auto object-contain" />
        </div>
        <button id="close-mobile-menu-btn" type="button" class="min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] text-[var(--text-main)] flex items-center justify-center cursor-pointer transition-colors active:scale-95" aria-label="Close Menu">
          <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>
      </div>

      <!-- User Profile Card -->
      <div class="bg-[var(--bg-card)] p-3.5 rounded-2xl border border-[var(--border-main)] flex items-center justify-between shadow-sm">
        <div class="flex items-center gap-3 min-w-0 flex-1 cursor-pointer" id="mobile-profile-btn">
          ${avatarHtml}
          <div class="min-w-0">
            <div class="text-xs font-extrabold text-[var(--text-main)] truncate">${escapeHtml(getDisplayName())}</div>
            <div class="text-[11px] text-[var(--text-muted)] truncate">${escapeHtml(ui.email || "")}</div>
          </div>
        </div>
        <button id="mobile-logout-btn" class="w-10 h-10 rounded-xl text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 flex items-center justify-center transition-colors cursor-pointer shrink-0 ml-1" title="${t("logout")}" aria-label="Log Out">
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/></svg>
        </button>
      </div>

      <!-- Controls & Preferences Grid -->
      <div class="space-y-3">
        <div class="text-[11px] font-black uppercase tracking-wider text-[var(--text-muted)]">${t("controlsAndPreferences")}</div>
        
        <div class="grid grid-cols-2 gap-2">
          <!-- Daily Streak Pill -->
          <div class="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-500 font-extrabold text-xs shadow-xs" title="${streak}">
            <span>🔥</span>
            <span class="whitespace-nowrap">${streak}</span>
          </div>

          <!-- Daily Trivia Button -->
          <button id="mobile-trivia-btn" class="flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-subtle)] text-[var(--text-main)] font-bold text-xs border border-[var(--border-main)] transition-all cursor-pointer">
            <span>💡</span>
            <span>${t("triviaShort")}</span>
          </button>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <!-- Language Selector -->
          <select id="mobile-lang-select" class="h-10 w-full bg-[var(--bg-card)] text-[var(--text-main)] font-bold text-xs px-2 rounded-xl border border-[var(--border-main)] outline-none focus:ring-2 focus:ring-[var(--accent-primary)] cursor-pointer">
            ${LANGUAGES.map((l) => `<option value="${l.code}" ${l.code === currentLang ? "selected" : ""}>${l.flag} ${l.name.split(" ")[0]}</option>`).join("")}
          </select>

          <!-- Theme Customizer Button -->
          <button id="mobile-theme-btn" class="h-10 w-full rounded-xl bg-[var(--bg-card)] text-[var(--text-main)] hover:text-[var(--accent-primary)] flex items-center justify-center gap-1 font-bold text-xs transition-all border border-[var(--border-main)] cursor-pointer" title="${t("themeCustomizer")}">
            <span>🎨</span>
            <span>${t("themeCustomizer")}</span>
          </button>
        </div>
      </div>

      <!-- Divider -->
      <div class="border-t border-[var(--border-main)]"></div>

      <!-- Study Library Section -->
      <div class="space-y-3 flex-1 flex flex-col min-h-0">
        <div class="flex items-center justify-between">
          <h2 class="text-xs font-black uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-2">
            <span>${t("studyLibrary")}</span>
            <span class="w-5 h-5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] border border-[var(--border-main)] text-[10px] font-extrabold inline-flex items-center justify-center">
              ${decks.length}
            </span>
          </h2>
          <button id="mobile-new-deck-btn" type="button" onclick="window.openCreateQuizModal()" class="trigger-create-quiz text-xs font-extrabold text-[var(--accent-primary)] hover:underline cursor-pointer">
            + ${t("createQuiz")}
          </button>
        </div>

        <!-- Search Input -->
        <div class="relative">
          <input id="mobile-quiz-search-input" type="text" value="${escapeHtml(ui.searchQuery)}" placeholder="${t("searchPlaceholder") || "Search study sets"}" class="w-full h-10 pl-9 pr-3 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl text-xs font-bold text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] shadow-xs transition-all" />
          <svg class="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
        </div>

        <!-- Decks List -->
        <div class="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-thin max-h-[260px]">
          ${decks.length === 0 && !query ? `
            <div class="p-4 text-center bg-[var(--bg-card)] rounded-xl border border-[var(--border-main)] space-y-2">
              <div class="text-lg">📖</div>
              <h3 class="font-bold text-xs text-[var(--text-main)]">${t("noStudySetsYet")}</h3>
            </div>
          ` : query && filteredDecks.length === 0 ? `
            <div class="p-4 text-center bg-[var(--bg-card)] rounded-xl border border-[var(--border-main)] space-y-1">
              <div class="text-amber-400 text-lg">🔍</div>
              <h3 class="font-bold text-xs text-[var(--text-main)]">${t("noMatchingResults")}</h3>
            </div>
          ` : rows}
        </div>

        <!-- Upload Document Button -->
        <div class="pt-2 border-t border-[var(--border-main)]">
          <label class="w-full h-11 px-3 bg-[var(--accent-primary)] hover:opacity-90 text-white font-extrabold text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 shadow-xs ${ui.isProcessingPdf ? 'opacity-50 pointer-events-none' : ''}">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4"/></svg>
            <span>${ui.isProcessingPdf ? t("reading") : t("uploadDocumentBtn")}</span>
            <input type="file" id="mobile-pdf-upload" accept=".pdf,application/pdf,.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.txt,.json,.csv" multiple class="hidden" />
          </label>
        </div>
      </div>

    </aside>
  `;
}

function renderHeader() {
  const streak = getStreakCount();
  const avatarHtml = getAvatarRenderHtml("w-7 h-7 text-xs");
  const currentLang = getLang();

  return `
    <header class="sticky top-0 z-30 backdrop-blur-md bg-[var(--bg-header)] border-b border-[var(--border-main)] transition-colors h-16 flex items-center">
      <div class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 relative">
        
        <!-- Left: Hamburger Menu Button (Mobile with smooth morphing animation to X) & Desktop Logo Group -->
        <div class="flex items-center gap-3">
          <button id="toggle-mobile-menu" type="button" class="md:hidden min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] text-[var(--text-main)] flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer group active:scale-95" aria-label="Toggle Navigation Menu">
            <span class="w-5 h-0.5 bg-[var(--text-main)] rounded-full transition-all duration-300 ease-in-out ${ui.mobileSidebarOpen ? 'rotate-45 translate-y-[8px] bg-[var(--accent-primary)]' : ''}"></span>
            <span class="w-5 h-0.5 bg-[var(--text-main)] rounded-full transition-all duration-300 ease-in-out ${ui.mobileSidebarOpen ? 'opacity-0 scale-x-0' : 'opacity-100'}"></span>
            <span class="w-5 h-0.5 bg-[var(--text-main)] rounded-full transition-all duration-300 ease-in-out ${ui.mobileSidebarOpen ? '-rotate-45 -translate-y-[8px] bg-[var(--accent-primary)]' : ''}"></span>
          </button>

          <!-- Desktop Logo (visible on md+) -->
          <div class="hidden md:flex items-center gap-3 cursor-pointer shrink-0" onclick="window.location.reload()">
            <img src="${quizswelaLogo}" alt="Quiz-Swela Logo" class="h-8 sm:h-9 w-auto object-contain hover:opacity-90 transition-opacity" />
          </div>
        </div>

        <!-- Center: Mobile Centered Logo (Mobile only) -->
        <div class="md:hidden absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-pointer shrink-0" onclick="window.location.reload()">
          <img src="${quizswelaLogo}" alt="Quiz-Swela Logo" class="h-7 sm:h-8 w-auto object-contain hover:opacity-90 transition-opacity" />
        </div>

        <!-- Right Side Controls (Mobile shows Avatar button only, Desktop shows full toolbar) -->
        <div class="flex items-center gap-2 sm:gap-3">
          
          <!-- Daily Streak Indicator Pill (Desktop only) -->
          <div class="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-500 font-extrabold text-xs shadow-xs" title="${streak} ${t("streak")}">
            <span>🔥</span>
            <span class="whitespace-nowrap">${streak}</span>
          </div>

          <!-- Philippine Daily Trivia Popup Button (Desktop only) -->
          <button id="header-trivia-btn" class="hidden md:flex items-center gap-1.5 h-10 px-3 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-subtle)] text-[var(--text-main)] font-bold text-xs border border-[var(--border-main)] transition-all cursor-pointer" title="${t("dailyTrivia")}">
            <span>💡</span>
            <span>${t("triviaShort")}</span>
          </button>

          <!-- Language Selector (Desktop only) -->
          <select id="lang-select" class="hidden md:block h-10 bg-[var(--bg-card)] text-[var(--text-main)] font-bold text-xs px-2.5 rounded-xl border border-[var(--border-main)] outline-none focus:ring-2 focus:ring-[var(--accent-primary)] cursor-pointer">
            ${LANGUAGES.map((l) => `<option value="${l.code}" ${l.code === currentLang ? "selected" : ""}>${l.flag} ${l.name.split(" ")[0]}</option>`).join("")}
          </select>

          <!-- Color Theme Picker Button (Desktop only) -->
          <button id="theme-menu-btn" class="hidden md:flex w-10 h-10 rounded-xl bg-[var(--bg-card)] text-[var(--text-main)] hover:text-[var(--accent-primary)] items-center justify-center transition-all border border-[var(--border-main)] cursor-pointer" title="${t("themeCustomizer")}" aria-label="Theme Switcher">
            🎨
          </button>

          <!-- Profile Avatar Button (Mobile: icon only 44x44, Desktop: full avatar with name) -->
          <button id="profile-btn" class="min-w-[44px] min-h-[44px] w-11 h-11 md:w-auto md:h-10 flex items-center justify-center md:justify-start gap-2 px-0 md:px-3 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-subtle)] transition-all border border-[var(--border-main)] cursor-pointer" title="${t("profileSettings")}">
            ${avatarHtml}
            <span class="text-xs font-bold text-[var(--text-main)] hidden md:inline truncate max-w-[100px]">${escapeHtml(getDisplayName())}</span>
            <span class="text-[var(--text-muted)] text-[10px] hidden md:inline">▼</span>
          </button>

          <!-- Logout Button (Desktop only) -->
          <button id="logout-btn" class="hidden md:flex w-10 h-10 rounded-xl text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 items-center justify-center transition-colors cursor-pointer" title="${t("logout")}" aria-label="Log Out">
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/></svg>
          </button>
        </div>
      </div>
    </header>
  `;
}

function renderGreeting() {
  const displayName = getDisplayName();

  return `
    <div class="space-y-1 pb-1">
      <h1 class="text-2xl sm:text-3xl font-black text-[var(--text-main)] tracking-tight">
        ${t("welcomeBack")}, ${escapeHtml(displayName)}!
      </h1>
      <p class="text-xs sm:text-sm font-medium text-[var(--text-muted)]">
        ${t("whatWouldYouLikeToStudy")}
      </p>
    </div>
  `;
}

export function getDeckTypeLabel(deck) {
  if (!deck) return "";
  const count = deck.cards ? deck.cards.length : 0;

  // Safe mode identification for older or unassigned decks
  let mode = deck.studyModeType;
  if (!mode) {
    if (deck.cards && deck.cards.length > 0) {
      const firstType = deck.cards[0].type;
      if (firstType === 'mcq') mode = 'mcq';
      else if (firstType === 'tf') mode = 'tf';
      else if (firstType === 'matching') mode = 'matching';
      else if (firstType === 'ident') mode = 'identification';
      else mode = 'flashcard';
    } else {
      mode = 'flashcard';
    }
  }

  if (mode === "flashcard") {
    return `${count} ${t("modeFlashcardsLabel") || "Flashcards"}`;
  } else if (mode === "mcq") {
    return `${count} ${t("questionsLabel") || "Questions"} · ${t("modeMcqShort") || "Multiple Choice"}`;
  } else if (mode === "tf") {
    return `${count} ${t("questionsLabel") || "Questions"} · ${t("modeTfShort") || "True or False"}`;
  } else if (mode === "matching") {
    return `${count} ${t("questionsLabel") || "Questions"} · ${t("modeMatchingShort") || "Matching Pair"}`;
  } else if (mode === "identification") {
    return `${count} ${t("questionsLabel") || "Questions"} · ${t("modeIdentShort") || "Identification"}`;
  }

  return `${count} ${t("questionsLabel") || "Questions"}`;
}

function getStudyModeItemCountLabel(count) {
  const mode = ui.studyModeType || 'flashcard';
  if (mode === 'flashcard') {
    return `${count} ${t("modeFlashcardsLabel") || "Flashcards"}`;
  } else if (mode === 'mcq') {
    return `${count} ${t("modeMcqLabel") || "Multiple Choice"}`;
  } else if (mode === 'tf') {
    return `${count} ${t("modeTfLabel") || "True or False"}`;
  } else if (mode === 'matching') {
    return `${count} ${t("modeMatchingLabel") || "Matching Pairs"}`;
  } else if (mode === 'identification') {
    return `${count} ${t("modeIdentLabel") || "Identification"}`;
  }
  return `${count} ${t("cardsCount") || "cards"}`;
}

function getModeIconSvg(mode) {
  if (mode === 'mcq') {
    return `<svg class="w-4 h-4 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/></svg>`;
  } else if (mode === 'tf') {
    return `<svg class="w-4 h-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`;
  } else if (mode === 'matching') {
    return `<svg class="w-4 h-4 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M11 4a2 2 0 114 0v1a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-1a2 2 0 100 4h1a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-1a2 2 0 10-4 0v1a1 1 0 01-1 1H7a1 1 0 01-1-1v-3a1 1 0 00-1-1H4a2 2 0 110-4h1a1 1 0 001-1V7a1 1 0 011-1h3a1 1 0 001-1V4z"/></svg>`;
  } else if (mode === 'identification') {
    return `<svg class="w-4 h-4 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"/></svg>`;
  }
  return `<svg class="w-4 h-4 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/></svg>`;
}

function getModeOptionLabel(mode) {
  if (mode === 'mcq') return t("modeMcqOption");
  if (mode === 'tf') return t("modeTfOption");
  if (mode === 'matching') return t("modeMatchingOption");
  if (mode === 'identification') return t("modeIdentOption");
  return t("modeFlashcardOption");
}

function renderSidebar(decks, activeDeck) {
  const query = ui.searchQuery.toLowerCase().trim();
  const filteredDecks = query ? decks.filter((d) => d.name.toLowerCase().includes(query)) : decks;

  const rows = filteredDecks
    .map((d) => {
      const isActive = activeDeck?.id === d.id;
      return `
        <div class="flex items-center justify-between shrink-0 w-full group rounded-xl transition-all border ${isActive
          ? "bg-[var(--bg-card)] border-[var(--accent-primary)] text-[var(--text-main)] ring-1 ring-[var(--accent-primary)]/30 font-bold"
          : "bg-[var(--bg-subtle)] hover:bg-[var(--bg-card)] text-[var(--text-muted)] font-medium border-[var(--border-main)]"
        }">
          <button data-deck-id="${d.id}" class="flex-1 min-w-0 text-left px-3.5 py-3 flex items-center justify-between truncate cursor-pointer">
            <span class="text-xs sm:text-sm truncate pr-2 font-bold tracking-tight">${escapeHtml(d.name)}</span>
            <span class="text-[11px] font-bold ${isActive ? "text-[var(--accent-primary)]" : "text-[var(--text-muted)]"} shrink-0 truncate max-w-[150px] sm:max-w-none text-right">${getDeckTypeLabel(d)}</span>
          </button>
          <button data-delete-deck="${d.id}" class="p-2 text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all shrink-0 cursor-pointer mr-1" title="${t("deleteQuizSet")}" aria-label="${t("deleteQuizSet")}">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
          </button>
        </div>
      `;
    })
    .join("");

  const isMobileDrawerHidden = !ui.mobileSidebarOpen;

  return `
    <aside class="${isMobileDrawerHidden ? 'hidden md:block' : 'block'} w-full md:w-[260px] lg:w-[280px] shrink-0 space-y-4 transition-all">
      
      <!-- Sidebar Heading & Create Action -->
      <div class="flex items-center justify-between">
        <h2 class="text-xs font-black uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-2">
          <span>${t("studyLibrary")}</span>
          <span class="w-5 h-5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] border border-[var(--border-main)] text-[10px] font-extrabold inline-flex items-center justify-center">
            ${decks.length}
          </span>
        </h2>
        <button id="new-deck-btn-sidebar" type="button" onclick="window.openCreateQuizModal()" class="trigger-create-quiz text-xs font-extrabold text-[var(--accent-primary)] hover:underline cursor-pointer">
          + ${t("createQuiz")}
        </button>
      </div>

      <!-- Search Input Field -->
      <div class="relative">
        <input id="quiz-search-input" type="text" value="${escapeHtml(ui.searchQuery)}" placeholder="${t("searchPlaceholder") || "Search study sets"}" class="w-full h-11 pl-10 pr-3 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl text-xs font-bold text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] shadow-xs transition-all" />
        <svg class="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
      </div>

      <!-- Sidebar Content Display -->
      ${decks.length === 0 && !query ? `
        <!-- Empty Library Box -->
        <div class="p-6 text-center bg-[var(--bg-card)] rounded-2xl border border-[var(--border-main)] space-y-3">
          <div class="w-12 h-12 rounded-xl bg-[var(--bg-subtle)] text-[var(--text-muted)] flex items-center justify-center mx-auto text-xl">
            📖
          </div>
          <div>
            <h3 class="font-bold text-sm text-[var(--text-main)]">${t("noStudySetsYet")}</h3>
            <p class="text-xs text-[var(--text-muted)] mt-1 mb-3">${t("savedQuizzesAppearHere")}</p>
            <button id="empty-new-deck-btn" type="button" onclick="window.openCreateQuizModal()" class="trigger-create-quiz px-3 py-1.5 rounded-xl bg-[var(--accent-primary)] text-white text-xs font-extrabold hover:opacity-90 transition-all cursor-pointer inline-flex items-center gap-1">
              + ${t("createQuiz")}
            </button>
          </div>
        </div>
      ` : query && filteredDecks.length === 0 ? `
        <!-- No Matching Search Results Box -->
        <div class="p-6 text-center bg-[var(--bg-card)] rounded-2xl border border-[var(--border-main)] space-y-2">
          <div class="text-amber-400 text-xl font-bold">🔍</div>
          <h3 class="font-bold text-sm text-[var(--text-main)]">${t("noMatchingResults")}</h3>
          <p class="text-xs text-[var(--text-muted)] font-medium">"${escapeHtml(ui.searchQuery)}"</p>
          <button id="clear-search-btn" class="mt-2 text-xs font-bold text-[var(--accent-primary)] hover:underline cursor-pointer">${t("clearSearch")}</button>
        </div>
      ` : `
        <!-- Populated Decks List -->
        <nav class="flex md:flex-col gap-2 overflow-x-auto md:overflow-visible pb-2 md:pb-0 scrollbar-thin">
          ${rows}
        </nav>
      `}

      <!-- Sidebar Upload Action Button -->
      <div class="pt-2 border-t border-[var(--border-main)]">
        <label class="w-full h-11 px-3 bg-[var(--accent-primary)] hover:opacity-90 text-white font-extrabold text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 shadow-xs ${ui.isProcessingPdf ? 'opacity-50 pointer-events-none' : ''}">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4"/></svg>
          <span>${ui.isProcessingPdf ? t("reading") : t("uploadDocumentBtn")}</span>
          <input type="file" id="pdf-upload" accept=".pdf,application/pdf,.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.txt,.json,.csv" multiple class="hidden" />
        </label>
      </div>
    </aside>
  `;
}

function renderEmptyState(decks) {
  return `
    <div class="space-y-6">
      <!-- Top Card: Create your first study set -->
      <div class="bg-[var(--bg-card)] p-6 sm:p-8 rounded-2xl border border-[var(--border-main)] space-y-6">
        <div>
          <h2 class="text-xl sm:text-2xl font-black text-[var(--text-main)]">
            ${t("createFirstSetTitle")}
          </h2>
          <p class="text-xs sm:text-sm text-[var(--text-muted)] mt-1 font-medium">
            ${t("createFirstSetSubtitle")}
          </p>
        </div>

        <!-- 2 Column Options: Upload vs Build -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          
          <!-- Option 1: Upload document (Dashed Drop Zone) -->
          <div id="drop-zone-area" class="p-6 sm:p-8 rounded-2xl border-2 border-dashed border-[var(--border-main)] bg-[var(--bg-subtle)] hover:border-[var(--accent-primary)] transition-all text-center flex flex-col items-center justify-center cursor-pointer group relative">
            <svg class="w-12 h-12 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] transition-colors mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
            </svg>
            
            <h3 class="text-base sm:text-lg font-bold text-[var(--text-main)] mb-1">${t("dropDocumentHere")}</h3>
            <p class="text-xs text-[var(--text-muted)] mb-5 font-medium">${t("orChooseFile")}</p>
            
            <button type="button" class="trigger-bulk-upload h-11 px-6 bg-[var(--accent-primary)] hover:opacity-90 text-white font-extrabold text-xs sm:text-sm rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-95">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4"/></svg>
              <span>${t("uploadDocumentBtn")}</span>
            </button>

            <span class="text-[11px] text-[var(--text-muted)] mt-5 font-medium block">
              ${t("supportedFormatsHelp")}
            </span>
          </div>

          <!-- Option 2: Build it your way -->
          <div class="p-6 sm:p-8 rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] text-center flex flex-col items-center justify-center group">
            <div class="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mb-3">
              <svg class="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                <path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
              </svg>
            </div>
            
            <h3 class="text-base sm:text-lg font-bold text-[var(--text-main)] mb-1">${t("buildItYourWay")}</h3>
            <p class="text-xs text-[var(--text-muted)] mb-6 font-medium">${t("writeOwnQuestions")}</p>
            
            <button type="button" onclick="window.openCreateQuizModal()" class="trigger-create-quiz h-11 px-6 border-2 border-[var(--accent-primary)] text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/10 font-extrabold text-xs sm:text-sm rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95">
              <span>+ ${t("createQuiz")}</span>
            </button>
          </div>

        </div>
      </div>

      <!-- Bottom Panel: From notes to practice -->
      <div class="bg-[var(--bg-card)] p-6 sm:p-8 rounded-2xl border border-[var(--border-main)] space-y-6">
        <h3 class="text-base sm:text-lg font-extrabold text-[var(--text-main)]">
          ${t("fromNotesToPractice")}
        </h3>

        <div class="grid grid-cols-1 md:grid-cols-5 gap-4 items-center">
          <!-- Step 1 -->
          <div class="md:col-span-1 flex items-start gap-3.5">
            <div class="w-8 h-8 rounded-full bg-[var(--accent-primary)] text-white font-black text-sm flex items-center justify-center shrink-0 shadow-md">1</div>
            <div>
              <h4 class="font-bold text-[var(--text-main)] text-sm">${t("uploadYourNotes")}</h4>
              <p class="text-xs text-[var(--text-muted)] mt-0.5">${t("uploadNotesDesc")}</p>
            </div>
          </div>

          <!-- Arrow Divider 1 -->
          <div class="hidden md:flex justify-center text-[var(--text-muted)] font-bold text-xl">›</div>

          <!-- Step 2 -->
          <div class="md:col-span-1 flex items-start gap-3.5">
            <div class="w-8 h-8 rounded-full bg-[var(--accent-primary)] text-white font-black text-sm flex items-center justify-center shrink-0 shadow-md">2</div>
            <div>
              <h4 class="font-bold text-[var(--text-main)] text-sm">${t("reviewYourQuestions")}</h4>
              <p class="text-xs text-[var(--text-muted)] mt-0.5">${t("reviewQuestionsDesc")}</p>
            </div>
          </div>

          <!-- Arrow Divider 2 -->
          <div class="hidden md:flex justify-center text-[var(--text-muted)] font-bold text-xl">›</div>

          <!-- Step 3 -->
          <div class="md:col-span-1 flex items-start gap-3.5">
            <div class="w-8 h-8 rounded-full bg-[var(--accent-primary)] text-white font-black text-sm flex items-center justify-center shrink-0 shadow-md">3</div>
            <div>
              <h4 class="font-bold text-[var(--text-main)] text-sm">${t("startYourQuiz")}</h4>
              <p class="text-xs text-[var(--text-muted)] mt-0.5">${t("startQuizDesc")}</p>
            </div>
          </div>
        </div>

        <!-- Footer Note -->
        <div class="pt-4 border-t border-[#1E2D4A] flex items-center gap-2 text-xs text-slate-400 font-medium">
          <svg class="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
          <span>${t("reviewBeforeStudying")}</span>
        </div>
      </div>
    </div>
  `;
}

function renderStudy(deck) {
  const total = deck.cards.length;
  const card = currentCard(deck);
  const queueTotal = ui.queue.length;

  if (total === 0) {
    return `
      <div class="w-full bg-[var(--bg-card)] p-8 sm:p-12 rounded-2xl border border-[var(--border-main)] text-center shadow-xs">
        <h2 class="text-xl font-extrabold text-[var(--text-main)] mb-2">${escapeHtml(deck.name)} (${t("emptySetTitle")})</h2>
        <p class="text-xs text-[var(--text-muted)] font-medium mb-6">${t("emptySetSubtitle")}</p>
        <button id="goto-manage" class="h-11 px-6 bg-[var(--accent-primary)] hover:opacity-90 text-white font-extrabold text-xs rounded-xl transition-all shadow-md cursor-pointer">
          ${t("addTermsBtn")}
        </button>
      </div>
    `;
  }

  return `
    <div class="flex flex-col w-full space-y-6">
      
      <!-- Workspace Toolbar & Mode Bar -->
      <div class="bg-[var(--bg-card)] p-5 rounded-2xl border border-[var(--border-main)] flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-xs">
        <div class="min-w-0 flex-1">
          <h1 class="text-xl sm:text-2xl font-extrabold text-[var(--text-main)] truncate" title="${escapeHtml(deck.name)}">
            ${escapeHtml(deck.name)}
          </h1>
          <div class="flex items-center gap-3 mt-1 text-xs text-[var(--text-muted)] font-bold">
            <span class="flex items-center gap-1">
              <svg class="w-3.5 h-3.5 text-[var(--text-muted)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/></svg>
              ${getDeckTypeLabel(deck)}
            </span>
            <span>•</span>
            <span class="text-green-500">✓ ${deck.cards.filter(c => c.known).length} ${t("masteredCount")}</span>
          </div>
        </div>

        <div class="flex items-center gap-2 flex-wrap w-full md:w-auto">
          <!-- Toolbar Upload Button -->
          <button type="button" class="trigger-bulk-upload h-10 px-3.5 bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/20 font-extrabold text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4"/></svg>
            <span>${t("upload")}</span>
          </button>

          <button id="goto-manage" class="h-10 px-3.5 bg-[var(--bg-subtle)] text-[var(--text-main)] hover:opacity-80 font-bold text-xs rounded-xl transition-all border border-[var(--border-main)] flex items-center gap-1.5 cursor-pointer">
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
            <span>${t("edit")}</span>
          </button>

          <button data-delete-deck="${deck.id}" class="w-10 h-10 text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all border border-[var(--border-main)] flex items-center justify-center cursor-pointer" title="${t("deleteQuizSet")}" aria-label="${t("deleteQuizSet")}">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
          </button>

          <!-- Non-Interactive Quiz Type Badge -->
          <div class="h-10 bg-[var(--bg-subtle)] text-[var(--text-main)] font-extrabold text-xs px-3.5 rounded-xl border border-[var(--border-main)] flex items-center gap-2 shadow-xs select-none">
            ${getModeIconSvg(deck.studyModeType || 'flashcard')}
            <span>${getModeOptionLabel(deck.studyModeType || 'flashcard')}</span>
          </div>
        </div>
      </div>

      <!-- Quiz Customization Settings (Timer & Scoring Mode) -->
      ${(() => {
      const activeTimerCfg = deck.timerConfig || { enabled: ui.hasTimer, hours: 0, minutes: 0, seconds: ui.timerSeconds || 30, totalSeconds: ui.timerSeconds || 30 };
      const timerLabelParts = [];
      if (activeTimerCfg.hours > 0) timerLabelParts.push(`${activeTimerCfg.hours}h`);
      if (activeTimerCfg.minutes > 0) timerLabelParts.push(`${activeTimerCfg.minutes}m`);
      timerLabelParts.push(`${activeTimerCfg.seconds || 30}s`);
      const timerLabelText = timerLabelParts.join(" ");

      return `
          <div class="bg-[var(--bg-subtle)] p-4 rounded-2xl border border-[var(--border-main)] flex flex-wrap items-center justify-between gap-3 text-xs font-bold text-[var(--text-main)]">
            <div class="flex items-center gap-3 flex-wrap">
              <label class="flex items-center gap-2 cursor-pointer select-none">
                <input type="checkbox" id="timer-toggle-chk" ${ui.hasTimer ? 'checked' : ''} class="w-4 h-4 rounded text-[var(--accent-primary)] focus:ring-[var(--accent-primary)] cursor-pointer" />
                <span class="flex items-center gap-1">
                  <svg class="w-4 h-4 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                  ${t("timerToggle")}
                </span>
              </label>
              
              <button type="button" id="customize-study-timer-btn" class="px-3 py-1.5 rounded-xl bg-[var(--accent-primary)] text-white font-extrabold text-xs transition-all cursor-pointer flex items-center gap-1.5 shadow-xs hover:opacity-90 ${ui.hasTimer ? '' : 'opacity-40 pointer-events-none'}">
                <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                <span>${timerLabelText}</span>
              </button>
            </div>

            <div class="flex items-center gap-2">
              <button id="toggle-scored-btn" class="px-3 py-1.5 rounded-xl border text-xs font-extrabold transition-all cursor-pointer flex items-center gap-1.5 ${ui.isScored ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30' : 'bg-[var(--bg-card)] text-[var(--text-muted)] border-[var(--border-main)]'}">
                <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"/></svg>
                <span>${ui.isScored ? t("scoredMode") : t("freePractice")}</span>
              </button>
              ${ui.studyModeType !== 'flashcard' ? `
                <button id="start-interactive-quiz-btn" class="bg-[var(--accent-primary)] text-white font-black text-xs px-4 py-2 rounded-xl shadow-md hover:opacity-95 active:scale-95 transition-all cursor-pointer flex items-center gap-1.5">
                  <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"/><path stroke-linecap="round" stroke-linejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                  <span>${t("startQuiz")}</span>
                </button>
              ` : ''}
            </div>
          </div>
        `;
    })()}

      <!-- Flashcards Viewer (Default Mode) -->
      ${ui.studyModeType === 'flashcard' ? `
        <div class="card-scene w-full aspect-[4/3] md:aspect-[2.2/1] lg:aspect-[2.5/1]">
          <div id="flip-card" class="card-flip w-full h-full ${ui.flipped ? "is-flipped" : ""} cursor-pointer shadow-glass rounded-2xl bg-[var(--bg-card)] border border-[var(--border-main)]">
            <!-- FRONT -->
            <div class="card-face p-8 md:p-12 flex flex-col justify-between">
              <div class="w-full flex justify-between items-center">
                <span class="text-xs font-bold text-[var(--text-muted)] uppercase tracking-widest leading-none">${t("termQuestion")}</span>
                ${card?.known ? `<span class="text-emerald-500 font-bold text-xs">✓ ${t("masteredCount")}</span>` : ''}
              </div>
              <div class="flex-1 flex items-center justify-center overflow-y-auto w-full group relative">
                <p class="text-3xl md:text-4xl text-[var(--text-main)] text-center font-medium leading-tight break-words px-4">${escapeHtml(card?.front || '')}</p>
              </div>
              <div class="w-full text-center mt-2">
                <span class="text-[11px] text-[var(--text-muted)] font-bold uppercase tracking-widest">${t("flipCard")}</span>
              </div>
            </div>
            <!-- BACK -->
            <div class="card-face card-face--back p-8 md:p-12 flex flex-col justify-between bg-[var(--bg-card)]">
              <div class="w-full flex justify-between items-center">
                <span class="text-xs font-bold text-[var(--text-muted)] uppercase tracking-widest leading-none">${t("definitionAnswer")}</span>
              </div>
              <div class="flex-1 flex items-center justify-center overflow-y-auto w-full">
                <p class="text-xl md:text-2xl lg:text-3xl text-[var(--text-main)] text-center font-normal leading-relaxed break-words px-4">${escapeHtml(card?.back || '')}</p>
              </div>
            </div>
          </div>
        </div>

        <div class="w-full bg-[var(--bg-card)] shadow-glass border border-[var(--border-main)] rounded-2xl p-4 flex items-center justify-between">
          <button id="prev-card" class="p-3 rounded-xl hover:bg-[var(--bg-subtle)] disabled:opacity-30 cursor-pointer font-bold text-xs text-[var(--text-main)]" ${ui.cursor === 0 ? "disabled" : ""}>${t("prevCard")}</button>
          <div class="font-extrabold text-sm text-[var(--text-main)]">${ui.cursor + 1} / ${queueTotal}</div>
          <button id="next-card" class="p-3 rounded-xl hover:bg-[var(--bg-subtle)] disabled:opacity-30 cursor-pointer font-bold text-xs text-[var(--text-main)]" ${ui.cursor >= queueTotal - 1 ? "disabled" : ""}>${t("nextCard")}</button>
        </div>
      ` : `
        <div class="p-10 bg-[var(--bg-card)] rounded-2xl shadow-glass text-center border border-[var(--border-main)]">
          <div class="text-5xl mb-4">
            ${ui.studyModeType === 'matching' ? '🧩' : ui.studyModeType === 'mcq' ? '📝' : ui.studyModeType === 'tf' ? '秤' : '✍️'}
          </div>
          <h3 class="text-xl font-black text-[var(--text-main)] mb-2 capitalize">${t(ui.studyModeType) || ui.studyModeType}</h3>
          <p class="text-xs text-[var(--text-muted)] font-medium mb-6">${t("startQuizInstruction")}</p>
          <button id="start-interactive-quiz-btn-center" class="bg-quizlet-blue text-white font-extrabold text-sm px-8 py-3.5 rounded-xl hover:bg-quizlet-hover active:scale-95 transition-all shadow-md">
            🚀 ${t("startQuiz")}
          </button>
        </div>
      `}
    </div>
  `;
}

// Render Interactive Quiz View (Multiple Choice, True/False, Identification, Matching)
function renderQuizView(deck) {
  const cards = deck.cards || [];
  const currentCardItem = cards[ui.quizCurrentIndex];

  // Initialize Matching mode shuffle state if needed
  if (ui.studyModeType === 'matching') {
    if (!ui.matchingPairsList || ui.matchingDeckId !== deck.id) {
      ui.matchingDeckId = deck.id;
      const terms = cards.map(c => ({ id: c.id, text: c.front, type: 'term' }));
      const defs = cards.map(c => ({ id: c.id, text: c.back, type: 'def' }));
      ui.matchingTermsList = [...terms].sort(() => 0.5 - Math.random());
      ui.matchingDefsList = [...defs].sort(() => 0.5 - Math.random());
      ui.matchingMatchedCardIds = ui.matchingMatchedCardIds || [];
    }
  }

  // Quiz Finished Condition
  const isMatchingFinished = ui.studyModeType === 'matching' && ui.matchingMatchedCardIds?.length >= cards.length;
  if (!currentCardItem && ui.studyModeType !== 'matching' || ui.quizCurrentIndex >= cards.length || isMatchingFinished) {
    setTimeout(() => {
      renderScoreSheetModal({
        quizState: {
          deck,
          cards,
          userAnswers: ui.quizAnswers,
          startTime: ui.quizStartTime,
          endTime: Date.now(),
        },
        onRetake: () => {
          startQuiz(deck);
        },
        onBackHome: () => {
          ui.mode = "study";
          render(store.getDecks());
        }
      });
    }, 100);

    return `
      <div class="max-w-md mx-auto bg-[var(--bg-card)] p-8 rounded-3xl shadow-2xl border border-[var(--border-main)] text-center space-y-5 my-10 animate-fade-in">
        <div class="w-16 h-16 rounded-2xl bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/20 text-[var(--accent-primary)] flex items-center justify-center mx-auto text-3xl font-black shadow-inner">
          <svg class="w-8 h-8 text-[var(--accent-primary)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>
        </div>
        <div>
          <h3 class="text-xl font-extrabold text-[var(--text-main)] mb-1">${t("quizResultTitle") || "Kinuha ang Resulta ng Quiz"}</h3>
          <p class="text-xs text-[var(--text-muted)] font-medium">${t("quizResultSubtitle") || "Kinakalkula ang iyong final score at talaan ng mga sagot..."}</p>
        </div>
        <button id="manual-scoresheet-btn" class="w-full py-3.5 px-4 bg-[var(--accent-primary)] hover:opacity-90 text-white font-extrabold text-xs rounded-xl shadow-md transition-all cursor-pointer">
          ${t("viewScoreboardBtn") || "Tignan ang Scoreboard Results"} →
        </button>
      </div>
    `;
  }

  // Live Score Calculator
  const correctAnswersCount = (ui.quizAnswers || []).filter(a => a.isCorrect).length;
  const totalAnsweredCount = (ui.quizAnswers || []).length;

  // MATCHING GAME MODE VIEW
  if (ui.studyModeType === 'matching') {
    const matchedCount = ui.matchingMatchedCardIds?.length || 0;
    return `
      <div class="max-w-4xl mx-auto bg-[var(--bg-card)] p-5 sm:p-8 rounded-3xl shadow-xl border border-[var(--border-main)] space-y-6">
        <div class="flex items-center justify-between pb-4 border-b border-[var(--border-main)]">
          <div>
            <span class="text-xs font-extrabold text-[var(--accent-primary)] uppercase tracking-wider">${t("matchingGameTitle") || "Pagtatapat-tapat (Matching Game)"}</span>
            <h3 class="text-lg font-bold text-[var(--text-main)]">${t("pairsCountLabel") || "Mga Pares:"} ${matchedCount} / ${cards.length}</h3>
          </div>
          <button id="quit-quiz-btn" class="text-xs font-bold text-[var(--text-muted)] hover:text-red-500 px-3.5 py-2 rounded-xl border border-[var(--border-main)] bg-[var(--bg-subtle)] transition-all cursor-pointer">
            ✕ ${t("quitQuiz") || "Lumabas"}
          </button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <!-- Terms Column -->
          <div class="space-y-3">
            <h4 class="text-xs font-black uppercase text-[var(--text-muted)] tracking-wider">${t("termsHeader") || "Mga Tanong / Term (Terms)"}</h4>
            ${ui.matchingTermsList.map(item => {
      const isMatched = ui.matchingMatchedCardIds.includes(item.id);
      const isSelected = ui.matchingSelectedTermId === item.id;
      return `
                <button data-match-type="term" data-card-id="${item.id}" ${isMatched ? 'disabled' : ''} class="w-full p-4 rounded-xl border text-left font-bold text-xs transition-all cursor-pointer ${isMatched ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500 opacity-60' :
          isSelected ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/20 ring-2 ring-[var(--accent-primary)] text-[var(--text-main)]' :
            'border-[var(--border-main)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-card)] text-[var(--text-main)]'
        }">
                  ${isMatched ? '✓ ' : ''}${escapeHtml(item.text)}
                </button>
              `;
    }).join('')}
          </div>

          <!-- Definitions Column -->
          <div class="space-y-3">
            <h4 class="text-xs font-black uppercase text-[var(--text-muted)] tracking-wider">${t("defsHeader") || "Mga Sagot / Kahulugan (Definitions)"}</h4>
            ${ui.matchingDefsList.map(item => {
      const isMatched = ui.matchingMatchedCardIds.includes(item.id);
      const isSelected = ui.matchingSelectedDefId === item.id;
      return `
                <button data-match-type="def" data-card-id="${item.id}" ${isMatched ? 'disabled' : ''} class="w-full p-4 rounded-xl border text-left font-bold text-xs transition-all cursor-pointer ${isMatched ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500 opacity-60' :
          isSelected ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/20 ring-2 ring-[var(--accent-primary)] text-[var(--text-main)]' :
            'border-[var(--border-main)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-card)] text-[var(--text-main)]'
        }">
                  ${isMatched ? '✓ ' : ''}${escapeHtml(item.text)}
                </button>
              `;
    }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  // TRUE / FALSE MODE PREPARATION
  let tfDisplayedDefinition = currentCardItem.back;
  let tfIsStatementTrue = (ui.quizCurrentIndex % 2 === 0);
  if (!tfIsStatementTrue && cards.length > 1) {
    const wrongDefs = cards.map(c => c.back).filter(b => b !== currentCardItem.back);
    if (wrongDefs.length > 0) {
      tfDisplayedDefinition = wrongDefs[ui.quizCurrentIndex % wrongDefs.length];
      tfIsStatementTrue = (tfDisplayedDefinition === currentCardItem.back);
    }
  }

  // MULTIPLE CHOICE OPTIONS PREPARATION
  let mcqOptions = [];
  if (currentCardItem.choices && Array.isArray(currentCardItem.choices) && currentCardItem.choices.filter(c => c && c.trim()).length >= 2) {
    mcqOptions = [...currentCardItem.choices.filter(c => c && c.trim())].sort(() => 0.5 - Math.random());
  } else {
    const allBacks = cards.map(c => c.back);
    const wrongBacks = allBacks.filter(b => b !== currentCardItem.back).sort(() => 0.5 - Math.random()).slice(0, 3);
    mcqOptions = [currentCardItem.back, ...wrongBacks].sort(() => 0.5 - Math.random());
  }

  return `
    <div class="max-w-2xl mx-auto bg-[var(--bg-card)] p-6 sm:p-8 rounded-3xl shadow-xl border border-[var(--border-main)] space-y-6">
      
      <!-- Live Quiz Timer Countdown HUD -->
      ${ui.hasTimer ? `
        <div id="quiz-timer-hud-container" class="flex items-center justify-between p-3.5 rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 border border-blue-500/40 text-white font-extrabold text-sm shadow-md">
          <div class="flex items-center gap-2">
            <svg class="w-4 h-4 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
            <span class="text-xs uppercase tracking-wider text-blue-300">${t("timeRemaining") || "Time Remaining"}:</span>
          </div>
          <div id="quiz-timer-hud-time" class="px-3.5 py-1 rounded-xl bg-slate-950 border border-blue-400/50 text-blue-300 font-black text-base tracking-widest font-mono shadow-inner">
            ${formatFormattedTime(ui.quizTimeLeft || 0)}
          </div>
        </div>
      ` : ''}

      <!-- Quiz Progress & Live Score Header -->
      <div class="flex items-center justify-between pb-4 border-b border-[var(--border-main)]">
        <div>
          <div class="flex items-center gap-3">
            <span class="text-xs font-extrabold text-[var(--accent-primary)] uppercase tracking-wider">${t("questionProgress") || "Tanong"} ${ui.quizCurrentIndex + 1} / ${cards.length}</span>
            <div class="px-2.5 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 font-extrabold text-xs flex items-center gap-1">
              <span>${t("liveScoreLabel") || "Score"}:</span>
              <span class="font-black">${correctAnswersCount}</span> / ${totalAnsweredCount}
            </div>
          </div>
          <h3 class="text-lg font-bold text-[var(--text-main)] capitalize">${ui.studyModeType === 'mcq' ? 'Multiple Choice' : ui.studyModeType === 'tf' ? 'True or False' : 'Identification'} Quiz</h3>
        </div>
        <button id="quit-quiz-btn" class="text-xs font-bold text-[var(--text-muted)] hover:text-red-500 px-3.5 py-1.5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-subtle)] transition-all cursor-pointer">
          ✕ ${t("quitQuiz") || "Lumabas"}
        </button>
      </div>

      <!-- Question Text -->
      <div class="p-6 bg-[var(--bg-subtle)] rounded-2xl border border-[var(--border-main)] text-center space-y-2">
        <p class="text-lg font-extrabold text-[var(--text-main)] leading-relaxed">
          ${escapeHtml(currentCardItem.front)}
        </p>
        ${ui.studyModeType === 'tf' ? `
          <div class="pt-2 border-t border-[var(--border-main)] text-sm font-semibold text-[var(--text-muted)]">
            ${t("statementLabel") || "Pahayag:"} <span class="font-extrabold text-[var(--text-main)]">"${escapeHtml(tfDisplayedDefinition)}"</span>
          </div>
        ` : ''}
      </div>

      <!-- Answer Inputs depending on Mode -->
      ${ui.studyModeType === 'mcq' ? `
        <div class="grid grid-cols-1 gap-3">
          ${mcqOptions.map((opt) => `
            <button data-quiz-choice="${escapeHtml(opt)}" class="w-full text-left p-4 rounded-2xl border border-[var(--border-main)] hover:border-[var(--accent-primary)] bg-[var(--bg-card)] font-bold text-sm text-[var(--text-main)] hover:bg-[var(--accent-primary)]/10 transition-all cursor-pointer">
              ${escapeHtml(opt)}
            </button>
          `).join('')}
        </div>
      ` : ui.studyModeType === 'tf' ? `
        <div class="grid grid-cols-2 gap-4">
          <button data-quiz-tf="TAMA" data-is-correct="${tfIsStatementTrue}" data-actual-def="${escapeHtml(currentCardItem.back)}" class="p-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 font-black text-emerald-500 text-lg text-center hover:scale-102 transition-all cursor-pointer">
            ${t("trueChoice") || "✓ TAMA (True)"}
          </button>
          <button data-quiz-tf="MALI" data-is-correct="${!tfIsStatementTrue}" data-actual-def="${escapeHtml(currentCardItem.back)}" class="p-6 rounded-2xl border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 font-black text-red-500 text-lg text-center hover:scale-102 transition-all cursor-pointer">
            ${t("falseChoice") || "✕ MALI (False)"}
          </button>
        </div>
      ` : `
        <!-- Identification Mode -->
        <form id="quiz-ident-form" class="space-y-4">
          <input required id="quiz-ident-input" type="text" class="w-full p-4 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] font-bold text-base text-[var(--text-main)] focus:ring-2 focus:ring-[var(--accent-primary)] outline-none" placeholder="${t("typeAnswerPlaceholder") || "I-type ang iyong sagot dito..."}" />
          <button type="submit" class="w-full py-3.5 bg-[var(--accent-primary)] hover:opacity-90 text-white font-extrabold text-sm rounded-xl shadow-md active:scale-95 transition-all cursor-pointer">
            ${t("submitAnswerBtn") || "I-submit ang Sagot"} →
          </button>
        </form>
      `}
    </div>
  `;
}

function renderManage(deck) {
  const rows = deck.cards
    .map((c) => {
      const isEditing = ui.editingCardId === c.id;
      if (isEditing) {
        return `
          <div class="bg-[var(--bg-card)] border-2 border-[var(--accent-primary)] rounded-2xl p-6 mb-4 flex flex-col gap-4 shadow-sm" data-card-row="${c.id}">
            <input data-edit-front value="${escapeHtml(c.front)}" class="w-full text-base font-semibold border-b-2 border-[var(--accent-primary)] bg-[var(--input-bg)] text-[var(--text-main)] outline-none py-1.5 px-2 rounded-t-lg" placeholder="${t("questionPlaceholder")}" />
            <input data-edit-back value="${escapeHtml(c.back)}" class="w-full text-base font-medium border-b-2 border-[var(--accent-primary)] bg-[var(--input-bg)] text-[var(--text-main)] outline-none py-1.5 px-2 rounded-t-lg" placeholder="${t("answerPlaceholder")}" />
            <div class="flex gap-2 justify-end">
              <button data-cancel-edit="${c.id}" class="px-4 py-2 text-xs font-bold bg-[var(--bg-subtle)] text-[var(--text-main)] rounded-xl border border-[var(--border-main)] hover:bg-[var(--bg-card)] cursor-pointer transition-all">${t("cancel") || "Cancel"}</button>
              <button data-save-edit="${c.id}" class="px-6 py-2 text-xs font-bold bg-[var(--accent-primary)] text-white rounded-xl shadow-md hover:opacity-90 cursor-pointer transition-all">${t("saveThemeBtn")?.replace('→', '').replace('✓', '').trim() || "Save"}</button>
            </div>
          </div>
        `;
      }
      return `
        <div class="bg-[var(--bg-card)] border border-[var(--border-main)] rounded-2xl p-5 mb-3 flex items-center justify-between gap-4 shadow-xs hover:border-[var(--accent-primary)]/50 transition-all" data-card-row="${c.id}">
          <div class="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div class="font-bold text-[var(--text-main)]">${escapeHtml(c.front)}</div>
            <div class="text-[var(--text-muted)]">${escapeHtml(c.back)}</div>
          </div>
          <div class="flex items-center gap-1">
            <button data-edit-card="${c.id}" class="p-2 text-[var(--text-muted)] hover:text-[var(--accent-primary)] hover:bg-[var(--bg-subtle)] rounded-xl transition-all cursor-pointer" title="${t("edit")}">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
            </button>
            <button data-delete-card="${c.id}" class="p-2 text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all cursor-pointer" title="${t("deleteQuizSet")}">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
            </button>
          </div>
        </div>
      `;
    })
    .join("");

  const currentType = deck.studyModeType || "flashcard";

  return `
    <div class="max-w-4xl mx-auto space-y-6">
      <div class="flex items-center justify-between flex-wrap gap-4 bg-[var(--bg-card)] p-6 rounded-2xl border border-[var(--border-main)] shadow-xs">
        <div class="space-y-2">
          <h1 class="text-2xl sm:text-3xl font-extrabold text-[var(--text-main)] truncate">${escapeHtml(deck.name)}</h1>
          <div class="flex items-center gap-2">
            <span class="text-xs font-bold text-[var(--text-muted)]">${t("quizTypeLabel") || "Quiz Type"}:</span>
            <select id="manage-deck-type-select" class="h-9 text-xs font-extrabold bg-[var(--bg-subtle)] text-[var(--text-main)] rounded-xl px-3 border border-[var(--border-main)] outline-none cursor-pointer focus:ring-2 focus:ring-[var(--accent-primary)]">
              <option value="flashcard" ${currentType === "flashcard" ? "selected" : ""}>${t("modeFlashcardOption")}</option>
              <option value="mcq" ${currentType === "mcq" ? "selected" : ""}>${t("modeMcqOption")}</option>
              <option value="tf" ${currentType === "tf" ? "selected" : ""}>${t("modeTfOption")}</option>
              <option value="matching" ${currentType === "matching" ? "selected" : ""}>${t("modeMatchingOption")}</option>
              <option value="identification" ${currentType === "identification" ? "selected" : ""}>${t("modeIdentOption")}</option>
            </select>
          </div>
        </div>
        <button id="goto-study" class="bg-[var(--accent-primary)] text-white font-extrabold text-xs px-6 py-2.5 rounded-xl shadow-md hover:opacity-90 active:scale-95 transition-all cursor-pointer">${t("doneBtn") || "Done"}</button>
      </div>

      <div>${rows}</div>

      <form id="add-card-form" class="bg-[var(--bg-card)] p-6 rounded-2xl border border-[var(--border-main)] space-y-4 shadow-xs">
        <h3 class="font-bold text-xs uppercase tracking-wider text-[var(--text-muted)]">${t("addWordHeading")}</h3>
        <input name="front" required class="w-full p-3.5 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] font-bold text-sm text-[var(--text-main)] focus:ring-2 focus:ring-[var(--accent-primary)] outline-none transition-all" placeholder="${t("questionPlaceholder")}" />
        <input name="back" required class="w-full p-3.5 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] font-medium text-sm text-[var(--text-main)] focus:ring-2 focus:ring-[var(--accent-primary)] outline-none transition-all" placeholder="${t("answerPlaceholder")}" />
        <button type="submit" class="w-full py-3.5 bg-[var(--accent-primary)] text-white font-extrabold text-xs rounded-xl uppercase tracking-wider shadow-md hover:opacity-90 active:scale-95 transition-all cursor-pointer">${t("addBtn")}</button>
      </form>
    </div>
  `;
}

// Authentication Portal View
function renderAuthPortal() {
  const isSignIn = ui.authMode === "signin";
  const isForgot = ui.authMode === "forgot";
  const isSignUp = ui.authMode === "signup";

  let title = "Log in to Quiz-Swela";
  let subtitle = "Welcome back! Please enter your details below.";
  let btnText = "Log In";
  let toggleText = "Don't have an account? <span class='text-quizlet-blue font-bold cursor-pointer hover:underline' id='toggle-auth'>Sign Up</span>";

  if (isSignUp) {
    title = "Create an Account";
    subtitle = "Start learning fast and for free!";
    btnText = "Create Account";
    toggleText = "Already have an account? <span class='text-quizlet-blue font-bold cursor-pointer hover:underline' id='toggle-auth'>Log In</span>";
  } else if (isForgot) {
    title = "Reset Password";
    subtitle = "Enter your Google account email to receive a code.";
    btnText = "Send Reset Code";
    toggleText = "Remembered your password? <span class='text-quizlet-blue font-bold cursor-pointer hover:underline' id='toggle-auth'>Log In</span>";
  }

  const savedAccounts = isSignIn ? getSavedAccounts() : [];

  return `
    <div class="min-h-screen bg-slate-950 flex flex-col justify-between items-center py-8 px-4 relative auth-page overflow-hidden">
      <!-- Classroom Background Backdrop -->
      <div class="absolute inset-0 bg-cover bg-center transition-all duration-700" style="background-image: url('${classroomBg}'); opacity: 0.45; filter: saturate(1.1) brightness(0.95);"></div>
      <div class="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-slate-950/80 pointer-events-none"></div>

      <div class="w-full"></div>

      <!-- Center Container: Header & Form Card -->
      <div class="relative z-10 w-full max-w-md mx-auto my-auto py-4">
        
        <!-- Top Logo & Header -->
        <div class="text-center mb-6">
          <div class="flex items-center justify-center mb-3">
            <img src="${quizswelaLogo}" alt="Quiz-Swela Logo" class="h-14 sm:h-16 w-auto object-contain drop-shadow-2xl hover:scale-105 transition-transform" />
          </div>
          <h2 class="text-2xl sm:text-3xl font-extrabold text-white tracking-tight drop-shadow-md">
            ${title}
          </h2>
          <p class="mt-1 text-sm text-slate-300 font-medium drop-shadow-sm">
            ${subtitle}
          </p>
        </div>

        <!-- Sleek Dark Glassmorphism Card -->
        <div class="bg-[#242c37]/90 backdrop-blur-md p-7 sm:p-8 shadow-2xl rounded-2xl border border-slate-700/60">
          
          <!-- Saved Accounts Section (Remove vs Delete) -->
          ${savedAccounts.length > 0 ? `
          <div class="mb-5 pb-5 border-b border-slate-700/60">
            <div class="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-3 flex justify-between items-center">
              <span>Saved Accounts on this Device</span>
              <button type="button" id="open-user-directory-btn" class="text-[10px] font-extrabold text-blue-400 hover:text-blue-300 underline cursor-pointer flex items-center gap-1">
                <span>👥</span> <span>View Directory</span>
              </button>
            </div>
            <div class="space-y-2 max-h-40 overflow-y-auto">
              ${savedAccounts.map((acc) => `
                <div class="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/80 border border-slate-700/60 hover:border-blue-500 transition-all">
                  <div class="flex items-center gap-3 min-w-0 flex-1 cursor-pointer" data-quick-signin="${escapeHtml(acc.email)}">
                    <div class="w-8 h-8 rounded-lg bg-blue-600 text-white font-extrabold flex items-center justify-center shrink-0 uppercase text-xs">
                      ${escapeHtml((acc.name || acc.email)[0])}
                    </div>
                    <div class="min-w-0">
                      <div class="font-extrabold text-xs text-slate-100 truncate">${escapeHtml(acc.name || acc.email.split('@')[0])}</div>
                      <div class="text-[11px] text-slate-400 truncate">${escapeHtml(acc.email)}</div>
                    </div>
                  </div>

                  <!-- Account Options (Remove vs Permanent Delete) -->
                  <div class="flex items-center gap-1.5 shrink-0 ml-2 relative z-20">
                    <button type="button" onclick="event.preventDefault(); event.stopPropagation(); window.handleRemoveAccount('${escapeHtml(acc.email)}')" class="px-2.5 py-1 text-xs font-bold text-slate-300 hover:text-white bg-slate-700/80 hover:bg-slate-600 rounded-lg transition-all shadow-sm cursor-pointer" title="Remove from device">
                      ✖ Remove
                    </button>
                    <button type="button" onclick="event.preventDefault(); event.stopPropagation(); window.handleDeleteAccount('${escapeHtml(acc.email)}')" class="px-2.5 py-1 text-xs font-bold text-red-300 hover:text-white bg-red-900/60 hover:bg-red-800 rounded-lg transition-all shadow-sm cursor-pointer" title="Permanent Delete">
                      🗑️ Delete
                    </button>
                  </div>
                </div>
              `).join("")}
            </div>
          </div>
          ` : ''}

          <form id="auth-form" class="space-y-4">
            ${isSignUp ? `
            <div>
              <label class="block text-[11px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">Full Name (Display Name)</label>
              <input required type="text" id="auth-name-input" class="w-full text-sm font-medium border-b border-slate-600 bg-transparent outline-none py-2 text-white focus:border-blue-500 transition-colors" placeholder="John Doe" />
            </div>
            ` : ''}

            <div>
              <label class="block text-[11px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">EMAIL ADDRESS</label>
              <input required type="email" id="auth-email-input" class="w-full text-sm font-medium border-b border-slate-600 bg-transparent outline-none py-2 text-white focus:border-blue-500 transition-colors" placeholder="you@example.com" />
            </div>

            ${!isForgot ? `
            <div>
              <div class="flex justify-between items-center mb-1">
                <label class="block text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">PASSWORD</label>
                ${isSignIn ? `<button type="button" id="forgot-password-link" class="text-xs font-bold text-blue-400 hover:underline">Forgot password?</button>` : ''}
              </div>
              <div class="relative flex items-center">
                <input required type="password" id="auth-password-input" class="w-full text-sm font-medium border-b border-slate-600 bg-transparent outline-none py-2 pr-10 text-white focus:border-blue-500 transition-colors" placeholder="••••••••" />
                
                <!-- Password Show/Hide Switch Toggle -->
                <button type="button" id="toggle-password-visibility" class="absolute right-0 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-blue-400 transition-colors focus:outline-none" title="Show / Hide Password">
                  <span id="pwd-toggle-icon" class="text-sm select-none">👁️</span>
                </button>
              </div>

              <!-- Password Rules for Sign Up -->
              ${isSignUp ? `
                <div class="mt-3 p-3 rounded-xl bg-slate-900/90 text-xs space-y-1 border border-slate-700/60">
                  <div class="font-extrabold text-slate-400 mb-1">Password Requirements:</div>
                  <div id="rule-length" class="flex items-center gap-1.5 text-slate-400 font-bold">
                    <span>❌</span> <span>At least 8 characters</span>
                  </div>
                  <div id="rule-capital" class="flex items-center gap-1.5 text-slate-400 font-bold">
                    <span>❌</span> <span>First character must be UPPERCASE (A-Z)</span>
                  </div>
                  <div id="rule-special" class="flex items-center gap-1.5 text-slate-400 font-bold">
                    <span>❌</span> <span>Must contain a special character (!@#$%^&*)</span>
                  </div>
                </div>
              ` : ''}
            </div>

            <!-- Remember Me Checkbox -->
            <div class="flex items-center justify-between pt-1">
              <label class="flex items-center gap-2 cursor-pointer select-none">
                <input type="checkbox" id="remember-me-chk" checked class="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer" />
                <span class="text-xs font-bold text-slate-300">Remember Me</span>
              </label>
            </div>
            ` : ''}

            <!-- Action Buttons (Log In & Google OAuth) -->
            <div class="pt-2 space-y-3">
              <button type="submit" id="auth-submit-btn" class="w-full flex justify-center py-3 px-4 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-md active:scale-95 cursor-pointer">
                ${btnText}
              </button>

              ${isSignIn ? `
              <!-- OR Divider -->
              <div class="relative my-3 flex items-center justify-center">
                <div class="absolute inset-0 flex items-center">
                  <div class="w-full border-t border-slate-700/60"></div>
                </div>
                <div class="relative px-3 bg-[#242c37] text-[11px] font-black text-slate-400 uppercase tracking-widest">
                  OR
                </div>
              </div>

              <!-- Official Google Sign In Button -->
              <button type="button" id="google-signin-btn" class="w-full flex items-center justify-between py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 font-semibold text-sm transition-all shadow-md active:scale-95 cursor-pointer group">
                <div class="flex items-center gap-3 min-w-0">
                  <div class="w-7 h-7 rounded-full bg-slate-200 border border-slate-300 flex items-center justify-center overflow-hidden shrink-0">
                    <svg class="w-4 h-4 text-slate-600" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
                    </svg>
                  </div>
                  <div class="text-left min-w-0 leading-tight">
                    <div class="text-xs font-bold text-slate-900 truncate">
                      Sign In with Google
                    </div>
                    <div class="text-[11px] text-slate-500 truncate">
                      accounts.google.com
                    </div>
                  </div>
                </div>

                <!-- Multi-color Official Google 'G' Logo -->
                <svg class="w-5 h-5 shrink-0 ml-2" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                </svg>
              </button>
              ` : ''}
            </div>
          </form>

          <div class="mt-5 text-center text-xs font-medium text-slate-400">
             ${toggleText}
          </div>
        </div>
      </div>

      <!-- Bottom Floating Motivational Quote & Developer Credit -->
      <div class="relative z-10 w-full text-center pb-4 pt-2 space-y-2">
        <p id="auth-quote-text" class="text-xs sm:text-sm font-semibold italic text-slate-200 tracking-wide leading-relaxed transition-opacity duration-500 opacity-100 max-w-xl mx-auto px-4 drop-shadow-md">
          "Ang bawat pag-asa ay nagkakaroon ng lakas kapag sinasamahan ng pagsisikapan."
        </p>

        <div class="text-[11px] font-bold text-slate-400 tracking-wider">
          Developed by Glenn Dev - 2026
        </div>
      </div>
    </div>
  `;
}

function attachAuthHandlers() {
  // Tagalog Motivational Quotes Rotating Mechanism
  const quotes = [
    "Ang bawat pag-asa ay nagkakaroon ng lakas kapag sinasamahan ng pagsisikapan.",
    "Ang bawat araw ay bagong pagkakataon upang matuto at magtagumpay.",
    "Hindi man mabilis ang pag-unlad, ang mahalaga ay hindi ka humihinto.",
    "Ang edukasyon ang pinakamalakas na sandata upang mabago ang mundo.",
    "Mangarap nang mataas, magsumikap nang buong puso, at magtiwala sa sarili.",
    "Ang tunay na tagumpay ay nanggagaling sa tiyaga at tuloy-tuloy na pag-aaral.",
    "Bawat maliit na hakbang ngayon ay patungo sa malaking tagumpay bukas."
  ];

  let quoteIdx = 0;
  const quoteElem = document.getElementById("auth-quote-text");
  if (quoteElem) {
    if (window._authQuoteTimer) clearInterval(window._authQuoteTimer);
    window._authQuoteTimer = setInterval(() => {
      quoteElem.style.opacity = "0";
      setTimeout(() => {
        quoteIdx = (quoteIdx + 1) % quotes.length;
        quoteElem.textContent = `"${quotes[quoteIdx]}"`;
        quoteElem.style.opacity = "1";
      }, 500);
    }, 4500);
  }

  // Quick sign-in buttons
  document.querySelectorAll("[data-quick-signin]").forEach((el) => {
    el.addEventListener("click", () => {
      const email = el.getAttribute("data-quick-signin");
      saveAccount(email);
      localStorage.setItem("flashdeck_auth", "true");
      localStorage.setItem("flashdeck_email", email);
      ui.email = email;
      ui.isAuthenticated = true;
      updateStreakCount();
      render(store.getDecks());
      showDailyTriviaModal();
    });
  });

  // Remove account handler (removes only credentials from device, data stays intact)
  document.querySelectorAll("[data-remove-account]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const email = btn.getAttribute("data-remove-account");
      if (confirm(`✖ REMOVE CREDENTIALS ONLY:\n\nAre you sure you want to remove the login credentials for "${email}" from this device?\n\nAll your quizzes, files, and study data will remain 100% intact!`)) {
        removeSavedAccount(email);
        render(store.getDecks());
      }
    });
  });

  // Delete account handler (permanently purges account credentials AND all quizzes/files)
  document.querySelectorAll("[data-delete-account]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const email = btn.getAttribute("data-delete-account");
      if (confirm(`⚠️ PERMANENT ACCOUNT DELETION WARNING:\n\nAre you sure you want to permanently delete the account of "${email}"?\n\nThis will PERMANENTLY ERASE the account and ALL quizzes/files you created!`)) {
        permanentlyDeleteAccount(email);
        render(store.getDecks());
      }
    });
  });

  // Initialize Google Identity Services (GIS) One Tap without rendering extra DOM pill button
  initGoogleIdentityServices({
    containerId: null,
    onAuthSuccess: (googleUser) => {
      handleGoogleLoginSuccess(googleUser);
    },
    onError: (err) => {
      console.warn("GIS Status:", err);
    }
  });

  // Google Sign In Handler (Initiates authentic Google OAuth via Supabase or Google GIS)
  document.getElementById("google-signin-btn")?.addEventListener("click", () => {
    triggerGoogleSignIn({
      onAuthSuccess: (googleUser) => {
        handleGoogleLoginSuccess(googleUser);
      },
      onError: (err) => {
        showGoogleAuthConfigErrorModal(err);
      }
    });
  });

  // Toggle Sign in / Sign up
  document.getElementById("toggle-auth")?.addEventListener("click", () => {
    ui.authMode = ui.authMode === "signin" ? "signup" : "signin";
    render(store.getDecks());
  });

  // Forgot password link
  document.getElementById("forgot-password-link")?.addEventListener("click", () => {
    ui.authMode = "forgot";
    render(store.getDecks());
  });

  // Password Show / Hide Switch Toggle Handler
  const pwdInput = document.getElementById("auth-password-input");
  const togglePwdBtn = document.getElementById("toggle-password-visibility");
  if (togglePwdBtn && pwdInput) {
    togglePwdBtn.addEventListener("click", () => {
      const isPwd = pwdInput.type === "password";
      pwdInput.type = isPwd ? "text" : "password";
      const icon = document.getElementById("pwd-toggle-icon");
      if (icon) icon.textContent = isPwd ? "🙈" : "👁️";
    });
  }

  // Live password validation for Sign Up
  if (pwdInput && ui.authMode === "signup") {
    pwdInput.addEventListener("input", () => {
      const val = pwdInput.value;
      const hasMin8 = val.length >= 8;
      const isFirstCap = /^[A-Z]/.test(val);
      const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(val);

      const rLength = document.getElementById("rule-length");
      const rCapital = document.getElementById("rule-capital");
      const rSpecial = document.getElementById("rule-special");

      if (rLength) {
        rLength.className = hasMin8 ? "flex items-center gap-1.5 text-emerald-600 font-bold" : "flex items-center gap-1.5 text-slate-400 font-bold";
        rLength.innerHTML = `${hasMin8 ? '✅' : '❌'} <span>At least 8 characters long</span>`;
      }
      if (rCapital) {
        rCapital.className = isFirstCap ? "flex items-center gap-1.5 text-emerald-600 font-bold" : "flex items-center gap-1.5 text-slate-400 font-bold";
        rCapital.innerHTML = `${isFirstCap ? '✅' : '❌'} <span>First character is CAPITAL / Uppercase (A-Z)</span>`;
      }
      if (rSpecial) {
        rSpecial.className = hasSpecial ? "flex items-center gap-1.5 text-emerald-600 font-bold" : "flex items-center gap-1.5 text-slate-400 font-bold";
        rSpecial.innerHTML = `${hasSpecial ? '✅' : '❌'} <span>Includes a special character (!@#$%^&*)</span>`;
      }
    });
  }

  // Auth Form Submit Handler (Creates Account or Logs In User)
  document.getElementById("auth-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const emailInput = document.getElementById("auth-email-input");
    const nameInput = document.getElementById("auth-name-input");
    const pwdInput = document.getElementById("auth-password-input");
    const rememberMeChk = document.getElementById("remember-me-chk");

    const email = emailInput ? emailInput.value.trim() : '';
    const name = nameInput ? nameInput.value.trim() : '';
    const password = pwdInput ? pwdInput.value : '';
    const rememberMe = rememberMeChk ? rememberMeChk.checked : true;

    if (!email) return;

    // Enforce Password Rules on Sign Up
    if (ui.authMode === "signup") {
      const hasMin8 = password.length >= 8;
      const isFirstCap = /^[A-Z]/.test(password);
      const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(password);

      if (!hasMin8 || !isFirstCap || !hasSpecial) {
        alert("Password does not meet requirements:\n\n1. First character must be Capital/Uppercase (A-Z)\n2. At least 8 characters long\n3. Must contain a special character (!@#$%^&*)");
        return;
      }
    }

    registerUser(email);
    saveAccount(email, name);

    // Persist session in localStorage if Remember Me is checked, else sessionStorage
    const storageTarget = rememberMe ? localStorage : sessionStorage;
    storageTarget.setItem("flashdeck_auth", "true");
    storageTarget.setItem("flashdeck_email", email);
    storageTarget.setItem("flashdeck_name", name || email.split('@')[0]);

    localStorage.setItem("flashdeck_auth", "true");
    localStorage.setItem("flashdeck_email", email);
    localStorage.setItem("flashdeck_name", name || email.split('@')[0]);

    ui.email = email;
    ui.name = name || email.split('@')[0];

    ui.isAuthenticated = true;
    updateStreakCount();
    render(store.getDecks());
    showToastNotification(ui.authMode === "signup" ? `✅ Account created! Welcome, ${ui.name}` : `✅ Welcome back, ${ui.name}`);
    showDailyTriviaModal();
  });

  // Open User Directory Modal Handler
  document.getElementById("open-user-directory-btn")?.addEventListener("click", () => {
    showUserDirectoryModal();
  });
}

function attachHandlers(decks, deck) {
  // Philippine Daily Trivia Header Button
  document.getElementById("header-trivia-btn")?.addEventListener("click", () => {
    showDailyTriviaModal({ forceShow: true });
  });

  // Language Selector
  document.getElementById("lang-select")?.addEventListener("change", (e) => {
    setLang(e.target.value);
    render(store.getDecks());
  });

  // Profile Avatar Button
  document.getElementById("profile-btn")?.addEventListener("click", () => {
    showProfileModal({
      currentName: getDisplayName(),
      currentEmail: ui.email,
      onSave: ({ name, avatar }) => {
        ui.name = name;
        localStorage.setItem("flashdeck_name", name);
        render(store.getDecks());
      }
    });
  });

  // Theme Customizer Visual Modal Picker Button
  document.getElementById("theme-menu-btn")?.addEventListener("click", () => {
    showThemeModal({
      currentTheme: ui.currentTheme,
      onSelectTheme: (newTheme) => {
        applyTheme(newTheme, true);
        render(store.getDecks());
      }
    });
  });

  // Quiz Search Bar Input
  document.getElementById("quiz-search-input")?.addEventListener("input", (e) => {
    ui.searchQuery = e.target.value;
    renderSidebar(decks, deck);
  });

  // Logout Handler
  document.getElementById("logout-btn")?.addEventListener("click", async () => {
    try { await supabase.auth.signOut(); } catch { }
    if (window.google?.accounts?.id) {
      try { window.google.accounts.id.disableAutoSelect(); } catch { }
    }
    localStorage.removeItem("flashdeck_auth");
    localStorage.removeItem("flashdeck_email");
    localStorage.removeItem("flashdeck_name");
    sessionStorage.removeItem("flashdeck_auth");
    sessionStorage.removeItem("flashdeck_email");
    sessionStorage.removeItem("flashdeck_name");

    ui.isAuthenticated = false;
    ui.email = null;
    ui.name = null;
    render(store.getDecks());
  });



  // Study Timer Controls Handlers
  document.getElementById("timer-toggle-chk")?.addEventListener("change", (e) => {
    ui.hasTimer = e.target.checked;
    if (deck) {
      const existingCfg = deck.timerConfig || { hours: 0, minutes: 0, seconds: ui.timerSeconds || 30, totalSeconds: ui.timerSeconds || 30 };
      store.updateDeckTimer(deck.id, { ...existingCfg, enabled: ui.hasTimer });
    }
    render(store.getDecks());
  });

  document.getElementById("customize-study-timer-btn")?.addEventListener("click", () => {
    const curCfg = deck?.timerConfig || { hours: 0, minutes: 0, seconds: ui.timerSeconds || 30, totalSeconds: ui.timerSeconds || 30 };
    showTimerPickerModal({
      initialHours: curCfg.hours,
      initialMinutes: curCfg.minutes,
      initialSeconds: curCfg.seconds,
      onConfirm: (cfg) => {
        ui.hasTimer = true;
        ui.timerSeconds = cfg.totalSeconds;
        if (deck) {
          store.updateDeckTimer(deck.id, cfg);
        }
        render(store.getDecks());
      }
    });
  });

  document.getElementById("toggle-scored-btn")?.addEventListener("click", () => {
    ui.isScored = !ui.isScored;
    render(store.getDecks());
  });

  // Start Interactive Quiz Button
  document.getElementById("start-interactive-quiz-btn")?.addEventListener("click", () => startQuiz(deck));
  document.getElementById("start-interactive-quiz-btn-center")?.addEventListener("click", () => startQuiz(deck));

  // Manual Scoreboard View Trigger
  document.getElementById("manual-scoresheet-btn")?.addEventListener("click", () => {
    renderScoreSheetModal({
      quizState: {
        deck,
        cards: deck.cards || [],
        userAnswers: ui.quizAnswers,
        startTime: ui.quizStartTime,
        endTime: Date.now(),
      },
      onRetake: () => startQuiz(deck),
      onBackHome: () => {
        ui.mode = "study";
        render(store.getDecks());
      }
    });
  });

  // MCQ Option Handlers
  document.querySelectorAll("[data-quiz-choice]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const choice = btn.getAttribute("data-quiz-choice");
      submitQuizAnswer(deck, choice);
    });
  });

  // True / False Option Handlers
  document.querySelectorAll("[data-quiz-tf]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const choice = btn.getAttribute("data-quiz-tf");
      const isCorrect = btn.getAttribute("data-is-correct") === "true";
      const currentCard = deck.cards[ui.quizCurrentIndex];
      const actualDef = btn.getAttribute("data-actual-def") || currentCard?.back;

      submitQuizAnswer(
        deck,
        choice,
        isCorrect,
        currentCard?.front,
        choice === "TAMA" ? "TAMA (True)" : "MALI (False)",
        isCorrect ? (choice === "TAMA" ? "TAMA (True)" : "MALI (False)") : (choice === "TAMA" ? "MALI (False)" : "TAMA (True)")
      );
    });
  });

  // Matching Game Tile Selection Handlers
  document.querySelectorAll("[data-match-type]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const matchType = btn.getAttribute("data-match-type");
      const cardId = btn.getAttribute("data-card-id");
      if (!cardId) return;

      if (matchType === "term") {
        ui.matchingSelectedTermId = (ui.matchingSelectedTermId === cardId) ? null : cardId;
      } else if (matchType === "def") {
        ui.matchingSelectedDefId = (ui.matchingSelectedDefId === cardId) ? null : cardId;
      }

      // Check if both a Term and a Definition are selected
      if (ui.matchingSelectedTermId && ui.matchingSelectedDefId) {
        const termCard = deck.cards.find(c => c.id === ui.matchingSelectedTermId);
        const defCard = deck.cards.find(c => c.id === ui.matchingSelectedDefId);

        if (ui.matchingSelectedTermId === ui.matchingSelectedDefId) {
          // Success Match!
          if (!ui.matchingMatchedCardIds.includes(cardId)) {
            ui.matchingMatchedCardIds.push(cardId);
          }
          ui.quizAnswers.push({
            question: termCard?.front || "Matching Item",
            answer: defCard?.back || "",
            correctAnswer: termCard?.back || "",
            isCorrect: true,
          });
          showToastNotification("✓ Tamang Pares!");
        } else {
          // Wrong Match!
          ui.quizAnswers.push({
            question: termCard?.front || "Matching Item",
            answer: defCard?.back || "",
            correctAnswer: termCard?.back || "",
            isCorrect: false,
          });
          showToastNotification("✕ Maling Pares! Subukang muli.");
        }

        ui.matchingSelectedTermId = null;
        ui.matchingSelectedDefId = null;
      }

      render(store.getDecks());
    });
  });

  document.getElementById("quiz-ident-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const ans = document.getElementById("quiz-ident-input")?.value.trim();
    submitQuizAnswer(deck, ans);
  });

  document.getElementById("quit-quiz-btn")?.addEventListener("click", () => {
    if (ui.quizTimerInterval) {
      clearInterval(ui.quizTimerInterval);
      ui.quizTimerInterval = null;
    }
    ui.mode = "study";
    render(store.getDecks());
  });

  // Mobile Library Drawer Toggle & Close
  const closeMobileDrawer = () => {
    ui.mobileSidebarOpen = false;
    document.body.classList.remove("overflow-hidden");
    render(store.getDecks());
  };

  document.getElementById("toggle-mobile-menu")?.addEventListener("click", () => {
    ui.mobileSidebarOpen = !ui.mobileSidebarOpen;
    render(store.getDecks());
  });

  document.getElementById("close-mobile-menu-btn")?.addEventListener("click", closeMobileDrawer);
  document.getElementById("mobile-drawer-backdrop")?.addEventListener("click", closeMobileDrawer);

  if (!window._escListenerAttached) {
    window._escListenerAttached = true;
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && ui.mobileSidebarOpen) {
        closeMobileDrawer();
      }
    });
  }

  // Mobile Drawer Specific Event Controls
  document.getElementById("mobile-trivia-btn")?.addEventListener("click", () => {
    closeMobileDrawer();
    showDailyTriviaModal({ forceShow: true });
  });

  document.getElementById("mobile-lang-select")?.addEventListener("change", (e) => {
    setLang(e.target.value);
    render(store.getDecks());
  });

  document.getElementById("mobile-theme-btn")?.addEventListener("click", () => {
    closeMobileDrawer();
    showThemeModal({
      currentTheme: ui.currentTheme,
      onSelectTheme: (newTheme) => {
        applyTheme(newTheme, true);
        render(store.getDecks());
      }
    });
  });

  document.getElementById("mobile-profile-btn")?.addEventListener("click", () => {
    closeMobileDrawer();
    showProfileModal({
      currentName: getDisplayName(),
      currentEmail: ui.email,
      onSave: ({ name }) => {
        ui.name = name;
        localStorage.setItem("flashdeck_name", name);
        render(store.getDecks());
      }
    });
  });

  document.getElementById("mobile-logout-btn")?.addEventListener("click", async () => {
    closeMobileDrawer();
    document.getElementById("logout-btn")?.click();
  });

  document.getElementById("mobile-new-deck-btn")?.addEventListener("click", () => {
    closeMobileDrawer();
    openCreateQuizModal();
  });

  document.getElementById("mobile-pdf-upload")?.addEventListener("change", (e) => {
    closeMobileDrawer();
    handlePdfUpload(e);
  });

  document.getElementById("mobile-quiz-search-input")?.addEventListener("input", (e) => {
    ui.searchQuery = e.target.value;
    render(store.getDecks());
  });

  // Drag and Drop File Upload Support on #drop-zone-area
  const dropZone = document.getElementById("drop-zone-area");
  if (dropZone) {
    ['dragenter', 'dragover'].forEach((eventName) => {
      dropZone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.add('border-[#3874FF]', 'bg-[#1c2a44]');
      }, false);
    });
    ['dragleave', 'drop'].forEach((eventName) => {
      dropZone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.remove('border-[#3874FF]', 'bg-[#1c2a44]');
      }, false);
    });
    dropZone.addEventListener('drop', (e) => {
      const files = e.dataTransfer?.files;
      if (files && files.length > 0) {
        handlePdfUpload({ target: { files } });
      }
    });
  }

  document.getElementById("pdf-upload")?.addEventListener("change", handlePdfUpload);
  document.querySelectorAll(".trigger-bulk-upload").forEach((btn) => {
    btn.addEventListener("click", () => {
      triggerFileUpload();
    });
  });

  // Connect all Create Quiz entry points
  const triggerCreateQuiz = () => openCreateQuizModal();
  document.getElementById("new-deck-btn-sidebar")?.addEventListener("click", triggerCreateQuiz);
  document.getElementById("empty-new-deck-btn")?.addEventListener("click", triggerCreateQuiz);
  document.querySelectorAll(".trigger-create-quiz").forEach((btn) => {
    btn.addEventListener("click", triggerCreateQuiz);
  });

  // Clear Search Filter button handler
  document.getElementById("clear-search-btn")?.addEventListener("click", () => {
    ui.searchQuery = "";
    render(store.getDecks());
  });

  // Quiz Set Deletion Handler (Aesthetic custom modal for trash icon in sidebar & header)
  document.querySelectorAll("[data-delete-deck]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      e.preventDefault();
      const targetBtn = e.target.closest("[data-delete-deck]");
      const deckId = targetBtn?.getAttribute("data-delete-deck") || btn.getAttribute("data-delete-deck");
      if (!deckId) return;

      const d = decks.find((x) => x.id === deckId);
      if (!d) return;

      showDeleteQuizModal({
        deckName: d.name,
        onConfirm: () => {
          store.deleteDeck(deckId);
          if (ui.activeDeckId === deckId) {
            const remaining = store.getDecks();
            ui.activeDeckId = remaining[0]?.id || null;
          }
          showToastNotification(t("deleteSuccessToast"));
          render(store.getDecks());
        }
      });
    });
  });

  document.querySelectorAll("[data-deck-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const selectedId = btn.getAttribute("data-deck-id");
      ui.activeDeckId = selectedId;
      const targetDeck = decks.find((d) => d.id === selectedId);
      if (targetDeck) {
        ui.studyModeType = targetDeck.studyModeType || "flashcard";
      }
      ui.mode = "study";
      render(store.getDecks());
    });
  });

  if (!deck) return;

  document.getElementById("goto-manage")?.addEventListener("click", () => {
    openCreateQuizModal(deck);
  });
  document.getElementById("goto-study")?.addEventListener("click", () => {
    ui.mode = "study";
    render(store.getDecks());
  });

  const flipCard = document.getElementById("flip-card");
  flipCard?.addEventListener("click", () => {
    ui.flipped = !ui.flipped;
    render(store.getDecks());
  });

  document.getElementById("prev-card")?.addEventListener("click", () => {
    if (ui.cursor > 0) {
      ui.cursor -= 1;
      ui.flipped = false;
      render(store.getDecks());
    }
  });
  document.getElementById("next-card")?.addEventListener("click", () => {
    if (ui.cursor < ui.queue.length - 1) {
      ui.cursor += 1;
      ui.flipped = false;
      render(store.getDecks());
    }
  });
}

function formatFormattedTime(totalSecs) {
  const s = Math.max(0, parseInt(totalSecs, 10) || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (h > 0) {
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${m.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function finishQuizByTimeout(deck) {
  if (ui.quizTimerInterval) {
    clearInterval(ui.quizTimerInterval);
    ui.quizTimerInterval = null;
  }
  const cards = deck.cards || [];
  while (ui.quizAnswers.length < cards.length) {
    const idx = ui.quizAnswers.length;
    const card = cards[idx];
    if (!card) break;
    ui.quizAnswers.push({
      question: card.front || `Tanong ${idx + 1}`,
      answer: "(Tapos na ang Oras / Time Expired)",
      correctAnswer: card.back || "",
      isCorrect: false
    });
  }
  ui.quizCurrentIndex = cards.length;
  render(store.getDecks());
}

function startQuiz(deck) {
  if (ui.quizTimerInterval) {
    clearInterval(ui.quizTimerInterval);
    ui.quizTimerInterval = null;
  }

  ui.mode = "quiz";
  ui.quizCurrentIndex = 0;
  ui.quizAnswers = [];
  ui.quizStartTime = Date.now();
  ui.matchingSelectedTermId = null;
  ui.matchingSelectedDefId = null;
  ui.matchingMatchedCardIds = [];
  ui.matchingTermsList = null;
  ui.matchingDefsList = null;
  ui.matchingDeckId = null;

  // Sync Timer Mode Settings
  const isTimerEnabled = deck?.timerConfig?.enabled ?? ui.hasTimer;
  ui.hasTimer = isTimerEnabled;

  if (isTimerEnabled) {
    const totalSecs = deck?.timerConfig?.totalSeconds || ui.timerSeconds || 30;
    ui.quizTimeLeft = totalSecs;
    ui.quizTimerInterval = setInterval(() => {
      if (ui.quizTimeLeft > 0) {
        ui.quizTimeLeft -= 1;
        const hudTime = document.getElementById("quiz-timer-hud-time");
        if (hudTime) {
          hudTime.textContent = formatFormattedTime(ui.quizTimeLeft);
          if (ui.quizTimeLeft <= 10) {
            hudTime.classList.remove("text-blue-300", "border-blue-400/50");
            hudTime.classList.add("text-red-400", "border-red-500/80");
          }
        }
      } else {
        clearInterval(ui.quizTimerInterval);
        ui.quizTimerInterval = null;
        finishQuizByTimeout(deck);
      }
    }, 1000);
  }

  render(store.getDecks());
}

function submitQuizAnswer(deck, userChoice, isCorrectOverride = null, questionOverride = null, answerOverride = null, correctAnswerOverride = null) {
  const card = deck.cards[ui.quizCurrentIndex];
  if (!card && !questionOverride) return;

  const isCorrect = isCorrectOverride !== null ? isCorrectOverride : (userChoice || '').toLowerCase().trim() === (card?.back || '').toLowerCase().trim();

  ui.quizAnswers.push({
    question: questionOverride || card?.front || `Tanong ${ui.quizCurrentIndex + 1}`,
    answer: answerOverride || userChoice || '(Walang sagot)',
    correctAnswer: correctAnswerOverride || card?.back || '',
    isCorrect,
  });

  ui.quizCurrentIndex += 1;
  render(store.getDecks());
}


// User Account Storage Helpers
function getRegisteredUsers() {
  try { return JSON.parse(localStorage.getItem("flashdeck_registered_users")) || []; } catch { return []; }
}
function registerUser(email) {
  const users = getRegisteredUsers();
  if (!users.includes(email.toLowerCase())) {
    users.push(email.toLowerCase());
    localStorage.setItem("flashdeck_registered_users", JSON.stringify(users));
  }
}
function getSavedAccounts() {
  try { return JSON.parse(localStorage.getItem("flashdeck_saved_accounts")) || []; } catch { return []; }
}
function saveAccount(email, name = '', avatar = '', googleSubId = '') {
  const accounts = getSavedAccounts();
  const idx = accounts.findIndex(a => a.email.toLowerCase() === email.toLowerCase() || (googleSubId && a.googleSubId === googleSubId));
  const existing = idx >= 0 ? accounts[idx] : {};
  const acc = {
    email: email.toLowerCase(),
    name: name || existing.name || email.split('@')[0],
    avatar: avatar || existing.avatar || null,
    googleSubId: googleSubId || existing.googleSubId || null
  };
  if (idx >= 0) accounts[idx] = acc; else accounts.unshift(acc);
  localStorage.setItem("flashdeck_saved_accounts", JSON.stringify(accounts));
}
function removeSavedAccount(email) {
  let accounts = getSavedAccounts();
  accounts = accounts.filter(a => a.email.toLowerCase() !== email.toLowerCase());
  localStorage.setItem("flashdeck_saved_accounts", JSON.stringify(accounts));
}
function permanentlyDeleteAccount(email) {
  removeSavedAccount(email);
  let users = getRegisteredUsers();
  users = users.filter(u => u.toLowerCase() !== email.toLowerCase());
  localStorage.setItem("flashdeck_registered_users", JSON.stringify(users));

  // Permanently erase all quizzes, files, and stored decks created by this account
  store.deleteAllDecks();

  if ((ui.email || '').toLowerCase() === email.toLowerCase()) {
    localStorage.removeItem("flashdeck_auth");
    localStorage.removeItem("flashdeck_email");
    localStorage.removeItem("flashdeck_name");
    localStorage.removeItem("quizswela_custom_avatar");
    sessionStorage.removeItem("flashdeck_auth");
    sessionStorage.removeItem("flashdeck_email");
    sessionStorage.removeItem("flashdeck_name");
    ui.isAuthenticated = false;
    ui.email = null;
    ui.name = null;
  }
}

function showUserDirectoryModal() {
  document.getElementById("user-directory-modal")?.remove();

  const registeredEmails = getRegisteredUsers();
  const savedAccounts = getSavedAccounts();

  const modal = document.createElement("div");
  modal.id = "user-directory-modal";
  modal.className = "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fade-in";

  modal.innerHTML = `
    <div class="bg-slate-900 text-white rounded-2xl shadow-2xl max-w-lg w-full p-6 border border-slate-700/80 modal-card space-y-5 transform transition-all duration-300">
      
      <!-- Top Header -->
      <div class="flex items-center justify-between border-b border-slate-800 pb-3">
        <div class="flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-full bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400 font-bold text-sm">
            👥
          </div>
          <div>
            <h3 class="font-black text-base text-white">Quiz-Swela Registered Users</h3>
            <p class="text-[11px] text-slate-400 font-medium">Total Registered Accounts: ${registeredEmails.length}</p>
          </div>
        </div>
        <button id="close-user-dir-modal" type="button" class="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white font-bold transition-colors cursor-pointer">✕</button>
      </div>

      <!-- Users List Container -->
      <div class="space-y-2 max-h-64 overflow-y-auto pr-1">
        ${registeredEmails.length > 0 ? registeredEmails.map((email) => {
    const acc = savedAccounts.find(a => a.email.toLowerCase() === email.toLowerCase()) || { email, name: email.split('@')[0] };
    return `
            <div class="flex items-center justify-between p-3 rounded-xl bg-slate-800/80 border border-slate-700/70 hover:border-blue-500/50 transition-all">
              <div class="flex items-center gap-3 min-w-0">
                <div class="w-9 h-9 rounded-full bg-blue-600 text-white font-black flex items-center justify-center text-xs uppercase shrink-0">
                  ${escapeHtml((acc.name || email)[0])}
                </div>
                <div class="min-w-0">
                  <div class="font-extrabold text-xs text-slate-100 truncate">${escapeHtml(acc.name || email.split('@')[0])}</div>
                  <div class="text-[11px] text-slate-400 truncate">${escapeHtml(email)}</div>
                </div>
              </div>
              <span class="px-2.5 py-1 rounded-full bg-emerald-950/80 text-emerald-400 text-[10px] font-bold border border-emerald-800/60 shadow-xs">
                ✓ Registered User
              </span>
            </div>
          `;
  }).join('') : `
          <div class="text-center py-8 text-slate-400 text-xs font-semibold">
            Walang nakarehistrong user sa ngayon. Mag-sign up para makita ang listahan dito.
          </div>
        `}
      </div>

      <div class="border-t border-slate-800 pt-3 text-[11px] text-slate-400 flex items-center justify-between">
        <span>Cloud Sync: <strong>Supabase Auth Dashboard</strong></span>
        <button id="close-user-dir-btn" type="button" class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold transition-colors cursor-pointer text-xs">
          Close Directory
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  const closeModal = () => modal.remove();
  modal.querySelector("#close-user-dir-modal")?.addEventListener("click", closeModal);
  modal.querySelector("#close-user-dir-btn")?.addEventListener("click", closeModal);
}

window.showUserDirectoryModal = showUserDirectoryModal;

// Global delegated click listener for Create Quiz triggers across the application
document.addEventListener("click", (e) => {
  const triggerBtn = e.target.closest("#new-deck-btn-sidebar, #empty-new-deck-btn, #mobile-new-deck-btn, .trigger-create-quiz");
  if (triggerBtn) {
    e.preventDefault();
    e.stopPropagation();
    if (ui.mobileSidebarOpen) {
      ui.mobileSidebarOpen = false;
      document.body.classList.remove("overflow-hidden");
    }
    openCreateQuizModal();
  }
});

// Helper to trigger file upload dialog reliably anywhere in DOM
function triggerFileUpload() {
  let fileInput = document.getElementById("pdf-upload");
  if (!fileInput) {
    fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.id = "pdf-upload";
    fileInput.accept = ".pdf,application/pdf,.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.txt,.json,.csv";
    fileInput.multiple = true;
    fileInput.className = "hidden";
    document.body.appendChild(fileInput);
    fileInput.addEventListener("change", handlePdfUpload);
  }
  fileInput.click();
}

// Robust Multi-Format Document Upload Handler (PDFs, DOCX, TXT, CSV, JSON)
async function handlePdfUpload(e) {
  if (ui.isProcessingPdf) return; // Prevent duplicate concurrent upload handlers
  const files = Array.from(e.target.files || []);
  if (files.length === 0) return;

  ui.isProcessingPdf = true;
  render(store.getDecks());

  try {
    for (const file of files) {
      const docResult = await extractDocumentContent(file);

      if (!docResult.success) {
        showUploadPreviewModal(docResult, [], null);
        continue;
      }

      const generatedCards = generateItemsFromText(docResult.fullText, {
        targetCount: 30,
        deckName: docResult.filename,
        pages: docResult.pages || []
      });

      showUploadPreviewModal(docResult, generatedCards, (confirmedCards) => {
        if (!confirmedCards || confirmedCards.length === 0) return;

        const deckName = docResult.filename.replace(/\.[^/.]+$/, "");
        const deck = store.addDeck(deckName || "Uploaded Study Set");

        store.addCardsBatch(deck.id, confirmedCards);

        ui.activeDeckId = deck.id;
        ui.cursor = 0;
        ui.flipped = false;
        ui.mode = "study";

        showToastNotification(`🎉 ${t("congratulations")} Naka-save ng ${confirmedCards.length} Flashcards!`);
        render(store.getDecks());
      });
    }
  } catch (err) {
    alert("May naganap na error sa pagproseso ng mga file: " + err.message);
  } finally {
    ui.isProcessingPdf = false;
    try { e.target.value = ""; } catch { }
    render(store.getDecks());
  }
}

store.subscribe(render);
