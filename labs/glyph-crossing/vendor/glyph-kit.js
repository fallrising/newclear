var CrossingGlyphOptics = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // ../glyph-optics/glyph-kit.js
  var glyph_kit_exports = {};
  __export(glyph_kit_exports, {
    createGlyphKit: () => createGlyphKit
  });

  // ../glyph-optics/atlas.js
  function makeAtlas(T) {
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
      ".,:;~=+-|/<>[]{}!il1tfxvcrshz*oO0Q#%&@MWXYZ23456789abcdefABCDEF?"
    );
    const ordered = characters.map((c) => {
      ctx.clearRect(0, 0, 32, 32);
      ctx.fillText(c, 16, 16);
      const data = ctx.getImageData(0, 0, 32, 32).data;
      let ink = 0;
      for (let i = 3; i < data.length; i += 4) ink += data[i];
      return { c, ink };
    }).sort((a, b) => a.ink - b.ink);
    ctx.fillStyle = "black";
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = "white";
    ordered.forEach(({ c }, i) => {
      ctx.fillText(c, 16 + i % 8 * 32, 16 + Math.floor(i / 8) * 32);
    });
    const atlas = new T.CanvasTexture(canvas);
    atlas.flipY = false;
    atlas.minFilter = atlas.magFilter = T.LinearFilter;
    atlas.generateMipmaps = false;
    return atlas;
  }
  var glyphSample = `
float ink(sampler2D sheet, float index, vec2 within) {
  vec2 tile = vec2(mod(index, 8.), floor(index / 8.));
  return texture2D(sheet, (tile + mix(vec2(.03), vec2(.97), vec2(within.x, 1.-within.y))) / 8.).r;
}`;

  // ../glyph-optics/glyph-kit.js
  var vertexShader = `
#include <common>
varying vec2 vUv;
varying vec3 vWorld, vNormal, vLocal;
void main() {
  vUv = uv;
  vLocal = position;
  vWorld = (modelMatrix * vec4(position, 1.)).xyz;
  vNormal = inverseTransformDirection(normalMatrix * normal, viewMatrix);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;
  var cellShader = `
varying vec2 vUv;
uniform sampler2D scar;
vec2 cell() { return min(floor(clamp(vUv, 0., 1.) * 16.), vec2(15.)); }
void cut(vec2 c) { if (texture2D(scar, (c + .5) / 16.).r > .5) discard; }
`;
  var fragmentShader = cellShader + glyphSample + `
varying vec3 vWorld, vNormal, vLocal;
uniform sampler2D atlas;
uniform float seed, time, kind, strength;
uniform vec3 lamp, warmth;
float noiseCell(vec2 c) { return fract(sin(dot(c, vec2(17.13, 73.71)) + seed) * 4375.13); }
void main() {
  vec2 c = cell(); cut(c);
  float salt = noiseCell(c);
  float mark = 0.;
  #ifndef CONVENTIONAL
    vec2 footprint = fwidth(vUv * 16.);
    float readability = 1. - smoothstep(.18, .65, max(footprint.x, footprint.y));
    mark = readability * ink(atlas, floor(salt * 64.), fract(vUv * 16.));
  #endif
  vec3 ray = lamp - vWorld;
  float falloff = strength / (1. + dot(ray, ray));
  float diffuse = max(dot(normalize(vNormal), normalize(ray + .0001)), 0.);
  vec3 base = vec3(.10,.065,.044) * (.76 + .24 * sin(vLocal.x * 45. + 1.5 * sin(vLocal.z*3.) + vLocal.y*4.));
  vec3 stroke = vec3(.27,.19,.10);
  float density = smoothstep(.64,.91,salt);
  if (kind == 1.) {
    float ripple = sin(vLocal.x * 12. + vLocal.z * 3. + time * 1.6);
    vec3 waterNormal = normalize(vNormal + vec3(.07 * ripple, 0., .05 * cos(vLocal.z * 6. + time)));
    vec3 halfway = normalize(normalize(ray) + (isOrthographic ? vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]) : normalize(cameraPosition - vWorld)));
    float reflection = pow(max(dot(waterNormal, halfway), 0.), 18.);
    base = vec3(.023,.095,.12) + warmth * falloff * (.012 + .24 * reflection);
    stroke = vec3(.17,.47,.47);
    density *= .13 + .09 * ripple;
  } else if (kind == 2.) {
    base = vec3(.58,.105,.014) * (1. + .09 * sin(time * 3.));
    stroke = vec3(1.,.64,.17);
  }
  gl_FragColor = vec4(base * (.68 + .35 * normalize(vNormal).y)
    + warmth * falloff * (.016 + .09 * diffuse) * (kind == 1. ? .22 : 1.) + stroke * mark * density, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
  function createGlyphKit({ THREE: T, seed = 1 }) {
    if (!Number.isFinite(seed)) throw new TypeError("Expected a finite seed");
    const atlas = makeAtlas(T);
    const shared = {
      atlas: { value: atlas },
      time: { value: 0 },
      seed: { value: seed % 4096 },
      lamp: { value: new T.Vector3() },
      warmth: { value: new T.Color(1, 0.45, 0.12) },
      strength: { value: 0 }
    };
    const surfaces = /* @__PURE__ */ new Map();
    const materials = /* @__PURE__ */ new Set();
    let disposed = false;
    function active() {
      if (disposed) throw new Error("Glyph kit has been disposed");
    }
    function uniformsFor(material2) {
      active();
      if (!surfaces.has(material2))
        throw new TypeError("Expected a surface from this kit");
      return surfaces.get(material2);
    }
    function material(uniforms, fragmentShader2) {
      const mat = new T.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader: fragmentShader2,
        side: T.DoubleSide
      });
      materials.add(mat);
      return mat;
    }
    return {
      makeSurface(kind) {
        active();
        const index = ["wood", "water", "ember"].indexOf(kind);
        if (index < 0) throw new RangeError("Unknown surface kind");
        const scar = new T.DataTexture(new Uint8Array(256), 16, 16, T.RedFormat);
        scar.needsUpdate = true;
        const uniforms = {
          ...shared,
          seed: { value: shared.seed.value + surfaces.size * 1.71 },
          kind: { value: index },
          scar: { value: scar }
        };
        const surface = material(uniforms, fragmentShader);
        surfaces.set(surface, uniforms);
        return surface;
      },
      setScar(surface, mask) {
        const texture = uniformsFor(surface).scar.value;
        if (!(mask instanceof Uint8Array) || mask.length !== 256 || mask.some((v) => v > 1))
          throw new TypeError("Expected 256 binary UV cells");
        texture.image.data.set(mask.map((v) => 255 * v));
        texture.needsUpdate = true;
      },
      setTime(seconds) {
        active();
        if (!Number.isFinite(seconds))
          throw new TypeError("Expected finite seconds");
        shared.time.value = seconds;
      },
      setWarmLight({ position, color, intensity }) {
        active();
        if (![
          position?.x,
          position?.y,
          position?.z,
          color?.r,
          color?.g,
          color?.b,
          intensity
        ].every(Number.isFinite) || intensity < 0)
          throw new TypeError(
            "Expected world position, linear color and intensity"
          );
        shared.lamp.value.copy(position);
        shared.warmth.value.copy(color);
        shared.strength.value = intensity;
      },
      makeIdMaterial(surface) {
        return material(
          uniformsFor(surface),
          cellShader + `
        void main() {
          vec2 c = cell(); cut(c);
          float id = 1. + c.x + 16. * c.y;
          gl_FragColor = vec4(mod(id,256.)/255., floor(id/256.)/255., 0., 1.);
        }`
        );
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        for (const mat of materials) mat.dispose();
        for (const uniforms of surfaces.values()) uniforms.scar.value.dispose();
        atlas.dispose();
        surfaces.clear();
        materials.clear();
      }
    };
  }
  return __toCommonJS(glyph_kit_exports);
})();
