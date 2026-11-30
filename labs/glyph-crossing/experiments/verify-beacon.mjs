import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const require = createRequire(
  new URL("../../glyph-optics/package.json", import.meta.url),
);
const original = process.argv[2];
if (!original)
  throw Error(
    "Pass the baseline glyph-crossing directory as the first argument",
  );
const candidate = fileURLToPath(new URL("../", import.meta.url));
const out = fileURLToPath(
  new URL("../evidence/beacon-light/", import.meta.url),
);
const browser = await require("puppeteer-core").launch({
  executablePath: process.env.CHROME,
  channel: process.env.CHROME ? undefined : "chrome",
  args: process.env.SWIFTSHADER
    ? [
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
      ]
    : [],
});
try {
  const page = await browser.newPage(),
    shots = {},
    errors = [];
  await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  for (const [version, root] of Object.entries({
    original: resolve(original),
    candidate,
  })) {
    const u = pathToFileURL(root + "/index.html");
    u.search = "seed=7&t=12&hud=0&dpr=1";
    await page.goto(u.href);
    const status = async (r) =>
      assert.match(await page.$eval("output", (o) => o.textContent), r);
    const press = async (...keys) => {
      for (const k of keys) await page.keyboard.press(k);
    };
    const capture = async (key) => {
      await new Promise((ok) => setTimeout(ok, 850));
      shots[version][key] = await page.screenshot({ encoding: "base64" });
    };
    shots[version] = {};
    await status(/1,3/);
    await capture("start");
    await press("ArrowRight", "ArrowRight", "ArrowRight");
    await status(/不能通行.*3,3/);
    await press("ArrowLeft", "ArrowUp", "e", "ArrowDown", "ArrowRight", "e");
    await status(/3,3.*已修/);
    await press("ArrowRight", "ArrowRight", "ArrowRight");
    await status(/6,3/);
    await capture("unlit");
    await press("ArrowRight");
    await status(/第一關完成.*7,3/);
    await capture("lit");
    await press("r");
    await status(/1,3.*中斷/);
    await capture("reset");
  }
  const { metrics, grid, ab } = await page.evaluate(async (shots) => {
    const canvas = (w, h) =>
      Object.assign(document.createElement("canvas"), { width: w, height: h });
    const grid = canvas(640, 360),
      ab = canvas(640, 180),
      metrics = {};
    for (const stage of ["start", "unlit", "lit", "reset"]) {
      const raw = [];
      for (const [i, v] of ["original", "candidate"].entries()) {
        const img = new Image();
        img.src = "data:image/png;base64," + shots[v][stage];
        await img.decode();
        const c = canvas(1280, 720),
          ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0);
        raw.push(ctx.getImageData(0, 0, 1280, 720).data);
        if (stage === "lit" || stage === "unlit")
          grid
            .getContext("2d")
            .drawImage(img, i * 320, stage === "unlit" ? 0 : 180, 320, 180);
        if (stage === "lit")
          ab.getContext("2d").drawImage(img, i * 320, 0, 320, 180);
      }
      let changed = 0;
      const roi = [0, 0],
        rg = [0, 0];
      let n = 0;
      for (let i = 0; i < raw[0].length; i += 4) {
        if ([0, 1, 2].some((k) => raw[0][i + k] !== raw[1][i + k])) changed++;
        const x = (i / 4) % 1280,
          y = Math.floor(i / 5120);
        if (x >= 942 && x < 968 && y >= 299 && y < 346) {
          n++;
          raw.forEach((d, j) => {
            roi[j] += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
            rg[j] += d[i] - d[i + 2];
          });
        }
      }
      metrics[stage] = {
        changed,
        stoneLuma: roi.map((v) => +(v / n).toFixed(1)),
        stoneRedMinusBlue: rg.map((v) => +(v / n).toFixed(1)),
      };
    }
    return {
      metrics,
      grid: grid.toDataURL().split(",")[1],
      ab: ab.toDataURL().split(",")[1],
    };
  }, shots);
  assert.deepEqual(errors, []);
  for (const k of ["start", "unlit", "reset"])
    assert.equal(metrics[k].changed, 0);
  assert(
    metrics.lit.stoneLuma[1] > metrics.lit.stoneLuma[0] &&
      metrics.lit.stoneRedMinusBlue[1] > metrics.lit.stoneRedMinusBlue[0],
  );
  for (const [name, bytes] of Object.entries({
    stages: grid,
    "lit-comparison": ab,
    "original-lit": shots.original.lit,
    "candidate-lit": shots.candidate.lit,
    unlit: shots.candidate.unlit,
  }))
    await writeFile(out + name + ".png", Buffer.from(bytes, "base64"));
  const renderer = await page.$eval("canvas", (c) => {
    const gl = c.getContext("webgl2");
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    return gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  });
  const report = {
    browser: await browser.version(),
    renderer,
    viewport: [1280, 720],
    seed: 7,
    time: 12,
    stoneROI: { x: 942, y: 299, width: 26, height: 47 },
    metrics,
  };
  await writeFile(out + "result.json", JSON.stringify(report, null, 2) + "\n");
  console.log(report);
} finally {
  await browser.close();
}
