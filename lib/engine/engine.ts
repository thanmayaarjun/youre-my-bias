import * as THREE from "three";
import { BACKS, LOADER_H, LOADER_W, isRare, type CardData, type Finish, type Sticker, type StickerKind } from "../card";
import { BEAD_TOP, STICKERS, face, rounded, stickerGeo } from "./geo";
import { drawFoil } from "./foils";
import { FINISH_ID, SHINE, faceMaterial, flatMaterial, shadowMaterial, sheetMaterial, sparkleMaterial, stickerMaterials, studioEnv } from "./mats";
import { Mailer, STRAP } from "./mailer";
import { H, PH, PW, W, canvas, drawBack, drawFront, drawLetter, drawPostBack, drawPostFront, drawScratches } from "./print";

const CARD_W = 5.5, CARD_H = 8.5, CARD_R = 0.36, IN_Y = -0.3, SHEET_Z = 0.14, TOP_Z = 0.155;
const FRAMES = { loader: [7.5, 11], card: [6.5, 9.7], post: [7, 9.7], mailer: [9.7, 13.3] } as const;
type Mode = "orbit" | "edit" | "mailer" | "still";
/** what is on the table: a bare card, a card in its toploader, or the postcard */
export type Thing = "card" | "loader" | "post";
export type Shot = "front" | "back" | "post";
type Live = { g: THREE.Group; s: Sticker; born: number; dying: number };

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const out = (t: number) => 1 - Math.pow(1 - t, 3);
const clamp = THREE.MathUtils.clamp;

export class Engine {
  readonly canvas: HTMLCanvasElement;
  reduced: boolean;
  mode: Mode = "still";
  onTap?: () => void;
  onSwipeUp?: () => void;
  /** a quick flick to the left (-1) or right (1) */
  onFlick?: (dir: number) => void;
  onTear?: (p: number) => void;
  /** the strap has been pulled far enough: the rest comes off by itself */
  onTorn?: () => void;
  onFrame?: () => void;

  private r: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(24, 1, 1, 200);
  private root = new THREE.Group();
  private loader = new THREE.Group();
  private card = new THREE.Group();
  private stickers = new THREE.Group();
  private post = new THREE.Group();
  private pile = new THREE.Group(); // the cards still waiting underneath
  private postF = canvas(PW, PH)[0];
  private postB = canvas(PW, PH)[0];
  private postTex: THREE.CanvasTexture[] = [];
  private edge: THREE.MeshBasicMaterial;
  private thing: Thing = "loader";
  private at = { x: 0, y: 0, z: 0, r: 0 };
  private piled = 0;
  private live = new Map<string, Live>();
  private front = canvas(W, H)[0];
  private back = canvas(W, H)[0];
  private frontTex: THREE.CanvasTexture;
  private backTex: THREE.CanvasTexture;
  private frontMat: THREE.ShaderMaterial;
  private backMat: THREE.ShaderMaterial;
  private shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private sparkles: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private mats: ReturnType<typeof stickerMaterials>;
  private env: THREE.WebGLRenderTarget;
  private letters = new Map<string, THREE.Texture>();
  private shades = new Map<string, THREE.Texture>();
  private mailer?: Mailer;
  private junk: { dispose(): void }[] = [];

  private raf = 0;
  private last = 0;
  private time = 0;
  private size = { w: 1, h: 1 };
  private pad = { top: 0, bottom: 0 };
  private frame = { w: 7.5, h: 11 };
  private ry = 0;
  private off = { x: 0, y: 0 };
  private offT = { x: 0, y: 0 };
  private tilt = { x: 0, y: 0 };
  /** how far it turns on its own, in radians. big on the first screen, a breath elsewhere */
  sway = 0.075;
  private swayNow = 0.075;
  private lift = 0;
  private sparkT = 99;
  private tweens = new Set<(now: number) => boolean>();
  private slow = 0;
  private dpr = Math.min(2, window.devicePixelRatio || 1);
  private ro: ResizeObserver;
  private dead = false;
  private stopTilt?: () => void;

  constructor(private host: HTMLElement, reduced: boolean) {
    this.reduced = reduced;
    const r = (this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" }));
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.04;
    r.setClearColor(0, 0);
    this.canvas = r.domElement;
    this.canvas.style.cssText = "display:block;width:100%;height:100%;outline:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none";
    host.appendChild(this.canvas);

    this.env = studioEnv(r);
    this.scene.environment = this.env.texture;
    const key = new THREE.DirectionalLight("#f4f0ff", 1.1);
    key.position.set(-5, 9, 10);
    this.scene.add(key, new THREE.HemisphereLight("#eaf2ff", "#d9a8ff", 0.7));
    this.mats = stickerMaterials();

    const tex = (c: HTMLCanvasElement) => {
      const t = new THREE.CanvasTexture(c);
      t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy());
      this.junk.push(t);
      return t; // left in display space: the card shader works on the photo's own colours
    };
    this.frontTex = tex(this.front); this.backTex = tex(this.back);
    this.frontMat = faceMaterial(this.frontTex, true); this.backMat = faceMaterial(this.backTex, false);
    const fg = face(CARD_W, CARD_H, CARD_R);
    const f = new THREE.Mesh(fg, this.frontMat); f.position.z = 0.032;
    const b = new THREE.Mesh(fg, this.backMat); b.position.z = -0.032; b.rotation.y = Math.PI;
    const eg = new THREE.ExtrudeGeometry(rounded(CARD_W, CARD_H, CARD_R), { depth: 0.06, bevelEnabled: false, curveSegments: 12 });
    const em = this.edge = new THREE.MeshBasicMaterial({ color: "#cbbcff" });
    const e = new THREE.Mesh(eg, em); e.position.z = -0.03;
    this.card.add(f, b, e);
    this.junk.push(fg, eg, em, this.frontMat, this.backMat);
    this.backMat.uniforms.blank.value = 1;
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group(), top = new THREE.Mesh(fg, this.backMat), side = new THREE.Mesh(eg, em);
      top.position.z = 0.032; side.position.z = -0.03; g.add(side, top);
      g.position.set([0.16, -0.17, 0.1, -0.08][i], -0.13 * (i + 1), -0.75 - i * 0.13); g.rotation.z = [-0.035, 0.03, 0.055, -0.05][i]; g.visible = false;
      this.pile.add(g);
    }
    const pw = 6, ph = (6 * PH) / PW, pg = face(pw, ph, 0.12), pe = new THREE.ExtrudeGeometry(rounded(pw, ph, 0.12), { depth: 0.05, bevelEnabled: false }), pem = new THREE.MeshBasicMaterial({ color: "#e4def4" });
    this.postTex = [tex(this.postF), tex(this.postB)];
    this.postTex.forEach((t, i) => { const m = faceMaterial(t, false), q = new THREE.Mesh(pg, m); q.position.z = i ? -0.027 : 0.027; q.rotation.y = i * Math.PI; this.post.add(q); this.junk.push(m); });
    const rimP = new THREE.Mesh(pe, pem); rimP.position.z = -0.025; this.post.add(rimP); this.post.visible = false;
    this.junk.push(pg, pe, pem);

    const sg = new THREE.PlaneGeometry(LOADER_W, LOADER_H);
    const scratch = tex(drawScratches());
    const s1 = sheetMaterial(LOADER_W, LOADER_H, 0.24, true, scratch), s2 = sheetMaterial(LOADER_W, LOADER_H, 0.24, false, scratch);
    const front = new THREE.Mesh(sg, s1); front.position.z = SHEET_Z; front.renderOrder = 5;
    const back = new THREE.Mesh(sg, s2); back.position.z = -SHEET_Z; back.rotation.y = Math.PI; back.renderOrder = 4;
    const rg = new THREE.ExtrudeGeometry(rounded(LOADER_W, LOADER_H, 0.24, 0.05), { depth: SHEET_Z * 2, bevelEnabled: false, curveSegments: 10 });
    const rm = new THREE.MeshPhysicalMaterial({ color: "#b9c8ff", roughness: 0.12, transparent: true, opacity: 0.2, depthWrite: false, clearcoat: 1, envMapIntensity: 1.3 });
    const rim = new THREE.Mesh(rg, rm); rim.position.z = -SHEET_Z; rim.renderOrder = 3;
    this.loader.add(front, back, rim, this.stickers);
    this.junk.push(sg, s1, s2, rg, rm);
    this.card.position.y = IN_Y;
    this.root.add(this.loader, this.card, this.post);
    this.scene.add(this.root, this.pile);

    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(26, 32), shadowMaterial());
    this.shadow.position.set(0, 0, -2.4); this.shadow.renderOrder = -10;
    this.scene.add(this.shadow);

    const n = 70, g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), V = new Float32Array(n * 3), R = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, x = Math.cos(a), y = Math.sin(a);
      P.set([x * 2.4 * Math.random(), y * 3.8 * Math.random(), 0.8], i * 3);
      V.set([x * (1 + Math.random() * 2.4), y * (1.4 + Math.random() * 3.2), Math.random() * 3], i * 3);
      R.set([Math.random(), Math.random(), Math.random() ** 2, Math.random()], i * 4);
    }
    g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("vel", new THREE.BufferAttribute(V, 3)); g.setAttribute("rnd", new THREE.BufferAttribute(R, 4));
    this.sparkles = new THREE.Points(g, sparkleMaterial());
    this.sparkles.frustumCulled = false; this.sparkles.renderOrder = 20; this.sparkles.visible = false;
    this.scene.add(this.sparkles);
    this.junk.push(g, this.sparkles.material, this.shadow.geometry, this.shadow.material);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.canvas.addEventListener("webglcontextlost", (ev) => ev.preventDefault());
    this.bindPointer();
    this.raf = requestAnimationFrame(this.tick);
  }

  // ---------- content ----------
  /** draw one card of the gift. i = which one. */
  setCard(card: CardData, photo: CanvasImageSource | null, i = 0) {
    const rare = isRare(card, i) ? 1 : 0;
    drawFront(this.front, photo, card, i); drawBack(this.back, card, i);
    this.frontTex.needsUpdate = this.backTex.needsUpdate = true;
    const f = this.frontMat.uniforms, b = this.backMat.uniforms;
    f.blank.value = photo ? 0 : 1;
    f.design.value = b.design.value = BACKS.indexOf(card.back);
    f.gold.value = b.gold.value = this.sparkles.material.uniforms.gold.value = rare;
    f.finish.value = rare ? 0 : FINISH_ID[card.finish as Finish]; // gold is its own finish
    this.edge.color.set(rare ? "#e8b64a" : "#cbbcff");
  }
  setPost(card: CardData, photo: CanvasImageSource | null) {
    drawPostFront(this.postF, photo, card); drawPostBack(this.postB, card);
    this.postTex.forEach((t) => { t.needsUpdate = true; });
  }
  /** swap what is on the table */
  present(what: Thing) {
    this.thing = what;
    this.loader.visible = what === "loader"; this.card.visible = what !== "post"; this.post.visible = what === "post";
    this.loader.position.y = 0; this.card.position.y = what === "loader" ? IN_Y : 0;
  }
  setPile(n: number) { this.piled = n; this.pile.children.forEach((c, i) => { c.visible = i < n; }); }

  setStickers(list: Sticker[], animate = true) {
    const seen = new Set<string>();
    const pop = animate && !this.reduced;
    list.forEach((s, i) => {
      seen.add(s.id);
      let L = this.live.get(s.id);
      if (!L || L.dying >= 0 || L.s.k !== s.k || L.s.l !== s.l) {
        if (L) this.stickers.remove(L.g);
        L = { g: this.makeSticker(s.k, s.l), s, born: pop ? this.time : -9, dying: -1 };
        this.stickers.add(L.g); this.live.set(s.id, L);
      }
      L.s = s;
      L.g.position.set(s.x, s.y, TOP_Z + i * 0.012);
      L.g.rotation.set(0, 0, s.r);
      // strict stacking: each shadow falls on the stickers below it, never on its own
      L.g.children.forEach((c, j) => { c.renderOrder = 6 + i * 0.004 + j * 0.001; });
    });
    for (const [id, L] of this.live) if (!seen.has(id) && L.dying < 0) {
      if (pop) L.dying = this.time;
      else { this.stickers.remove(L.g); this.live.delete(id); }
    }
  }
  /** move one sticker without going through react, for buttery dragging */
  nudge(id: string, p: Partial<Sticker>) {
    const L = this.live.get(id);
    if (!L) return;
    L.s = { ...L.s, ...p };
    L.g.position.x = L.s.x; L.g.position.y = L.s.y; L.g.rotation.z = L.s.r;
  }

  private makeSticker(k: StickerKind, l?: string) {
    const g = new THREE.Group(), d = STICKERS[k];
    const mesh = new THREE.Mesh(stickerGeo(k), d.mat === "flat" ? this.flat(k) : this.mats[d.mat]);
    if (d.mat === "flat") { mesh.position.z = 0.008; mesh.renderOrder = 6.001; }
    const sh = new THREE.Mesh(this.shadePlane, new THREE.MeshBasicMaterial({ map: this.shade(k), transparent: true, depthWrite: false, opacity: 0.5 }));
    sh.position.set(0.09, -0.13, 0.003); sh.renderOrder = 6;
    g.add(sh, mesh);
    if (l && (k === "bead" || k === "bead-round")) {
      const m = new THREE.Mesh(this.letterPlane, new THREE.MeshBasicMaterial({ map: this.letter(l, k === "bead" ? "#1a1030" : "#fffaf0"), transparent: true, depthWrite: false, toneMapped: false }));
      m.position.z = BEAD_TOP[k]; m.renderOrder = 7;
      g.add(m);
    }
    return g;
  }
  private shadePlane = new THREE.PlaneGeometry(3.4, 3.4);
  private letterPlane = new THREE.PlaneGeometry(1.32, 1.32);
  private letter(l: string, ink: string) {
    const key = l + ink;
    let t = this.letters.get(key);
    if (!t) { t = new THREE.CanvasTexture(drawLetter(l, ink)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.letters.set(key, t); this.junk.push(t); }
    return t;
  }
  private flats = new Map<StickerKind, { art: HTMLCanvasElement; mat: THREE.ShaderMaterial }>();
  private foil(k: StickerKind) {
    let f = this.flats.get(k);
    if (!f) {
      const art = drawFoil(STICKERS[k].foil!), t = new THREE.CanvasTexture(art);
      t.anisotropy = 8; // left in display space, like the card faces
      f = { art, mat: flatMaterial(t, k === "foil-cd" ? 2 : /butterfly|bolt|planet|yapper|flame/.test(k) ? 1 : 0) };
      this.flats.set(k, f); this.junk.push(t, f.mat);
    }
    return f;
  }
  private flat(k: StickerKind) { return this.foil(k).mat; }
  private shade(k: StickerKind) {
    let t = this.shades.get(k);
    if (t) return t;
    const [c, x] = canvas(128, 128), geo = stickerGeo(k), p = geo.attributes.position, ix = geo.index;
    // draw the silhouette off to the side and keep only its blurred shadow (ctx.filter is missing on older iphones)
    x.shadowColor = "rgba(8,2,24,.95)"; x.shadowBlur = 9; x.shadowOffsetX = 400;
    if (STICKERS[k].foil) x.drawImage(this.foil(k).art, 64 - 45 - 400, 64 - 45, 90, 90);
    else {
    x.beginPath();
    const n = ix ? ix.count : p.count;
    for (let i = 0; i < n; i += 3) for (let j = 0; j < 3; j++) {
      const v = ix ? ix.getX(i + j) : i + j;
      const X = 64 + (p.getX(v) / 3.4) * 128 - 400, Y = 64 - (p.getY(v) / 3.4) * 128;
      if (j) x.lineTo(X, Y); else x.moveTo(X, Y);
    }
    x.fill();
    }
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    this.shades.set(k, t); this.junk.push(t);
    return t;
  }

  // ---------- layout ----------
  setPad(top: number, bottom: number) { this.pad = { top, bottom }; }
  frameTo(k: keyof typeof FRAMES, ms = 900) {
    const a = { ...this.frame }, [w, h] = FRAMES[k];
    return this.tween(ms, (t) => { const e = ease(t); this.frame = { w: a.w + (w - a.w) * e, h: a.h + (h - a.h) * e }; });
  }
  private resize() {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.size = { w, h };
    this.r.setPixelRatio(this.dpr);
    this.r.setSize(w, h, false);
    this.sparkles.material.uniforms.px.value = this.dpr;
  }
  private aim(w: number, h: number, top: number, bottom: number) {
    const c = this.cam, availH = Math.max(80, h - top - bottom), tan = Math.tan((c.fov * Math.PI) / 360);
    c.aspect = w / h;
    c.position.set(0, 0, Math.max((this.frame.h / 2 / tan) * (h / availH), this.frame.w / 2 / tan / c.aspect));
    c.setViewOffset(w, h, 0, h / 2 - (top + (h - bottom)) / 2, w, h);
    c.updateMatrixWorld();
  }

  // ---------- time ----------
  tween(ms: number, fn: (t: number) => void): Promise<void> {
    if (this.reduced || ms <= 0) { fn(1); return Promise.resolve(); }
    return new Promise((done) => {
      let start = -1;
      this.tweens.add((now) => {
        if (start < 0) start = now;
        const t = Math.min(1, (now - start) / ms);
        fn(t);
        if (t >= 1) done();
        return t < 1;
      });
    });
  }
  private tick = (now: number) => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.tick);
    const raw = this.last ? (now - this.last) / 1000 : 0.016, dt = Math.min(0.05, raw);
    this.last = now; this.time += dt;
    if (!this.reduced) SHINE.value = this.time;
    // slower phones: trade a little sharpness for smoothness
    if (raw > 0.03 && raw < 0.3) this.slow++; else this.slow = Math.max(0, this.slow - 0.5);
    if (this.slow > 45 && this.dpr > 1.1) { this.dpr = Math.max(1, this.dpr - 0.5); this.slow = 0; this.resize(); }
    for (const t of [...this.tweens]) if (!t(now)) this.tweens.delete(t);

    const k = 1 - Math.exp(-dt * 11);
    this.off.x += (this.offT.x + this.tilt.x - this.off.x) * k;
    this.off.y += (this.offT.y + this.tilt.y - this.off.y) * k;
    this.swayNow += (this.sway - this.swayNow) * (1 - Math.exp(-dt * 2));
    const q = this.reduced || this.mode === "edit" ? 0 : 1, T = this.time;
    this.root.rotation.set(this.off.x + q * 0.045 * Math.sin(T * 0.9), this.ry + this.off.y + q * this.swayNow * Math.sin(T * 0.62), q * 0.012 * Math.sin(T * 0.5) + this.at.r);
    const bob = q * 0.07 * Math.sin(T * 1.1);
    this.root.position.set(this.at.x, this.at.y + bob, this.lift + this.at.z);
    this.pile.visible = this.root.visible && this.piled > 0;
    this.pile.rotation.set(this.root.rotation.x, this.root.rotation.y - this.ry, 0); this.pile.position.y = bob;
    // a sealed mailer keeps lifting the end of its strap, so you know where to pull
    if (this.mode === "mailer" && this.mailer && !this.drag && !this.reduced && this.mailer.progress < 0.09) this.mailer.tear(0.075 * Math.max(0, Math.sin(T * 2.1)) ** 3);
    if (this.mailer) this.mailer.group.rotation.set(this.off.x * 0.5 + q * 0.03 * Math.sin(T * 0.9), this.off.y * 0.5 + q * 0.05 * Math.sin(T * 0.62), 0);

    for (const [id, L] of this.live) {
      const size = STICKERS[L.s.k].size * L.s.s;
      let s = size;
      const age = (this.time - L.born) / 0.34;
      if (age < 1) s *= age <= 0 ? 0.001 : 1 + 0.5 * (1 - age) * Math.sin(age * 9) * (1 - age) - (1 - out(age));
      if (L.dying >= 0) {
        const t = (this.time - L.dying) / 0.45;
        if (t >= 1) { this.stickers.remove(L.g); this.live.delete(id); continue; }
        // peel: lift one edge first, then come away and drop
        L.g.rotation.x = -1.5 * out(t); L.g.position.z = TOP_Z + 2.4 * t * t; L.g.position.y = L.s.y + 0.9 * out(t) - 2.2 * t * t * t;
        s *= 1 - t * t * t;
      }
      L.g.scale.setScalar(Math.max(0.001, s));
    }
    this.sparkT += dt;
    this.sparkles.visible = this.sparkT < 1.9; this.sparkles.material.uniforms.t.value = this.sparkT;

    const u = this.shadow.material.uniforms, c = Math.abs(Math.cos(this.root.rotation.y));
    const wide = this.mailer?.group.visible ? 1 : 0;
    u.box.value.set((0.5 + (this.thing === "card" ? 2.3 : 2.75) * c) * (1 - wide) + 4 * wide, (this.thing === "loader" ? 4.7 : 4.2) * (1 - wide) + 6 * wide);
    this.shadow.position.x = wide ? 0 : this.at.x; this.shadow.position.y = wide ? 0 : this.at.y;
    this.aim(this.size.w, this.size.h, this.pad.top, this.pad.bottom);
    this.r.render(this.scene, this.cam);
    this.onFrame?.();
  };

  // ---------- touch ----------
  private drag: { id: number; x: number; y: number; t: number; lx: number; moved: number; p0: number } | null = null;
  private bindPointer() {
    const c = this.canvas;
    c.addEventListener("pointerdown", (e) => {
      if (this.mode === "edit" || this.mode === "still" || this.drag) return;
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), lx: e.clientX, moved: 0, p0: this.mailer?.progress ?? 0 };
      try { c.setPointerCapture(e.pointerId); } catch {}
    });
    c.addEventListener("pointermove", (e) => {
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      d.moved = Math.max(d.moved, Math.hypot(dx, dy));
      if (this.mode === "mailer") {
        // the fold stays under the finger at any screen size. any direction counts: a pull is a pull.
        const p = clamp(d.p0 + (Math.hypot(dx, dy) * this.cmPerPx()) / STRAP, this.mailer?.progress ?? 0, 1);
        this.mailer?.tear(p); this.onTear?.(p);
        if (p > 0.55) this.torn();
      } else {
        this.offT.y = clamp((dx / this.size.w) * 2.1, -0.85, 0.85);
        this.offT.x = clamp((dy / this.size.w) * 1.3, -0.5, 0.5);
      }
      d.lx = e.clientX;
    });
    const end = (e: PointerEvent, ok: boolean) => {
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      this.drag = null;
      this.offT = { x: 0, y: 0 };
      if (this.mode === "mailer") { // let go part way: a real pull finishes the job, and so does a tap
        if ((this.mailer?.progress ?? 0) > 0.14 || (ok && d.moved < 9)) this.torn();
        return;
      }
      if (!ok) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y, ms = performance.now() - d.t;
      if (d.moved < 9 && ms < 500) this.onTap?.();
      else if (this.onFlick && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2 && ms < 500) this.onFlick(Math.sign(dx));
      else if (dy < -60 && -dy > Math.abs(dx) * 1.3 && ms < 900) this.onSwipeUp?.();
    };
    c.addEventListener("pointerup", (e) => end(e, true));
    c.addEventListener("pointercancel", (e) => end(e, false));
  }

  private torn() {
    if (this.mode !== "mailer") return;
    this.drag = null; this.mode = "still"; this.onTorn?.();
  }
  private cmPerPx() { return (2 * this.cam.position.z * Math.tan((this.cam.fov * Math.PI) / 360)) / this.size.h; }

  /** call from inside a tap. resolves false if the phone says no or has no sensor. */
  async enableTilt(): Promise<boolean> {
    const D = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
    if (!D) return false;
    try { if (D.requestPermission && (await D.requestPermission()) !== "granted") return false; } catch { return false; }
    return new Promise((done) => {
      let zero: { b: number; g: number } | null = null;
      const on = (e: DeviceOrientationEvent) => {
        if (e.beta == null || e.gamma == null) return;
        if (!zero) { zero = { b: e.beta, g: e.gamma }; done(true); }
        // drift the centre slowly so any comfortable holding angle works
        zero.b += (e.beta - zero.b) * 0.004; zero.g += (e.gamma - zero.g) * 0.004;
        this.tilt = { x: clamp((e.beta - zero.b) * 0.016, -0.42, 0.42), y: clamp((e.gamma - zero.g) * 0.018, -0.55, 0.55) };
      };
      window.addEventListener("deviceorientation", on);
      this.stopTilt = () => { window.removeEventListener("deviceorientation", on); this.tilt = { x: 0, y: 0 }; };
      setTimeout(() => { if (!zero) { this.stopTilt?.(); done(false); } }, 1200);
    });
  }

  // ---------- choreography ----------
  /** which way is it facing? */
  get side(): "front" | "back" { return Math.cos(this.ry) >= 0 ? "front" : "back"; }
  show(side: "front" | "back", ms = 0) {
    const from = this.ry, want = side === "front" ? 0 : Math.PI, two = Math.PI * 2;
    let to = want + Math.round((from - want) / two) * two;
    if (ms && Math.abs(to - from) > 3 && to < from) to += two; // always flip the same way
    return this.tween(ms, (t) => { this.ry = from + (to - from) * ease(t); this.lift = Math.sin(t * Math.PI) * (ms ? 2.9 : 0); });
  }
  flip() { return this.show(this.side === "front" ? "back" : "front", 850); }
  sweep(ms = 1500) {
    const u = this.frontMat.uniforms.sweep;
    if (this.reduced) return Promise.resolve();
    return this.tween(ms, (t) => { u.value = t >= 1 ? -1 : -0.25 + t * 1.45; });
  }
  burst() { if (!this.reduced) this.sparkT = 0; }

  /** seal everything in the mailer, or take the mailer away */
  setMailer(on: boolean, from = "", to = "", many = false) {
    if (on && !this.mailer) { this.mailer = new Mailer(this.mats.holo, this.mats.chrome); this.scene.add(this.mailer.group); }
    if (!this.mailer) return;
    if (on) { this.mailer.setFrom(from, to, many); this.mailer.reset(); this.root.visible = false; this.at = { x: 0, y: 0, z: 0, r: 0 }; this.ry = Math.PI; }
    else { this.mailer.group.visible = false; this.root.visible = true; }
  }
  setTear(p: number) { this.mailer?.tear(p); }
  async openMailer() {
    const m = this.mailer;
    if (!m) return;
    const p = m.progress;
    await this.tween(420 * (1 - p) + 1, (t) => m.tear(p + (1 - p) * t));
    void this.tween(520, (t) => m.leave(t * t, 0, 0));
    await this.tween(300, () => {});
    this.root.visible = true;
    await this.tween(520, (t) => { m.leave(1, t * t, 0); });
    void this.frameTo(this.thing, 1300);
    // the cards stick for a moment, then the mailer drops away from them
    await this.tween(1250, (t) => { m.leave(1, 1, Math.pow(t, 2.2)); this.at.y = 0.5 * Math.sin(t * Math.PI); });
    m.group.visible = false;
  }
  /** flick the top thing off the table */
  async toss(dir = 1) {
    await this.tween(420, (t) => { const e = t * t; this.at = { x: dir * 13 * e, y: 1.6 * e, z: 1.2 * t, r: -dir * 0.55 * e }; });
    this.root.visible = false;
  }
  /** the next thing: lifted from the pile, or (from below) rising into view on its own */
  async arrive(below = false) {
    this.root.visible = true; this.at = below ? { x: 0, y: -15, z: 0, r: 0 } : { x: 0.1, y: -0.12, z: -0.6, r: -0.02 };
    const a = { ...this.at };
    await this.tween(below ? 1100 : 260, (t) => { const k = 1 - out(t); this.at = { x: a.x * k, y: a.y * k, z: a.z * k, r: a.r * k }; });
    this.at = { x: 0, y: 0, z: 0, r: 0 };
  }
  async slideOut() {
    void this.frameTo("card", 1100);
    await this.tween(1150, (t) => {
      this.card.position.y = IN_Y * (1 - t) + 3.4 * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 1.4;
      this.loader.position.y = -20 * Math.pow(t, 1.7);
    });
    this.present("card");
  }

  // ---------- decorating ----------
  /** where a screen point lands on the toploader, in cm */
  toLoader(cx: number, cy: number) {
    const b = this.canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((cx - b.left) / b.width) * 2 - 1, 1 - ((cy - b.top) / b.height) * 2), this.cam);
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -TOP_Z), new THREE.Vector3());
    return hit ? { x: hit.x, y: hit.y } : null;
  }
  pick(cx: number, cy: number, list: Sticker[]) {
    const p = this.toLoader(cx, cy);
    if (!p) return null;
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i];
      if (Math.hypot(p.x - s.x, p.y - s.y) < Math.max(0.42, STICKERS[s.k].size * s.s * 1.05)) return s;
    }
    return null;
  }
  /** sticker position in css pixels inside the canvas */
  project(s: Sticker) {
    const v = new THREE.Vector3(s.x, s.y, TOP_Z).project(this.cam);
    const e = new THREE.Vector3(s.x + STICKERS[s.k].size * s.s, s.y, TOP_Z).project(this.cam);
    const { w, h } = this.size;
    return { x: (v.x * 0.5 + 0.5) * w, y: (0.5 - v.y * 0.5) * h, r: ((e.x - v.x) / 2) * w };
  }

  // ---------- pictures ----------
  private grab(w: number, h: number, draw: () => void) {
    const [c, g] = canvas(w, h);
    this.r.setPixelRatio(1); this.r.setSize(w, h, false);
    draw();
    g.drawImage(this.canvas, 0, 0);
    this.resize();
    this.aim(this.size.w, this.size.h, this.pad.top, this.pad.bottom);
    this.r.render(this.scene, this.cam);
    return c;
  }
  /** a still of the object on a transparent background. what you see on screen is untouched. */
  snapshot(w: number, h: number, what: Shot, inLoader: boolean, top: number, bottom: number) {
    const keep = {
      f: this.frame, rot: this.root.rotation.clone(), pos: this.root.position.clone(), card: this.card.position.y, ly: this.loader.position.y, thing: this.thing,
      rv: this.root.visible, pv: this.pile.visible, mv: this.mailer?.group.visible ?? false, sp: this.sparkles.visible, sw: this.frontMat.uniforms.sweep.value,
      box: this.shadow.material.uniforms.box.value.clone(), sx: this.shadow.position.x, sy: this.shadow.position.y,
    };
    const turned = what !== "front";
    this.present(what === "post" ? "post" : inLoader ? "loader" : "card");
    this.frame = inLoader ? { w: 8.7, h: 11.2 } : what === "post" ? { w: 7, h: 9.6 } : { w: 6.7, h: 9.2 };
    this.root.visible = true; this.pile.visible = false; this.root.position.set(0, 0, 0); this.sparkles.visible = false; this.frontMat.uniforms.sweep.value = -1;
    this.root.rotation.set(0.03, (turned ? Math.PI : 0) - 0.13, turned ? 0.025 : -0.025);
    this.shadow.material.uniforms.box.value.set(inLoader ? 3.2 : 2.8, inLoader ? 4.9 : 4.2); this.shadow.position.x = this.shadow.position.y = 0;
    if (this.mailer) this.mailer.group.visible = false;
    return this.grabWith(w, h, top, bottom, () => {
      this.present(keep.thing);
      this.frame = keep.f; this.root.rotation.copy(keep.rot); this.root.position.copy(keep.pos); this.card.position.y = keep.card; this.loader.position.y = keep.ly;
      this.root.visible = keep.rv; this.pile.visible = keep.pv; this.sparkles.visible = keep.sp; this.frontMat.uniforms.sweep.value = keep.sw;
      this.shadow.material.uniforms.box.value.copy(keep.box); this.shadow.position.x = keep.sx; this.shadow.position.y = keep.sy;
      if (this.mailer) this.mailer.group.visible = keep.mv;
    });
  }
  /** little pictures of the four holo backs */
  backThumbs(w = 132): string[] {
    const h = Math.round((w * CARD_H) / CARD_W), sc = new THREE.Scene(), u = this.backMat.uniforms, keep = [u.design.value, u.gold.value];
    const m = new THREE.Mesh((this.card.children[1] as THREE.Mesh).geometry, this.backMat); m.rotation.y = 0.12; sc.add(m);
    const cam = new THREE.PerspectiveCamera(20, w / h, 0.1, 60); cam.position.z = 4.35 / Math.tan((10 * Math.PI) / 180);
    const urls: string[] = []; u.gold.value = 0;
    this.grab(w, h, () => { BACKS.forEach((_, i) => { u.design.value = i; this.r.render(sc, cam); urls.push(this.canvas.toDataURL("image/png")); }); [u.design.value, u.gold.value] = keep; });
    return urls;
  }
  private grabWith(w: number, h: number, top: number, bottom: number, restore: () => void) {
    return this.grab(w, h, () => { this.aim(w, h, top, bottom); this.r.render(this.scene, this.cam); restore(); });
  }
  /** little pictures of each sticker for the tray */
  thumbs(items: { k: StickerKind; l?: string }[], px = 144): string[] {
    const sc = new THREE.Scene();
    sc.environment = this.env.texture;
    sc.add(new THREE.HemisphereLight("#eaf2ff", "#d9a8ff", 1));
    const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 50);
    cam.position.set(0, -0.6, 7.6); cam.lookAt(0, 0, 0.1);
    const urls: string[] = [];
    this.grab(px, px, () => {
      for (const it of items) {
        const g = this.makeSticker(it.k, it.l);
        sc.add(g); this.r.render(sc, cam);
        urls.push(this.canvas.toDataURL("image/png"));
        sc.remove(g);
      }
    });
    return urls;
  }

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect(); this.stopTilt?.();
    this.mailer?.dispose();
    this.junk.forEach((j) => j.dispose());
    Object.values(this.mats).forEach((m) => m.dispose());
    this.env.dispose();
    this.r.dispose();
    this.r.forceContextLoss();
    this.canvas.remove();
  }
}
