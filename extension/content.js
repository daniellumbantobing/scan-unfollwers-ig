(() => {
  const STORAGE_KEY = "ig_tracer_scan_state";
  const SNAPSHOT_KEY = "ig_tracer_last_snapshot";

  let isRunning = false;
  let shouldPause = false;
  let shouldStop = false;

  let state = {
    status: "IDLE", // IDLE | SCANNING_FOLLOWERS | COOLDOWN | SCANNING_FOLLOWING | PAUSED | COMPLETED | ERROR
    mode: "safe",
    account: null,
    phase: "followers", // followers | following
    nextMaxId: null,
    followers: [],
    following: [],
    fetchedSinceCooldown: 0,
    cooldownRemainingSec: 0,
    startedAt: null,
    updatedAt: null,
    error: null,
    summary: null,
  };

  async function saveState() {
    state.updatedAt = Date.now();
    await chrome.storage.local.set({ [STORAGE_KEY]: state });
    try {
      chrome.runtime.sendMessage({ type: "SCAN_STATE_UPDATED", state });
    } catch {
      // Popup might be closed; ignore
    }
  }

  async function loadState() {
    const res = await chrome.storage.local.get([STORAGE_KEY]);
    if (res && res[STORAGE_KEY]) {
      state = { ...state, ...res[STORAGE_KEY] };
    }
    return state;
  }

  async function detectAccount() {
    const session = await window.IGTracerApi.getSessionInfo();
    if (!session.isLoggedIn) {
      return { isLoggedIn: false, account: null };
    }
    const account = await window.IGTracerApi.fetchCurrentAccountProfile(
      session.userId,
      session.csrfToken,
      session.domUsername
    );
    return { isLoggedIn: true, account, session };
  }

  async function runCooldown(ms) {
    const prevStatus = state.status;
    state.status = "COOLDOWN";
    const endAt = Date.now() + ms;
    while (Date.now() < endAt) {
      if (shouldPause || shouldStop) return false;
      state.cooldownRemainingSec = Math.max(1, Math.ceil((endAt - Date.now()) / 1000));
      await saveState();
      const ok = await window.IGTracerRateLimiter.cancellableSleep(
        1000,
        () => shouldPause || shouldStop
      );
      if (!ok) return false;
    }
    state.cooldownRemainingSec = 0;
    state.status = prevStatus;
    await saveState();
    return true;
  }

  async function runScanLoop() {
    if (isRunning) return;
    isRunning = true;
    shouldPause = false;
    shouldStop = false;

    const session = await window.IGTracerApi.getSessionInfo();
    if (!session.isLoggedIn) {
      state.status = "ERROR";
      state.error = "Kamu belum login ke Instagram di tab ini.";
      isRunning = false;
      await saveState();
      return;
    }

    const profile = window.IGTracerRateLimiter.getProfile(state.mode);

    try {
      if (!state.account) {
        state.account = await window.IGTracerApi.fetchCurrentAccountProfile(
          session.userId,
          session.csrfToken,
          session.domUsername
        );
      }

      const phases = state.phase === "following" ? ["following"] : ["followers", "following"];

      for (const phase of phases) {
        state.phase = phase;
        state.status = phase === "followers" ? "SCANNING_FOLLOWERS" : "SCANNING_FOLLOWING";
        state.error = null;
        await saveState();

        let hasMore = true;
        while (hasMore) {
          if (shouldStop) {
            state.status = "IDLE";
            state.nextMaxId = null;
            state.followers = [];
            state.following = [];
            state.fetchedSinceCooldown = 0;
            state.error = null;
            isRunning = false;
            await saveState();
            return;
          }

          if (shouldPause) {
            state.status = "PAUSED";
            isRunning = false;
            await saveState();
            return;
          }

          const { users, nextMaxId, totalCount } = await window.IGTracerApi.fetchFriendshipBatch({
            userId: session.userId,
            csrfToken: session.csrfToken,
            type: phase,
            count: profile.batchSize,
            maxId: state.nextMaxId,
          });

          if (totalCount > 0 && state.account) {
            if (phase === "followers") state.account.followersCount = totalCount;
            if (phase === "following") state.account.followingCount = totalCount;
          }

          if (phase === "followers") {
            state.followers = window.IGTracerSnapshot.dedupeUsers([
              ...state.followers,
              ...users,
            ]);
          } else {
            state.following = window.IGTracerSnapshot.dedupeUsers([
              ...state.following,
              ...users,
            ]);
          }

          state.fetchedSinceCooldown += users.length;
          state.nextMaxId = nextMaxId;
          await saveState();

          if (!nextMaxId || users.length === 0) {
            hasMore = false;
            state.nextMaxId = null;
            break;
          }

          if (state.fetchedSinceCooldown >= profile.cooldownEvery) {
            state.fetchedSinceCooldown = 0;
            const cooldownMs = window.IGTracerRateLimiter.randomBetween(
              profile.cooldownMinMs,
              profile.cooldownMaxMs
            );
            const continued = await runCooldown(cooldownMs);
            if (!continued) {
              if (shouldStop) {
                state.status = "IDLE";
                state.nextMaxId = null;
                state.followers = [];
                state.following = [];
              } else {
                state.status = "PAUSED";
              }
              isRunning = false;
              await saveState();
              return;
            }
          } else {
            const delayMs = window.IGTracerRateLimiter.randomBetween(
              profile.minDelayMs,
              profile.maxDelayMs
            );
            const continued = await window.IGTracerRateLimiter.cancellableSleep(
              delayMs,
              () => shouldPause || shouldStop
            );
            if (!continued) {
              if (shouldStop) {
                state.status = "IDLE";
                state.nextMaxId = null;
                state.followers = [];
                state.following = [];
              } else {
                state.status = "PAUSED";
              }
              isRunning = false;
              await saveState();
              return;
            }
          }
        }

        // Small human-like pause between followers and following phase
        if (phase === "followers") {
          const betweenMs = window.IGTracerRateLimiter.randomBetween(2500, 4500);
          const continued = await window.IGTracerRateLimiter.cancellableSleep(
            betweenMs,
            () => shouldPause || shouldStop
          );
          if (!continued) {
            state.phase = "following";
            state.status = shouldStop ? "IDLE" : "PAUSED";
            isRunning = false;
            await saveState();
            return;
          }
        }
      }

      const snapshot = window.IGTracerSnapshot.buildSnapshot({
        account: state.account,
        followers: state.followers,
        following: state.following,
      });

      const summary = window.IGTracerSnapshot.computeQuickSummary(snapshot);

      state.status = "COMPLETED";
      state.summary = summary;
      state.error = null;
      await chrome.storage.local.set({ [SNAPSHOT_KEY]: snapshot });
      await saveState();
    } catch (err) {
      const isRateOrChallenge =
        err?.code === "RATE_LIMITED" || err?.code === "CHALLENGE_REQUIRED";
      state.status = isRateOrChallenge ? "PAUSED" : "ERROR";
      state.error = err?.message || "Terjadi kesalahan saat mengambil data dari Instagram.";
      await saveState();
    } finally {
      isRunning = false;
    }
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    (async () => {
      try {
        if (message.type === "GET_ACCOUNT_AND_STATE") {
          await loadState();
          const detected = await detectAccount();
          if (detected.account && !isRunning) {
            state.account = detected.account;
          }
          sendResponse({
            ok: true,
            isLoggedIn: detected.isLoggedIn,
            account: detected.account || state.account,
            state,
          });
          return;
        }

        if (message.type === "START_SCAN") {
          const detected = await detectAccount();
          if (!detected.isLoggedIn) {
            sendResponse({ ok: false, error: "Silakan login ke Instagram terlebih dahulu." });
            return;
          }
          state = {
            status: "SCANNING_FOLLOWERS",
            mode: message.mode || "safe",
            account: detected.account,
            phase: "followers",
            nextMaxId: null,
            followers: [],
            following: [],
            fetchedSinceCooldown: 0,
            cooldownRemainingSec: 0,
            startedAt: Date.now(),
            updatedAt: Date.now(),
            error: null,
            summary: null,
          };
          await saveState();
          runScanLoop();
          sendResponse({ ok: true, state });
          return;
        }

        if (message.type === "PAUSE_SCAN") {
          shouldPause = true;
          sendResponse({ ok: true });
          return;
        }

        if (message.type === "RESUME_SCAN") {
          await loadState();
          if (state.status === "PAUSED" || state.status === "ERROR") {
            state.mode = message.mode || state.mode;
            runScanLoop();
          }
          sendResponse({ ok: true });
          return;
        }

        if (message.type === "STOP_SCAN") {
          shouldStop = true;
          if (!isRunning) {
            state.status = "IDLE";
            state.nextMaxId = null;
            state.followers = [];
            state.following = [];
            state.error = null;
            state.summary = null;
            await saveState();
          }
          sendResponse({ ok: true });
          return;
        }

        sendResponse({ ok: false, error: "Unknown message type" });
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || "Unexpected error" });
      }
    })();

    return true;
  });
})();
