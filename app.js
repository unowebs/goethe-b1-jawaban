/* Logika aplikasi Lembar Jawaban & Penilaian Goethe B1 */

(function () {
  "use strict";

  const STORAGE_KEY = "goethe_b1_answer_sheet_v1";
  const TESSERACT_CDN = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
  const Data = window.GoetheB1Data;

  // Deteksi otomatis server lokal (berjalan di localhost maupun IP Wi-Fi untuk HP)
  let serverAvailable = false;
  let serverCheckPromise = null;

  function detectLocalServer() {
    if (
      window.location.protocol === "file:" ||
      window.location.hostname.endsWith(".github.io")
    ) {
      return Promise.resolve(false);
    }
    if (serverCheckPromise) return serverCheckPromise;
    serverCheckPromise = fetch(`${window.location.origin}/api/health`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        serverAvailable = Boolean(json && json.ok && json.server === "GoetheB1-AnswerSheet");
        return serverAvailable;
      })
      .catch(() => {
        serverAvailable = false;
        return false;
      });
    return serverCheckPromise;
  }

  function createDefaultState() {
    return {
      activeView: "lesen",
      theme: "light",
      modules: {
        lesen: { title: "", mode: "answer", locked: false, answers: {}, keys: {}, sectionsData: {} },
        horen: {
          title: "",
          mode: "answer",
          locked: false,
          youtubeUrl: "",
          youtubeCollapsed: false,
          youtubeFollowScroll: true,
          youtubeCompact: false,
          answers: {},
          keys: {}
        }
      },
      history: []
    };
  }

  function loadState() {
    const fallback = createDefaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        activeView: ["lesen", "horen", "tabel", "riwayat"].includes(parsed.activeView)
          ? parsed.activeView
          : "lesen",
        theme: parsed.theme === "dark" ? "dark" : "light",
        modules: {
          lesen: {
            title: String(parsed.modules?.lesen?.title || ""),
            mode: ["answer", "key", "result"].includes(parsed.modules?.lesen?.mode)
              ? parsed.modules.lesen.mode
              : "answer",
            locked: Boolean(parsed.modules?.lesen?.locked),
            answers: parsed.modules?.lesen?.answers || {},
            keys: parsed.modules?.lesen?.keys || {},
            sectionsData: parsed.modules?.lesen?.sectionsData || {}
          },
          horen: {
            title: String(parsed.modules?.horen?.title || ""),
            mode: ["answer", "key", "result"].includes(parsed.modules?.horen?.mode)
              ? parsed.modules.horen.mode
              : "answer",
            locked: Boolean(parsed.modules?.horen?.locked),
            youtubeUrl: String(parsed.modules?.horen?.youtubeUrl || ""),
            youtubeCollapsed: Boolean(parsed.modules?.horen?.youtubeCollapsed),
            youtubeFollowScroll: parsed.modules?.horen?.youtubeFollowScroll !== false,
            youtubeCompact: Boolean(parsed.modules?.horen?.youtubeCompact),
            answers: parsed.modules?.horen?.answers || {},
            keys: parsed.modules?.horen?.keys || {}
          }
        },
        history: Array.isArray(parsed.history) ? parsed.history : []
      };
    } catch (_) {
      return fallback;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Abaikan jika storage diblokir browser
    }
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  let state = loadState();
  let lastActiveExam = state.activeView === "horen" ? "horen" : "lesen";

  // Timer State
  const timerState = {
    mode: "countdown", // "countdown" | "stopwatch"
    running: false,
    seconds: Data.EXAM_MODULES[lastActiveExam].recommendedMinutes * 60,
    intervalId: null,
    notifiedExpired: false
  };

  // Camera & OCR State
  const canScreenCapture = Boolean(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
  let cameraStream = null;
  let tesseractPromise = null;
  let ocrBusy = false;

  // Lesen Section Photos & OCR State (gambar terkompresi disimpan di IndexedDB agar tidak membebani localStorage)
  const PHOTO_DB_NAME = "goethe_b1_photos_v1";
  const PHOTO_STORE_NAME = "section_photos";
  let sectionPhotos = {};
  const sectionScanStatus = {};
  let activeSectionTarget = { sectionId: "lesen-t1", append: false };
  let lesenCameraStream = null;

  function openPhotoDb() {
    if (!window.indexedDB) return Promise.resolve(null);
    return new Promise((resolve) => {
      try {
        const req = window.indexedDB.open(PHOTO_DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(PHOTO_STORE_NAME)) {
            db.createObjectStore(PHOTO_STORE_NAME);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  }

  async function saveSectionPhotosToDb(secId, photos) {
    const db = await openPhotoDb();
    if (!db) return;
    try {
      const tx = db.transaction(PHOTO_STORE_NAME, "readwrite");
      const store = tx.objectStore(PHOTO_STORE_NAME);
      if (photos && photos.length > 0) {
        store.put(photos, secId);
      } else {
        store.delete(secId);
      }
    } catch (_) {
      // Abaikan jika IndexedDB tidak tersedia
    }
  }

  async function loadAllSectionPhotosFromDb() {
    const db = await openPhotoDb();
    if (!db) return;
    try {
      const tx = db.transaction(PHOTO_STORE_NAME, "readonly");
      const store = tx.objectStore(PHOTO_STORE_NAME);
      const req = store.openCursor();
      const loaded = {};
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          if (Array.isArray(cursor.value)) {
            loaded[cursor.key] = cursor.value;
          }
          cursor.continue();
        } else {
          sectionPhotos = loaded;
          if (Object.keys(loaded).length > 0 && state.activeView === "lesen") {
            renderExamView();
          }
        }
      };
    } catch (_) {
      // Abaikan jika gagal membaca DB
    }
  }

  // YouTube Player State
  let ytApiPromise = null;
  let ytPlayer = null;
  let loadedVideoKey = "";
  let checkedYouTubeKey = "";
  let ytFloatRafId = null;

  // YouTube Dock Drag & Resize State
  const ytDockPos = { left: null, top: null, width: null }; // posisi & lebar bebas saat is-free-positioned
  const YT_SIZE_PRESETS = { S: 240, M: 390, L: 560 };       // lebar dalam px
  let ytCurrentSizePreset = "M";
  let ytDragState = null;   // { startX, startY, startLeft, startTop }
  let ytResizeState = null; // { startX, startY, startWidth, startHeight }

  // DOM References
  const el = {
    topbar: document.getElementById("topbar"),
    navTabs: document.querySelectorAll(".nav-tab"),
    navCountLesen: document.getElementById("nav-count-lesen"),
    navCountHoren: document.getElementById("nav-count-horen"),
    navCountHistory: document.getElementById("nav-count-history"),

    examView: document.getElementById("exam-view"),
    tabelView: document.getElementById("tabel-view"),
    riwayatView: document.getElementById("riwayat-view"),

    testTitleInput: document.getElementById("test-title-input"),
    modeButtons: document.querySelectorAll(".mode-btn"),
    progressLabel: document.getElementById("progress-label"),
    keyProgressLabel: document.getElementById("key-progress-label"),
    progressFill: document.getElementById("progress-fill"),
    teilJumpBar: document.getElementById("teil-jump-bar"),

    lockedBanner: document.getElementById("locked-banner"),
    retakeFromBannerBtn: document.getElementById("retake-from-banner-btn"),
    viewResultFromBannerBtn: document.getElementById("view-result-from-banner-btn"),

    youtubeCard: document.getElementById("youtube-card"),
    toggleYoutubeFollowBtn: document.getElementById("toggle-youtube-follow-btn"),
    toggleYoutubeBodyBtn: document.getElementById("toggle-youtube-body-btn"),
    youtubeBody: document.getElementById("youtube-body"),
    youtubeUrlInput: document.getElementById("youtube-url-input"),
    loadYoutubeBtn: document.getElementById("load-youtube-btn"),
    clearYoutubeBtn: document.getElementById("clear-youtube-btn"),
    youtubeFeedback: document.getElementById("youtube-feedback"),
    youtubeFileWarning: document.getElementById("youtube-file-warning"),
    youtubePlayerWrap: document.getElementById("youtube-player-wrap"),
    ytStickyPlaceholder: document.getElementById("yt-sticky-placeholder"),
    ytPlayerDock: document.getElementById("yt-player-dock"),
    ytDockJumpEndBtn: document.getElementById("yt-dock-jump-end-btn"),
    ytDockScanBtn: document.getElementById("yt-dock-scan-btn"),
    ytDockCompactBtn: document.getElementById("yt-dock-compact-btn"),
    ytDockCloseBtn: document.getElementById("yt-dock-close-btn"),
    ytResizeHandle: document.getElementById("yt-resize-handle"),
    ytPlayerHost: document.getElementById("yt-player-host"),
    ytJumpEndBtn: document.getElementById("yt-jump-end-btn"),
    ytScanScreenBtn: document.getElementById("yt-scan-screen-btn"),
    ytAutoStatus: document.getElementById("yt-auto-status"),
    ytOpenExternalLink: document.getElementById("yt-open-external-link"),
    ytGoToScanBtn: document.getElementById("yt-go-to-scan-btn"),

    pasteKeyCard: document.getElementById("paste-key-card"),
    togglePasteHelp: document.getElementById("toggle-paste-help"),
    pasteHelpBox: document.getElementById("paste-help-box"),
    openCameraBtn: document.getElementById("open-camera-btn"),
    scanScreenBtn: document.getElementById("scan-screen-btn"),
    ocrFileLabel: document.getElementById("ocr-file-label"),
    ocrFileInput: document.getElementById("ocr-file-input"),
    ocrEnvWarning: document.getElementById("ocr-env-warning"),
    cameraBox: document.getElementById("camera-box"),
    cameraVideo: document.getElementById("camera-video"),
    capturePhotoBtn: document.getElementById("capture-photo-btn"),
    closeCameraBtn: document.getElementById("close-camera-btn"),
    ocrCanvas: document.getElementById("ocr-canvas"),
    ocrPreviewWrap: document.getElementById("ocr-preview-wrap"),
    ocrPreviewImg: document.getElementById("ocr-preview-img"),
    ocrStatusText: document.getElementById("ocr-status-text"),

    pasteKeyTextarea: document.getElementById("paste-key-textarea"),
    applyPasteKeyBtn: document.getElementById("apply-paste-key-btn"),
    clearKeyBtn: document.getElementById("clear-key-btn"),
    pasteFeedback: document.getElementById("paste-feedback"),

    resultPanel: document.getElementById("result-panel"),
    questionsContainer: document.getElementById("questions-container"),

    sidebarModuleTitle: document.getElementById("sidebar-module-title"),
    sidebarModeBadge: document.getElementById("sidebar-mode-badge"),
    sidebarAnswered: document.getElementById("sidebar-answered"),
    sidebarKeys: document.getElementById("sidebar-keys"),
    sidebarLiveScore: document.getElementById("sidebar-live-score"),
    sidebarNilaiValue: document.getElementById("sidebar-nilai-value"),
    sidebarCorrectCount: document.getElementById("sidebar-correct-count"),
    sidebarPredikatBadge: document.getElementById("sidebar-predikat-badge"),
    sidebarCheckBtn: document.getElementById("sidebar-check-btn"),
    sidebarRetakeBtn: document.getElementById("sidebar-retake-btn"),
    sidebarSaveBtn: document.getElementById("sidebar-save-btn"),
    sidebarCopyBtn: document.getElementById("sidebar-copy-btn"),
    sidebarResetAnswersBtn: document.getElementById("sidebar-reset-answers-btn"),

    mobileBottomBar: document.getElementById("mobile-bottom-bar"),
    mobileProgressText: document.getElementById("mobile-progress-text"),
    mobileSubText: document.getElementById("mobile-sub-text"),
    mobileModeToggleBtn: document.getElementById("mobile-mode-toggle-btn"),
    mobileCheckBtn: document.getElementById("mobile-check-btn"),

    scoreTableBody: document.getElementById("score-table-body"),
    historyList: document.getElementById("history-list"),
    clearHistoryBtn: document.getElementById("clear-history-btn"),

    timerModeBtn: document.getElementById("timer-mode-btn"),
    timerModeLabel: document.getElementById("timer-mode-label"),
    timerDisplay: document.getElementById("timer-display"),
    timerToggleBtn: document.getElementById("timer-toggle-btn"),
    timerResetBtn: document.getElementById("timer-reset-btn"),

    themeToggleBtn: document.getElementById("theme-toggle-btn"),
    themeIcon: document.getElementById("theme-icon"),

    lesenSectionFileInput: document.getElementById("lesen-section-file-input"),
    lesenCameraModal: document.getElementById("lesen-camera-modal"),
    lesenCameraTitle: document.getElementById("lesen-camera-title"),
    lesenCameraVideo: document.getElementById("lesen-camera-video"),
    lesenCapturePhotoBtn: document.getElementById("lesen-capture-photo-btn"),
    lesenCloseCameraBtn: document.getElementById("lesen-close-camera-btn"),
    lesenCameraCancelBtn: document.getElementById("lesen-camera-cancel-btn"),
    photoLightbox: document.getElementById("photo-lightbox"),
    photoLightboxImg: document.getElementById("photo-lightbox-img"),
    photoLightboxCloseBtn: document.getElementById("photo-lightbox-close-btn"),

    toast: document.getElementById("toast")
  };

  let toastTimer = null;

  function showToast(message) {
    el.toast.textContent = message;
    el.toast.classList.add("is-visible");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.remove("is-visible");
    }, 2600);
  }

  function getActiveModuleId() {
    return state.activeView === "horen" ? "horen" : "lesen";
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    el.themeIcon.textContent = theme === "dark" ? "☀️" : "🌙";
  }

  // Timer Logic
  function formatTime(totalSeconds) {
    const abs = Math.max(0, Math.floor(totalSeconds));
    const mins = Math.floor(abs / 60);
    const secs = abs % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function renderTimer() {
    el.timerDisplay.textContent = formatTime(timerState.seconds);
    el.timerModeLabel.textContent = timerState.mode === "countdown" ? "Mundur" : "Stopwatch";
    el.timerToggleBtn.textContent = timerState.running ? "Jeda" : "Mulai";

    el.timerDisplay.classList.remove("is-warning", "is-expired");
    if (timerState.mode === "countdown") {
      if (timerState.seconds === 0) {
        el.timerDisplay.classList.add("is-expired");
      } else if (timerState.seconds <= 300) {
        el.timerDisplay.classList.add("is-warning");
      }
    }
  }

  function stopTimer() {
    if (timerState.intervalId) {
      clearInterval(timerState.intervalId);
      timerState.intervalId = null;
    }
    timerState.running = false;
    renderTimer();
  }

  function resetTimer(moduleId) {
    stopTimer();
    timerState.notifiedExpired = false;
    const modId = moduleId || lastActiveExam;
    timerState.seconds =
      timerState.mode === "countdown"
        ? Data.EXAM_MODULES[modId].recommendedMinutes * 60
        : 0;
    renderTimer();
  }

  function toggleTimer() {
    if (timerState.running) {
      stopTimer();
      return;
    }
    const activeMod = state.modules[getActiveModuleId()];
    if (activeMod && activeMod.locked) {
      showToast("Jawaban sedang terkunci. Klik 'Kerjakan Ulang' untuk mulai timer lagi.");
      return;
    }
    if (timerState.mode === "countdown" && timerState.seconds <= 0) {
      timerState.seconds = Data.EXAM_MODULES[lastActiveExam].recommendedMinutes * 60;
      timerState.notifiedExpired = false;
    }
    timerState.running = true;
    renderTimer();
    timerState.intervalId = setInterval(() => {
      if (timerState.mode === "countdown") {
        if (timerState.seconds > 0) {
          timerState.seconds -= 1;
        }
        if (timerState.seconds === 0) {
          stopTimer();
          if (!timerState.notifiedExpired) {
            timerState.notifiedExpired = true;
            showToast("Waktu ujian selesai!");
          }
          return;
        }
      } else {
        timerState.seconds += 1;
      }
      renderTimer();
    }, 1000);
  }

  function toggleTimerMode() {
    timerState.mode = timerState.mode === "countdown" ? "stopwatch" : "countdown";
    resetTimer(lastActiveExam);
  }

  // Camera & OCR Helpers
  function stopCamera() {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      cameraStream = null;
    }
    el.cameraVideo.srcObject = null;
    el.cameraBox.classList.add("is-hidden");
  }

  function setOcrStatus(text, tone) {
    el.ocrStatusText.textContent = text;
    el.ocrStatusText.className = "ocr-status-text";
    if (tone === "ok") el.ocrStatusText.classList.add("is-ok");
    if (tone === "err") el.ocrStatusText.classList.add("is-err");
  }

  function loadTesseract() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (tesseractPromise) return tesseractPromise;

    tesseractPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = TESSERACT_CDN;
      script.async = true;
      script.onload = () => {
        if (window.Tesseract) {
          resolve(window.Tesseract);
        } else {
          tesseractPromise = null;
          reject(new Error("Library OCR gagal dimuat."));
        }
      };
      script.onerror = () => {
        tesseractPromise = null;
        reject(new Error("Gagal mengunduh mesin OCR. Periksa koneksi internet."));
      };
      document.head.appendChild(script);
    });

    return tesseractPromise;
  }

  function drawPreprocessedImage(sourceEl, srcWidth, srcHeight, opts = {}) {
    const canvas = el.ocrCanvas;
    const maxDim = opts.forQuestions ? 2200 : 1800;
    const scale = srcWidth > maxDim ? maxDim / srcWidth : srcWidth < 900 ? Math.min(3, 1400 / srcWidth) : 1;
    const width = Math.max(1, Math.round(srcWidth * scale));
    const height = Math.max(1, Math.round(srcHeight * scale));

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(sourceEl, 0, 0, width, height);

    // Grayscale + contrast boost untuk membantu pembacaan teks/angka cetak
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;
    const contrast = opts.forQuestions ? 1.2 : 1.35;
    const intercept = 128 * (1 - contrast);
    for (let i = 0; i < data.length; i += 4) {
      const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      const boosted = Math.max(0, Math.min(255, gray * contrast + intercept));
      data[i] = boosted;
      data[i + 1] = boosted;
      data[i + 2] = boosted;
    }
    ctx.putImageData(imgData, 0, 0);
    return canvas;
  }

  function createCompressedThumbnail(sourceEl, srcWidth, srcHeight) {
    const maxDim = 960;
    const scale = srcWidth > maxDim ? maxDim / srcWidth : 1;
    const w = Math.max(1, Math.round(srcWidth * scale));
    const h = Math.max(1, Math.round(srcHeight * scale));
    const thumbCanvas = document.createElement("canvas");
    thumbCanvas.width = w;
    thumbCanvas.height = h;
    thumbCanvas.getContext("2d").drawImage(sourceEl, 0, 0, w, h);
    return thumbCanvas.toDataURL("image/jpeg", 0.68);
  }

  async function recognizeCanvasText(canvas, opts = {}) {
    const modId = opts.moduleId || "lesen";
    const purpose = opts.purpose === "questions" ? "questions" : "keys";
    const onStatus = typeof opts.onStatus === "function" ? opts.onStatus : () => {};
    const hasServer = await detectLocalServer();

    if (hasServer) {
      onStatus(
        purpose === "questions"
          ? "Membaca teks & soal lewat server lokal..."
          : "Memindai kunci jawaban lewat server lokal..."
      );
      try {
        const blob = await new Promise((resolve, reject) =>
          canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Canvas toBlob gagal."))), "image/png")
        );
        const form = new FormData();
        form.append("image", blob, "scan.png");
        const resp = await fetch(`${window.location.origin}/api/ocr?module=${modId}&purpose=${purpose}`, {
          method: "POST",
          body: form
        });
        const json = await resp.json();
        if (!resp.ok || !json.ok) {
          throw new Error(json.error || `Server error ${resp.status}`);
        }
        return {
          rawText: (json.rawText || "").trim(),
          serverJson: json
        };
      } catch (err) {
        onStatus(`Server OCR gagal (${err.message}). Mencoba fallback browser...`);
      }
    }

    onStatus("Memuat mesin OCR browser...");
    const Tesseract = await loadTesseract();
    const primaryLang = purpose === "questions" ? "deu" : "eng";
    const runTesseract = (lang) =>
      Tesseract.recognize(canvas, lang, {
        logger: (info) => {
          if (info.status === "recognizing text" && typeof info.progress === "number") {
            const pct = Math.round(info.progress * 100);
            onStatus(
              purpose === "questions"
                ? `Membaca teks soal (${pct}%)...`
                : `Membaca kunci jawaban (${pct}%)...`
            );
          } else if (info.status) {
            onStatus("Memproses gambar...");
          }
        }
      });

    let result;
    try {
      result = await runTesseract(primaryLang);
    } catch (err) {
      if (primaryLang !== "eng") {
        onStatus("Memakai bahasa cadangan (eng)...");
        result = await runTesseract("eng");
      } else {
        throw err;
      }
    }

    return {
      rawText: (result?.data?.text || "").trim(),
      serverJson: null
    };
  }

  async function runOcrOnCanvas(canvas, previewDataUrl, opts = {}) {
    if (ocrBusy) {
      showToast("Proses scan sebelumnya masih berjalan...");
      return;
    }

    ocrBusy = true;
    const modId = opts.targetModuleId || getActiveModuleId();
    const showInKeyCard = !opts.fromYouTube;

    if (showInKeyCard) {
      el.ocrPreviewWrap.classList.remove("is-hidden");
      el.ocrPreviewImg.src = previewDataUrl;
    }

    const updateStatus = (text, tone) => {
      if (opts.fromYouTube) {
        el.ytAutoStatus.textContent = text;
        el.ytAutoStatus.className =
          tone === "ok" ? "paste-feedback is-ok" : tone === "err" ? "paste-feedback is-err" : "paste-feedback";
      } else {
        setOcrStatus(text, tone);
      }
    };

    try {
      const { rawText, serverJson } = await recognizeCanvasText(canvas, {
        moduleId: modId,
        purpose: "keys",
        onStatus: (msg) => updateStatus(msg, "")
      });

      if (el.pasteKeyTextarea) {
        el.pasteKeyTextarea.value = rawText;
      }

      const parsed =
        serverJson && typeof serverJson.matchedCount === "number"
          ? {
              ok: serverJson.matchedCount > 0,
              matchedCount: serverJson.matchedCount,
              keys: serverJson.keys || {},
              error: ""
            }
          : Data.parseAnswerKeyFromOCR(rawText, modId);

      if (parsed.matchedCount > 0) {
        state.modules[modId].keys = { ...state.modules[modId].keys, ...parsed.keys };
        saveState();
        renderApp();
        updateStatus(
          `✓ Berhasil membaca ${parsed.matchedCount} dari 30 kunci jawaban & otomatis masuk ke sistem!`,
          "ok"
        );
        if (showInKeyCard) {
          el.pasteFeedback.textContent = `${parsed.matchedCount} kunci otomatis terisi dari gambar.`;
          el.pasteFeedback.className = "paste-feedback is-ok";
        }
        showToast(`${parsed.matchedCount} kunci otomatis terisi!`);
      } else {
        updateStatus(
          parsed.error ||
            "Gambar terbaca, tetapi daftar kunci 1–30 belum terdeteksi jelas. Koreksi di tab Kunci Jawaban.",
          "err"
        );
        if (showInKeyCard) {
          el.pasteFeedback.textContent = "Edit teks OCR di atas lalu klik Terapkan Kunci.";
          el.pasteFeedback.className = "paste-feedback is-err";
        }
      }
    } catch (err) {
      const isFileProto = window.location.protocol === "file:";
      const msg = isFileProto
        ? "OCR gagal pada mode file://. Jalankan server lokal (klik 2x mulai.bat)."
        : err?.message || "Gagal menjalankan OCR.";
      updateStatus(msg, "err");
      showToast("Gagal memindai gambar.");
    } finally {
      ocrBusy = false;
    }
  }

  // Lesen Per-Teil Photo Upload, Camera & Text Split Helpers
  function setSectionScanStatus(secId, text, tone) {
    sectionScanStatus[secId] = text ? { text, tone: tone || "" } : null;
    const statusEl = el.questionsContainer.querySelector(`[data-section-status="${secId}"]`);
    if (statusEl) {
      statusEl.textContent = text || "";
      statusEl.className = `teil-import-status${tone === "ok" ? " is-ok" : tone === "err" ? " is-err" : ""}`;
      statusEl.classList.toggle("is-hidden", !text);
    }
  }

  function applyLesenSectionTexts(secId, pageTexts, newThumbs, appendMode) {
    const cleanPages = pageTexts.map((t) => String(t || "").trim()).filter(Boolean);
    const prev = state.modules.lesen.sectionsData[secId] || {};

    // Pisahkan halaman murni teks bacaan (0 nomor soal) agar selalu berada di bagian atas sebelum daftar soal
    const pureTextPages = [];
    const questionPages = [];
    for (const page of cleanPages) {
      const probe = Data.parseLesenSectionContent(page, secId);
      if (probe.matchedCount === 0) {
        pureTextPages.push(page);
      } else {
        questionPages.push(page);
      }
    }
    const orderedNewBlock = [...pureTextPages, ...questionPages].join("\n\n").trim();

    let combinedRaw = orderedNewBlock;
    if (appendMode && prev.rawText) {
      const prevProbe = Data.parseLesenSectionContent(prev.rawText, secId);
      if (prevProbe.matchedCount > 0 && questionPages.length === 0 && pureTextPages.length > 0) {
        if (prevProbe.readingText && prevProbe.readingText.length >= 80 && prevProbe.cleanedText) {
          // Sisipkan halaman bacaan tambahan tepat setelah teks bacaan yang sudah ada (tetap di atas soal/contoh)
          const idx = prevProbe.readingInsertIndex;
          const head = prevProbe.cleanedText.slice(0, idx).trim();
          const tail = prevProbe.cleanedText.slice(idx).trim();
          combinedRaw = [head, orderedNewBlock, tail].filter(Boolean).join("\n\n");
        } else {
          // User baru menambahkan foto teks bacaan setelah foto soal: taruh teks bacaan di atas
          combinedRaw = `${orderedNewBlock}\n\n${prev.rawText}`;
        }
      } else {
        combinedRaw = `${prev.rawText}\n\n${orderedNewBlock}`;
      }
    }

    const parsed = Data.parseLesenSectionContent(combinedRaw, secId);
    state.modules.lesen.sectionsData[secId] = {
      rawText: combinedRaw,
      readingText: parsed.readingText,
      exampleText: parsed.exampleText,
      questions: parsed.questions,
      readingCollapsed: false,
      photosVisible: Boolean(prev.photosVisible),
      editOpen: false
    };

    const existingPhotos = appendMode ? sectionPhotos[secId] || [] : [];
    const mergedPhotos = [...existingPhotos, ...(newThumbs || [])].slice(0, 8);
    sectionPhotos[secId] = mergedPhotos;
    saveSectionPhotosToDb(secId, mergedPhotos);

    saveState();

    if (parsed.matchedCount > 0 && parsed.readingText) {
      setSectionScanStatus(
        secId,
        `✓ Teks bacaan ditempatkan di atas & ${parsed.matchedCount} soal otomatis dibagi per nomor.`,
        "ok"
      );
      showToast(`${parsed.matchedCount} soal & teks atas siap!`);
    } else if (parsed.matchedCount > 0) {
      setSectionScanStatus(
        secId,
        `✓ ${parsed.matchedCount} soal dibagi per nomor. Klik '➕ Tambah Halaman' jika teks bacaan ada di foto lain.`,
        "ok"
      );
      showToast(`${parsed.matchedCount} soal dibagi per nomor!`);
    } else if (parsed.readingText) {
      setSectionScanStatus(
        secId,
        "✓ Teks bacaan tersimpan di atas. Klik '➕ Tambah Halaman' untuk foto daftar soalnya.",
        "ok"
      );
      showToast("Teks bacaan tersimpan di bagian atas!");
    } else {
      setSectionScanStatus(
        secId,
        "Teks belum terbaca jelas. Coba foto ulang lebih dekat atau klik 'Edit Teks'.",
        "err"
      );
    }

    renderExamView();
  }

  function loadImageFileToCanvases(file, forQuestions) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        const img = new Image();
        img.onload = () => {
          const thumbDataUrl = createCompressedThumbnail(img, img.naturalWidth, img.naturalHeight);
          const ocrCanvas = drawPreprocessedImage(img, img.naturalWidth, img.naturalHeight, { forQuestions });
          resolve({ ocrCanvas, thumbDataUrl });
        };
        img.onerror = () => reject(new Error("File gambar tidak bisa dibaca."));
        img.src = dataUrl;
      };
      reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
      reader.readAsDataURL(file);
    });
  }

  async function processLesenFiles(files, secId, appendMode) {
    if (ocrBusy) {
      showToast("Proses scan sebelumnya masih berjalan...");
      return;
    }
    if (!files || files.length === 0) return;

    ocrBusy = true;
    const fileList = Array.from(files);
    const pageTexts = [];
    const thumbs = [];

    try {
      for (let i = 0; i < fileList.length; i += 1) {
        const pagePrefix = fileList.length > 1 ? `[Foto ${i + 1}/${fileList.length}] ` : "";
        setSectionScanStatus(secId, `${pagePrefix}Menyiapkan gambar...`, "");
        const { ocrCanvas, thumbDataUrl } = await loadImageFileToCanvases(fileList[i], true);
        thumbs.push(thumbDataUrl);

        const { rawText } = await recognizeCanvasText(ocrCanvas, {
          moduleId: "lesen",
          purpose: "questions",
          onStatus: (msg) => setSectionScanStatus(secId, `${pagePrefix}${msg}`, "")
        });
        if (rawText) pageTexts.push(rawText);
      }

      if (pageTexts.length === 0) {
        // Tetap simpan foto agar user bisa melihat foto asli di atas soal walau teks kosong
        applyLesenSectionTexts(secId, [""], thumbs, appendMode);
      } else {
        applyLesenSectionTexts(secId, pageTexts, thumbs, appendMode);
      }
    } catch (err) {
      const isFileProto = window.location.protocol === "file:";
      const msg = isFileProto
        ? "OCR gagal pada mode file://. Jalankan server lokal (mulai.bat)."
        : err?.message || "Gagal memindai foto soal.";
      setSectionScanStatus(secId, msg, "err");
      showToast("Gagal memindai foto soal.");
    } finally {
      ocrBusy = false;
    }
  }

  async function processLesenSingleSource(sourceEl, width, height, secId, appendMode) {
    if (ocrBusy) {
      showToast("Proses scan sebelumnya masih berjalan...");
      return;
    }
    ocrBusy = true;
    try {
      setSectionScanStatus(secId, "Menyiapkan gambar...", "");
      const thumbDataUrl = createCompressedThumbnail(sourceEl, width, height);
      const ocrCanvas = drawPreprocessedImage(sourceEl, width, height, { forQuestions: true });
      const { rawText } = await recognizeCanvasText(ocrCanvas, {
        moduleId: "lesen",
        purpose: "questions",
        onStatus: (msg) => setSectionScanStatus(secId, msg, "")
      });
      applyLesenSectionTexts(secId, [rawText], [thumbDataUrl], appendMode);
    } catch (err) {
      setSectionScanStatus(secId, err?.message || "Gagal memindai foto soal.", "err");
      showToast("Gagal memindai foto soal.");
    } finally {
      ocrBusy = false;
    }
  }

  function stopLesenCamera() {
    if (lesenCameraStream) {
      lesenCameraStream.getTracks().forEach((t) => t.stop());
      lesenCameraStream = null;
    }
    if (el.lesenCameraVideo) el.lesenCameraVideo.srcObject = null;
    if (el.lesenCameraModal) el.lesenCameraModal.classList.add("is-hidden");
  }

  async function openLesenSectionCamera(secId, appendMode) {
    activeSectionTarget = { sectionId: secId, append: appendMode };
    const sec = Data.EXAM_MODULES.lesen.sections.find((s) => s.id === secId);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      el.lesenSectionFileInput.removeAttribute("multiple");
      el.lesenSectionFileInput.setAttribute("capture", "environment");
      el.lesenSectionFileInput.click();
      return;
    }

    try {
      stopCamera();
      stopLesenCamera();
      lesenCameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } },
        audio: false
      });
      el.lesenCameraTitle.textContent = `Foto Soal — ${sec ? sec.title : secId}`;
      el.lesenCameraVideo.srcObject = lesenCameraStream;
      el.lesenCameraModal.classList.remove("is-hidden");
    } catch (_) {
      showToast("Membuka pemilih foto / kamera perangkat...");
      el.lesenSectionFileInput.removeAttribute("capture");
      el.lesenSectionFileInput.click();
    }
  }

  function captureLesenFromCamera() {
    if (!lesenCameraStream || !el.lesenCameraVideo.videoWidth) {
      showToast("Kamera belum siap.");
      return;
    }
    const w = el.lesenCameraVideo.videoWidth;
    const h = el.lesenCameraVideo.videoHeight;
    const snapCanvas = document.createElement("canvas");
    snapCanvas.width = w;
    snapCanvas.height = h;
    snapCanvas.getContext("2d").drawImage(el.lesenCameraVideo, 0, 0, w, h);

    const { sectionId, append } = activeSectionTarget;
    stopLesenCamera();
    processLesenSingleSource(snapCanvas, w, h, sectionId, append);
  }

  function openPhotoLightbox(src) {
    if (!src) return;
    el.photoLightboxImg.src = src;
    el.photoLightbox.classList.remove("is-hidden");
  }

  function closePhotoLightbox() {
    el.photoLightbox.classList.add("is-hidden");
    el.photoLightboxImg.src = "";
  }

  async function openCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      // Pada HP lewat HTTP Wi-Fi, langsung buka aplikasi kamera bawaan lewat input capture
      el.ocrFileInput.setAttribute("capture", "environment");
      el.ocrFileInput.click();
      return;
    }
    try {
      stopCamera();
      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1600 }, height: { ideal: 1200 } },
        audio: false
      });
      el.cameraVideo.srcObject = cameraStream;
      el.cameraBox.classList.remove("is-hidden");
    } catch (_) {
      showToast("Membuka pemilih foto / kamera perangkat...");
      el.ocrFileInput.removeAttribute("capture");
      el.ocrFileInput.click();
    }
  }

  async function captureScreenAndScan(opts = {}) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      showToast("Browser ini tidak mendukung tangkap layar. Gunakan tombol Foto / Pilih Gambar.");
      return;
    }

    if (opts.cropElement && !el.ytPlayerDock.classList.contains("is-floating")) {
      opts.cropElement.scrollIntoView({ behavior: "instant", block: "center" });
    }

    let stream = null;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: "browser" },
        audio: false,
        preferCurrentTab: true
      });

      const video = document.createElement("video");
      video.srcObject = stream;
      video.muted = true;
      await video.play();

      await new Promise((resolve) => {
        if (video.readyState >= 2 && video.videoWidth > 0) {
          setTimeout(resolve, 180);
        } else {
          video.onloadeddata = () => setTimeout(resolve, 180);
        }
      });

      const vw = video.videoWidth;
      const vh = video.videoHeight;
      if (!vw || !vh) throw new Error("Frame layar kosong.");

      // Jika user membagikan tab ini, potong khusus area video YouTube agar teks halaman tidak ikut terbaca
      let sx = 0;
      let sy = 0;
      let sw = vw;
      let sh = vh;

      if (opts.cropElement) {
        const rect = opts.cropElement.getBoundingClientRect();
        const tabAspect = vw / vh;
        const winAspect = window.innerWidth / Math.max(1, window.innerHeight);
        if (rect.width > 100 && rect.height > 80 && Math.abs(tabAspect - winAspect) < 0.12) {
          const scaleX = vw / window.innerWidth;
          const scaleY = vh / window.innerHeight;
          sx = Math.max(0, Math.round(rect.left * scaleX));
          sy = Math.max(0, Math.round(rect.top * scaleY));
          sw = Math.min(vw - sx, Math.round(rect.width * scaleX));
          sh = Math.min(vh - sy, Math.round(rect.height * scaleY));
        }
      }

      const rawCanvas = document.createElement("canvas");
      rawCanvas.width = sw;
      rawCanvas.height = sh;
      rawCanvas.getContext("2d").drawImage(video, sx, sy, sw, sh, 0, 0, sw, sh);
      const previewUrl = rawCanvas.toDataURL("image/png");

      stream.getTracks().forEach((t) => t.stop());
      stream = null;

      if (typeof opts.onCaptured === "function") {
        await opts.onCaptured(rawCanvas, sw, sh);
      } else {
        const ocrCanvas = drawPreprocessedImage(rawCanvas, sw, sh);
        await runOcrOnCanvas(ocrCanvas, previewUrl, opts);
      }
    } catch (err) {
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (err?.name !== "AbortError" && err?.name !== "NotAllowedError") {
        showToast("Gagal menangkap layar video.");
      }
    }
  }

  function captureFromCamera() {
    if (!cameraStream || !el.cameraVideo.videoWidth) {
      showToast("Kamera belum siap.");
      return;
    }
    const w = el.cameraVideo.videoWidth;
    const h = el.cameraVideo.videoHeight;

    const previewCanvas = document.createElement("canvas");
    previewCanvas.width = w;
    previewCanvas.height = h;
    previewCanvas.getContext("2d").drawImage(el.cameraVideo, 0, 0, w, h);
    const previewUrl = previewCanvas.toDataURL("image/jpeg", 0.9);

    const ocrCanvas = drawPreprocessedImage(el.cameraVideo, w, h);
    stopCamera();
    runOcrOnCanvas(ocrCanvas, previewUrl);
  }

  function handleImageFileSelected(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const img = new Image();
      img.onload = () => {
        const canvas = drawPreprocessedImage(img, img.naturalWidth, img.naturalHeight);
        runOcrOnCanvas(canvas, dataUrl);
      };
      img.onerror = () => showToast("File gambar tidak bisa dibaca.");
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }

  // YouTube Player Helpers (Hören)
  function loadYouTubeApi() {
    if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
    if (ytApiPromise) return ytApiPromise;

    ytApiPromise = new Promise((resolve, reject) => {
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof prevReady === "function") prevReady();
        if (window.YT && window.YT.Player) {
          resolve(window.YT);
        } else {
          reject(new Error("YouTube API gagal siap."));
        }
      };

      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error("Gagal memuat YouTube IFrame API."));
      };
      document.head.appendChild(script);
    });

    return ytApiPromise;
  }

  function destroyYouTubePlayer() {
    if (ytPlayer && typeof ytPlayer.destroy === "function") {
      try {
        ytPlayer.destroy();
      } catch (_) {}
    }
    ytPlayer = null;
    loadedVideoKey = "";
    el.ytPlayerHost.innerHTML = "";
  }

  function pauseYouTubeIfPlaying() {
    if (ytPlayer && typeof ytPlayer.pauseVideo === "function") {
      try {
        ytPlayer.pauseVideo();
      } catch (_) {}
    }
  }

  function syncTopbarHeightVar() {
    if (!el.topbar) return 114;
    const h = Math.ceil(el.topbar.getBoundingClientRect().height);
    if (h > 0) {
      document.documentElement.style.setProperty("--topbar-height", `${h}px`);
    }
    return h || 114;
  }

  function syncYouTubeDockControls() {
    const horenState = state.modules.horen;
    const follow = Boolean(horenState.youtubeFollowScroll);
    const compact = Boolean(horenState.youtubeCompact);

    if (el.toggleYoutubeFollowBtn) {
      el.toggleYoutubeFollowBtn.textContent = follow ? "📌 Ikuti Scroll: Aktif" : "📌 Ikuti Scroll: Mati";
      el.toggleYoutubeFollowBtn.className = follow ? "btn-sm btn-primary-soft" : "btn-sm btn-outline";
      el.toggleYoutubeFollowBtn.setAttribute("aria-pressed", String(follow));
    }
    if (el.ytDockCompactBtn) {
      el.ytDockCompactBtn.textContent = compact ? "Perbesar" : "Perkecil";
    }
    // Sinkronkan tombol preset ukuran
    document.querySelectorAll(".yt-size-btn").forEach(b =>
      b.classList.toggle("is-active", b.dataset.ytSize === ytCurrentSizePreset)
    );
  }

  function updateYouTubeFloatingState() {
    if (!el.ytStickyPlaceholder || !el.ytPlayerDock) return;

    const topbarHeight = syncTopbarHeightVar();
    const horenState = state.modules.horen;
    const parsed = horenState.youtubeUrl.trim() ? Data.parseYouTubeUrl(horenState.youtubeUrl) : null;
    const canFloat =
      state.activeView === "horen" &&
      !horenState.youtubeCollapsed &&
      Boolean(parsed && parsed.ok) &&
      Boolean(horenState.youtubeFollowScroll);

    if (!canFloat) {
      el.ytPlayerDock.classList.remove("is-floating", "is-compact");
      el.ytStickyPlaceholder.style.height = "";
      // Reset posisi bebas jika ada
      if (el.ytPlayerDock.classList.contains("is-free-positioned")) {
        ytDockResetPos();
      }
      return;
    }

    const placeholderRect = el.ytStickyPlaceholder.getBoundingClientRect();
    const shouldFloat = placeholderRect.top < topbarHeight - 4;

    if (shouldFloat) {
      if (!el.ytPlayerDock.classList.contains("is-floating")) {
        const dockHeight = Math.ceil(el.ytPlayerDock.getBoundingClientRect().height);
        if (dockHeight > 0) {
          el.ytStickyPlaceholder.style.height = `${dockHeight}px`;
        }
      } else if (placeholderRect.width > 0) {
        el.ytStickyPlaceholder.style.height = `${Math.round((placeholderRect.width * 9) / 16)}px`;
      }
      el.ytPlayerDock.classList.add("is-floating");
      el.ytPlayerDock.classList.toggle("is-compact", Boolean(horenState.youtubeCompact));
      if (ytDockPos.left !== null || ytDockPos.width !== null) {
        const curRect = ytDockGetRect();
        ytDockApplyFreePos(
          ytDockPos.left !== null ? ytDockPos.left : curRect.left,
          ytDockPos.top !== null ? ytDockPos.top : curRect.top,
          ytDockPos.width
        );
      }
    } else {
      el.ytPlayerDock.classList.remove("is-floating", "is-compact", "is-free-positioned", "is-dragging", "is-resizing");
      el.ytPlayerDock.style.left = "";
      el.ytPlayerDock.style.top = "";
      el.ytPlayerDock.style.right = "";
      el.ytPlayerDock.style.bottom = "";
      el.ytPlayerDock.style.width = "";
      el.ytStickyPlaceholder.style.height = "";
    }
  }

  function scheduleYouTubeFloatingUpdate() {
    if (ytFloatRafId !== null) return;
    ytFloatRafId = window.requestAnimationFrame(() => {
      ytFloatRafId = null;
      updateYouTubeFloatingState();
    });
  }

  // --- YouTube Dock Drag & Resize ---

  function ytDockGetRect() {
    return el.ytPlayerDock.getBoundingClientRect();
  }

  /**
   * Terapkan posisi & lebar bebas pada dock (is-free-positioned).
   * Pass null untuk width agar lebar tidak diubah.
   */
  function ytDockApplyFreePos(left, top, width) {
    const minW = 200;
    const maxW = window.innerWidth - 20;
    const topbarH = syncTopbarHeightVar();
    const rect = ytDockGetRect();
    const curW = ytDockPos.width !== null ? ytDockPos.width : rect.width;
    const clampedW = width !== null ? Math.max(minW, Math.min(maxW, width)) : null;
    const useW = clampedW !== null ? clampedW : curW;
    const dockH = rect.height || 180;
    const clampedLeft = Math.max(0, Math.min(left, window.innerWidth - useW - 4));
    const clampedTop = Math.max(topbarH + 4, Math.min(top, window.innerHeight - dockH - 10));

    el.ytPlayerDock.classList.add("is-free-positioned");
    el.ytPlayerDock.style.left = clampedLeft + "px";
    el.ytPlayerDock.style.top = clampedTop + "px";
    el.ytPlayerDock.style.right = "auto";
    el.ytPlayerDock.style.bottom = "auto";
    if (clampedW !== null) {
      el.ytPlayerDock.style.width = clampedW + "px";
    }
    ytDockPos.left = clampedLeft;
    ytDockPos.top = clampedTop;
    if (clampedW !== null) ytDockPos.width = clampedW;
  }

  /** Reset ke posisi default (pojok kanan bawah), hapus semua override. */
  function ytDockResetPos() {
    el.ytPlayerDock.classList.remove("is-free-positioned", "is-dragging", "is-resizing");
    el.ytPlayerDock.style.left = "";
    el.ytPlayerDock.style.top = "";
    el.ytPlayerDock.style.right = "";
    el.ytPlayerDock.style.bottom = "";
    el.ytPlayerDock.style.width = "";
    ytDockPos.left = null;
    ytDockPos.top = null;
    ytDockPos.width = null;
    ytCurrentSizePreset = "M";
    document.querySelectorAll(".yt-size-btn").forEach(b =>
      b.classList.toggle("is-active", b.dataset.ytSize === "M")
    );
  }

  /** Terapkan preset ukuran S / M / L. */
  function ytSizePresetApply(preset) {
    if (!YT_SIZE_PRESETS[preset]) return;
    if (state.modules.horen.youtubeCompact) {
      state.modules.horen.youtubeCompact = false;
      saveState();
      el.ytPlayerDock.classList.remove("is-compact");
    }
    ytCurrentSizePreset = preset;
    syncYouTubeDockControls();
    if (!el.ytPlayerDock.classList.contains("is-floating")) return;
    const rect = ytDockGetRect();
    const curLeft = ytDockPos.left !== null ? ytDockPos.left : rect.left;
    const curTop = ytDockPos.top !== null ? ytDockPos.top : rect.top;
    ytDockApplyFreePos(curLeft, curTop, YT_SIZE_PRESETS[preset]);
  }

  // ---- Drag (geser) ----

  function ytDockOnDragStart(e) {
    if (!el.ytPlayerDock.classList.contains("is-floating")) return;
    if (e.target.closest("button, a, input")) return;
    e.preventDefault();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const rect = ytDockGetRect();
    ytDragState = {
      startX: clientX,
      startY: clientY,
      startLeft: ytDockPos.left !== null ? ytDockPos.left : rect.left,
      startTop: ytDockPos.top !== null ? ytDockPos.top : rect.top
    };
    el.ytPlayerDock.classList.add("is-dragging");
  }

  function ytDockOnDragMove(e) {
    if (!ytDragState) return;
    e.preventDefault();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const newLeft = ytDragState.startLeft + (clientX - ytDragState.startX);
    const newTop = ytDragState.startTop + (clientY - ytDragState.startY);
    ytDockApplyFreePos(newLeft, newTop, null);
  }

  function ytDockOnDragEnd() {
    if (!ytDragState) return;
    ytDragState = null;
    el.ytPlayerDock.classList.remove("is-dragging");
  }

  // ---- Resize (ubah ukuran) ----

  function ytDockOnResizeStart(e) {
    if (!el.ytPlayerDock.classList.contains("is-floating")) return;
    e.preventDefault();
    e.stopPropagation();
    if (state.modules.horen.youtubeCompact) {
      state.modules.horen.youtubeCompact = false;
      saveState();
      syncYouTubeDockControls();
      el.ytPlayerDock.classList.remove("is-compact");
    }
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const rect = ytDockGetRect();
    ytResizeState = { startX: clientX, startWidth: rect.width };
    el.ytPlayerDock.classList.add("is-resizing");
  }

  function ytDockOnResizeMove(e) {
    if (!ytResizeState) return;
    e.preventDefault();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const newWidth = ytResizeState.startWidth + (clientX - ytResizeState.startX);
    const rect = ytDockGetRect();
    ytDockApplyFreePos(
      ytDockPos.left !== null ? ytDockPos.left : rect.left,
      ytDockPos.top !== null ? ytDockPos.top : rect.top,
      newWidth
    );
    // Nonaktifkan preset saat resize manual
    ytCurrentSizePreset = null;
    document.querySelectorAll(".yt-size-btn").forEach(b => b.classList.remove("is-active"));
  }

  function ytDockOnResizeEnd() {
    if (!ytResizeState) return;
    ytResizeState = null;
    el.ytPlayerDock.classList.remove("is-resizing");
  }

  function renderYouTubeSection() {
    syncYouTubeDockControls();
    const isHoren = state.activeView === "horen";
    el.youtubeCard.classList.toggle("is-hidden", !isHoren);
    if (!isHoren) {
      pauseYouTubeIfPlaying();
      updateYouTubeFloatingState();
      return;
    }

    const horenState = state.modules.horen;
    el.youtubeBody.classList.toggle("is-hidden", horenState.youtubeCollapsed);
    el.toggleYoutubeBodyBtn.textContent = horenState.youtubeCollapsed ? "Tampilkan" : "Sembunyikan";

    if (!el.youtubeUrlInput.value && horenState.youtubeUrl) {
      el.youtubeUrlInput.value = horenState.youtubeUrl;
    }

    const isFileProto = window.location.protocol === "file:";
    if (!horenState.youtubeUrl.trim()) {
      el.youtubePlayerWrap.classList.add("is-hidden");
      el.youtubeFileWarning.classList.add("is-hidden");
      el.youtubeFeedback.textContent = "";
      el.ytAutoStatus.textContent = "";
      destroyYouTubePlayer();
      updateYouTubeFloatingState();
      return;
    }

    const parsed = Data.parseYouTubeUrl(horenState.youtubeUrl);
    if (!parsed.ok) {
      el.youtubePlayerWrap.classList.add("is-hidden");
      el.youtubeFileWarning.classList.add("is-hidden");
      el.youtubeFeedback.textContent = parsed.error;
      el.youtubeFeedback.className = "paste-feedback is-err";
      el.ytAutoStatus.textContent = "";
      destroyYouTubePlayer();
      updateYouTubeFloatingState();
      return;
    }

    el.youtubeFeedback.textContent = "";
    el.youtubeFileWarning.classList.toggle("is-hidden", !isFileProto);
    el.youtubePlayerWrap.classList.remove("is-hidden");
    el.ytOpenExternalLink.href = parsed.watchUrl;

    const nextKey = `${parsed.videoId}:${parsed.startSeconds}`;
    if (loadedVideoKey !== nextKey) {
      loadedVideoKey = nextKey;

      destroyYouTubePlayer();
      loadedVideoKey = nextKey;

      if (isFileProto) {
        const iframe = document.createElement("iframe");
        iframe.src = `https://www.youtube.com/embed/${parsed.videoId}?start=${parsed.startSeconds}&rel=0`;
        iframe.allow =
          "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
        iframe.allowFullscreen = true;
        iframe.title = "YouTube Hören Player";
        el.ytPlayerHost.appendChild(iframe);
      } else {
        const mountId = `yt-frame-${Date.now()}`;
        const mountDiv = document.createElement("div");
        mountDiv.id = mountId;
        el.ytPlayerHost.appendChild(mountDiv);

        loadYouTubeApi()
          .then((YT) => {
            if (loadedVideoKey !== nextKey || !document.getElementById(mountId)) return;
            ytPlayer = new YT.Player(mountId, {
              videoId: parsed.videoId,
              playerVars: {
                start: parsed.startSeconds,
                rel: 0,
                modestbranding: 1
              }
            });
          })
          .catch(() => {
            if (loadedVideoKey !== nextKey) return;
            el.ytPlayerHost.innerHTML = "";
            const iframe = document.createElement("iframe");
            iframe.src = `https://www.youtube.com/embed/${parsed.videoId}?start=${parsed.startSeconds}&rel=0`;
            iframe.allow =
              "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
            iframe.allowFullscreen = true;
            iframe.title = "YouTube Hören Player";
            el.ytPlayerHost.appendChild(iframe);
          });
      }
    }

    if (checkedYouTubeKey !== parsed.videoId) {
      checkedYouTubeKey = parsed.videoId;
      checkYouTubeAutoKeys(horenState.youtubeUrl, parsed.videoId);
    }

    updateYouTubeFloatingState();
    scheduleYouTubeFloatingUpdate();
  }

  async function checkYouTubeAutoKeys(rawUrl, videoId) {
    const hasServer = await detectLocalServer();
    if (checkedYouTubeKey !== videoId) return;
    if (!hasServer) {
      el.ytAutoStatus.textContent = canScreenCapture
        ? "Mode online statis: klik 'Lompat ke Akhir' lalu 'Scan Layar Akhir Video' (atau foto/unggah kunci) untuk isi kunci otomatis."
        : "Mode online statis: putar video sampai akhir, screenshot kunci jawaban, lalu klik 'Upload Foto Kunci →'.";
      el.ytAutoStatus.className = "paste-feedback";
      return;
    }

    el.ytAutoStatus.textContent = "Mengecek deskripsi/subtitle YouTube untuk kunci jawaban...";
    el.ytAutoStatus.className = "paste-feedback";

    try {
      const resp = await fetch(`${window.location.origin}/api/youtube-check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: rawUrl, moduleId: "horen" })
      });
      const json = await resp.json();
      if (checkedYouTubeKey !== videoId) return;

      if (json.ok && json.foundIn && json.matchedCount > 0) {
        state.modules.horen.keys = { ...state.modules.horen.keys, ...json.keys };
        if (!state.modules.horen.title && json.title) {
          state.modules.horen.title = json.title.slice(0, 60);
        }
        saveState();
        renderApp();
        const sourceLabel = json.foundIn === "description" ? "deskripsi video" : "subtitle video";
        el.ytAutoStatus.textContent = `✓ Otomatis menemukan ${json.matchedCount} kunci jawaban dari ${sourceLabel} & masuk ke sistem!`;
        el.ytAutoStatus.className = "paste-feedback is-ok";
        showToast(`${json.matchedCount} kunci Hören terisi otomatis dari YouTube!`);
      } else {
        if (!state.modules.horen.title && json.title) {
          state.modules.horen.title = json.title.slice(0, 60);
          saveState();
          el.testTitleInput.value = state.modules.horen.title;
        }
        el.ytAutoStatus.textContent =
          json.message ||
          "Kunci tidak ada di deskripsi/subtitle. Klik 'Lompat ke Akhir' lalu 'Scan Layar Akhir Video'.";
        el.ytAutoStatus.className = "paste-feedback";
      }
    } catch (_) {
      if (checkedYouTubeKey === videoId) {
        el.ytAutoStatus.textContent = "";
      }
    }
  }

  function jumpToYouTubeEnd() {
    if (!ytPlayer || typeof ytPlayer.getDuration !== "function") {
      showToast("Kontrol lompat video hanya aktif saat dibuka lewat http/https.");
      return;
    }
    const duration = ytPlayer.getDuration();
    if (!duration || duration <= 0) {
      showToast("Putar video sebentar dulu agar durasi terbaca.");
      return;
    }
    const targetSec = Math.max(0, Math.floor(duration - 25));
    ytPlayer.seekTo(targetSec, true);
    ytPlayer.playVideo();
    showToast(`Melompat ke ${formatTime(targetSec)} (25 detik terakhir).`);
  }

  // Rendering Helpers
  function updateNavCounts() {
    const lesenCount = Object.keys(state.modules.lesen.answers).length;
    const horenCount = Object.keys(state.modules.horen.answers).length;
    el.navCountLesen.textContent = `${lesenCount}/30`;
    el.navCountHoren.textContent = `${horenCount}/30`;
    el.navCountHistory.textContent = String(state.history.length);
  }

  function getTargetBadgeHtml(grade) {
    if (grade.targetStatus === "above") {
      return '<span class="badge badge-pass">Di atas Target Aman (≥26)</span>';
    }
    if (grade.targetStatus === "in_target") {
      return '<span class="badge badge-target">Sesuai Target Aman (23–25)</span>';
    }
    if (grade.targetStatus === "passing") {
      return '<span class="badge badge-pass">Lulus (Target Aman: 23–25)</span>';
    }
    return '<span class="badge badge-fail">Belum Capai Batas Lulus (18)</span>';
  }

  function renderResultPanel(mod, modState, report) {
    if (modState.mode !== "result") {
      el.resultPanel.classList.add("is-hidden");
      el.resultPanel.innerHTML = "";
      return;
    }

    el.resultPanel.classList.remove("is-hidden");
    const { grade } = report;
    const passClass = grade.passed ? "is-pass" : "is-fail";
    const statusText = grade.passed ? "Lulus (Bestanden)" : "Tidak Lulus (Nicht bestanden)";
    const statusBadgeClass = grade.passed ? "badge-pass" : "badge-fail";
    const percentWidth = Math.round((report.totalCorrect / report.totalQuestions) * 100);

    const incompleteKeysWarning =
      report.totalKeysFilled === 0
        ? `<div class="result-warning-banner">
             Belum ada kunci jawaban yang diisi. Masukkan kunci jawaban di tab <strong>2. Kunci Jawaban</strong> untuk melihat skor otomatis.
           </div>`
        : report.totalKeysFilled < report.totalQuestions
        ? `<div class="result-warning-banner">
             Baru <strong>${report.totalKeysFilled} / ${report.totalQuestions}</strong> kunci jawaban terisi. Lengkapi semua kunci agar hasil penilaian akurat.
           </div>`
        : "";

    const breakdownHtml = report.sectionBreakdown
      .map(
        (sec) => `
        <div class="breakdown-card">
          <span class="breakdown-title">${escapeHtml(sec.shortTitle)}</span>
          <span class="breakdown-score">${sec.keys > 0 ? `${sec.correct} / ${sec.total}` : `— / ${sec.total}`}</span>
          <span class="muted-text" style="font-size: 0.75rem;">Dijawab: ${sec.answered}/${sec.total}</span>
        </div>
      `
      )
      .join("");

    el.resultPanel.innerHTML = `
      <div class="card result-hero">
        ${incompleteKeysWarning}
        <div class="result-top">
          <div class="result-score-wrap">
            <div class="result-score-box ${passClass}">
              <span class="result-nilai">${grade.score}</span>
              <span class="result-nilai-label">Nilai Goethe</span>
            </div>
            <div class="result-summary-text">
              <h2>${escapeHtml(mod.title)} — ${report.totalCorrect} / ${report.totalQuestions} Benar</h2>
              <p>Predikat: <strong>${escapeHtml(grade.predicate)}</strong></p>
              <div class="result-badges">
                <span class="badge ${statusBadgeClass}">${statusText}</span>
                ${getTargetBadgeHtml(grade)}
                <span class="badge badge-neutral">🔒 Jawaban Terkunci</span>
              </div>
            </div>
          </div>
        </div>

        <div class="result-meter">
          <div class="meter-bar" aria-hidden="true">
            <div class="meter-fill ${passClass}" style="width: ${percentWidth}%"></div>
          </div>
          <div class="meter-markers">
            <span>0</span>
            <span>18 (Lulus)</span>
            <span>23–25 (Target Aman)</span>
            <span>30</span>
          </div>
        </div>

        <div class="breakdown-grid">${breakdownHtml}</div>

        <div class="result-actions-inline">
          <button type="button" class="btn btn-primary" data-result-action="retake">
            Kerjakan Ulang
          </button>
          <button type="button" class="btn btn-outline" data-result-action="edit-key">
            Isi / Ubah Kunci Jawaban
          </button>
          <button type="button" class="btn btn-secondary" data-result-action="save-history">
            Simpan ke Riwayat
          </button>
          <button type="button" class="btn btn-outline" data-result-action="copy-summary">
            Salin Ringkasan
          </button>
        </div>
      </div>
    `;
  }

  function getQuestionRowStatus(itemResult, mode) {
    if (mode !== "result" || !itemResult || itemResult.status === "ungraded") {
      return { rowClass: "", tagHtml: "" };
    }
    if (itemResult.status === "correct") {
      return {
        rowClass: "is-correct",
        tagHtml: `<span class="q-status-tag is-correct">✓ Benar</span>`
      };
    }
    if (itemResult.status === "wrong") {
      return {
        rowClass: "is-wrong",
        tagHtml: `<span class="q-status-tag is-wrong">✕ Kunci: ${escapeHtml(itemResult.keyAns)}</span>`
      };
    }
    return {
      rowClass: "is-unanswered",
      tagHtml: `<span class="q-status-tag is-unanswered">Kosong • Kunci: ${escapeHtml(itemResult.keyAns)}</span>`
    };
  }

  function getOptionGridClass(q) {
    if (q.type === "MATCH11") return "q-options q-options--wide";
    if (q.type === "ABC") return "q-options q-options--abc";
    return "q-options q-options--binary";
  }

  function formatReadingParagraphsHtml(text) {
    return String(text || "")
      .split(/\n{2,}/)
      .map((para) => para.trim())
      .filter(Boolean)
      .map((para) => `<p>${escapeHtml(para).replace(/\n/g, "<br>")}</p>`)
      .join("");
  }

  function renderLesenImportBarHtml(sec, secData, hasImported) {
    const status = sectionScanStatus[sec.id];
    const statusClass = status
      ? `teil-import-status${status.tone === "ok" ? " is-ok" : status.tone === "err" ? " is-err" : ""}`
      : "teil-import-status is-hidden";

    return `
      <div class="teil-import-bar" data-teil-import="${sec.id}">
        <div class="teil-import-top">
          <span class="teil-import-hint">📷 Masukkan foto soal ${escapeHtml(sec.shortTitle)} (teks + soal)</span>
          <div class="teil-import-actions">
            <button type="button" class="btn-sm btn-secondary" data-section-action="camera" data-section-id="${sec.id}">
              📷 Kamera
            </button>
            <button type="button" class="btn-sm btn-secondary" data-section-action="upload" data-section-id="${sec.id}">
              🖼️ Upload Foto
            </button>
            ${
              canScreenCapture
                ? `<button type="button" class="btn-sm btn-secondary" data-section-action="screen" data-section-id="${sec.id}">
                     📸 Scan Layar
                   </button>`
                : ""
            }
            ${
              hasImported
                ? `<button type="button" class="btn-sm btn-primary-soft" data-section-action="append" data-section-id="${sec.id}">
                     ➕ Tambah Halaman
                   </button>`
                : ""
            }
            <button type="button" class="btn-sm btn-ghost" data-section-action="toggle-edit" data-section-id="${sec.id}">
              ✏️ ${secData?.editOpen ? "Tutup Edit" : hasImported ? "Edit Teks" : "Tempel Teks"}
            </button>
            ${
              hasImported
                ? `<button type="button" class="btn-sm btn-danger-soft" data-section-action="clear" data-section-id="${sec.id}">
                     Hapus Soal
                   </button>`
                : ""
            }
          </div>
        </div>
        <div class="${statusClass}" data-section-status="${sec.id}" role="status" aria-live="polite">${
          status ? escapeHtml(status.text) : ""
        }</div>
      </div>
    `;
  }

  function renderLesenEditBoxHtml(sec, secData) {
    if (!secData?.editOpen) return "";
    return `
      <div class="teil-edit-box">
        <label class="field-label" for="edit-textarea-${sec.id}">
          Teks hasil scan / tempel manual soal ${escapeHtml(sec.title)} (sistem akan memisahkan teks atas &amp; nomor soal otomatis):
        </label>
        <textarea
          id="edit-textarea-${sec.id}"
          class="textarea-input"
          rows="5"
          data-section-textarea="${sec.id}"
          placeholder="Tempel teks bacaan dan soal bernomor (${sec.questions[0].number}..${sec.questions[sec.questions.length - 1].number}) di sini..."
        >${escapeHtml(secData.rawText || "")}</textarea>
        <div class="teil-edit-actions">
          <button type="button" class="btn-sm btn-primary" data-section-action="apply-edit" data-section-id="${sec.id}">
            Bagi Soal Otomatis
          </button>
          <button type="button" class="btn-sm btn-outline" data-section-action="toggle-edit" data-section-id="${sec.id}">
            Tutup
          </button>
        </div>
      </div>
    `;
  }

  function renderLesenReadingBoxHtml(sec, secData, photos) {
    const hasReading = Boolean(secData?.readingText);
    const hasExample = Boolean(secData?.exampleText);
    const hasPhotos = photos && photos.length > 0;
    if (!hasReading && !hasExample && !hasPhotos) return "";

    const readingCollapsed = Boolean(secData?.readingCollapsed);
    const photosVisible = Boolean(secData?.photosVisible) || (!hasReading && !hasExample && hasPhotos);

    return `
      <div class="teil-reading-box">
        <div class="teil-reading-header">
          <span class="teil-reading-badge">📖 Teks Bacaan — ${escapeHtml(sec.shortTitle)}</span>
          <div class="teil-reading-tools">
            ${
              hasReading
                ? `<button type="button" class="btn-icon-text" data-section-action="toggle-reading" data-section-id="${sec.id}">
                     ${readingCollapsed ? "Tampilkan Teks" : "Sembunyikan Teks"}
                   </button>`
                : ""
            }
            ${
              hasPhotos
                ? `<button type="button" class="btn-icon-text" data-section-action="toggle-photos" data-section-id="${sec.id}">
                     🖼️ ${photosVisible ? "Tutup Foto" : `Lihat Foto (${photos.length})`}
                   </button>`
                : ""
            }
          </div>
        </div>
        ${hasReading && !readingCollapsed ? `<div class="teil-reading-body">${formatReadingParagraphsHtml(secData.readingText)}</div>` : ""}
        ${hasExample ? `<div class="teil-example-box"><strong>Contoh (0):</strong> ${escapeHtml(secData.exampleText)}</div>` : ""}
        ${
          hasPhotos && photosVisible
            ? `<div class="teil-photos-strip">
                 ${photos
                   .map(
                     (url, idx) => `
                   <button type="button" class="teil-photo-thumb-btn" data-lightbox-src="${escapeHtml(url)}" title="Perbesar foto halaman ${idx + 1}">
                     <img src="${escapeHtml(url)}" alt="Foto ${escapeHtml(sec.shortTitle)} halaman ${idx + 1}" class="teil-photo-thumb" />
                   </button>
                 `
                   )
                   .join("")}
               </div>`
            : ""
        }
      </div>
    `;
  }

  function renderExamView() {
    const modId = getActiveModuleId();
    const mod = Data.EXAM_MODULES[modId];
    const modState = state.modules[modId];
    const report = Data.gradeModule(modId, modState.answers, modState.keys);

    if (el.testTitleInput.value !== modState.title) {
      el.testTitleInput.value = modState.title;
    }

    el.modeButtons.forEach((btn) => {
      const isActive = btn.dataset.mode === modState.mode;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });

    const isKeyMode = modState.mode === "key";
    if (!isKeyMode) {
      stopCamera();
    }

    const activeCount = isKeyMode ? report.totalKeysFilled : report.totalAnswered;
    const pct = Math.round((activeCount / mod.totalQuestions) * 100);
    el.progressLabel.textContent = isKeyMode
      ? `Kunci terisi: ${report.totalKeysFilled} / 30`
      : `Terjawab: ${report.totalAnswered} / 30`;
    el.keyProgressLabel.textContent = isKeyMode
      ? `Jawabanmu: ${report.totalAnswered} / 30`
      : `Kunci terisi: ${report.totalKeysFilled} / 30`;
    el.progressFill.style.width = `${pct}%`;

    // Lock Banner & Paste Key Card & YouTube Card
    el.lockedBanner.classList.toggle("is-hidden", !(modState.locked && modState.mode === "answer"));
    el.pasteKeyCard.classList.toggle("is-hidden", !isKeyMode);

    // OCR env warning: show when file://, hide when server or https
    el.ocrEnvWarning.classList.toggle("is-hidden", window.location.protocol !== "file:");
    renderYouTubeSection();

    // Teil Jump Bar
    el.teilJumpBar.innerHTML = report.sectionBreakdown
      .map((sec) => {
        let countText = `${sec.answered}/${sec.total}`;
        if (modState.mode === "key") {
          countText = `${sec.keys}/${sec.total}`;
        } else if (modState.mode === "result" && sec.keys > 0) {
          countText = `${sec.correct}/${sec.total} ✓`;
        }
        return `
          <button type="button" class="teil-pill" data-jump-target="section-${sec.id}">
            <span>${escapeHtml(sec.shortTitle)}</span>
            <span class="teil-pill-count">${countText}</span>
          </button>
        `;
      })
      .join("");

    // Result panel
    renderResultPanel(mod, modState, report);

    // Questions sections
    const isAnswerLocked = modState.mode === "answer" && modState.locked;
    const isLesen = modId === "lesen";
    const sectionsHtml = mod.sections
      .map((sec) => {
        const secReport = report.sectionBreakdown.find((s) => s.id === sec.id);
        let badgeText = `${secReport.answered}/${secReport.total} terjawab`;
        if (modState.mode === "key") {
          badgeText = `${secReport.keys}/${secReport.total} kunci`;
        } else if (modState.mode === "result" && secReport.keys > 0) {
          badgeText = `${secReport.correct}/${secReport.total} benar`;
        }

        const secData = isLesen ? modState.sectionsData?.[sec.id] || null : null;
        const secPhotos = isLesen ? sectionPhotos[sec.id] || [] : [];
        const hasImported = Boolean(
          secData &&
            (secData.readingText ||
              secData.exampleText ||
              (secData.questions && Object.keys(secData.questions).length > 0))
        ) || secPhotos.length > 0;

        const rowsHtml = sec.questions
          .map((q) => {
            const userAns = modState.answers[q.number] || null;
            const keyAns = modState.keys[q.number] || null;
            const itemResult = report.itemResults[q.number];
            const { rowClass, tagHtml } = getQuestionRowStatus(itemResult, modState.mode);
            const qImport = isLesen && secData?.questions ? secData.questions[q.number] : null;
            const hasRichOptions = Boolean(q.type === "ABC" && qImport?.options);
            const hasRichRow = Boolean(qImport && (qImport.prompt || hasRichOptions));

            const optionsHtml = q.options
              .map((opt) => {
                const classes = ["opt-btn"];
                if (opt.value === "0 (NONE)") classes.push("opt-btn--none");
                if (hasRichOptions) classes.push("opt-btn--rich");

                let pressed = false;
                if (modState.mode === "answer") {
                  if (userAns === opt.value) {
                    classes.push("is-selected");
                    pressed = true;
                  }
                } else if (modState.mode === "key") {
                  if (keyAns === opt.value) {
                    classes.push("is-key-selected");
                    pressed = true;
                  }
                } else if (modState.mode === "result") {
                  if (keyAns) {
                    if (userAns === opt.value && userAns === keyAns) {
                      classes.push("is-user-correct");
                    } else if (userAns === opt.value && userAns !== keyAns) {
                      classes.push("is-user-wrong");
                    } else if (keyAns === opt.value) {
                      classes.push("is-actual-key");
                    }
                  } else if (userAns === opt.value) {
                    classes.push("is-selected");
                  }
                }

                const disabledAttr = modState.mode === "result" || isAnswerLocked ? "disabled" : "";
                const richOptText = hasRichOptions ? qImport.options[opt.value] : null;
                const btnContent = richOptText
                  ? `<span class="opt-badge">${escapeHtml(opt.short)}</span><span class="opt-text-body">${escapeHtml(richOptText)}</span>`
                  : escapeHtml(opt.short);

                return `
                  <button
                    type="button"
                    class="${classes.join(" ")}"
                    data-q="${q.number}"
                    data-val="${escapeHtml(opt.value)}"
                    aria-pressed="${pressed}"
                    ${disabledAttr}
                  >${btnContent}</button>
                `;
              })
              .join("");

            const hintText =
              q.type === "RF"
                ? "Richtig / Falsch"
                : q.type === "JN"
                ? "Ja / Nein"
                : q.type === "MATCH11"
                ? "A–J / 0"
                : "A / B / C";

            const gridClass = hasRichOptions
              ? "q-options q-options--abc q-options--abc-rich"
              : getOptionGridClass(q);

            return `
              <div class="question-row ${hasRichRow ? "question-row--rich" : ""} ${rowClass}" data-question-row="${q.number}">
                <div class="q-top">
                  <div class="q-num-group">
                    <span class="q-num">${q.number}</span>
                    <span class="q-type-hint">${hintText}</span>
                  </div>
                  ${tagHtml}
                </div>
                ${qImport?.prompt ? `<div class="q-prompt-text">${escapeHtml(qImport.prompt)}</div>` : ""}
                <div class="${gridClass}" role="group" aria-label="Soal nomor ${q.number}">
                  ${optionsHtml}
                </div>
              </div>
            `;
          })
          .join("");

        const importBarHtml =
          isLesen && modState.mode === "answer" && !modState.locked
            ? renderLesenImportBarHtml(sec, secData, hasImported)
            : "";
        const editBoxHtml =
          isLesen && modState.mode === "answer" && !modState.locked
            ? renderLesenEditBoxHtml(sec, secData)
            : "";
        const readingBoxHtml = isLesen ? renderLesenReadingBoxHtml(sec, secData, secPhotos) : "";

        return `
          <article id="section-${sec.id}" class="card teil-card">
            <div class="teil-header">
              <div>
                <h3 class="teil-title">${escapeHtml(sec.title)}</h3>
                <p class="teil-subtitle">${escapeHtml(sec.subtitle)}</p>
              </div>
              <span class="teil-badge">${badgeText}</span>
            </div>
            ${importBarHtml}
            ${editBoxHtml}
            ${readingBoxHtml}
            <div class="question-list">${rowsHtml}</div>
          </article>
        `;
      })
      .join("");

    el.questionsContainer.innerHTML = sectionsHtml;

    // Sidebar update
    el.sidebarModuleTitle.textContent = `${mod.title} B1`;
    el.sidebarModeBadge.textContent = modState.locked
      ? "Terkunci"
      : modState.mode === "answer"
      ? "Mode Jawab"
      : modState.mode === "key"
      ? "Kunci Jawaban"
      : "Hasil & Nilai";
    el.sidebarModeBadge.className = `badge ${modState.locked ? "badge-target" : "badge-neutral"}`;

    el.sidebarAnswered.textContent = `${report.totalAnswered} / 30`;
    el.sidebarKeys.textContent = `${report.totalKeysFilled} / 30`;

    el.sidebarCheckBtn.classList.toggle("is-hidden", modState.mode === "result");
    el.sidebarRetakeBtn.classList.toggle("is-hidden", !modState.locked);
    el.sidebarResetAnswersBtn.classList.toggle("is-hidden", modState.locked);

    if (report.totalKeysFilled > 0) {
      el.sidebarLiveScore.classList.remove("is-hidden");
      el.sidebarNilaiValue.textContent = String(report.grade.score);
      el.sidebarCorrectCount.textContent = `${report.totalCorrect} / 30 benar`;
      el.sidebarPredikatBadge.textContent = report.grade.predicate;
      el.sidebarPredikatBadge.className = `badge ${
        report.grade.passed ? "badge-pass" : "badge-fail"
      }`;
    } else {
      el.sidebarLiveScore.classList.add("is-hidden");
    }

    // Mobile bottom bar update
    if (modState.mode === "answer") {
      el.mobileProgressText.textContent = `${report.totalAnswered}/30`;
      el.mobileSubText.textContent = modState.locked ? "terkunci" : "terjawab";
      el.mobileModeToggleBtn.textContent = modState.locked ? "Kerjakan Ulang" : "Isi Kunci";
      el.mobileCheckBtn.textContent = "Cek Nilai";
    } else if (modState.mode === "key") {
      el.mobileProgressText.textContent = `${report.totalKeysFilled}/30`;
      el.mobileSubText.textContent = "kunci terisi";
      el.mobileModeToggleBtn.textContent = "Jawab Soal";
      el.mobileCheckBtn.textContent = "Cek Nilai";
    } else {
      el.mobileProgressText.textContent =
        report.totalKeysFilled > 0 ? `Nilai ${report.grade.score}` : "Belum dinilai";
      el.mobileSubText.textContent =
        report.totalKeysFilled > 0
          ? `${report.totalCorrect}/30 • ${report.grade.predicate}`
          : "isi kunci dulu";
      el.mobileModeToggleBtn.textContent = "Kerjakan Ulang";
      el.mobileCheckBtn.textContent = "Simpan";
    }
  }

  function renderScoreTable() {
    const activeModId = lastActiveExam;
    const activeState = state.modules[activeModId];
    const report = Data.gradeModule(activeModId, activeState.answers, activeState.keys);
    const hasKeys = report.totalKeysFilled > 0;

    el.scoreTableBody.innerHTML = Data.GOETHE_SCORE_TABLE.map((row) => {
      const classes = [];
      if (row.correct >= 23 && row.correct <= 25) classes.push("row-target-band");
      if (row.correct === 18) classes.push("row-pass-line");
      if (hasKeys && row.correct === report.totalCorrect) classes.push("row-highlight");

      let statusBadge = row.passed
        ? '<span class="badge badge-pass">Lulus</span>'
        : '<span class="badge badge-fail">Tidak lulus</span>';

      if (row.correct >= 23 && row.correct <= 25) {
        statusBadge += ' <span class="badge badge-target">Target aman</span>';
      }

      return `
        <tr class="${classes.join(" ")}">
          <td><strong>${row.correct}</strong> / 30</td>
          <td><strong>${row.score}</strong></td>
          <td>${escapeHtml(row.predicate)}</td>
          <td>${statusBadge}</td>
        </tr>
      `;
    }).join("");
  }

  function renderHistory() {
    if (state.history.length === 0) {
      el.historyList.innerHTML = `
        <div class="empty-state">
          <p><strong>Belum ada riwayat latihan tersimpan.</strong></p>
          <p class="muted-text">
            Jawab soal Lesen atau Hören, isi kunci jawaban, lalu klik <strong>Simpan ke Riwayat</strong>.
          </p>
        </div>
      `;
      return;
    }

    el.historyList.innerHTML = state.history
      .map((item) => {
        const modLabel = Data.EXAM_MODULES[item.moduleId]?.title || item.moduleId;
        const badgeClass = item.passed ? "badge-pass" : "badge-fail";
        const statusLabel = item.passed ? "Lulus" : "Tidak Lulus";
        const dateStr = new Date(item.savedAt).toLocaleString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit"
        });

        return `
          <div class="history-item" data-history-id="${escapeHtml(item.id)}">
            <div class="history-item-main">
              <div>
                <h3 class="history-title">
                  [${escapeHtml(modLabel)}] ${escapeHtml(item.title || "Latihan Tanpa Judul")}
                </h3>
                <div class="history-meta">${escapeHtml(dateStr)} • Kunci terisi: ${item.keysFilled}/30</div>
              </div>
              <div class="history-score-pill">
                <span class="badge ${badgeClass}">
                  ${item.correct}/30 • Nilai ${item.score} (${escapeHtml(item.predicate)}) • ${statusLabel}
                </span>
              </div>
            </div>
            <div class="history-item-actions">
              <button type="button" class="btn-sm btn-secondary" data-history-action="load">
                Muat &amp; Review
              </button>
              <button type="button" class="btn-sm btn-danger-soft" data-history-action="delete">
                Hapus
              </button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function renderApp() {
    updateNavCounts();

    el.navTabs.forEach((tab) => {
      const active = tab.dataset.view === state.activeView;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-current", active ? "page" : "false");
    });

    const isExamView = state.activeView === "lesen" || state.activeView === "horen";
    el.examView.classList.toggle("is-hidden", !isExamView);
    el.tabelView.classList.toggle("is-hidden", state.activeView !== "tabel");
    el.riwayatView.classList.toggle("is-hidden", state.activeView !== "riwayat");
    el.mobileBottomBar.classList.toggle("is-hidden", !isExamView);

    if (isExamView) {
      renderExamView();
    } else {
      stopCamera();
      stopLesenCamera();
      pauseYouTubeIfPlaying();
      if (state.activeView === "tabel") {
        renderScoreTable();
      } else {
        renderHistory();
      }
    }
  }

  // Actions
  function switchView(viewName) {
    const prevExam = lastActiveExam;
    state.activeView = viewName;
    if (viewName === "lesen" || viewName === "horen") {
      lastActiveExam = viewName;
      if (!timerState.running && prevExam !== viewName) {
        resetTimer(viewName);
      }
    }
    saveState();
    renderApp();
  }

  function setMode(mode) {
    const modId = getActiveModuleId();
    const modState = state.modules[modId];
    modState.mode = mode;

    if (mode === "result") {
      stopTimer();
      if (!modState.locked) {
        modState.locked = true;
        showToast("Timer dihentikan & jawaban dikunci.");
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    saveState();
    renderExamView();
  }

  function retakeModule() {
    const modId = getActiveModuleId();
    const modState = state.modules[modId];
    const ansCount = Object.keys(modState.answers).length;

    if (
      ansCount > 0 &&
      !window.confirm(
        `Kerjakan ulang ${Data.EXAM_MODULES[modId].title}? Semua ${ansCount} jawabanmu akan dihapus dan timer direset.`
      )
    ) {
      return;
    }

    modState.answers = {};
    modState.locked = false;
    modState.mode = "answer";
    resetTimer(modId);
    saveState();
    renderApp();
    window.scrollTo({ top: 0, behavior: "smooth" });
    showToast("Siap dikerjakan ulang! Timer sudah direset.");
  }

  function saveCurrentToHistory() {
    const modId = getActiveModuleId();
    const modState = state.modules[modId];
    const report = Data.gradeModule(modId, modState.answers, modState.keys);

    if (report.totalKeysFilled === 0) {
      showToast("Isi kunci jawaban dulu sebelum menyimpan hasil.");
      return;
    }

    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      moduleId: modId,
      title: modState.title.trim() || `${Data.EXAM_MODULES[modId].title} B1`,
      savedAt: new Date().toISOString(),
      correct: report.totalCorrect,
      score: report.grade.score,
      predicate: report.grade.predicate,
      passed: report.grade.passed,
      keysFilled: report.totalKeysFilled,
      answers: { ...modState.answers },
      keys: { ...modState.keys }
    };

    state.history.unshift(entry);
    if (state.history.length > 50) {
      state.history = state.history.slice(0, 50);
    }
    saveState();
    updateNavCounts();
    showToast("Hasil latihan disimpan ke Riwayat!");
  }

  async function copySummaryToClipboard() {
    const modId = getActiveModuleId();
    const mod = Data.EXAM_MODULES[modId];
    const modState = state.modules[modId];
    const report = Data.gradeModule(modId, modState.answers, modState.keys);

    const title = modState.title.trim() || `${mod.title} B1`;
    const statusText = report.grade.passed ? "LULUS (Bestanden)" : "TIDAK LULUS (Nicht bestanden)";
    const targetText =
      report.totalCorrect >= 23
        ? "Mencapai Target Aman (23–25+)"
        : "Di bawah Target Aman (23–25)";

    const lines = [
      `Goethe-Zertifikat B1 — ${mod.title}`,
      `Paket: ${title}`,
      report.totalKeysFilled > 0
        ? `Skor: ${report.totalCorrect}/30 | Nilai: ${report.grade.score}/100 | Predikat: ${report.grade.predicate}`
        : `Terjawab: ${report.totalAnswered}/30 (Kunci belum diisi)`,
      report.totalKeysFilled > 0 ? `Status: ${statusText} • ${targetText}` : "",
      "",
      "Rincian per Teil:",
      ...report.sectionBreakdown.map((s) =>
        s.keys > 0
          ? `- ${s.shortTitle}: ${s.correct}/${s.total} benar`
          : `- ${s.shortTitle}: ${s.answered}/${s.total} terjawab`
      )
    ].filter(Boolean);

    const text = lines.join("\n");
    try {
      await navigator.clipboard.writeText(text);
      showToast("Ringkasan disalin ke clipboard!");
    } catch (_) {
      showToast("Gagal menyalin otomatis. Coba pilih teks secara manual.");
    }
  }

  function resetCurrentAnswers() {
    const modId = getActiveModuleId();
    const modState = state.modules[modId];
    if (modState.locked) {
      retakeModule();
      return;
    }
    const count = Object.keys(modState.answers).length;
    if (count === 0) {
      showToast("Semua jawaban sudah kosong.");
      return;
    }
    if (!window.confirm(`Hapus semua ${count} jawaban di ${Data.EXAM_MODULES[modId].title}?`)) {
      return;
    }
    modState.answers = {};
    saveState();
    renderApp();
    showToast("Jawaban berhasil direset.");
  }

  function clearCurrentKeys() {
    const modId = getActiveModuleId();
    const count = Object.keys(state.modules[modId].keys).length;
    if (count === 0) {
      showToast("Kunci jawaban sudah kosong.");
      return;
    }
    if (!window.confirm(`Hapus semua ${count} kunci jawaban di ${Data.EXAM_MODULES[modId].title}?`)) {
      return;
    }
    state.modules[modId].keys = {};
    el.pasteKeyTextarea.value = "";
    el.pasteFeedback.textContent = "";
    el.pasteFeedback.className = "paste-feedback";
    saveState();
    renderApp();
    showToast("Kunci jawaban dihapus.");
  }

  // Event Wiring
  el.navTabs.forEach((tab) => {
    tab.addEventListener("click", () => switchView(tab.dataset.view));
  });

  el.modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => setMode(btn.dataset.mode));
  });

  el.testTitleInput.addEventListener("input", (e) => {
    const modId = getActiveModuleId();
    state.modules[modId].title = e.target.value;
    saveState();
  });

  el.teilJumpBar.addEventListener("click", (e) => {
    const pill = e.target.closest(".teil-pill");
    if (!pill) return;
    const target = document.getElementById(pill.dataset.jumpTarget);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  // Lock banner buttons
  el.retakeFromBannerBtn.addEventListener("click", retakeModule);
  el.viewResultFromBannerBtn.addEventListener("click", () => setMode("result"));

  // YouTube events
  el.toggleYoutubeFollowBtn.addEventListener("click", () => {
    state.modules.horen.youtubeFollowScroll = !state.modules.horen.youtubeFollowScroll;
    saveState();
    syncYouTubeDockControls();
    updateYouTubeFloatingState();
    showToast(
      state.modules.horen.youtubeFollowScroll
        ? "Video akan mengikuti saat halaman di-scroll."
        : "Mode video mengikuti scroll dimatikan."
    );
  });

  el.toggleYoutubeBodyBtn.addEventListener("click", () => {
    state.modules.horen.youtubeCollapsed = !state.modules.horen.youtubeCollapsed;
    saveState();
    renderYouTubeSection();
  });

  el.ytDockJumpEndBtn.addEventListener("click", jumpToYouTubeEnd);
  el.ytDockScanBtn.addEventListener("click", () => {
    captureScreenAndScan({
      targetModuleId: "horen",
      cropElement: el.ytPlayerHost,
      fromYouTube: true
    });
  });
  el.ytDockCompactBtn.addEventListener("click", () => {
    state.modules.horen.youtubeCompact = !state.modules.horen.youtubeCompact;
    ytDockPos.width = null;
    el.ytPlayerDock.style.width = "";
    ytCurrentSizePreset = state.modules.horen.youtubeCompact ? null : "M";
    saveState();
    syncYouTubeDockControls();
    updateYouTubeFloatingState();
  });
  el.ytDockCloseBtn.addEventListener("click", () => {
    state.modules.horen.youtubeFollowScroll = false;
    saveState();
    syncYouTubeDockControls();
    updateYouTubeFloatingState();
    showToast("Video dilepas dari layar. Aktifkan lagi lewat tombol 'Ikuti Scroll'.");
  });

  el.loadYoutubeBtn.addEventListener("click", () => {
    state.modules.horen.youtubeUrl = el.youtubeUrlInput.value.trim();
    state.modules.horen.youtubeCollapsed = false;
    checkedYouTubeKey = "";
    saveState();
    renderYouTubeSection();
  });

  el.youtubeUrlInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      el.loadYoutubeBtn.click();
    }
  });

  el.clearYoutubeBtn.addEventListener("click", () => {
    state.modules.horen.youtubeUrl = "";
    el.youtubeUrlInput.value = "";
    checkedYouTubeKey = "";
    el.ytAutoStatus.textContent = "";
    saveState();
    renderYouTubeSection();
  });

  el.ytJumpEndBtn.addEventListener("click", jumpToYouTubeEnd);
  el.ytScanScreenBtn.addEventListener("click", () => {
    captureScreenAndScan({
      targetModuleId: "horen",
      cropElement: el.ytPlayerHost,
      fromYouTube: true
    });
  });
  el.ytGoToScanBtn.addEventListener("click", () => {
    setMode("key");
    el.pasteKeyCard.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // Option selection & Lesen section actions delegation
  el.questionsContainer.addEventListener("click", (e) => {
    const lightboxBtn = e.target.closest("[data-lightbox-src]");
    if (lightboxBtn) {
      openPhotoLightbox(lightboxBtn.dataset.lightboxSrc);
      return;
    }

    const secActionBtn = e.target.closest("[data-section-action]");
    if (secActionBtn) {
      const action = secActionBtn.dataset.sectionAction;
      const secId = secActionBtn.dataset.sectionId;
      const lesenState = state.modules.lesen;
      const prev = lesenState.sectionsData[secId] || {};

      if (action === "camera") {
        openLesenSectionCamera(secId, false);
      } else if (action === "upload" || action === "append") {
        activeSectionTarget = { sectionId: secId, append: action === "append" };
        el.lesenSectionFileInput.setAttribute("multiple", "");
        el.lesenSectionFileInput.removeAttribute("capture");
        el.lesenSectionFileInput.click();
      } else if (action === "screen") {
        const hasExisting = Boolean(prev.rawText);
        captureScreenAndScan({
          forQuestions: true,
          onCaptured: (canvas, w, h) => processLesenSingleSource(canvas, w, h, secId, hasExisting)
        });
      } else if (action === "toggle-edit") {
        lesenState.sectionsData[secId] = {
          rawText: prev.rawText || "",
          readingText: prev.readingText || "",
          exampleText: prev.exampleText || "",
          questions: prev.questions || {},
          readingCollapsed: Boolean(prev.readingCollapsed),
          photosVisible: Boolean(prev.photosVisible),
          editOpen: !prev.editOpen
        };
        saveState();
        renderExamView();
      } else if (action === "apply-edit") {
        const textarea = el.questionsContainer.querySelector(`[data-section-textarea="${secId}"]`);
        const editedText = textarea ? textarea.value : "";
        applyLesenSectionTexts(secId, [editedText], sectionPhotos[secId] || [], false);
      } else if (action === "clear") {
        const sec = Data.EXAM_MODULES.lesen.sections.find((s) => s.id === secId);
        if (!window.confirm(`Hapus foto dan teks soal hasil scan untuk ${sec ? sec.title : secId}?`)) {
          return;
        }
        delete lesenState.sectionsData[secId];
        delete sectionPhotos[secId];
        saveSectionPhotosToDb(secId, []);
        setSectionScanStatus(secId, "", "");
        saveState();
        renderExamView();
        showToast("Teks & foto soal pada bagian ini dihapus.");
      } else if (action === "toggle-reading") {
        lesenState.sectionsData[secId] = {
          ...prev,
          readingCollapsed: !prev.readingCollapsed
        };
        saveState();
        renderExamView();
      } else if (action === "toggle-photos") {
        lesenState.sectionsData[secId] = {
          ...prev,
          photosVisible: !prev.photosVisible
        };
        saveState();
        renderExamView();
      }
      return;
    }

    const btn = e.target.closest(".opt-btn");
    if (!btn || btn.disabled) return;

    const modId = getActiveModuleId();
    const modState = state.modules[modId];
    if (modState.mode === "result") return;
    if (modState.mode === "answer" && modState.locked) return;

    const qNum = Number(btn.dataset.q);
    const val = btn.dataset.val;
    const targetMap = modState.mode === "key" ? modState.keys : modState.answers;

    if (targetMap[qNum] === val) {
      delete targetMap[qNum];
    } else {
      targetMap[qNum] = val;
    }

    saveState();
    updateNavCounts();
    renderExamView();
  });

  // Sinkronkan ketikan user di edit textarea agar tidak hilang saat render ulang
  el.questionsContainer.addEventListener("input", (e) => {
    const ta = e.target.closest("[data-section-textarea]");
    if (!ta) return;
    const secId = ta.dataset.sectionTextarea;
    if (state.modules.lesen.sectionsData[secId]) {
      state.modules.lesen.sectionsData[secId].rawText = ta.value;
    }
  });

  // Result inline actions
  el.resultPanel.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-result-action]");
    if (!btn) return;
    const action = btn.dataset.resultAction;
    if (action === "retake") retakeModule();
    if (action === "edit-key") setMode("key");
    if (action === "save-history") saveCurrentToHistory();
    if (action === "copy-summary") copySummaryToClipboard();
  });

  // Camera & OCR handlers
  el.openCameraBtn.addEventListener("click", openCamera);
  el.scanScreenBtn.addEventListener("click", () => {
    captureScreenAndScan({ targetModuleId: getActiveModuleId(), fromYouTube: false });
  });
  el.capturePhotoBtn.addEventListener("click", captureFromCamera);
  el.closeCameraBtn.addEventListener("click", stopCamera);
  if (el.ocrFileLabel) {
    el.ocrFileLabel.addEventListener("click", () => {
      el.ocrFileInput.removeAttribute("capture");
    });
  }
  el.ocrFileInput.addEventListener("change", (e) => {
    el.ocrFileInput.removeAttribute("capture");
    const file = e.target.files?.[0];
    if (file) handleImageFileSelected(file);
    e.target.value = "";
  });

  // Paste key handlers
  el.togglePasteHelp.addEventListener("click", () => {
    el.pasteHelpBox.classList.toggle("is-hidden");
  });

  el.applyPasteKeyBtn.addEventListener("click", () => {
    const modId = getActiveModuleId();
    const text = el.pasteKeyTextarea.value;
    const hasNumberedPairs = /(?:^|[\s,;|\[\(])([1-9]|[12]\d|30)[\s.\):\-/]+[A-Za-z0]+/.test(text);

    if (hasNumberedPairs) {
      const ocrRes = Data.parseAnswerKeyFromOCR(text, modId);
      if (!ocrRes.ok) {
        el.pasteFeedback.textContent = ocrRes.error;
        el.pasteFeedback.className = "paste-feedback is-err";
        return;
      }
      state.modules[modId].keys = { ...state.modules[modId].keys, ...ocrRes.keys };
      saveState();
      renderApp();
      el.pasteFeedback.textContent = `Berhasil menerapkan ${ocrRes.matchedCount} kunci jawaban!`;
      el.pasteFeedback.className = "paste-feedback is-ok";
      showToast(`${ocrRes.matchedCount} kunci jawaban diterapkan.`);
      return;
    }

    const res = Data.parseAnswerKeyText(text, modId);
    if (!res.ok) {
      el.pasteFeedback.textContent = res.error;
      el.pasteFeedback.className = "paste-feedback is-err";
      return;
    }
    state.modules[modId].keys = { ...state.modules[modId].keys, ...res.keys };
    saveState();
    renderApp();
    el.pasteFeedback.textContent = `Berhasil menerapkan ${res.count} kunci jawaban!`;
    el.pasteFeedback.className = "paste-feedback is-ok";
    showToast(`${res.count} kunci jawaban diterapkan.`);
  });

  el.clearKeyBtn.addEventListener("click", clearCurrentKeys);

  // Sidebar & Mobile Actions
  el.sidebarCheckBtn.addEventListener("click", () => setMode("result"));
  el.sidebarRetakeBtn.addEventListener("click", retakeModule);
  el.sidebarSaveBtn.addEventListener("click", saveCurrentToHistory);
  el.sidebarCopyBtn.addEventListener("click", copySummaryToClipboard);
  el.sidebarResetAnswersBtn.addEventListener("click", resetCurrentAnswers);

  el.mobileModeToggleBtn.addEventListener("click", () => {
    const modState = state.modules[getActiveModuleId()];
    if (modState.mode === "result" || (modState.mode === "answer" && modState.locked)) {
      retakeModule();
    } else {
      setMode(modState.mode === "answer" ? "key" : "answer");
    }
  });

  el.mobileCheckBtn.addEventListener("click", () => {
    const modState = state.modules[getActiveModuleId()];
    if (modState.mode === "result") {
      saveCurrentToHistory();
    } else {
      setMode("result");
    }
  });

  // History actions
  el.historyList.addEventListener("click", (e) => {
    const actionBtn = e.target.closest("[data-history-action]");
    if (!actionBtn) return;
    const itemEl = actionBtn.closest(".history-item");
    if (!itemEl) return;
    const id = itemEl.dataset.historyId;
    const idx = state.history.findIndex((h) => h.id === id);
    if (idx === -1) return;

    if (actionBtn.dataset.historyAction === "delete") {
      state.history.splice(idx, 1);
      saveState();
      renderApp();
      showToast("Item riwayat dihapus.");
    } else if (actionBtn.dataset.historyAction === "load") {
      const item = state.history[idx];
      const modId = item.moduleId === "horen" ? "horen" : "lesen";
      state.modules[modId] = {
        ...state.modules[modId],
        title: item.title || "",
        mode: "result",
        locked: true,
        answers: { ...item.answers },
        keys: { ...item.keys }
      };
      state.activeView = modId;
      lastActiveExam = modId;
      saveState();
      renderApp();
      window.scrollTo({ top: 0, behavior: "smooth" });
      showToast("Riwayat dimuat ke lembar hasil.");
    }
  });

  el.clearHistoryBtn.addEventListener("click", () => {
    if (state.history.length === 0) {
      showToast("Riwayat sudah kosong.");
      return;
    }
    if (!window.confirm("Hapus semua riwayat latihan yang tersimpan?")) return;
    state.history = [];
    saveState();
    renderApp();
    showToast("Semua riwayat dihapus.");
  });

  // Timer & Theme Controls
  el.timerToggleBtn.addEventListener("click", toggleTimer);
  el.timerResetBtn.addEventListener("click", () => resetTimer(lastActiveExam));
  el.timerModeBtn.addEventListener("click", toggleTimerMode);

  el.themeToggleBtn.addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    applyTheme(state.theme);
    saveState();
  });

  // Lesen section photo input, camera modal & lightbox handlers
  el.lesenSectionFileInput.addEventListener("change", (e) => {
    el.lesenSectionFileInput.removeAttribute("capture");
    el.lesenSectionFileInput.setAttribute("multiple", "");
    const files = e.target.files;
    if (files && files.length > 0) {
      processLesenFiles(files, activeSectionTarget.sectionId, activeSectionTarget.append);
    }
    e.target.value = "";
  });

  el.lesenCapturePhotoBtn.addEventListener("click", captureLesenFromCamera);
  el.lesenCloseCameraBtn.addEventListener("click", stopLesenCamera);
  el.lesenCameraCancelBtn.addEventListener("click", stopLesenCamera);
  el.photoLightboxCloseBtn.addEventListener("click", closePhotoLightbox);
  el.photoLightbox.addEventListener("click", (e) => {
    if (e.target === el.photoLightbox) closePhotoLightbox();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!el.photoLightbox.classList.contains("is-hidden")) closePhotoLightbox();
      if (!el.lesenCameraModal.classList.contains("is-hidden")) stopLesenCamera();
    }
  });

  // YouTube Dock — event listener drag & resize
  const ytDockBar = el.ytPlayerDock.querySelector(".yt-dock-bar");
  if (ytDockBar) {
    ytDockBar.addEventListener("mousedown", ytDockOnDragStart);
    ytDockBar.addEventListener("touchstart", ytDockOnDragStart, { passive: false });
    ytDockBar.addEventListener("dblclick", ytDockResetPos);
  }
  document.addEventListener("mousemove", (e) => { ytDockOnDragMove(e); ytDockOnResizeMove(e); });
  document.addEventListener("touchmove", (e) => { ytDockOnDragMove(e); ytDockOnResizeMove(e); }, { passive: false });
  document.addEventListener("mouseup", () => { ytDockOnDragEnd(); ytDockOnResizeEnd(); });
  document.addEventListener("touchend", () => { ytDockOnDragEnd(); ytDockOnResizeEnd(); });
  window.addEventListener("blur", () => { ytDockOnDragEnd(); ytDockOnResizeEnd(); });

  if (el.ytResizeHandle) {
    el.ytResizeHandle.addEventListener("mousedown", ytDockOnResizeStart);
    el.ytResizeHandle.addEventListener("touchstart", ytDockOnResizeStart, { passive: false });
  }

  // Tombol preset ukuran S/M/L
  el.ytPlayerDock.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-yt-size]");
    if (btn) ytSizePresetApply(btn.dataset.ytSize);
  });

  // Init
  el.ytScanScreenBtn.classList.toggle("is-hidden", !canScreenCapture);
  el.ytDockScanBtn.classList.toggle("is-hidden", !canScreenCapture);
  el.scanScreenBtn.classList.toggle("is-hidden", !canScreenCapture);
  window.addEventListener("scroll", scheduleYouTubeFloatingUpdate, { passive: true });
  window.addEventListener("resize", scheduleYouTubeFloatingUpdate, { passive: true });
  syncTopbarHeightVar();
  detectLocalServer();
  applyTheme(state.theme);
  renderTimer();
  renderApp();
  loadAllSectionPhotosFromDb();
})();
