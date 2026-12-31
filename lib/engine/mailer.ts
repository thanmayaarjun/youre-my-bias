import * as THREE from "three";
import { drawBubbles, drawLabel, drawStrip } from "./print";
import { stickerGeo } from "./geo";

export const STRAP = 8.6; // how far a finger travels to tear it all the way
const W = 8.3, BOT = -6.3, TOP = 6.3, SEAM = 4.62, HALF = 0.4;
const YC = (BOT + SEAM) / 2, HB = (SEAM - BOT) / 2;

const puff = (x: number, y: number) => {
  const ex = Math.max(0, 1 - Math.pow(Math.abs((2 * x) / W), 3.2));
  const yy = y > SEAM ? Math.max(0, (TOP - y) / (TOP - SEAM)) * 0.55 : Math.pow(Math.max(0, 1 - Math.pow(Math.abs((y - YC) / (HB * 1.12)), 5)), 0.6);
  const crease = Math.sin(x * 2.1 + y * 0.8) * Math.sin(y * 1.3 - x * 0.4) * 0.05;
  return Math.pow(ex, 0.55) * (0.82 * yy + crease * yy);
};

function panel(y0: number, y1: number, sign: number) {
  const ny = Math.max(6, Math.round((y1 - y0) * 9));
  const g = new THREE.PlaneGeometry(W, y1 - y0, 72, ny);
  const p = g.attributes.position, uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) + (y0 + y1) / 2;
    p.setXYZ(i, x, y, sign * (0.03 + puff(x, y)));
    uv.setXY(i, x / 1.5, y / 1.3);
  }
  g.computeVertexNormals();
  return g;
}

/** a pastel metallic bubble mailer with a tear strip that really curls away as you pull it */
export class Mailer {
  group = new THREE.Group();
  private body = new THREE.Group();
  private head = new THREE.Group();
  private strip: THREE.Mesh;
  private stripX: Float32Array;
  private labelTex: THREE.CanvasTexture;
  private trash: { dispose(): void }[] = [];
  progress = 0;

  constructor(holo: THREE.Material, chrome: THREE.Material) {
    const bump = new THREE.CanvasTexture(drawBubbles());
    bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
    const skin = (side: THREE.Side) => new THREE.MeshPhysicalMaterial({
      color: "#c9bcf2", metalness: 0.85, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2, iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessRange: [200, 480], bumpMap: bump, bumpScale: 5, side, envMapIntensity: 1.15,
    });
    const out = skin(THREE.DoubleSide);
    const add = (g: THREE.Group, geo: THREE.BufferGeometry) => { g.add(new THREE.Mesh(geo, out)); this.trash.push(geo); };
    add(this.body, panel(BOT, SEAM, 1)); add(this.body, panel(BOT, SEAM, -1));
    add(this.head, panel(SEAM, TOP, 1)); add(this.head, panel(SEAM, TOP, -1));

    this.labelTex = new THREE.CanvasTexture(drawLabel("someone"));
    this.labelTex.colorSpace = THREE.SRGBColorSpace; this.labelTex.anisotropy = 8;
    const lg = new THREE.PlaneGeometry(5.7, 3.53, 24, 16);
    const lp = lg.attributes.position;
    const LX = -0.1, LY = -1.2;
    for (let i = 0; i < lp.count; i++) lp.setZ(i, 0.12 + puff(lp.getX(i) + LX, lp.getY(i) + LY));
    lg.computeVertexNormals();
    const lm = new THREE.MeshPhysicalMaterial({ map: this.labelTex, transparent: true, roughness: 0.55, clearcoat: 0.25, envMapIntensity: 0.8 });
    const label = new THREE.Mesh(lg, lm);
    label.position.set(LX, LY, 0); label.rotation.z = -0.045;
    const seal = new THREE.Mesh(stickerGeo("star-holo"), holo);
    seal.position.set(2.55, 2.35, puff(2.55, 2.35) + 0.04); seal.rotation.set(-0.08, 0.2, -0.24); seal.scale.setScalar(0.86);
    const bow = new THREE.Mesh(stickerGeo("bow-chrome"), chrome);
    bow.position.set(-2.7, 2.5, puff(-2.7, 2.5) + 0.04); bow.rotation.set(-0.08, -0.2, 0.2); bow.scale.setScalar(0.8);
    this.body.add(label, seal, bow);

    const st = new THREE.CanvasTexture(drawStrip());
    st.colorSpace = THREE.SRGBColorSpace; st.anisotropy = 8;
    const sg = new THREE.PlaneGeometry(W + 0.5, HALF * 2, 150, 1);
    this.stripX = Float32Array.from({ length: sg.attributes.position.count }, (_, i) => sg.attributes.position.getX(i) - 0.25);
    this.strip = new THREE.Mesh(sg, new THREE.MeshPhysicalMaterial({ map: st, side: THREE.DoubleSide, roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.15, envMapIntensity: 0.9 }));
    this.group.add(this.body, this.head, this.strip);
    this.trash.push(bump, this.labelTex, st, out, lg, lm, sg, this.strip.material as THREE.Material);
    this.tear(0);
  }

  setFrom(from: string, to = "", many = false) {
    this.labelTex.image = drawLabel(from || "someone", to, many);
    this.labelTex.needsUpdate = true;
  }

  /** 0 = sealed, 1 = torn all the way across */
  tear(p: number) {
    this.progress = p;
    const x0 = -W / 2 - 0.5, fold = x0 + 0.42 + p * (W + 0.3), r = 0.34, max = 2.15;
    const pos = this.strip.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const s = this.stripX[i], y = SEAM + (i < pos.count / 2 ? HALF : -HALF);
      const on = 0.07 + Math.max(puff(s, SEAM), 0) * 1.02;
      if (s >= fold) { pos.setXYZ(i, s, y, on); continue; }
      const d = fold - s, a = Math.min(d / r, max), rest = Math.max(0, d - r * max);
      const base = 0.07 + Math.max(puff(fold, SEAM), 0);
      pos.setXYZ(i, fold - r * Math.sin(a) - Math.cos(max) * rest, y - rest * 0.06, base + r * (1 - Math.cos(a)) + Math.sin(max) * rest * 0.8);
    }
    pos.needsUpdate = true;
    this.strip.geometry.computeVertexNormals();
  }

  /** the bit after the strip comes off. a: strip flies, b: top falls away, c: envelope slides down */
  leave(a: number, b: number, c: number) {
    this.strip.position.set(a * 13, a * 3 - a * a * 4, a * 3); this.strip.rotation.z = -a * 1.1; this.strip.visible = a < 1;
    this.head.position.set(b * 2.4, b * 9 , b * 1.5); this.head.rotation.z = -b * 0.7; this.head.visible = b < 1;
    this.body.position.y = -c * 19; this.group.visible = c < 1;
  }
  reset() { this.tear(0); this.leave(0, 0, 0); }
  dispose() { this.trash.forEach((t) => t.dispose()); }
}
