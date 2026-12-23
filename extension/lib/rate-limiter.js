(() => {
  const RATE_PROFILES = {
    normal: {
      label: "Normal",
      batchSize: 24,
      minDelayMs: 2000,
      maxDelayMs: 4000,
      cooldownEvery: 360,
      cooldownMinMs: 15000,
      cooldownMaxMs: 22000,
    },
    safe: {
      label: "Safe",
      batchSize: 12,
      minDelayMs: 3500,
      maxDelayMs: 6000,
      cooldownEvery: 240,
      cooldownMinMs: 22000,
      cooldownMaxMs: 32000,
    },
  };

  function randomBetween(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function getProfile(mode = "safe") {
    return RATE_PROFILES[mode] || RATE_PROFILES.safe;
  }

  function estimateSeconds(totalItems, mode = "safe") {
    const p = getProfile(mode);
    if (!totalItems || totalItems <= 0) return 0;
    const batches = Math.ceil(totalItems / p.batchSize);
    const avgDelaySec = (p.minDelayMs + p.maxDelayMs) / 2000;
    const cooldowns = Math.floor(totalItems / p.cooldownEvery);
    const avgCooldownSec = (p.cooldownMinMs + p.cooldownMaxMs) / 2000;
    return Math.round(batches * avgDelaySec + cooldowns * avgCooldownSec);
  }

  function cancellableSleep(ms, shouldStop) {
    return new Promise((resolve) => {
      const started = Date.now();
      const tick = () => {
        if (shouldStop && shouldStop()) {
          resolve(false);
          return;
        }
        const elapsed = Date.now() - started;
        if (elapsed >= ms) {
          resolve(true);
          return;
        }
        setTimeout(tick, Math.min(250, ms - elapsed));
      };
      tick();
    });
  }

  window.IGTracerRateLimiter = {
    RATE_PROFILES,
    randomBetween,
    getProfile,
    estimateSeconds,
    cancellableSleep,
  };
})();
