import { t } from "./i18n.js";
import { applyTheme } from "./main.js";

/**
 * Quiz-Swela Visual Theme Selector Modal
 */
export function getThemeOptions() {
  return [
    {
      id: "classic",
      name: t("themeClassicName") || "Quiz-Swela Classic Blue",
      emoji: "🌊",
      gradient: "from-blue-500 to-indigo-600",
      previewBg: "#f0f4f8",
      previewCardBg: "#ffffff",
      previewText: "#0f172a",
      previewBorder: "#cbd5e1",
      previewAccent: "#2563eb",
      description: t("themeClassicDesc") || "Ang klasikong Quiz-Swela blue theme na presko sa mata."
    },
    {
      id: "emerald",
      name: t("themeEmeraldName") || "Emerald Nature",
      emoji: "🌿",
      gradient: "from-emerald-500 to-teal-600",
      previewBg: "#edf5f1",
      previewCardBg: "#ffffff",
      previewText: "#142e23",
      previewBorder: "#bcd4c8",
      previewAccent: "#059669",
      description: t("themeEmeraldDesc") || "Preskong berde na inspirasyon ng kalikasan ng Pilipinas."
    },
    {
      id: "sunset",
      name: t("themeSunsetName") || "Sunset Glow",
      emoji: "🌅",
      gradient: "from-amber-500 to-rose-500",
      previewBg: "#faf6f0",
      previewCardBg: "#ffffff",
      previewText: "#2d1f17",
      previewBorder: "#e6d7c5",
      previewAccent: "#ea580c",
      description: t("themeSunsetDesc") || "Mainit na kulay ng paglubog ng araw (sunset) sa Manila Bay."
    },
    {
      id: "cyber",
      name: t("themeCyberName") || "Cyber Violet",
      emoji: "🟣",
      gradient: "from-purple-600 to-indigo-600",
      previewBg: "#f3f0f9",
      previewCardBg: "#ffffff",
      previewText: "#261435",
      previewBorder: "#d6cbe3",
      previewAccent: "#7c3aed",
      description: t("themeCyberDesc") || "Makabagong cyber neon violet theme para sa magdamagang pag-aaral."
    },
    {
      id: "dark",
      name: t("themeDarkName") || "Midnight Dark",
      emoji: "🌙",
      gradient: "from-slate-800 to-slate-950",
      previewBg: "#0b1320",
      previewCardBg: "#172236",
      previewText: "#f8fafc",
      previewBorder: "#26354f",
      previewAccent: "#2563eb",
      description: t("themeDarkDesc") || "Dark mode na bawas pagod sa mata tuwing gabi."
    }
  ];
}

export const THEME_OPTIONS = getThemeOptions();

export function showThemeModal({ currentTheme, onSelectTheme }) {
  document.getElementById("theme-selector-modal")?.remove();

  const savedTheme = localStorage.getItem("quizswela_theme") || currentTheme || "classic";
  let activePreview = savedTheme;

  const themes = getThemeOptions();
  const modal = document.createElement("div");
  modal.id = "theme-selector-modal";
  modal.className = "fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fade-in";

  const buildModalContent = () => `
    <div class="bg-[var(--bg-card)] text-[var(--text-main)] rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-[var(--border-main)] modal-card transform transition-all duration-300">
      
      <!-- Modal Header -->
      <div class="bg-gradient-to-r from-blue-600 to-indigo-600 p-5 text-white flex items-center justify-between shadow-md">
        <div class="flex items-center gap-2.5">
          <span class="text-2xl">🎨</span>
          <div>
            <h3 class="font-extrabold text-lg leading-tight">${t("themeModalTitle") || "Pumili ng Tema (Theme)"}</h3>
            <p class="text-xs text-white/90">${t("themeModalSubtitle") || "I-customize ang hitsura ng Quiz-Swela"}</p>
          </div>
        </div>
        <button id="close-theme-modal-btn" type="button" class="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white font-bold transition-colors cursor-pointer" aria-label="Close Theme Modal">✕</button>
      </div>

      <!-- Theme Options List -->
      <div class="p-5 space-y-3 max-h-[65vh] overflow-y-auto">
        ${themes.map((theme) => {
    const isSelected = activePreview === theme.id;
    const isSavedActive = savedTheme === theme.id;
    return `
            <div data-theme-id="${theme.id}" class="theme-option-card p-4 rounded-xl border-2 transition-all cursor-pointer flex items-center justify-between gap-4 group ${isSelected
        ? 'border-[var(--accent-primary)] bg-[var(--bg-subtle)] ring-2 ring-blue-500/30'
        : 'border-[var(--border-main)] bg-[var(--bg-card)] hover:border-blue-400'
      }">
              <div class="flex items-center gap-3.5 min-w-0 flex-1">
                <div class="w-10 h-10 rounded-xl bg-gradient-to-tr ${theme.gradient} flex items-center justify-center text-white text-xl shadow-md shrink-0">
                  ${theme.emoji}
                </div>
                <div class="min-w-0 flex-1">
                  <div class="font-extrabold text-sm text-[var(--text-main)] flex items-center gap-2 flex-wrap">
                    <span>${theme.name}</span>
                    ${isSavedActive ? `<span class="text-[10px] px-2 py-0.5 rounded-full bg-emerald-600 text-white font-black uppercase">${t("activeBadge") || "Aktibo"}</span>` : ''}
                    ${isSelected && !isSavedActive ? `<span class="text-[10px] px-2 py-0.5 rounded-full bg-blue-600 text-white font-black uppercase">Previewing</span>` : ''}
                  </div>
                  <div class="text-xs text-[var(--text-muted)] mt-0.5 leading-snug">${theme.description}</div>
                  
                  <!-- Color Swatch Bar -->
                  <div class="flex items-center gap-1.5 mt-2">
                    <span class="w-4 h-4 rounded-full border border-slate-300 shadow-xs inline-block" style="background-color: ${theme.previewBg}" title="Background"></span>
                    <span class="w-4 h-4 rounded-full border border-slate-300 shadow-xs inline-block" style="background-color: ${theme.previewCardBg}" title="Card"></span>
                    <span class="w-4 h-4 rounded-full border border-slate-300 shadow-xs inline-block" style="background-color: ${theme.previewAccent}" title="Accent"></span>
                  </div>
                </div>
              </div>

              <div class="w-6 h-6 rounded-full border-2 ${isSelected
        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
        : 'border-slate-400'
      } flex items-center justify-center text-xs font-bold shrink-0">
                ${isSelected ? '✓' : ''}
              </div>
            </div>
          `;
  }).join('')}
      </div>

      <!-- Footer Action Buttons -->
      <div class="p-4 border-t border-[var(--border-main)] bg-[var(--bg-subtle)] flex items-center gap-3">
        <button id="cancel-theme-modal-btn" type="button" class="flex-1 py-2.5 px-4 bg-[var(--bg-card)] border border-[var(--border-main)] text-[var(--text-main)] font-extrabold text-xs rounded-xl hover:opacity-90 active:scale-95 transition-all cursor-pointer">
          ${t("cancel") || "Kanselahin"}
        </button>
        <button id="confirm-theme-modal-btn" type="button" class="flex-1 py-2.5 px-4 bg-[var(--accent-primary)] text-white font-extrabold text-xs rounded-xl hover:opacity-90 active:scale-95 transition-all shadow-md cursor-pointer">
          ${t("saveThemeBtn") || "✓ I-save ang Tema →"}
        </button>
      </div>
    </div>
  `;

  modal.innerHTML = buildModalContent();
  document.body.appendChild(modal);

  const cancelAndRestore = () => {
    applyTheme(savedTheme, false);
    modal.remove();
  };

  const saveAndClose = () => {
    applyTheme(activePreview, true);
    modal.remove();
    if (typeof onSelectTheme === "function") onSelectTheme(activePreview);
  };

  const setupEvents = () => {
    document.getElementById("close-theme-modal-btn")?.addEventListener("click", cancelAndRestore);
    document.getElementById("cancel-theme-modal-btn")?.addEventListener("click", cancelAndRestore);
    document.getElementById("confirm-theme-modal-btn")?.addEventListener("click", saveAndClose);

    modal.querySelectorAll("[data-theme-id]").forEach((card) => {
      card.addEventListener("click", () => {
        const themeId = card.getAttribute("data-theme-id");
        activePreview = themeId;
        applyTheme(themeId, false); // Live preview on selection!
        modal.innerHTML = buildModalContent();
        setupEvents();
      });
    });
  };

  setupEvents();

  // Backdrop click cancels preview
  modal.addEventListener("click", (e) => {
    if (e.target === modal) {
      cancelAndRestore();
    }
  });

  // Escape key cancels preview
  const escHandler = (e) => {
    if (e.key === "Escape") {
      window.removeEventListener("keydown", escHandler);
      cancelAndRestore();
    }
  };
  window.addEventListener("keydown", escHandler);
}


