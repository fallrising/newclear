// Canvas is only used to rasterize the host's installed monospace font.
export function makeAtlas(T) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, 256, 256);
  ctx.font = "23px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "white";
  const characters = Array.from(
    ".,:;~=+-|/<>[]{}!il1tfxvcrshz*oO0Q#%&@MWXYZ23456789abcdefABCDEF?",
  );
  // Measure the actual installed font so screen luminance maps to increasing ink.
  const ordered = characters
    .map((c) => {
      ctx.clearRect(0, 0, 32, 32);
      ctx.fillText(c, 16, 16);
      const data = ctx.getImageData(0, 0, 32, 32).data;
      let ink = 0;
      for (let i = 3; i < data.length; i += 4) ink += data[i];
      return { c, ink };
    })
    .sort((a, b) => a.ink - b.ink);
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = "white";
  ordered.forEach(({ c }, i) => {
    ctx.fillText(c, 16 + (i % 8) * 32, 16 + Math.floor(i / 8) * 32);
  });
  const atlas = new T.CanvasTexture(canvas);
  atlas.flipY = false;
  atlas.minFilter = atlas.magFilter = T.LinearFilter;
  atlas.generateMipmaps = false;
  return atlas;
}
export const glyphSample = `
float ink(sampler2D sheet, float index, vec2 within) {
  vec2 tile = vec2(mod(index, 8.), floor(index / 8.));
  return texture2D(sheet, (tile + mix(vec2(.03), vec2(.97), vec2(within.x, 1.-within.y))) / 8.).r;
}`;
