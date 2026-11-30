export type Cue = "guard" | "scout" | "spark" | "impact" | "win" | "loss" | "draw";

type Note = readonly [
  start: number, duration: number, fromHz: number, toHz: number,
  partial: number, noise: number, decay: number, level: number,
];

const notes: Record<Cue, readonly Note[]> = {
  guard:  [[0, .18, 185, 150, 2.76, .10, 5, .27]],
  scout:  [[0, .12, 615, 555, 2, .03, 4, .19]],
  spark:  [[0, .23, 720, 1480, 2.99, .04, 2, .21]],
  impact: [[0, .20, 105, 47, 1.51, .38, 5, .30]],
  win:    [[0, .14, 523, 523, 2, 0, 2, .21],
           [.17, .23, 784, 784, 2, 0, 2, .24]],
  loss:   [[0, .15, 440, 440, 2, 0, 2, .21],
           [.18, .24, 294, 294, 2, 0, 2, .22]],
  draw:   [[0, .13, 392, 392, 2, 0, 2, .20],
           [.17, .19, 392, 392, 2, 0, 2, .19]],
};

function smooth(x: number): number {
  x = Math.min(1, x);
  return x * x * (3 - 2 * x);
}

export function synthesize(cue: Cue, sampleRate: number): Float32Array {
  if (!Number.isFinite(sampleRate) || sampleRate < 1 || sampleRate > 384_000) {
    throw new RangeError("sampleRate must be between 1 and 384000 Hz");
  }

  const phrase = notes[cue];
  const [lastStart, lastDuration] = phrase[phrase.length - 1];
  const pcm = new Float32Array(Math.floor((lastStart + lastDuration) * sampleRate));
  const noiseBlend = 1 - Math.exp(-2 * Math.PI * 720 / sampleRate);

  for (const [start, duration, from, to, partial, noise, decay, level] of phrase) {
    const offset = Math.floor(start * sampleRate);
    const count = Math.min(Math.floor(duration * sampleRate), pcm.length - offset);
    if (count < 3) continue;

    const envelope = (i: number) =>
      smooth(i / (sampleRate * .006)) *
      smooth((count - 1 - i) / (sampleRate * .035)) *
      Math.exp(-decay * i / (sampleRate * duration));

    const overtone = Math.max(from, to) * partial < sampleRate * .48 ? .30 : 0;
    let seed = 0x6d2b79f5;
    let filtered = 0, sum = 0, weight = 0;

    for (let i = 0; i < count; i++) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      filtered += noiseBlend * (seed / 0x80000000 - filtered);

      const t = i / sampleRate;
      const phase = 2 * Math.PI * t * (from + (to - from) * t / (2 * duration));
      const tone = (1 - overtone) * Math.sin(phase) + overtone * Math.sin(partial * phase);
      const w = envelope(i);
      pcm[offset + i] = w * ((1 - noise) * tone + noise * filtered);
      sum += pcm[offset + i];
      weight += w;
    }

    // Remove DC without lifting the silent endpoints. Both terms are bounded by 1.
    const mean = sum / weight;
    for (let i = 0; i < count; i++) {
      pcm[offset + i] = (pcm[offset + i] - envelope(i) * mean) * level * .5;
    }
  }

  return pcm;
}
