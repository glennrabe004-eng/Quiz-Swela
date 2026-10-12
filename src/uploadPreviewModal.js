import { escapeHtml } from "./utils.js";
import { t } from "./i18n.js";
import { generateItemsFromText } from "./documentProcessor.js";

/**
 * Parse page range input strings like "1-5, 8, 10-12" or "1, 3, 5" into an array of page numbers.
 */
export function parsePageRange(rangeStr, maxPages) {
  if (!rangeStr || !rangeStr.trim() || rangeStr.toLowerCase() === "all") {
    return Array.from({ length: maxPages }, (_, i) => i + 1);
  }

  const selectedPages = new Set();
  const parts = rangeStr.split(/[,;\s]+/);

  for (const part of parts) {
    if (!part) continue;
    if (part.includes("-")) {
      const [startStr, endStr] = part.split("-");
      const start = parseInt(startStr, 10);
      const end = parseInt(endStr, 10);
      if (!isNaN(start) && !isNaN(end)) {
        const min = Math.max(1, Math.min(start, end));
        const max = Math.min(maxPages, Math.max(start, end));
        for (let p = min; p <= max; p++) {
          selectedPages.add(p);
        }
      }
    } else {
      const p = parseInt(part, 10);
      if (!isNaN(p) && p >= 1 && p <= maxPages) {
        selectedPages.add(p);
      }
    }
  }

  return selectedPages.size > 0
    ? Array.from(selectedPages).sort((a, b) => a - b)
    : Array.from({ length: maxPages }, (_, i) => i + 1);
}

/**
 * Renders an interactive preview modal showing document extraction status, page count,
 * page-by-page selection, custom page filter, and flashcard previews before saving.
 */
export function showUploadPreviewModal(documentInfo, initialGeneratedCards, onConfirm) {
  document.getElementById("upload-preview-modal")?.remove();

  const { filename, totalPages = 1, processedPages = 1, wordCount = 0, success, message, pages = [], telemetry } = documentInfo;

  const modal = document.createElement("div");
  modal.id = "upload-preview-modal";
  modal.className = "fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in";

  if (!success) {
    // --- Error State Modal ---
    modal.innerHTML = `
      <div class="bg-[var(--bg-card)] text-[var(--text-main)] rounded-2xl shadow-2xl max-w-md w-full p-6 border border-[var(--border-main)] modal-card transform transition-all duration-300 scale-95 opacity-0 text-center">
        <div class="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-500 flex items-center justify-center mx-auto mb-4 text-3xl shadow-sm">
          ⚠️
        </div>
        <h3 class="text-lg font-black text-[var(--text-main)] mb-2">${t("cannotParseDocument")}</h3>
        <p class="text-xs text-[var(--text-muted)] font-medium mb-4 leading-relaxed">
          <span class="font-bold text-[var(--text-main)]">"${escapeHtml(filename)}"</span>
        </p>
        <div class="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3.5 text-xs text-amber-500 font-semibold mb-4 leading-relaxed text-left">
          ${escapeHtml(message || t("failedParsePdf"))}
        </div>

        ${telemetry ? `
          <details class="mb-4 text-left bg-[var(--bg-subtle)] p-3 rounded-xl border border-[var(--border-main)] text-[11px]">
            <summary class="font-bold text-[var(--text-muted)] cursor-pointer select-none">
              🔍 Developer Diagnostic Telemetry
            </summary>
            <div class="mt-2 space-y-1 font-mono text-[10px] text-[var(--text-main)]">
              <div><strong>Stage:</strong> ${escapeHtml(telemetry.stage)}</div>
              <div><strong>Expected File Size:</strong> ${telemetry.fileSize} bytes</div>
              <div><strong>Received ArrayBuffer:</strong> ${telemetry.byteLength} bytes</div>
              ${telemetry.error ? `<div class="text-red-500"><strong>Error:</strong> ${escapeHtml(telemetry.error)}</div>` : ""}
            </div>
          </details>
        ` : ""}
        
        <button id="close-upload-preview-btn" class="w-full py-3 px-4 text-xs font-extrabold text-white bg-[var(--accent-primary)] hover:opacity-90 rounded-xl transition-all shadow-md cursor-pointer">
          ${t("understandBtn")}
        </button>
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

    modal.querySelector("#close-upload-preview-btn")?.addEventListener("click", () => modal.remove());
    return;
  }

  // --- Success State Modal with Page Range Selection ---
  let selectedPageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1);
  let currentGeneratedCards = [...initialGeneratedCards];
  let selectedCards = [...initialGeneratedCards];
  let activeTab = "flashcards"; // 'flashcards' | 'extractedText'

  modal.innerHTML = `
    <div class="bg-[var(--bg-card)] text-[var(--text-main)] rounded-3xl shadow-2xl max-w-2xl w-full p-6 sm:p-8 border border-[var(--border-main)] modal-card transform transition-all duration-300 scale-95 opacity-0 flex flex-col max-h-[90vh]">
      
      <!-- Header -->
      <div class="flex items-start justify-between pb-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
        <div>
          <div class="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-quizlet-blue/10 text-quizlet-blue font-extrabold text-[11px] mb-2 uppercase tracking-wide">
            ${t("documentExtractionResult")}
          </div>
          <h2 class="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white truncate max-w-md" title="${escapeHtml(filename)}">
            ${escapeHtml(filename)}
          </h2>
          <div class="flex items-center gap-3 mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-bold flex-wrap">
            <span id="page-count-badge">📄 ${totalPages} ${t("pagesLabel")}</span>
            <span>•</span>
            <span id="word-count-badge">📝 ${wordCount} ${t("wordsLabel")}</span>
            <span>•</span>
            <span id="card-count-badge" class="text-green-600 dark:text-green-400 font-extrabold">✨ ${currentGeneratedCards.length} ${t("flashcardsLabel")}</span>
          </div>
        </div>
        <button id="close-upload-preview-x" class="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-white flex items-center justify-center transition-all cursor-pointer">
          ✕
        </button>
      </div>

      <!-- Page Selection & Range Filter Control Bar -->
      <div class="py-3 px-4 my-3 bg-slate-50 dark:bg-[#1a202c] rounded-2xl border border-slate-200/80 dark:border-slate-800 shrink-0 space-y-2.5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div class="text-xs font-extrabold text-slate-800 dark:text-white flex items-center gap-1.5">
            <span>📖</span>
            <span>Pumili ng Pahina (Select Specific Pages):</span>
            <span id="page-selection-badge" class="text-[10px] bg-quizlet-blue/10 text-quizlet-blue dark:bg-blue-950/80 dark:text-blue-300 px-2.5 py-0.5 rounded-full font-black border border-quizlet-blue/20">
              Lahat (${totalPages} Pahina)
            </span>
          </div>
          
          <!-- Preset Buttons -->
          <div class="flex items-center gap-1 flex-wrap">
            <button id="preset-all-btn" class="px-2.5 py-1 text-[11px] font-extrabold rounded-lg bg-quizlet-blue text-white shadow-xs transition-all cursor-pointer">
              Lahat (All)
            </button>
            <button id="preset-odd-btn" class="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-600 transition-all cursor-pointer">
              Odd (1,3,5...)
            </button>
            <button id="preset-even-btn" class="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-600 transition-all cursor-pointer">
              Even (2,4,6...)
            </button>
          </div>
        </div>

        <!-- Range Input & Apply Button -->
        <div class="flex items-center gap-2">
          <input type="text" id="page-range-input" placeholder="Halimbawa: 1-5, 8, 10-12" value="1-${totalPages}" class="flex-1 bg-white dark:bg-[#161b22] text-slate-900 dark:text-white text-xs px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-quizlet-blue font-bold shadow-xs transition-all" />
          <button id="apply-page-filter-btn" class="px-4 py-2 text-xs font-extrabold text-white bg-quizlet-blue hover:bg-blue-600 rounded-xl transition-all cursor-pointer shadow-xs whitespace-nowrap">
            ✓ Apply Filter
          </button>
        </div>

        <!-- Interactive Page Pills -->
        <div class="flex items-center gap-1.5 overflow-x-auto py-1 max-w-full scrollbar-thin" id="page-pills-container">
          ${renderPagePillsHtml(totalPages, selectedPageNumbers)}
        </div>
      </div>

      <!-- Tab Switcher Bar -->
      <div class="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 shrink-0">
        <button id="tab-flashcards-btn" class="py-2 px-4 text-xs font-extrabold rounded-t-xl transition-all border-b-2 border-quizlet-blue text-quizlet-blue cursor-pointer">
          ✨ Flashcards Preview (<span id="flashcard-tab-count">${currentGeneratedCards.length}</span>)
        </button>
        <button id="tab-extracted-btn" class="py-2 px-4 text-xs font-bold rounded-t-xl transition-all text-slate-500 hover:text-slate-800 dark:hover:text-white border-b-2 border-transparent cursor-pointer">
          📄 Extracted Lesson Text (<span id="extracted-tab-count">${selectedPageNumbers.length}</span> pages)
        </button>
      </div>

      <!-- Controls bar (Select card count) -->
      <div id="flashcards-controls-bar" class="py-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
        <div class="text-xs font-extrabold text-slate-700 dark:text-slate-300">
          ${t("flashcardsToGenerate")}
        </div>
        <div class="flex items-center gap-2">
          <select id="card-count-selector" class="bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-extrabold text-xs px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 outline-none cursor-pointer shadow-sm">
            <option value="10">10 Cards</option>
            <option value="15">15 Cards</option>
            <option value="20" selected>20 Cards (Recommended)</option>
            <option value="30">30 Cards</option>
            <option value="999">Lahat (${currentGeneratedCards.length} Cards)</option>
          </select>
        </div>
      </div>

      <!-- Flashcards Preview List View -->
      <div class="flex-1 overflow-y-auto py-4 space-y-3 pr-1" id="card-preview-list">
        ${renderCardListHtml(currentGeneratedCards.slice(0, 20))}
      </div>

      <!-- Extracted Lesson Text Inspection View (Hidden by default) -->
      <div class="flex-1 overflow-y-auto py-4 space-y-4 pr-1 hidden" id="text-preview-list">
        ${renderExtractedTextPagesHtml(pages.filter(p => selectedPageNumbers.includes(p.pageNumber)))}
      </div>

      <!-- Footer Buttons -->
      <div class="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-3 shrink-0">
        <button id="cancel-upload-btn" class="flex-1 py-3 px-4 text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-all cursor-pointer">
          ${t("cancel")}
        </button>
        <button id="confirm-generate-btn" class="flex-1 py-3 px-4 text-xs font-extrabold text-white bg-quizlet-blue hover:bg-blue-600 rounded-xl transition-all shadow-md shadow-quizlet-blue/30 cursor-pointer flex items-center justify-center gap-2">
          <span>${t("saveQuizSet")}</span>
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

  const flashcardTabBtn = modal.querySelector("#tab-flashcards-btn");
  const extractedTabBtn = modal.querySelector("#tab-extracted-btn");
  const flashcardControlsBar = modal.querySelector("#flashcards-controls-bar");
  const cardPreviewList = modal.querySelector("#card-preview-list");
  const textPreviewList = modal.querySelector("#text-preview-list");
  const pageRangeInput = modal.querySelector("#page-range-input");
  const pageSelectionBadge = modal.querySelector("#page-selection-badge");
  const pagePillsContainer = modal.querySelector("#page-pills-container");
  const cardCountSelector = modal.querySelector("#card-count-selector");
  const flashcardTabCount = modal.querySelector("#flashcard-tab-count");
  const extractedTabCount = modal.querySelector("#extracted-tab-count");
  const cardCountBadge = modal.querySelector("#card-count-badge");
  const pageCountBadge = modal.querySelector("#page-count-badge");

  // Re-filters document pages and regenerates flashcards in real-time
  const updatePageSelection = (newSelectedNumbers) => {
    selectedPageNumbers = newSelectedNumbers.filter(n => n >= 1 && n <= totalPages);
    if (selectedPageNumbers.length === 0) {
      selectedPageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    // Update Input & Badges
    pageRangeInput.value = selectedPageNumbers.length === totalPages ? `1-${totalPages}` : selectedPageNumbers.join(", ");
    pageSelectionBadge.textContent = selectedPageNumbers.length === totalPages
      ? `Lahat (${totalPages} Pahina)`
      : `${selectedPageNumbers.length} / ${totalPages} Pahina`;

    // Re-render Page Pills
    pagePillsContainer.innerHTML = renderPagePillsHtml(totalPages, selectedPageNumbers);
    attachPillListeners();

    // Filter pages and regenerate flashcards
    const activePageObjects = pages.filter(p => selectedPageNumbers.includes(p.pageNumber));
    const activeText = activePageObjects.map(p => `[Page ${p.pageNumber}]\n${p.text}`).join("\n\n");

    currentGeneratedCards = generateItemsFromText(activeText, {
      targetCount: 30,
      pages: activePageObjects
    });

    const limit = parseInt(cardCountSelector.value, 10) || currentGeneratedCards.length;
    selectedCards = currentGeneratedCards.slice(0, limit);

    // Update View lists
    cardPreviewList.innerHTML = renderCardListHtml(selectedCards);
    textPreviewList.innerHTML = renderExtractedTextPagesHtml(activePageObjects);

    // Update Stats
    if (flashcardTabCount) flashcardTabCount.textContent = currentGeneratedCards.length;
    if (extractedTabCount) extractedTabCount.textContent = activePageObjects.length;
    if (cardCountBadge) cardCountBadge.textContent = `✨ ${currentGeneratedCards.length} ${t("flashcardsLabel")}`;
    if (pageCountBadge) pageCountBadge.textContent = `📄 ${activePageObjects.length} / ${totalPages} ${t("pagesLabel")}`;
  };

  const attachPillListeners = () => {
    pagePillsContainer.querySelectorAll(".page-pill-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const pageNum = parseInt(btn.dataset.page, 10);
        let updated;
        if (selectedPageNumbers.includes(pageNum)) {
          updated = selectedPageNumbers.filter(p => p !== pageNum);
        } else {
          updated = [...selectedPageNumbers, pageNum].sort((a, b) => a - b);
        }
        updatePageSelection(updated);
      });
    });
  };

  // Event Listeners for Presets & Range Input
  modal.querySelector("#preset-all-btn")?.addEventListener("click", () => {
    updatePageSelection(Array.from({ length: totalPages }, (_, i) => i + 1));
  });

  modal.querySelector("#preset-odd-btn")?.addEventListener("click", () => {
    const odds = Array.from({ length: totalPages }, (_, i) => i + 1).filter(n => n % 2 !== 0);
    updatePageSelection(odds);
  });

  modal.querySelector("#preset-even-btn")?.addEventListener("click", () => {
    const evens = Array.from({ length: totalPages }, (_, i) => i + 1).filter(n => n % 2 === 0);
    updatePageSelection(evens);
  });

  modal.querySelector("#apply-page-filter-btn")?.addEventListener("click", () => {
    const parsed = parsePageRange(pageRangeInput.value, totalPages);
    updatePageSelection(parsed);
  });

  pageRangeInput?.addEventListener("keyup", (e) => {
    if (e.key === "Enter") {
      const parsed = parsePageRange(pageRangeInput.value, totalPages);
      updatePageSelection(parsed);
    }
  });

  attachPillListeners();

  // Tab switching
  flashcardTabBtn?.addEventListener("click", () => {
    activeTab = "flashcards";
    flashcardTabBtn.className = "py-2 px-4 text-xs font-extrabold rounded-t-xl transition-all border-b-2 border-quizlet-blue text-quizlet-blue cursor-pointer";
    extractedTabBtn.className = "py-2 px-4 text-xs font-bold rounded-t-xl transition-all text-slate-500 hover:text-slate-800 dark:hover:text-white border-b-2 border-transparent cursor-pointer";
    flashcardControlsBar.classList.remove("hidden");
    cardPreviewList.classList.remove("hidden");
    textPreviewList.classList.add("hidden");
  });

  extractedTabBtn?.addEventListener("click", () => {
    activeTab = "extractedText";
    extractedTabBtn.className = "py-2 px-4 text-xs font-extrabold rounded-t-xl transition-all border-b-2 border-quizlet-blue text-quizlet-blue cursor-pointer";
    flashcardTabBtn.className = "py-2 px-4 text-xs font-bold rounded-t-xl transition-all text-slate-500 hover:text-slate-800 dark:hover:text-white border-b-2 border-transparent cursor-pointer";
    flashcardControlsBar.classList.add("hidden");
    cardPreviewList.classList.add("hidden");
    textPreviewList.classList.remove("hidden");
  });

  cardCountSelector?.addEventListener("change", (e) => {
    const limit = parseInt(e.target.value, 10) || currentGeneratedCards.length;
    selectedCards = currentGeneratedCards.slice(0, limit);
    cardPreviewList.innerHTML = renderCardListHtml(selectedCards);
  });

  modal.querySelector("#close-upload-preview-x")?.addEventListener("click", closeModal);
  modal.querySelector("#cancel-upload-btn")?.addEventListener("click", closeModal);

  modal.querySelector("#confirm-generate-btn")?.addEventListener("click", () => {
    closeModal();
    if (typeof onConfirm === "function") {
      onConfirm(selectedCards);
    }
  });
}

function renderPagePillsHtml(totalPages, selectedPageNumbers) {
  const pills = [];
  for (let i = 1; i <= totalPages; i++) {
    const isSelected = selectedPageNumbers.includes(i);
    pills.push(`
      <button data-page="${i}" class="page-pill-btn px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer whitespace-nowrap border ${isSelected
        ? "bg-quizlet-blue text-white border-quizlet-blue shadow-xs"
        : "bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-slate-400"
      }">
        ${isSelected ? "✓" : ""} P.${i}
      </button>
    `);
  }
  return pills.join("");
}

function renderCardListHtml(cards) {
  if (!cards || cards.length === 0) {
    return `<div class="text-center py-8 text-xs text-slate-400 font-medium">${t("noFlashcardsFound")}</div>`;
  }

  return cards
    .map(
      (c, idx) => `
      <div class="bg-slate-50 dark:bg-[#1a202c] p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-xs flex flex-col gap-1.5">
        <div class="flex items-center justify-between font-extrabold text-quizlet-blue">
          <span>Card #${idx + 1}</span>
          <span class="text-[10px] uppercase tracking-wider text-slate-500 bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 px-2 py-0.5 rounded-md font-extrabold border border-blue-200 dark:border-blue-800">
            📍 ${escapeHtml(c.source || "Page 1")}
          </span>
        </div>
        <div class="font-bold text-slate-900 dark:text-white">
          <span class="text-slate-400 font-medium">Q:</span> ${escapeHtml(c.front)}
        </div>
        <div class="text-slate-600 dark:text-slate-300 font-medium pt-1 border-t border-slate-200/50 dark:border-slate-800/80">
          <span class="text-slate-400 font-medium">A:</span> ${escapeHtml(c.back)}
        </div>
      </div>
    `
    )
    .join("");
}

function renderExtractedTextPagesHtml(pages) {
  if (!pages || pages.length === 0) {
    return `<div class="text-center py-8 text-xs text-slate-400 font-medium">Walang nahanap na text sa mga napiling pahina.</div>`;
  }

  return pages
    .map(
      (p) => `
      <div class="bg-slate-50 dark:bg-[#1a202c] p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-xs space-y-2">
        <div class="flex items-center justify-between font-extrabold text-quizlet-blue border-b border-slate-200/60 dark:border-slate-800 pb-1.5">
          <div class="flex items-center gap-2">
            <span>📄 Page ${p.pageNumber}</span>
            ${p.hasImageContent ? `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-extrabold text-[10px]">🖼️ Image / Visual Content</span>` : ''}
          </div>
          <span class="text-[10px] text-slate-400 font-normal">${p.wordCount} words</span>
        </div>
        <div class="text-slate-700 dark:text-slate-300 leading-relaxed font-sans whitespace-pre-wrap max-h-48 overflow-y-auto pr-1">
          ${escapeHtml(p.text)}
        </div>
      </div>
    `
    )
    .join("");
}
