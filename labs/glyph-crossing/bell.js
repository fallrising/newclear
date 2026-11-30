function createHarborBell(toggle) {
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
      voice.osc.stop();
      voice.gain.disconnect();
      voice.osc.disconnect();
      active.delete(voice);
    }
  }

  function ring() {
    if (!toggle.checked || !ctx || ctx.state !== "running") return;
    const now = ctx.currentTime;

    try {
      for (const [freq, peak, dur] of [[330, .14, 1.4], [698, .06, .8], [1320, .025, .35]]) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const voice = { osc, gain };

        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(.0001, now);
        gain.gain.linearRampToValueAtTime(peak, now + .01);
        gain.gain.exponentialRampToValueAtTime(.0001, now + .01 + dur);
        osc.connect(gain).connect(ctx.destination);
        osc.onended = () => {
          active.delete(voice);
          osc.disconnect();
          gain.disconnect();
        };

        osc.start(now);
        osc.stop(now + .01 + dur);
        active.add(voice);
      }
    } catch (e) {
      toggle.checked = false;
      stop();
      console.warn("Harbor bell audio unavailable", e);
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
      console.warn("Harbor bell audio unavailable", e);
    }
  });

  return { ring, stop };
}
