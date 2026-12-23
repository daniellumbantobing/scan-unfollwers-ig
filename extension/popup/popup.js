const els = {
  statusBadge: document.getElementById("statusBadge"),
  notIgView: document.getElementById("notIgView"),
  mainView: document.getElementById("mainView"),
  openIgBtn: document.getElementById("openIgBtn"),
  accountInitial: document.getElementById("accountInitial"),
  accountUsername: document.getElementById("accountUsername"),
  accountCounts: document.getElementById("accountCounts"),
  modeBtns: document.querySelectorAll(".mode-btn"),
  etaText: document.getElementById("etaText"),
  progressCard: document.getElementById("progressCard"),
  progressPhase: document.getElementById("progressPhase"),
  progressCount: document.getElementById("progressCount"),
  progressBar: document.getElementById("progressBar"),
  cooldownNotice: document.getElementById("cooldownNotice"),
  errorBanner: document.getElementById("errorBanner"),
  startBtn: document.getElementById("startBtn"),
  runningControls: document.getElementById("runningControls"),
  pauseBtn: document.getElementById("pauseBtn"),
  stopBtn: document.getElementById("stopBtn"),
  pausedControls: document.getElementById("pausedControls"),
  resumeBtn: document.getElementById("resumeBtn"),
  resetBtn: document.getElementById("resetBtn"),
  summaryCard: document.getElementById("summaryCard"),
  statNotFollback: document.getElementById("statNotFollback"),
  statFans: document.getElementById("statFans"),
  statMutuals: document.getElementById("statMutuals"),
  downloadBtn: document.getElementById("downloadBtn"),
  dashboardBtn: document.getElementById("dashboardBtn"),
};

let activeTabId = null;
let selectedMode = "safe";
let currentAccount = null;

function formatDuration(sec) {
  if (sec < 60) return `~${sec} detik`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s > 0 ? `~${m} menit ${s} detik` : `~${m} menit`;
}

function estimateScanTime(account, mode) {
  if (!account) return "Estimasi waktu: -";
  const total = (account.followersCount || 0) + (account.followingCount || 0);
  if (total === 0) {
    return "Estimasi waktu: menyesuaikan otomatis saat scan berjalan";
  }
  const batch = mode === "normal" ? 24 : 12;
  const avgDelay = mode === "normal" ? 3 : 4.75;
  const cooldownEvery = mode === "normal" ? 360 : 240;
  const avgCooldown = mode === "normal" ? 18.5 : 27;
  const sec = Math.round(
    Math.ceil(total / batch) * avgDelay + Math.floor(total / cooldownEvery) * avgCooldown
  );
  return `Estimasi waktu (${total.toLocaleString("id-ID")} akun): ${formatDuration(sec)}`;
}

function setBadge(status) {
  const map = {
    IDLE: ["Siap", "badge-idle"],
    SCANNING_FOLLOWERS: ["Scanning", "badge-running"],
    SCANNING_FOLLOWING: ["Scanning", "badge-running"],
    COOLDOWN: ["Cooldown", "badge-paused"],
    PAUSED: ["Dijeda", "badge-paused"],
    COMPLETED: ["Selesai", "badge-done"],
    ERROR: ["Error", "badge-error"],
  };
  const [text, cls] = map[status] || map.IDLE;
  els.statusBadge.textContent = text;
  els.statusBadge.className = `badge ${cls}`;
}

function renderState(state) {
  if (!state) return;
  setBadge(state.status);

  if (state.account) {
    currentAccount = state.account;
    els.accountUsername.textContent = `@${state.account.username}`;
    els.accountInitial.textContent = (state.account.username || "I").slice(0, 1);
    const flwCount =
      state.status === "COMPLETED"
        ? state.followers?.length || state.account.followersCount || 0
        : state.account.followersCount || 0;
    const flgCount =
      state.status === "COMPLETED"
        ? state.following?.length || state.account.followingCount || 0
        : state.account.followingCount || 0;

    if (flwCount > 0 || flgCount > 0) {
      els.accountCounts.textContent = `${flwCount.toLocaleString("id-ID")} Followers • ${flgCount.toLocaleString("id-ID")} Following`;
    } else {
      els.accountCounts.textContent = "Sesi aktif terdeteksi • Siap scan";
    }
    els.etaText.textContent = estimateScanTime(state.account, selectedMode);
  }

  const isRunning =
    state.status === "SCANNING_FOLLOWERS" ||
    state.status === "SCANNING_FOLLOWING" ||
    state.status === "COOLDOWN";
  const isPaused = state.status === "PAUSED" || state.status === "ERROR";

  els.startBtn.classList.toggle("hidden", isRunning || isPaused);
  els.runningControls.classList.toggle("hidden", !isRunning);
  els.pausedControls.classList.toggle("hidden", !isPaused);

  // Progress
  const showProgress = isRunning || isPaused || state.status === "COMPLETED";
  els.progressCard.classList.toggle("hidden", !showProgress);

  if (showProgress && currentAccount) {
    const knownTotal =
      (currentAccount.followersCount || 0) + (currentAccount.followingCount || 0);
    const done = (state.followers?.length || 0) + (state.following?.length || 0);

    if (state.status === "COMPLETED") {
      els.progressBar.style.width = "100%";
      els.progressCount.textContent = `${done.toLocaleString("id-ID")} akun (100%)`;
    } else if (knownTotal > 0) {
      const pct = Math.min(99, Math.round((done / knownTotal) * 100));
      els.progressBar.style.width = `${pct}%`;
      els.progressCount.textContent = `${done.toLocaleString("id-ID")} / ${knownTotal.toLocaleString("id-ID")} (${pct}%)`;
    } else {
      // Unknown total: show smooth progressive bar (followers 0-50%, following 50-95%)
      const pct =
        state.phase === "following"
          ? Math.min(95, 50 + Math.min(45, Math.round((state.following?.length || 0) / 15)))
          : Math.min(48, Math.max(8, Math.round((state.followers?.length || 0) / 15)));
      els.progressBar.style.width = `${pct}%`;
      els.progressCount.textContent = `${done.toLocaleString("id-ID")} akun terambil`;
    }

    if (state.status === "SCANNING_FOLLOWERS") {
      els.progressPhase.textContent = `Mengambil followers (${state.followers?.length || 0})...`;
    } else if (state.status === "SCANNING_FOLLOWING") {
      els.progressPhase.textContent = `Mengambil following (${state.following?.length || 0})...`;
    } else if (state.status === "COOLDOWN") {
      els.progressPhase.textContent = "Istirahat anti rate-limit...";
    } else if (state.status === "PAUSED") {
      els.progressPhase.textContent = "Scan dijeda";
    } else if (state.status === "COMPLETED") {
      els.progressPhase.textContent = "Scan selesai!";
    }

    if (state.status === "COOLDOWN" && state.cooldownRemainingSec > 0) {
      els.cooldownNotice.textContent = `Cooldown otomatis: menunggu ${state.cooldownRemainingSec} detik agar akun tetap aman...`;
      els.cooldownNotice.classList.remove("hidden");
    } else {
      els.cooldownNotice.classList.add("hidden");
    }
  }

  // Error banner
  if (state.error) {
    els.errorBanner.textContent = state.error;
    els.errorBanner.classList.remove("hidden");
  } else {
    els.errorBanner.classList.add("hidden");
  }

  // Summary card
  if (state.summary) {
    els.summaryCard.classList.remove("hidden");
    els.statNotFollback.textContent = state.summary.notFollowingBack.toLocaleString("id-ID");
    els.statFans.textContent = state.summary.fans.toLocaleString("id-ID");
    els.statMutuals.textContent = state.summary.mutuals.toLocaleString("id-ID");
  } else {
    els.summaryCard.classList.add("hidden");
  }
}

async function sendToActiveTab(message) {
  if (!activeTabId) return null;
  return chrome.tabs.sendMessage(activeTabId, message);
}

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const isInstagram = Boolean(tab?.url && tab.url.startsWith("https://www.instagram.com"));

  if (!isInstagram) {
    els.notIgView.classList.remove("hidden");
    els.mainView.classList.add("hidden");
    setBadge("IDLE");
    return;
  }

  activeTabId = tab.id;
  els.notIgView.classList.add("hidden");
  els.mainView.classList.remove("hidden");

  try {
    const res = await sendToActiveTab({ type: "GET_ACCOUNT_AND_STATE" });
    if (!res?.ok || !res.isLoggedIn) {
      els.errorBanner.textContent =
        res?.error ||
        "Akun Instagram belum terdeteksi login. Silakan login lalu muat ulang halaman Instagram.";
      els.errorBanner.classList.remove("hidden");
      els.startBtn.disabled = true;
      return;
    }

    if (res.state?.mode) {
      selectedMode = res.state.mode;
      els.modeBtns.forEach((b) =>
        b.classList.toggle("active", b.dataset.mode === selectedMode)
      );
    }

    renderState({ ...res.state, account: res.account || res.state?.account });
  } catch {
    els.errorBanner.textContent =
      "Content script belum aktif di tab ini. Muat ulang (F5) halaman Instagram lalu buka ulang extension.";
    els.errorBanner.classList.remove("hidden");
    els.startBtn.disabled = true;
  }
}

els.openIgBtn.addEventListener("click", () => {
  chrome.tabs.create({ url: "https://www.instagram.com/" });
});

els.modeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    selectedMode = btn.dataset.mode;
    els.modeBtns.forEach((b) => b.classList.toggle("active", b === btn));
    if (currentAccount) {
      els.etaText.textContent = estimateScanTime(currentAccount, selectedMode);
    }
  });
});

els.startBtn.addEventListener("click", async () => {
  els.errorBanner.classList.add("hidden");
  const res = await sendToActiveTab({ type: "START_SCAN", mode: selectedMode });
  if (res?.ok && res.state) {
    renderState(res.state);
  } else if (res?.error) {
    els.errorBanner.textContent = res.error;
    els.errorBanner.classList.remove("hidden");
  }
});

els.pauseBtn.addEventListener("click", () => sendToActiveTab({ type: "PAUSE_SCAN" }));
els.resumeBtn.addEventListener("click", () =>
  sendToActiveTab({ type: "RESUME_SCAN", mode: selectedMode })
);
els.stopBtn.addEventListener("click", () => sendToActiveTab({ type: "STOP_SCAN" }));
els.resetBtn.addEventListener("click", () => sendToActiveTab({ type: "STOP_SCAN" }));

els.downloadBtn.addEventListener("click", async () => {
  const res = await chrome.runtime.sendMessage({ type: "DOWNLOAD_LAST_SNAPSHOT" });
  if (!res?.ok && res?.error) {
    els.errorBanner.textContent = res.error;
    els.errorBanner.classList.remove("hidden");
  }
});

els.dashboardBtn.addEventListener("click", async () => {
  const res = await chrome.runtime.sendMessage({ type: "OPEN_IN_DASHBOARD" });
  if (!res?.ok && res?.error) {
    els.errorBanner.textContent = res.error;
    els.errorBanner.classList.remove("hidden");
  }
});

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === "SCAN_STATE_UPDATED" && message.state) {
    renderState(message.state);
  }
});

init();
