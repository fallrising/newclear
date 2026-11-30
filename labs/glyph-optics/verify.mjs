import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import puppeteer from "puppeteer-core";
import { createServer } from "vite";

const hardware = process.argv.includes("--hardware");
const headless = hardware
  ? process.argv.includes("--headless")
  : !process.env.HEADED;
let executablePath = process.env.CHROME_BIN;
if (hardware && !executablePath && process.platform === "win32") {
  // Fresh Windows guests often have Edge as their only Chromium browser.
  for (const root of [
    process.env.ProgramFiles,
    process.env["ProgramFiles(x86)"],
    process.env.LOCALAPPDATA,
  ].filter(Boolean)) {
    executablePath = [
      "Google/Chrome/Application/chrome.exe",
      "Microsoft/Edge/Application/msedge.exe",
    ]
      .map((relative) => join(root, relative))
      .find((path) => existsSync(path));
    if (executablePath) break;
  }
}

const server = await createServer({
  server: { host: "127.0.0.1", port: 0 },
  logLevel: "error",
});
let browser;
try {
  await server.listen();
  browser = await puppeteer.launch({
    headless,
    executablePath,
    channel: executablePath ? undefined : "chrome",
    args: process.env.SWIFTSHADER
      ? [
          "--use-gl=angle",
          "--use-angle=swiftshader",
          "--enable-unsafe-swiftshader",
        ]
      : [],
    timeout: 30000,
  });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
  await page.goto(server.resolvedUrls.local[0] + "?verify");
  await page.waitForFunction(
    'window.fixture || document.querySelector("#error").textContent',
  );
  assert(
    await page.evaluate(() => Boolean(window.fixture)),
    "WebGL2 unavailable",
  );
  await mkdir("evidence", { recursive: true });
  if (process.argv.includes("--bench")) {
    const gpu = await page.evaluate(() => {
      const gl = fixture.renderer.getContext();
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      return ext
        ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER);
    });
    const software =
      /swiftshader|llvmpipe|softpipe|software|microsoft basic render|warp rasterizer/i.test(
        gpu,
      );
    if (hardware) {
      assert(
        !software &&
          /AMD|Radeon|NVIDIA|GeForce|Intel|Apple (?:M\d|GPU)|Adreno|Mali|Arc\(TM\)/i.test(
            gpu,
          ),
        "Hardware renderer not confirmed: " + gpu,
      );
      console.log("Confirmed WebGL2 hardware renderer:", gpu);
    }
    const groups = [];
    for (const mode of ["local", "screen"]) {
      groups.push(
        await page.evaluate(async (mode) => {
          const { draw, pose, renderer } = fixture;
          const start = performance.now(),
            intervals = [];
          let previous;
          await new Promise((resolve) => {
            function sample(now) {
              const t = (now - start) / 1000;
              pose(t * 12, t);
              draw(mode);
              if (previous >= start + 5000) intervals.push(now - previous);
              previous = now;
              if (t >= 35) resolve();
              else requestAnimationFrame(sample);
            }
            requestAnimationFrame(sample);
          });
          intervals.sort((a, b) => a - b);
          if (!intervals.length)
            throw new Error("No frame intervals in sampling window");
          const percentile = (p) =>
            intervals[Math.ceil(intervals.length * p) - 1];
          let instances = 0;
          fixture.scene.traverse((obj) => {
            if (obj.isInstancedMesh) instances += obj.count;
          });
          return {
            mode,
            samples: intervals.length,
            p50: percentile(0.5),
            p95: percentile(0.95),
            within33ms: percentile(0.95) <= 33,
            calls: renderer.info.render.calls,
            instances,
          };
        }, mode),
      );
    }
    const report = {
      gpu,
      software,
      browser: await browser.version(),
      headless,
      screenRenderScale: 0.5,
      width: 1280,
      height: 720,
      dpr: await page.evaluate(() => devicePixelRatio),
      warmupSeconds: 5,
      sampleSeconds: 30,
      groups,
    };
    assert.deepEqual(errors, []);
    await writeFile(
      hardware
        ? headless
          ? "evidence/benchmark-gpu-headless.json"
          : "evidence/benchmark-gpu.json"
        : "evidence/benchmark.json",
      JSON.stringify(report, null, 2) + "\n",
    );
    console.log(report);
    if (hardware && groups.some((group) => !group.within33ms))
      process.exitCode = 1;
  } else {
    await page.select("aside > select", "screen");
    await page.click("input[type=checkbox]");
    await page.click("button");
    await page.waitForFunction(
      () => Number(document.querySelector("[type=range]").value) > 0,
    );
    await page.click("button");
    await page.focus("[type=range]");
    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowRight");
    assert.equal(await page.$eval("[type=range]", (el) => el.value), "1");
    await page.click("input[type=checkbox]");
    await page.select("aside > select", "local");
    await page.reload();
    await page.waitForFunction("window.fixture");
    const toggles = {};
    for (const kind of ["wood", "water", "ember"]) {
      const selector = "[data-kind=" + kind + "]";
      await page.$eval("aside", (el) => (el.style.visibility = "hidden"));
      const on = await page.screenshot({
        encoding: "base64",
        path: "evidence/" + kind + "-on.png",
      });
      await page.$eval(selector, (el) => el.click());
      const off = await page.screenshot({
        encoding: "base64",
        path: "evidence/" + kind + "-off.png",
      });
      toggles[kind] = await page.evaluate(
        async ({ kind, on, off }) => {
          const { renderer, rt, draw } = fixture;
          draw("id", kind);
          const w = rt.width,
            h = rt.height,
            ids = new Uint8Array(w * h * 4);
          renderer.readRenderTargetPixels(rt, 0, 0, w, h, ids);
          async function decode(encoded) {
            const blob = new Blob(
              [Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))],
              { type: "image/png" },
            );
            const bitmap = await createImageBitmap(blob);
            const ctx = new OffscreenCanvas(w, h).getContext("2d");
            ctx.drawImage(bitmap, 0, 0);
            bitmap.close();
            return ctx.getImageData(0, 0, w, h).data;
          }
          const a = await decode(on),
            b = await decode(off);
          let inside = 0,
            outside = 0;
          for (let y = 0; y < h; y++)
            for (let x = 0; x < w; x++) {
              const i = (y * w + x) * 4,
                j = ((h - 1 - y) * w + x) * 4;
              if (
                a[i] === b[i] &&
                a[i + 1] === b[i + 1] &&
                a[i + 2] === b[i + 2]
              )
                continue;
              if (ids[j] || ids[j + 1]) inside++;
              else outside++;
            }
          return { inside, outside };
        },
        { kind, on, off },
      );
      assert(
        toggles[kind].inside > 0 && toggles[kind].outside === 0,
        JSON.stringify(toggles),
      );
      await page.$eval(selector, (el) => el.click());
      await page.select("#focus", kind);
      await page.$eval("#zoom", (el) => {
        el.value = 4;
        el.dispatchEvent(new Event("input"));
      });
      await page.screenshot({ path: "evidence/" + kind + "-close.png" });
      await page.select("#focus", "scene");
      await page.$eval("#zoom", (el) => {
        el.value = 1;
        el.dispatchEvent(new Event("input"));
      });
    }
    const result = [];
    // Capture the framebuffer without inspector controls over the scene.
    await page.addStyleTag({ content: "aside{visibility:hidden}" });
    for (const [n, angle, t] of [
      [0, 0, 0],
      [1, 45, 0],
      [2, 90, 0],
      [3, 0, 0],
      [4, 0, 1.4],
    ]) {
      await page.evaluate(
        ([a, s]) => {
          fixture.pose(a, s);
          fixture.draw("local");
        },
        [angle, t],
      );
      await page.screenshot({ path: "evidence/local-" + n + ".png" });
      const { png, marks, visibleInk } = await page.evaluate(() => {
        const { renderer, rt, draw, camera, T, plank, hat, tree, setScar } =
          fixture;
        const w = rt.width,
          h = rt.height;
        function pixels(mesh) {
          draw("id", mesh);
          const data = new Uint8Array(w * h * 4);
          renderer.readRenderTargetPixels(rt, 0, 0, w, h, data);
          return data;
        }
        function normalPixels(mode = "local") {
          draw(mode);
          const gl = renderer.getContext(),
            rgba = new Uint8Array(w * h * 4);
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
          return rgba;
        }
        setScar(false);
        const normalIntact = normalPixels();

        setScar(true);
        const normalCut = normalPixels(),
          plain = normalPixels("plain"),
          fullId = pixels(),
          marks = [];
        const visibleInk = {};
        for (const [name, mesh] of [
          ["hat", hat],
          ["ember", fixture.coal],
        ]) {
          const ids = pixels(mesh);
          let visible = 0;
          for (let i = 0; i < ids.length; i += 4) {
            if (
              (ids[i] || ids[i + 1]) &&
              [0, 1, 2].some(
                (c) => Math.abs(normalCut[i + c] - plain[i + c]) > 3,
              )
            )
              visible++;
          }
          visibleInk[name] = visible;
        }
        for (const [name, mesh] of [
          ["bridge", plank],
          ["actor", hat],
          ["tree", tree],
        ]) {
          setScar(false);
          const intact = pixels(mesh);
          setScar(true);
          const cut = pixels(mesh);
          const probes =
            mesh === tree
              ? [
                  [2, 6, true],
                  [3, 6, false],
                ]
              : [
                  [7, 7, false],
                  [9, 8, false],
                  [8, 7, true],
                  [8, 8, true],
                ];
          for (const [u, v, removed] of probes) {
            const id = 1 + 16 * v + u;
            const at = (i, data) =>
              data[4 * i] + 256 * data[4 * i + 1] === id &&
              data[4 * i + 2] === 0;
            function project(x, y) {
              const g = mesh.geometry;
              const uv = new T.Vector2(x / 16, y / 16);
              const indices = g.index;
              for (let j = 0; j < indices.count; j += 3) {
                const ids = [0, 1, 2].map((k) => indices.getX(j + k));
                const tri = ids.map((i) =>
                  new T.Vector2().fromBufferAttribute(g.attributes.uv, i),
                );
                const weights = T.Triangle.getBarycoord(
                  new T.Vector3(uv.x, uv.y, 0),
                  ...tri.map((p) => new T.Vector3(p.x, p.y, 0)),
                  new T.Vector3(),
                );
                if (
                  !weights ||
                  Math.min(weights.x, weights.y, weights.z) < -1e-6
                )
                  continue;
                const point = new T.Vector3();
                ids.forEach((i, k) =>
                  point.addScaledVector(
                    new T.Vector3().fromBufferAttribute(
                      g.attributes.position,
                      i,
                    ),
                    weights.getComponent(k),
                  ),
                );
                return point.applyMatrix4(mesh.matrixWorld).project(camera);
              }
              throw Error("No chart at UV");
            }
            const center = project(u + 0.5, v + 0.5);
            const x = ((center.x + 1) * w) / 2,
              y = ((center.y + 1) * h) / 2;
            const corners = [
              project(u, v),
              project(u + 1, v),
              project(u, v + 1),
              project(u + 1, v + 1),
            ];
            const xs = corners.map((p) => ((p.x + 1) * w) / 2),
              ys = corners.map((p) => ((p.y + 1) * h) / 2);
            let sx = 0,
              sy = 0,
              count = 0,
              visibleAfterCut = 0,
              changed = 0;
            // Include adjacent pixels: a one-pixel drift must remain measurable.
            for (
              let py = Math.floor(Math.min(...ys)) - 2;
              py <= Math.ceil(Math.max(...ys)) + 2;
              py++
            )
              for (
                let px = Math.floor(Math.min(...xs)) - 2;
                px <= Math.ceil(Math.max(...xs)) + 2;
                px++
              ) {
                const i = py * w + px;
                if (at(i, removed ? intact : cut)) {
                  sx += px + 0.5;
                  sy += py + 0.5;
                  count++;
                  if (
                    [0, 1, 2].some(
                      (c) => normalIntact[4 * i + c] !== normalCut[4 * i + c],
                    )
                  )
                    changed++;
                }
                if (at(i, cut)) visibleAfterCut++;
              }
            const area =
              (Math.abs(
                corners[1]
                  .clone()
                  .sub(corners[0])
                  .cross(corners[2].clone().sub(corners[0])).z,
              ) *
                w *
                h) /
              4;
            marks.push({
              name,
              id,
              removed,
              count,
              coverage: count / area,
              changed,
              visibleAfterCut,
              error: Math.hypot(sx / count - x, sy / count - y),
            });
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d"),
          img = ctx.createImageData(w, h);
        for (let y = 0; y < h; y++)
          img.data.set(
            fullId.subarray((h - y - 1) * w * 4, (h - y) * w * 4),
            y * w * 4,
          );
        ctx.putImageData(img, 0, 0);
        return { png: canvas.toDataURL().split(",")[1], marks, visibleInk };
      });
      await writeFile("evidence/id-" + n + ".png", Buffer.from(png, "base64"));
      result.push({ angle, time: t, marks, visibleInk });
      assert(
        visibleInk.hat > 0 && visibleInk.ember > 0,
        JSON.stringify(visibleInk),
      );
    }
    await page.evaluate(() => {
      fixture.pose(0, 0);
      fixture.draw("screen");
    });
    await page.screenshot({ path: "evidence/screen-0.png" });
    const cycles = await page.evaluate(async () => {
      const { T, renderer, camera } = fixture;
      const { createGlyphKit } = await import("/glyph-kit.js");
      const scene = new T.Scene(),
        geometry = new T.PlaneGeometry(1, 1);
      const mesh = new T.Mesh(geometry, null);
      scene.add(mesh);
      const snapshot = () => ({
        ...renderer.info.memory,
        programs: renderer.info.programs.length,
      });
      const base = snapshot(),
        rounds = [];
      for (let i = 0; i < 2; i++) {
        const kit = createGlyphKit({ THREE: T, seed: 7 });
        for (const kind of ["wood", "water", "ember"]) {
          const surface = kit.makeSurface(kind);
          for (const m of [surface, kit.makeIdMaterial(surface)]) {
            mesh.material = m;
            renderer.render(scene, camera);
          }
        }
        const allocated = snapshot();
        kit.dispose();
        kit.dispose();
        rounds.push({ allocated, after: snapshot() });
      }
      geometry.dispose();
      return { base, rounds, final: snapshot() };
    });
    await writeFile(
      "evidence/verification.json",
      JSON.stringify({ result, cycles, toggles }, null, 2) + "\n",
    );
    assert.deepEqual(errors, []);
    for (const frame of result)
      for (const m of frame.marks) {
        assert(m.count && m.error <= 1, JSON.stringify({ frame, m }));
        assert(m.coverage > 0.74, JSON.stringify(m));
        if (!m.removed) assert.equal(m.changed, 0);
        if (m.removed) {
          assert.equal(m.visibleAfterCut, 0);
          assert(m.changed >= m.count * 0.9, JSON.stringify(m));
        }
      }
    for (const { allocated, after } of cycles.rounds) {
      assert(allocated.textures > cycles.base.textures);
      assert.equal(after.textures, cycles.base.textures);
      assert.equal(after.programs, cycles.base.programs);
    }
    assert.deepEqual(cycles.final, cycles.base);
    await page.evaluateOnNewDocument(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...options) {
        return kind === "webgl2" ? null : original.call(this, kind, ...options);
      };
    });
    await page.reload();
    await page.waitForFunction(() =>
      document.querySelector("#error").textContent.includes("WebGL2"),
    );
    assert.equal(await page.evaluate(() => Boolean(window.fixture)), false);
    console.log(
      "50 projected markers verified across five poses; two kit disposal cycles verified.",
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
