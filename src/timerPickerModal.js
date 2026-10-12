import { t } from "./i18n.js";

/**
 * Interactive Timer Picker Modal for Quiz-Swela.
 * Allows customizing timer duration in Hours, Minutes, and Seconds.
 */
export function showTimerPickerModal({ initialHours = 0, initialMinutes = 0, initialSeconds = 30, onConfirm, onCancel }) {
  document.getElementById("timer-picker-modal")?.remove();

  let hours = Math.max(0, Math.min(24, parseInt(initialHours, 10) || 0));
  let minutes = Math.max(0, Math.min(59, parseInt(initialMinutes, 10) || 0));
  let seconds = Math.max(0, Math.min(59, parseInt(initialSeconds, 10) || 0));

  const modal = document.createElement("div");
  modal.id = "timer-picker-modal";
  modal.className = "fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in";

  function computeTotalSeconds() {
    return (hours * 3600) + (minutes * 60) + seconds;
  }

  function renderModal() {
    return `
      <div class="bg-[#12161f] text-white rounded-3xl shadow-2xl max-w-sm w-full p-6 border border-slate-800 modal-card transform transition-all duration-300 scale-95 opacity-0 flex flex-col items-center select-none">
        
        <!-- Header -->
        <div class="text-center mb-6">
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 text-blue-400 font-extrabold text-xs uppercase tracking-widest border border-blue-500/20 mb-2">
            ${t("timerModeSetting") || "⏱️ Timer Mode Setting"}
          </div>
          <h3 class="text-xl font-black text-white">${t("setQuizTimerDuration") || "Set Quiz Timer Duration"}</h3>
          <p class="text-xs text-slate-400 mt-1 font-medium">${t("customizeTimerHelp") || "Customize hours, minutes, and seconds for creating a quiz"}</p>
        </div>

        <!-- Timer Displays & Selection Columns -->
        <div class="w-full bg-[#1a202c]/90 rounded-2xl p-4 border border-slate-700/60 mb-6 shadow-inner">
          <div class="grid grid-cols-3 gap-2 text-center">
            
            <!-- Hours Column -->
            <div class="flex flex-col items-center">
              <div class="px-2 py-1 rounded-lg bg-slate-800/80 text-slate-300 text-xs font-black uppercase tracking-wider mb-3 w-full text-center">
                <span id="display-hours">${hours}</span> ${t("hoursLabel") || "hours"}
              </div>
              <div class="flex flex-col items-center gap-1.5 w-full">
                <button type="button" id="btn-hours-up" class="w-full h-9 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 font-bold text-base transition-all flex items-center justify-center cursor-pointer">▲</button>
                <input type="number" id="input-hours" min="0" max="24" value="${hours}" class="w-full h-12 bg-slate-900 border border-slate-700 rounded-xl text-center font-black text-xl text-white outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 transition-all" />
                <button type="button" id="btn-hours-down" class="w-full h-9 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 font-bold text-base transition-all flex items-center justify-center cursor-pointer">▼</button>
              </div>
            </div>

            <!-- Minutes Column -->
            <div class="flex flex-col items-center">
              <div class="px-2 py-1 rounded-lg bg-slate-800/80 text-slate-300 text-xs font-black uppercase tracking-wider mb-3 w-full text-center">
                <span id="display-minutes">${minutes}</span> ${t("minLabel") || "min"}
              </div>
              <div class="flex flex-col items-center gap-1.5 w-full">
                <button type="button" id="btn-min-up" class="w-full h-9 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 font-bold text-base transition-all flex items-center justify-center cursor-pointer">▲</button>
                <input type="number" id="input-minutes" min="0" max="59" value="${minutes}" class="w-full h-12 bg-slate-900 border border-slate-700 rounded-xl text-center font-black text-xl text-white outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 transition-all" />
                <button type="button" id="btn-min-down" class="w-full h-9 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 font-bold text-base transition-all flex items-center justify-center cursor-pointer">▼</button>
              </div>
            </div>

            <!-- Seconds Column -->
            <div class="flex flex-col items-center">
              <div class="px-2 py-1 rounded-lg bg-slate-800/80 text-slate-300 text-xs font-black uppercase tracking-wider mb-3 w-full text-center">
                <span id="display-seconds">${seconds}</span> ${t("secLabel") || "sec"}
              </div>
              <div class="flex flex-col items-center gap-1.5 w-full">
                <button type="button" id="btn-sec-up" class="w-full h-9 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 font-bold text-base transition-all flex items-center justify-center cursor-pointer">▲</button>
                <input type="number" id="input-seconds" min="0" max="59" value="${seconds}" class="w-full h-12 bg-slate-900 border border-slate-700 rounded-xl text-center font-black text-xl text-white outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 transition-all" />
                <button type="button" id="btn-sec-down" class="w-full h-9 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 font-bold text-base transition-all flex items-center justify-center cursor-pointer">▼</button>
              </div>
            </div>

          </div>
        </div>

        <!-- Quick Presets -->
        <div class="w-full space-y-2 mb-6">
          <div class="text-[11px] font-extrabold uppercase text-slate-400 tracking-wider text-center">${t("quickPresets") || "Quick Presets:"}</div>
          <div class="grid grid-cols-4 gap-1.5">
            <button type="button" data-preset="30" class="preset-btn py-1.5 px-2 bg-slate-800/90 hover:bg-blue-600 rounded-xl text-[11px] font-bold text-slate-200 transition-all cursor-pointer">30 ${t("secLabel") || "Sec"}</button>
            <button type="button" data-preset="60" class="preset-btn py-1.5 px-2 bg-slate-800/90 hover:bg-blue-600 rounded-xl text-[11px] font-bold text-slate-200 transition-all cursor-pointer">1 ${t("minLabel") || "Min"}</button>
            <button type="button" data-preset="300" class="preset-btn py-1.5 px-2 bg-slate-800/90 hover:bg-blue-600 rounded-xl text-[11px] font-bold text-slate-200 transition-all cursor-pointer">5 ${t("minLabel") || "Min"}</button>
            <button type="button" data-preset="900" class="preset-btn py-1.5 px-2 bg-slate-800/90 hover:bg-blue-600 rounded-xl text-[11px] font-bold text-slate-200 transition-all cursor-pointer">15 ${t("minLabel") || "Min"}</button>
          </div>
        </div>

        <!-- Bottom Actions (iOS Style Circular Buttons) -->
        <div class="flex items-center justify-around w-full pt-2">
          
          <!-- Cancel Button (X icon in dark circle) -->
          <button id="cancel-timer-btn" type="button" class="w-14 h-14 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center text-xl font-bold shadow-lg transition-all active:scale-90 cursor-pointer" title="${t("cancel") || "Cancel"}">
            ✕
          </button>

          <!-- Start / Save Button (Play icon in green circle) -->
          <button id="confirm-timer-btn" type="button" class="w-14 h-14 rounded-full bg-emerald-700 hover:bg-emerald-600 text-white flex items-center justify-center text-2xl font-black shadow-lg shadow-emerald-700/40 transition-all active:scale-90 cursor-pointer" title="${t("saveTimerSettings") || "Save Timer Settings"}">
            ▶
          </button>

        </div>
      </div>
    `;
  }

  modal.innerHTML = renderModal();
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

  const updateUI = () => {
    const hDisp = modal.querySelector("#display-hours");
    const mDisp = modal.querySelector("#display-minutes");
    const sDisp = modal.querySelector("#display-seconds");
    const hInput = modal.querySelector("#input-hours");
    const mInput = modal.querySelector("#input-minutes");
    const sInput = modal.querySelector("#input-seconds");

    if (hDisp) hDisp.textContent = hours;
    if (mDisp) mDisp.textContent = minutes;
    if (sDisp) sDisp.textContent = seconds;
    if (hInput) hInput.value = hours;
    if (mInput) mInput.value = minutes;
    if (sInput) sInput.value = seconds;
  };

  // Up/Down Button Event Listeners
  modal.querySelector("#btn-hours-up")?.addEventListener("click", () => {
    hours = Math.min(24, hours + 1);
    updateUI();
  });
  modal.querySelector("#btn-hours-down")?.addEventListener("click", () => {
    hours = Math.max(0, hours - 1);
    updateUI();
  });

  modal.querySelector("#btn-min-up")?.addEventListener("click", () => {
    minutes = (minutes + 1) % 60;
    updateUI();
  });
  modal.querySelector("#btn-min-down")?.addEventListener("click", () => {
    minutes = (minutes - 1 + 60) % 60;
    updateUI();
  });

  modal.querySelector("#btn-sec-up")?.addEventListener("click", () => {
    seconds = (seconds + 1) % 60;
    updateUI();
  });
  modal.querySelector("#btn-sec-down")?.addEventListener("click", () => {
    seconds = (seconds - 1 + 60) % 60;
    updateUI();
  });

  // Direct Input Listeners
  modal.querySelector("#input-hours")?.addEventListener("input", (e) => {
    hours = Math.max(0, Math.min(24, parseInt(e.target.value, 10) || 0));
    updateUI();
  });
  modal.querySelector("#input-minutes")?.addEventListener("input", (e) => {
    minutes = Math.max(0, Math.min(59, parseInt(e.target.value, 10) || 0));
    updateUI();
  });
  modal.querySelector("#input-seconds")?.addEventListener("input", (e) => {
    seconds = Math.max(0, Math.min(59, parseInt(e.target.value, 10) || 0));
    updateUI();
  });

  // Quick Presets
  modal.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const totalSecs = parseInt(btn.dataset.preset, 10) || 30;
      hours = Math.floor(totalSecs / 3600);
      minutes = Math.floor((totalSecs % 3600) / 60);
      seconds = totalSecs % 60;
      updateUI();
    });
  });

  // Action Buttons
  modal.querySelector("#cancel-timer-btn")?.addEventListener("click", () => {
    closeModal();
    if (typeof onCancel === "function") onCancel();
  });

  modal.querySelector("#confirm-timer-btn")?.addEventListener("click", () => {
    const totalSecs = computeTotalSeconds();
    if (totalSecs <= 0) {
      alert("⚠️ Please set a timer duration greater than 0 seconds.");
      return;
    }
    closeModal();
    if (typeof onConfirm === "function") {
      onConfirm({
        hours,
        minutes,
        seconds,
        totalSeconds: totalSecs,
        enabled: true
      });
    }
  });
}
