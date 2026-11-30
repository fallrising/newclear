function createHarborBell(toggle) {
  return createHarborSound(toggle, [[330, .14, 1.4], [698, .06, .8], [1320, .025, .35]], .01, 0, 0);
}

function createDepartureWhistle(toggle) {
  return createHarborSound(toggle, [[196, .10, .35], [294, .065, .35], [392, .025, .35]], .12, .38, .015);
}

function createHarborSound(toggle, partials, attack, hold, stopFade) {
  let ctx;
  let token = 0;
  const active = new Set();
  const AC = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);

  toggle.checked = false;
  if (!AC) {
    toggle.disabled = true;
    return { ring() {}, stop() {} };
  }

  function stop() {
    for (const voice of active) {
      if (stopFade && ctx.state === "running") {
        const now = ctx.currentTime;
        const level = voice.gain.gain;
        if (level.cancelAndHoldAtTime) {
          level.cancelAndHoldAtTime(now);
        } else {
          const value = level.value;
          level.cancelScheduledValues(now);
          level.setValueAtTime(value, now);
        }
        level.linearRampToValueAtTime(0, now + stopFade);
        voice.osc.stop(now + stopFade);
      } else {
        voice.osc.stop();
        voice.gain.disconnect();
        voice.osc.disconnect();
      }
      active.delete(voice);
    }
  }

  function ring() {
    if (!toggle.checked || !ctx || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const releaseAt = now + attack + hold;

    try {
      for (const [freq, peak, dur] of partials) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const voice = { osc, gain };

        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(.0001, now);
        gain.gain.linearRampToValueAtTime(peak, now + attack);
        if (hold) gain.gain.setValueAtTime(peak, releaseAt);
        gain.gain.exponentialRampToValueAtTime(.0001, releaseAt + dur);
        osc.connect(gain).connect(ctx.destination);
        osc.onended = () => {
          active.delete(voice);
          osc.disconnect();
          gain.disconnect();
        };

        osc.start(now);
        osc.stop(releaseAt + dur);
        active.add(voice);
      }
    } catch (e) {
      toggle.checked = false;
      stop();
      console.warn("Harbor audio unavailable", e);
    }
  }

  toggle.addEventListener("change", async () => {
    const my = ++token;

    if (!toggle.checked) {
      stop();
      return;
    }

    try {
      if (!ctx) ctx = new AC();
      await ctx.resume();
    } catch (e) {
      if (my === token) {
        toggle.checked = false;
        stop();
      }
      console.warn("Harbor audio unavailable", e);
    }
  });

  return { ring, stop };
}
