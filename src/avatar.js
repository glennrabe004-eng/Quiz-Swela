import { t } from "./i18n.js";

export const AVATAR_PRESETS = [
  { id: 'owl', name: 'Matalinong Kuwago', emoji: '🦉', bg: 'bg-amber-500' },
  { id: 'grad', name: 'Graduate Scholar', emoji: '🎓', bg: 'bg-blue-600' },
  { id: 'rocket', name: 'Astro Scholar', emoji: '🚀', bg: 'bg-purple-600' },
  { id: 'lightning', name: 'Genius Spark', emoji: '⚡', bg: 'bg-yellow-500' },
  { id: 'fox', name: 'Wais na Bos', emoji: '🦊', bg: 'bg-orange-500' },
  { id: 'cat', name: 'Pusa Learner', emoji: '🐱', bg: 'bg-pink-500' },
  { id: 'lion', name: 'Kampeon', emoji: '🦁', bg: 'bg-emerald-600' },
  { id: 'panda', name: 'Sipag Panda', emoji: '🐼', bg: 'bg-teal-600' },
  { id: 'tiger', name: 'Matapang na Tiko', emoji: '🐯', bg: 'bg-red-500' },
  { id: 'unicorn', name: 'Magic Scholar', emoji: '🦄', bg: 'bg-indigo-500' }
];

export function getUserAvatar() {
  return localStorage.getItem("quizswela_avatar") || "🦉";
}

export function getUserCustomAvatar() {
  return localStorage.getItem("quizswela_custom_avatar") || null;
}

export function setUserAvatar(avatarEmoji) {
  localStorage.setItem("quizswela_avatar", avatarEmoji);
  localStorage.removeItem("quizswela_custom_avatar");
}

export function setCustomAvatar(dataUrl) {
  localStorage.setItem("quizswela_custom_avatar", dataUrl);
}

export function getAvatarRenderHtml(sizeClass = "w-9 h-9 text-xl") {
  const custom = getUserCustomAvatar();
  if (custom) {
    return `<img src="${custom}" alt="Profile avatar" class="${sizeClass} rounded-full object-cover border-2 border-[#3874FF] shadow-sm" />`;
  }
  const emoji = getUserAvatar();
  return `<div class="${sizeClass} rounded-full bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center font-bold shadow-sm">${emoji}</div>`;
}

function getLocalDateString(d = new Date()) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function updateStreakCount() {
  const now = new Date();
  const todayStr = getLocalDateString(now);

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = getLocalDateString(yesterday);

  const lastDateStr = localStorage.getItem("quizswela_streak_date");
  let streak = parseInt(localStorage.getItem("quizswela_streak_count") || "1", 10);

  if (!lastDateStr) {
    streak = 1;
  } else if (lastDateStr === yesterdayStr) {
    streak += 1;
  } else if (lastDateStr !== todayStr) {
    streak = 1;
  }

  localStorage.setItem("quizswela_streak_date", todayStr);
  localStorage.setItem("quizswela_streak_count", streak.toString());
  localStorage.setItem("quizswela_last_active_time", now.getTime().toString());
  return streak;
}

export function getStreakCount() {
  return parseInt(localStorage.getItem("quizswela_streak_count") || "1", 10);
}

/**
 * Show Profile & Interactive Photo Editor Modal
 */
export function showProfileModal({ currentName, currentEmail, onSave }) {
  document.getElementById("profile-modal")?.remove();

  const currentAvatarEmoji = getUserAvatar();
  let selectedAvatarEmoji = currentAvatarEmoji;
  let customImageBase64 = getUserCustomAvatar();
  let stagedCustomAvatar = customImageBase64;

  const currentBio = localStorage.getItem("quizswela_bio") || "Mag-aaral nang mabuti para sa magandang kinabukasan! 🎓";

  const modal = document.createElement("div");
  modal.id = "profile-modal";
  modal.className = "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fade-in overflow-y-auto";

  modal.innerHTML = `
    <div class="bg-[var(--bg-card)] text-[var(--text-main)] rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-[var(--border-main)] modal-card transform transition-all duration-300 scale-95 opacity-0 my-auto">
      
      <!-- Header -->
      <div class="bg-[var(--bg-subtle)] p-5 text-[var(--text-main)] flex items-center justify-between border-b border-[var(--border-main)]">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-12 h-12 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-main)] flex items-center justify-center font-bold text-2xl shadow-inner overflow-hidden shrink-0" id="profile-avatar-preview">
            ${stagedCustomAvatar ? `<img src="${stagedCustomAvatar}" class="w-full h-full object-cover"/>` : currentAvatarEmoji}
          </div>
          <div class="min-w-0">
            <h3 class="font-extrabold text-lg leading-tight truncate text-[var(--text-main)]">${t("profileSettings")}</h3>
            <p class="text-xs text-[var(--text-muted)] truncate">${currentEmail || "Mag-aaral"}</p>
          </div>
        </div>
        <button id="close-profile-modal" class="w-9 h-9 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] font-bold transition-colors cursor-pointer border border-[var(--border-main)]" aria-label="Close modal">✕</button>
      </div>

      <div class="p-5 sm:p-6 space-y-5 max-h-[80vh] overflow-y-auto">
        <!-- Display Name -->
        <div>
          <label class="block text-xs font-black text-[var(--text-muted)] uppercase tracking-wider mb-2">${t("displayName")}</label>
          <input id="profile-name-input" type="text" value="${currentName || ''}" class="w-full h-11 px-4 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl text-[var(--text-main)] font-bold focus:ring-2 focus:ring-[var(--accent-primary)] outline-none text-sm transition-all" placeholder="e.g. Glenn Dev" />
        </div>

        <!-- Bio Motto -->
        <div>
          <label class="block text-xs font-black text-[var(--text-muted)] uppercase tracking-wider mb-2">${t("myMottoBio")}</label>
          <input id="profile-bio-input" type="text" value="${currentBio}" class="w-full h-11 px-4 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl text-[var(--text-main)] font-medium text-xs focus:ring-2 focus:ring-[var(--accent-primary)] outline-none transition-all" placeholder="Isulat ang iyong paboritong motto..." />
        </div>

        <!-- Custom Photo Upload & Interactive Editor Area -->
        <div class="p-4 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-main)] space-y-4">
          <div class="flex items-center justify-between">
            <label class="block text-xs font-black text-[var(--text-muted)] uppercase tracking-wider">
              ${t("uploadCustomAvatar")}
            </label>
            <input type="file" id="custom-avatar-file" accept="image/jpeg,image/png,image/webp" class="hidden" />
            <button type="button" id="trigger-upload-btn" class="px-4 py-2 bg-[var(--accent-primary)] hover:opacity-90 text-white rounded-xl font-bold text-xs transition-all flex items-center gap-2 cursor-pointer shadow-sm active:scale-95">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
              <span>${t("chooseImage")}</span>
            </button>
          </div>

          <!-- Interactive Photo Cropper Container (Hidden until file selected) -->
          <div id="image-editor-workspace" class="hidden space-y-4 pt-2 border-t border-[var(--border-main)]">
            
            <div class="text-center space-y-1">
              <span class="text-xs font-bold text-[var(--accent-primary)] block">✋ Drag image to reposition inside circle</span>
              <span class="text-[11px] text-[var(--text-muted)] block">Use buttons or slider to zoom</span>
            </div>

            <!-- Canvas Viewport Wrapper -->
            <div class="relative w-[260px] h-[260px] mx-auto rounded-2xl overflow-hidden bg-black/60 border border-[var(--border-main)] flex items-center justify-center select-none touch-none cursor-grab active:cursor-grabbing shadow-inner" id="cropper-viewport">
              <canvas id="editor-crop-canvas" width="260" height="260" class="w-[260px] h-[260px] block"></canvas>
            </div>

            <!-- Zoom Controls Bar -->
            <div class="space-y-3 bg-[var(--bg-card)] p-3 rounded-xl border border-[var(--border-main)]">
              <div class="flex items-center justify-between gap-2">
                <button type="button" id="zoom-out-btn" class="w-9 h-9 bg-[var(--bg-subtle)] hover:opacity-80 text-[var(--text-main)] rounded-xl font-black text-base flex items-center justify-center transition-all cursor-pointer shadow-xs active:scale-95" title="Zoom Out">-</button>
                
                <input type="range" id="zoom-slider" min="1" max="3" step="0.01" value="1" class="flex-1 h-2 bg-[var(--input-bg)] rounded-lg appearance-none cursor-pointer accent-[var(--accent-primary)]" />

                <button type="button" id="zoom-in-btn" class="w-9 h-9 bg-[var(--bg-subtle)] hover:opacity-80 text-[var(--text-main)] rounded-xl font-black text-base flex items-center justify-center transition-all cursor-pointer shadow-xs active:scale-95" title="Zoom In">+</button>

                <span id="zoom-level-text" class="text-xs font-black text-[var(--text-main)] min-w-[44px] text-right">100%</span>
              </div>

              <!-- Reset & Apply Action Bar -->
              <div class="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-main)]">
                <button type="button" id="reset-crop-btn" class="px-3 py-2 bg-[var(--bg-subtle)] hover:opacity-80 text-[var(--text-muted)] font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-1.5">
                  <span>🔄 Reset</span>
                </button>

                <div class="flex items-center gap-2">
                  <button type="button" id="cancel-crop-btn" class="px-3 py-2 bg-[var(--bg-card)] border border-[var(--border-main)] text-[var(--text-muted)] font-bold text-xs rounded-xl transition-all cursor-pointer">
                    ✕ Cancel
                  </button>
                  <button type="button" id="apply-crop-btn" class="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-1.5 active:scale-95">
                    <span>✓ Apply Photo</span>
                  </button>
                </div>
              </div>
            </div>

          </div>
        </div>

        <!-- Avatar Emoji Presets -->
        <div>
          <label class="block text-xs font-black text-[var(--text-muted)] uppercase tracking-wider mb-3">${t("orChoosePreset")}</label>
          <div class="grid grid-cols-5 gap-2.5">
            ${AVATAR_PRESETS.map((av) => `
              <button type="button" data-avatar="${av.emoji}" class="avatar-option p-2.5 rounded-xl border ${selectedAvatarEmoji === av.emoji && !stagedCustomAvatar ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/20 ring-2 ring-[var(--accent-primary)]' : 'border-[var(--border-main)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-card)]'} flex items-center justify-center text-2xl transition-all cursor-pointer" title="${av.name}">
                ${av.emoji}
              </button>
            `).join('')}
          </div>
        </div>

        <!-- Submit Profile Button -->
        <button id="save-profile-btn" class="w-full py-3.5 px-4 bg-[var(--accent-primary)] hover:opacity-90 text-white font-extrabold text-sm rounded-xl active:scale-95 transition-all shadow-md cursor-pointer flex items-center justify-center gap-2">
          <span>${t("saveProfile")} →</span>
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

  document.getElementById("close-profile-modal")?.addEventListener("click", closeModal);

  // Custom File Upload & Interactive Canvas Cropper Setup
  const fileInput = document.getElementById("custom-avatar-file");
  const triggerBtn = document.getElementById("trigger-upload-btn");
  const workspace = document.getElementById("image-editor-workspace");
  const canvas = document.getElementById("editor-crop-canvas");
  const viewport = document.getElementById("cropper-viewport");
  const zoomSlider = document.getElementById("zoom-slider");
  const zoomText = document.getElementById("zoom-level-text");
  const zoomInBtn = document.getElementById("zoom-in-btn");
  const zoomOutBtn = document.getElementById("zoom-out-btn");
  const resetBtn = document.getElementById("reset-crop-btn");
  const applyBtn = document.getElementById("apply-crop-btn");
  const cancelBtn = document.getElementById("cancel-crop-btn");
  const preview = document.getElementById("profile-avatar-preview");

  let loadedImg = null;
  let baseScale = 1.0;
  let currentScale = 1.0;
  let minScale = 1.0;
  let maxScale = 3.5;
  let posX = 0;
  let posY = 0;
  let isDragging = false;
  let startX = 0;
  let startY = 0;
  let initialTouchDist = 0;

  // Viewport metrics: canvas size 260x260, circle diameter 220, offset margin 20
  const CANVAS_SIZE = 260;
  const CROP_DIAMETER = 220;
  const CROP_OFFSET = (CANVAS_SIZE - CROP_DIAMETER) / 2; // 20px

  const clampPosition = () => {
    if (!loadedImg) return;
    const scaledW = loadedImg.naturalWidth * currentScale;
    const scaledH = loadedImg.naturalHeight * currentScale;

    // Minimum X: right edge of scaled image must cover right edge of circle (CROP_OFFSET + CROP_DIAMETER)
    const minX = CROP_OFFSET + CROP_DIAMETER - scaledW;
    const maxX = CROP_OFFSET;

    const minY = CROP_OFFSET + CROP_DIAMETER - scaledH;
    const maxY = CROP_OFFSET;

    posX = Math.min(Math.max(posX, minX), maxX);
    posY = Math.min(Math.max(posY, minY), maxY);
  };

  const renderCanvas = () => {
    if (!canvas || !loadedImg) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // 1. Draw transformed image
    ctx.save();
    const scaledW = loadedImg.naturalWidth * currentScale;
    const scaledH = loadedImg.naturalHeight * currentScale;
    ctx.drawImage(loadedImg, posX, posY, scaledW, scaledH);
    ctx.restore();

    // 2. Draw dark translucent overlay around crop circle
    ctx.save();
    ctx.fillStyle = "rgba(11, 19, 32, 0.75)";
    ctx.beginPath();
    ctx.rect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    ctx.arc(CANVAS_SIZE / 2, CANVAS_SIZE / 2, CROP_DIAMETER / 2, 0, Math.PI * 2, true);
    ctx.fill();
    ctx.restore();

    // 3. Draw bright blue circular crop border
    ctx.save();
    ctx.strokeStyle = "#3874FF";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(CANVAS_SIZE / 2, CANVAS_SIZE / 2, CROP_DIAMETER / 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };

  const setScale = (newScale) => {
    if (!loadedImg) return;
    const oldScale = currentScale;
    currentScale = Math.min(Math.max(newScale, minScale), maxScale);

    // Zoom towards circle center
    const centerPoint = CANVAS_SIZE / 2;
    const ratio = currentScale / oldScale;
    posX = centerPoint - (centerPoint - posX) * ratio;
    posY = centerPoint - (centerPoint - posY) * ratio;

    clampPosition();
    renderCanvas();

    // Sync UI controls
    if (zoomSlider) {
      zoomSlider.min = minScale.toFixed(3);
      zoomSlider.max = maxScale.toFixed(3);
      zoomSlider.value = currentScale.toFixed(3);
    }
    if (zoomText) {
      const percentage = Math.round((currentScale / baseScale) * 100);
      zoomText.textContent = `${percentage}%`;
    }
  };

  const resetEditor = () => {
    if (!loadedImg) return;
    baseScale = Math.max(CROP_DIAMETER / loadedImg.naturalWidth, CROP_DIAMETER / loadedImg.naturalHeight);
    minScale = baseScale;
    maxScale = baseScale * 3.5;
    currentScale = baseScale;

    posX = (CANVAS_SIZE - loadedImg.naturalWidth * currentScale) / 2;
    posY = (CANVAS_SIZE - loadedImg.naturalHeight * currentScale) / 2;

    clampPosition();
    renderCanvas();

    if (zoomSlider) {
      zoomSlider.min = minScale.toFixed(3);
      zoomSlider.max = maxScale.toFixed(3);
      zoomSlider.value = currentScale.toFixed(3);
    }
    if (zoomText) {
      zoomText.textContent = `100%`;
    }
  };

  triggerBtn?.addEventListener("click", () => fileInput?.click());

  fileInput?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Mangyaring pumili ng totoong larawan (JPG, PNG, o WebP).");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        loadedImg = img;
        workspace?.classList.remove("hidden");
        resetEditor();
      };
      img.onerror = () => {
        alert("Hindi mabasa ang napiling larawan. Subukang pumili ng ibang file.");
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  });

  // Mouse Dragging Handlers
  viewport?.addEventListener("mousedown", (e) => {
    if (!loadedImg) return;
    isDragging = true;
    startX = e.clientX - posX;
    startY = e.clientY - posY;
  });

  window.addEventListener("mousemove", (e) => {
    if (!isDragging || !loadedImg) return;
    posX = e.clientX - startX;
    posY = e.clientY - startY;
    clampPosition();
    renderCanvas();
  });

  window.addEventListener("mouseup", () => {
    isDragging = false;
  });

  // Mobile Touch Dragging & Pinch Zoom Handlers
  viewport?.addEventListener("touchstart", (e) => {
    if (!loadedImg) return;
    if (e.touches.length === 1) {
      isDragging = true;
      startX = e.touches[0].clientX - posX;
      startY = e.touches[0].clientY - posY;
    } else if (e.touches.length === 2) {
      isDragging = false;
      initialTouchDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
    }
  }, { passive: true });

  viewport?.addEventListener("touchmove", (e) => {
    if (!loadedImg) return;
    if (e.touches.length === 1 && isDragging) {
      posX = e.touches[0].clientX - startX;
      posY = e.touches[0].clientY - startY;
      clampPosition();
      renderCanvas();
    } else if (e.touches.length === 2) {
      const currentDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      if (initialTouchDist > 0) {
        const factor = currentDist / initialTouchDist;
        setScale(currentScale * factor);
        initialTouchDist = currentDist;
      }
    }
  }, { passive: true });

  viewport?.addEventListener("touchend", () => {
    isDragging = false;
    initialTouchDist = 0;
  });

  // Zoom Controls Event Bindings
  zoomSlider?.addEventListener("input", (e) => {
    setScale(parseFloat(e.target.value));
  });

  zoomInBtn?.addEventListener("click", () => {
    setScale(currentScale * 1.15);
  });

  zoomOutBtn?.addEventListener("click", () => {
    setScale(currentScale / 1.15);
  });

  resetBtn?.addEventListener("click", resetEditor);

  cancelBtn?.addEventListener("click", () => {
    workspace?.classList.add("hidden");
    if (fileInput) fileInput.value = "";
  });

  // Crop & Apply High-Res 512x512 Avatar
  applyBtn?.addEventListener("click", () => {
    if (!loadedImg) return;

    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = 512;
    exportCanvas.height = 512;
    const ctx = exportCanvas.getContext("2d");

    // Source coordinates inside loadedImg
    const sourceX = (CROP_OFFSET - posX) / currentScale;
    const sourceY = (CROP_OFFSET - posY) / currentScale;
    const sourceSize = CROP_DIAMETER / currentScale;

    // Draw circular clip on 512x512 canvas
    ctx.save();
    ctx.beginPath();
    ctx.arc(256, 256, 256, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(loadedImg, sourceX, sourceY, sourceSize, sourceSize, 0, 0, 512, 512);
    ctx.restore();

    stagedCustomAvatar = exportCanvas.toDataURL("image/jpeg", 0.92);
    if (preview) {
      preview.innerHTML = `<img src="${stagedCustomAvatar}" class="w-full h-full object-cover"/>`;
    }

    workspace?.classList.add("hidden");
  });

  // Preset Avatar Selection
  modal.querySelectorAll("[data-avatar]").forEach((btn) => {
    btn.addEventListener("click", () => {
      stagedCustomAvatar = null;
      workspace?.classList.add("hidden");
      modal.querySelectorAll("[data-avatar]").forEach(b => {
        b.classList.remove("border-[#3874FF]", "bg-[#2563EB]/20", "ring-2", "ring-[#3874FF]");
        b.classList.add("border-[#26354F]", "bg-[#0B1320]");
      });
      btn.classList.remove("border-[#26354F]", "bg-[#0B1320]");
      btn.classList.add("border-[#3874FF]", "bg-[#2563EB]/20", "ring-2", "ring-[#3874FF]");
      selectedAvatarEmoji = btn.getAttribute("data-avatar");
      if (preview) preview.innerHTML = selectedAvatarEmoji;
    });
  });

  // Save Profile Handler
  document.getElementById("save-profile-btn")?.addEventListener("click", () => {
    const newName = document.getElementById("profile-name-input")?.value.trim() || currentName;
    const newBio = document.getElementById("profile-bio-input")?.value.trim() || "Mag-aaral nang mabuti para sa magandang kinabukasan! 🎓";
    localStorage.setItem("quizswela_bio", newBio);

    if (stagedCustomAvatar) {
      setCustomAvatar(stagedCustomAvatar);
      closeModal();
      if (typeof onSave === "function") {
        onSave({ name: newName, bio: newBio, avatar: selectedAvatarEmoji, customAvatar: stagedCustomAvatar });
      }
    } else {
      setUserAvatar(selectedAvatarEmoji);
      closeModal();
      if (typeof onSave === "function") {
        onSave({ name: newName, bio: newBio, avatar: selectedAvatarEmoji, customAvatar: null });
      }
    }
  });
}
