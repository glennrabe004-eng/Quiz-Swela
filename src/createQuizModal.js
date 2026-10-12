import { t } from "./i18n.js";
import { store, ui } from "./main.js";
import { showToastNotification } from "./main.js";
import { showTimerPickerModal } from "./timerPickerModal.js";
import { generateId, escapeHtml } from "./utils.js";

let isOpeningModal = false;

/**
 * Interactive Quiz Creation Modal for Quiz-Swela
 * Allows creating study sets with standard Q&A flashcards and Multiple Choice questions.
 */
export function showCreateQuizModal({ initialDeck = null, onSaveSuccess } = {}) {
  if (isOpeningModal) return;
  isOpeningModal = true;
  setTimeout(() => { isOpeningModal = false; }, 200);

  document.getElementById("create-quiz-modal")?.remove();

  const isExistingDeck = !!(initialDeck && typeof initialDeck === "object" && typeof initialDeck.id === "string");
  const deckToEdit = isExistingDeck ? initialDeck : null;

  let initialType = deckToEdit?.studyModeType || "flashcard";
  let cardItems = deckToEdit?.cards && deckToEdit.cards.length > 0
    ? deckToEdit.cards.map(c => ({
      id: c.id || generateId(),
      type: c.type || "qa",
      front: c.front || "",
      back: c.back || "",
      choices: c.choices || ["", "", "", ""],
      correctIndex: c.correctIndex || 0
    }))
    : [
      { id: generateId(), type: "qa", front: "", back: "", choices: ["", "", "", ""], correctIndex: 0 },
      { id: generateId(), type: "qa", front: "", back: "", choices: ["", "", "", ""], correctIndex: 0 }
    ];

  let timerConfig = deckToEdit?.timerConfig || { enabled: false, hours: 0, minutes: 0, seconds: 30, totalSeconds: 30 };

  const modal = document.createElement("div");
  modal.id = "create-quiz-modal";
  modal.className = "fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fade-in";

  function formatTimerLabel() {
    const parts = [];
    if (timerConfig.hours > 0) parts.push(`${timerConfig.hours}h`);
    if (timerConfig.minutes > 0) parts.push(`${timerConfig.minutes}m`);
    parts.push(`${timerConfig.seconds}s`);
    return parts.join(" ");
  }

  function renderModalContent() {
    return `
      <div class="bg-[var(--bg-card)] text-[var(--text-main)] rounded-2xl shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-[var(--border-main)] modal-card transition-all duration-300">
        
        <!-- Header -->
        <div class="bg-gradient-to-r from-[var(--accent-primary)] to-indigo-600 p-4 sm:p-5 text-white flex items-center justify-between shrink-0">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center text-xl font-bold">
              ✍️
            </div>
            <div>
              <h3 class="font-black text-lg sm:text-xl leading-tight">${initialDeck ? (t("editQuizSetModalTitle") || "I-edit ang Quiz Set") : (t("createQuizSetModalTitle") || "Gumawa ng Bagong Quiz Set")}</h3>
              <p class="text-xs text-white/90 font-medium">${t("createQuizSetModalSubtitle") || "Magdagdag ng pamagat at mga tanong para sa iyong pag-aaral."}</p>
            </div>
          </div>
          <button id="close-create-quiz-modal-btn" type="button" class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white font-bold transition-colors cursor-pointer" aria-label="Close modal">✕</button>
        </div>

        <!-- Scrollable Form Body -->
        <div class="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1 text-[var(--text-main)]">
          
          <!-- Quiz Title Field -->
          <div>
            <label for="create-quiz-title" class="block text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              ${t("quizTitleLabel") || "Pamagat ng Quiz Set (Quiz Title)"} <span class="text-red-500">*</span>
            </label>
            <input id="create-quiz-title" type="text" value="${escapeHtml(initialDeck?.name || "")}" placeholder="${t("quizTitlePlaceholder") || "Hal: Biology 101 - Cell Division"}" class="w-full h-12 px-4 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] font-extrabold text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] shadow-xs transition-all" />
            <span id="title-error-msg" class="text-xs font-bold text-red-500 hidden mt-1">${t("quizTitleError") || "⚠️ Pakilagay ang pamagat ng iyong quiz set."}</span>
          </div>

          <!-- Quiz Type Selection Field -->
          <div>
            <label for="create-quiz-type-select" class="block text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              ${t("quizTypeLabel") || "Quiz Type"} <span class="text-red-500">*</span>
            </label>
            <select id="create-quiz-type-select" class="w-full h-12 px-4 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] font-extrabold text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] shadow-xs cursor-pointer">
              <option value="flashcard" ${initialType === "flashcard" ? "selected" : ""}>${t("modeFlashcardOption") || "Flashcard / Standard Q&A"}</option>
              <option value="mcq" ${initialType === "mcq" ? "selected" : ""}>${t("modeMcqOption") || "Multiple Choice (4 Choices)"}</option>
              <option value="tf" ${initialType === "tf" ? "selected" : ""}>${t("modeTfOption") || "True or False"}</option>
              <option value="matching" ${initialType === "matching" ? "selected" : ""}>${t("modeMatchingOption") || "Matching Pair"}</option>
              <option value="identification" ${initialType === "identification" ? "selected" : ""}>${t("modeIdentOption") || "Identification"}</option>
            </select>
          </div>

          <!-- Timer Mode Customization Section -->
          <div class="p-4 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-main)] space-y-3">
            <div class="flex items-center justify-between flex-wrap gap-2">
              <label class="flex items-center gap-2 cursor-pointer select-none">
                <input type="checkbox" id="create-quiz-timer-chk" ${timerConfig.enabled ? 'checked' : ''} class="w-4 h-4 rounded text-[var(--accent-primary)] focus:ring-[var(--accent-primary)] cursor-pointer" />
                <span class="text-xs font-extrabold text-[var(--text-main)]">⏱️ ${t("timerToggle") || "Timer Mode"}</span>
              </label>
              
              <button type="button" id="customize-timer-modal-btn" class="px-3 py-1.5 rounded-xl bg-[var(--accent-primary)] text-white font-extrabold text-xs transition-all cursor-pointer flex items-center gap-1.5 shadow-xs hover:opacity-90 ${timerConfig.enabled ? '' : 'opacity-40 pointer-events-none'}">
                <span id="timer-display-btn-text">⚙️ ${formatTimerLabel()}</span>
                <span class="text-[10px] text-white/80">✎</span>
              </button>
            </div>
            
            <p class="text-[11px] text-[var(--text-muted)] font-medium">
              Configure custom hours, minutes, and seconds duration for taking this quiz.
            </p>
          </div>

          <!-- Cards / Question Header & Add Action -->
          <div class="flex items-center justify-between pt-2 border-t border-[var(--border-main)]">
            <h4 class="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              ${t("questionsAndAnswers") || "Mga Tanong at Sagot"} (${cardItems.length})
            </h4>
            <button id="add-question-card-btn" type="button" class="px-3.5 py-2 rounded-xl bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/20 font-extrabold text-xs transition-all cursor-pointer flex items-center gap-1">
              <span>${t("addQuestionBtn") || "+ Idagdag ang Tanong"}</span>
            </button>
          </div>

          <!-- Question Cards Container -->
          <div id="cards-container" class="space-y-4">
            ${renderCardItemsHtml(cardItems)}
          </div>

          <span id="general-cards-error" class="text-xs font-bold text-red-500 hidden block text-center">${t("atLeastOneCardError") || "⚠️ Kinakailangan ng kahit 1 valid na tanong at sagot."}</span>
        </div>

        <!-- Footer Actions -->
        <div class="p-4 border-t border-[var(--border-main)] bg-[var(--bg-subtle)] flex flex-col sm:flex-row items-center justify-end gap-3 shrink-0">
          <button id="cancel-create-quiz-btn" type="button" class="w-full sm:w-auto h-11 px-6 bg-[var(--bg-card)] border border-[var(--border-main)] text-[var(--text-main)] font-extrabold text-xs rounded-xl hover:opacity-90 transition-all cursor-pointer">
            ${t("cancel") || "Kanselahin"}
          </button>
          <button id="save-create-quiz-btn" type="button" class="w-full sm:w-auto h-11 px-8 bg-[var(--accent-primary)] text-white font-extrabold text-xs rounded-xl hover:opacity-90 active:scale-95 transition-all shadow-md cursor-pointer flex items-center justify-center gap-2">
            <span>⚡ ${t("saveQuizSet") || "I-save ang Quiz Set"}</span>
          </button>
        </div>
      </div>
    `;
  }

  function renderCardItemsHtml(items) {
    return items.map((item, idx) => {
      const type = item.type || "qa";
      return `
        <div class="card-item-row p-4 sm:p-5 rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)] space-y-3.5 shadow-xs relative group" data-card-id="${item.id}">
          <div class="flex items-center justify-between pb-2 border-b border-[var(--border-main)]">
            <div class="flex items-center gap-2">
              <span class="w-6 h-6 rounded-lg bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] font-black text-xs flex items-center justify-center">${idx + 1}</span>
              <span class="text-xs font-extrabold text-[var(--text-main)]">${t("questionNumberLabel") || "Tanong #"} ${idx + 1}</span>
            </div>

            <div class="flex items-center gap-2">
              <select class="card-type-select h-8 text-xs font-bold bg-[var(--bg-card)] text-[var(--text-main)] rounded-lg px-2 border border-[var(--border-main)] outline-none cursor-pointer">
                <option value="qa" ${type === "qa" ? "selected" : ""}>${t("flashcardType") || "🎴 Flashcard / Standard Q&A"}</option>
                <option value="mcq" ${type === "mcq" ? "selected" : ""}>${t("multipleChoiceType") || "📝 Multiple Choice (4 Choices)"}</option>
                <option value="tf" ${type === "tf" ? "selected" : ""}>${t("trueOrFalseType") || "✓/✕ True or False (Tama/Mali)"}</option>
                <option value="matching" ${type === "matching" ? "selected" : ""}>${t("matchingPairType") || "🧩 Pagtatapat-tapat (Matching Pair)"}</option>
                <option value="ident" ${type === "ident" ? "selected" : ""}>${t("identificationType") || "✍️ Pagtukoy (Identification)"}</option>
              </select>

              ${items.length > 1 ? `
                <button type="button" class="delete-card-btn p-1.5 text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all cursor-pointer" title="Burahin ang tanong" aria-label="Delete question">
                  <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                </button>
              ` : ''}
            </div>
          </div>

          <!-- Question / Front Text -->
          <div>
            <label class="block text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1">
              ${type === 'matching' ? (t("leftItemLabel") || 'Term / Tanong (Left Item)') : type === 'tf' ? (t("statementLabel") || 'Pahayag / Tanong (Statement)') : type === 'ident' ? (t("promptLabel") || 'Pahiwatig / Tanong (Prompt)') : (t("questionTermLabel") || 'Tanong / Term (Question)')} <span class="text-red-500">*</span>
            </label>
            <input type="text" class="card-front-input w-full h-10 px-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] font-bold text-xs text-[var(--text-main)] focus:ring-2 focus:ring-[var(--accent-primary)] outline-none" placeholder="${t("questionPlaceholderText") || 'Hal: Ano ang powerhouse ng cell?'}" value="${escapeAttr(item.front)}" />
          </div>

          <!-- Type-Specific Answer Inputs -->
          ${type === "tf" ? `
            <div class="space-y-2 pt-1">
              <label class="block text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                ${t("correctAnswerHeader") || "Wastong Sagot (Correct Answer)"} <span class="text-red-500">*</span>
              </label>
              <div class="grid grid-cols-2 gap-3">
                <label class="flex items-center justify-center gap-2 p-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 cursor-pointer font-extrabold text-xs text-emerald-500 hover:bg-emerald-500/20 transition-all">
                  <input type="radio" name="tf-correct-${item.id}" value="TAMA" ${item.back !== "MALI" ? "checked" : ""} class="tf-correct-radio w-4 h-4 text-emerald-600 focus:ring-emerald-500 cursor-pointer" />
                  ${t("trueOption") || "✓ TAMA (True)"}
                </label>
                <label class="flex items-center justify-center gap-2 p-2.5 rounded-xl border border-red-500/30 bg-red-500/10 cursor-pointer font-extrabold text-xs text-red-500 hover:bg-red-500/20 transition-all">
                  <input type="radio" name="tf-correct-${item.id}" value="MALI" ${item.back === "MALI" ? "checked" : ""} class="tf-correct-radio w-4 h-4 text-red-600 focus:ring-red-500 cursor-pointer" />
                  ${t("falseOption") || "✕ MALI (False)"}
                </label>
              </div>
            </div>
          ` : type === "mcq" ? `
            <div class="space-y-2 pt-1">
              <label class="block text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                ${t("choicesHeader") || "Mga Pagpipilian (Choices) & Tamang Sagot"} <span class="text-red-500">*</span>
              </label>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${[0, 1, 2, 3].map((cIdx) => `
                  <div class="flex items-center gap-2 p-1.5 rounded-xl border border-[var(--border-main)] bg-[var(--input-bg)]">
                    <input type="radio" name="correct-${item.id}" value="${cIdx}" ${item.correctIndex === cIdx ? "checked" : ""} class="mcq-correct-radio w-4 h-4 text-[var(--accent-primary)] focus:ring-[var(--accent-primary)] cursor-pointer" title="Mark as correct answer" />
                    <span class="text-xs font-black text-[var(--text-muted)]">${String.fromCharCode(65 + cIdx)}.</span>
                    <input type="text" class="mcq-choice-input flex-1 h-8 px-2 bg-transparent text-xs font-bold text-[var(--text-main)] outline-none" placeholder="Option ${String.fromCharCode(65 + cIdx)}" value="${escapeAttr(item.choices?.[cIdx] || "")}" data-choice-idx="${cIdx}" />
                  </div>
                `).join('')}
              </div>
            </div>
          ` : `
            <div>
              <label class="block text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1">
                ${type === 'matching' ? (t("rightItemLabel") || 'Kahulugan / Sagot (Right Item)') : type === 'ident' ? (t("exactAnswerLabel") || 'Tumpak na Keyword / Sagot') : (t("answerDefLabel") || 'Sagot / Definition (Answer)')} <span class="text-red-500">*</span>
              </label>
              <input type="text" class="card-back-input w-full h-10 px-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] font-bold text-xs text-[var(--text-main)] focus:ring-2 focus:ring-[var(--accent-primary)] outline-none" placeholder="${t("answerPlaceholderText") || 'Hal: Mitochondria'}" value="${escapeAttr(item.back)}" />
            </div>
          `}
        </div>
      `;
    }).join("");
  }

  function escapeAttr(str) {
    if (!str) return "";
    return str.replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  modal.innerHTML = renderModalContent();
  document.body.appendChild(modal);

  // Sync Form State to Memory Arrays
  function syncStateFromDom() {
    const cardRows = modal.querySelectorAll(".card-item-row");

    cardRows.forEach((row, idx) => {
      if (!cardItems[idx]) return;
      const frontInput = row.querySelector(".card-front-input");
      const backInput = row.querySelector(".card-back-input");
      const typeSelect = row.querySelector(".card-type-select");

      cardItems[idx].front = frontInput ? frontInput.value : "";
      if (typeSelect) cardItems[idx].type = typeSelect.value;

      if (cardItems[idx].type === "tf") {
        const tfRadio = row.querySelector(".tf-correct-radio:checked");
        cardItems[idx].back = tfRadio ? tfRadio.value : "TAMA";
      } else if (cardItems[idx].type === "mcq") {
        const choiceInputs = row.querySelectorAll(".mcq-choice-input");
        const correctRadio = row.querySelector(".mcq-correct-radio:checked");
        if (!cardItems[idx].choices) cardItems[idx].choices = ["", "", "", ""];
        choiceInputs.forEach((cInput, cIdx) => {
          cardItems[idx].choices[cIdx] = cInput.value;
        });
        if (correctRadio) {
          cardItems[idx].correctIndex = parseInt(correctRadio.value, 10) || 0;
        }
        cardItems[idx].back = cardItems[idx].choices[cardItems[idx].correctIndex] || "";
      } else {
        if (backInput) cardItems[idx].back = backInput.value;
      }
    });
  }

  function bindEvents() {
    const closeModal = () => {
      document.removeEventListener("keydown", handleKeyDown);
      modal.classList.add("opacity-0");
      setTimeout(() => modal.remove(), 200);
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        closeModal();
      }
    };
    document.addEventListener("keydown", handleKeyDown);

    modal.addEventListener("click", (e) => {
      if (e.target === modal) {
        closeModal();
      }
    });

    modal.querySelector("#close-create-quiz-modal-btn")?.addEventListener("click", closeModal);
    modal.querySelector("#cancel-create-quiz-btn")?.addEventListener("click", closeModal);

    // Timer Mode toggle & customization listeners
    const timerChk = modal.querySelector("#create-quiz-timer-chk");
    const customizeBtn = modal.querySelector("#customize-timer-modal-btn");
    const timerDisplayBtnText = modal.querySelector("#timer-display-btn-text");

    timerChk?.addEventListener("change", (e) => {
      timerConfig.enabled = e.target.checked;
      if (timerConfig.enabled) {
        customizeBtn?.classList.remove("opacity-40", "pointer-events-none");
      } else {
        customizeBtn?.classList.add("opacity-40", "pointer-events-none");
      }
    });

    customizeBtn?.addEventListener("click", () => {
      showTimerPickerModal({
        initialHours: timerConfig.hours,
        initialMinutes: timerConfig.minutes,
        initialSeconds: timerConfig.seconds,
        onConfirm: (cfg) => {
          timerConfig = { ...cfg, enabled: true };
          if (timerChk) timerChk.checked = true;
          customizeBtn?.classList.remove("opacity-40", "pointer-events-none");
          if (timerDisplayBtnText) {
            timerDisplayBtnText.textContent = `⚙️ ${formatTimerLabel()}`;
          }
        }
      });
    });

    // Add Question Button
    modal.querySelector("#add-question-card-btn")?.addEventListener("click", () => {
      syncStateFromDom();
      cardItems.push({ id: generateId(), type: "qa", front: "", back: "", choices: ["", "", "", ""], correctIndex: 0 });
      const cardsContainer = modal.querySelector("#cards-container");
      if (cardsContainer) {
        cardsContainer.innerHTML = renderCardItemsHtml(cardItems);
        rebindCardRowEvents();
      }
    });

    rebindCardRowEvents();

    // Save Button Handler
    modal.querySelector("#save-create-quiz-btn")?.addEventListener("click", () => {
      syncStateFromDom();

      const titleInput = modal.querySelector("#create-quiz-title");
      const titleError = modal.querySelector("#title-error-msg");
      const generalCardsError = modal.querySelector("#general-cards-error");
      const titleVal = titleInput ? titleInput.value.trim() : "";

      let isValid = true;

      if (!titleVal) {
        titleError?.classList.remove("hidden");
        titleInput?.classList.add("border-red-500", "ring-2", "ring-red-500/20");
        isValid = false;
      } else {
        titleError?.classList.add("hidden");
        titleInput?.classList.remove("border-red-500", "ring-2", "ring-red-500/20");
      }

      // Filter valid cards
      const validCards = [];
      cardItems.forEach((item) => {
        const fText = (item.front || "").trim();
        const bText = (item.back || "").trim();
        if (fText && bText) {
          validCards.push({
            id: item.id || generateId(),
            front: fText,
            back: bText,
            type: item.type || "qa",
            choices: item.choices || ["", "", "", ""],
            correctIndex: item.correctIndex || 0
          });
        }
      });

      if (validCards.length === 0) {
        generalCardsError?.classList.remove("hidden");
        isValid = false;
      } else {
        generalCardsError?.classList.add("hidden");
      }

      if (!isValid) return;

      // Prevent duplicate submissions
      const saveBtn = modal.querySelector("#save-create-quiz-btn");
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.innerHTML = `<span>⏳ Naka-save...</span>`;
      }

      try {
        const selectedQuizType = modal.querySelector("#create-quiz-type-select")?.value || "flashcard";
        let deck;
        if (deckToEdit) {
          deck = {
            ...deckToEdit,
            name: titleVal,
            studyModeType: selectedQuizType,
            timerConfig,
            cards: validCards
          };
          store.updateDeck(deckToEdit.id, deck);
        } else {
          deck = store.addDeck(titleVal, selectedQuizType, timerConfig);
          store.addCardsBatch(deck.id, validCards);
        }

        ui.activeDeckId = deck.id;
        ui.studyModeType = selectedQuizType;
        ui.cursor = 0;
        ui.flipped = false;
        ui.hasTimer = timerConfig.enabled;
        ui.timerSeconds = timerConfig.totalSeconds || 30;
        ui.mode = "study";

        showToastNotification(`🎉 Quiz Set "${titleVal}" na-save! (${validCards.length} cards)`);
        closeModal();

        if (typeof onSaveSuccess === "function") {
          onSaveSuccess(deck);
        } else {
          store.subscribe(() => { })(); // Trigger notify if needed
          window.dispatchEvent(new Event("quizset-updated"));
        }
      } catch (err) {
        alert("Error in saving quiz set: " + err.message);
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.innerHTML = `<span>⚡ I-save ang Quiz Set</span>`;
        }
      }
    });
  }

  function rebindCardRowEvents() {
    const cardRows = modal.querySelectorAll(".card-item-row");

    cardRows.forEach((row, idx) => {
      // Type select listener
      const typeSelect = row.querySelector(".card-type-select");
      typeSelect?.addEventListener("change", (e) => {
        syncStateFromDom();
        cardItems[idx].type = e.target.value;
        const cardsContainer = modal.querySelector("#cards-container");
        if (cardsContainer) {
          cardsContainer.innerHTML = renderCardItemsHtml(cardItems);
          rebindCardRowEvents();
        }
      });

      // Delete card listener
      const deleteBtn = row.querySelector(".delete-card-btn");
      deleteBtn?.addEventListener("click", () => {
        syncStateFromDom();
        if (cardItems.length <= 1) return;
        cardItems.splice(idx, 1);
        const cardsContainer = modal.querySelector("#cards-container");
        if (cardsContainer) {
          cardsContainer.innerHTML = renderCardItemsHtml(cardItems);
          rebindCardRowEvents();
        }
      });
    });
  }

  bindEvents();
  rebindCardRowEvents();
}
