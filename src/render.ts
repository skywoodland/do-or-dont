import { Camera, Game, Guard, TUNE, V } from "./game";

/** 화면 한 칸 크기와 맵을 그릴 위치 (CSS 픽셀) */
export interface View {
  tile: number;
  ox: number;
  oy: number;
}

export const COLORS = {
  bg: "#0E121A",
  floorA: "#1A2030",
  floorB: "#1C2333",
  wall: "#2B3346",
  wallTop: "#3A4560",
  crate: "#4A3B2A",
  crateLine: "#6B5538",
  guard: "#F2A541",
  target: "#B78CFF",
  player: "#5EE6B5",
  red: "#FF5D5D",
  body: "#55606F",
  ink: "#E9EDF5",
  stone: "#C9CED8",
  clock: "#6FB6FF",
  doc: "#E8C468",
  dog: "#B07A4A",
  heavy: "#7C8798",
  camera: "#8FA3BF",
  /** 처치할 수 있을 때의 고리와 [처치] 버튼 */
  kill: "#FF8A3D",
};

const FONT = "Pretendard, system-ui, sans-serif";

/** 칸마다 정해진 난수 (0~1) — 같은 맵은 늘 같은 모습 */
function hash(c: number, r: number, k = 0): number {
  let h = (c * 374761393 + r * 668265263 + k * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** 가로등: 아래가 바닥인 벽 칸 중 일부 + 출구 근처 */
function lampsOf(game: Game): { c: number; r: number }[] {
  const out: { c: number; r: number }[] = [];
  for (let r = 0; r < game.rows - 1; r++)
    for (let c = 0; c < game.cols; c++) {
      if (game.tiles[r][c] !== "#" || game.opaque(c, r + 1)) continue;
      if (hash(c, r, 7) > 0.16) continue;
      if (out.some((l) => Math.abs(l.c - c) + Math.abs(l.r - r) < 5)) continue;
      out.push({ c, r });
    }
  return out;
}

interface Layer {
  game: Game;
  T: number;
  scale: number;
  canvas: HTMLCanvasElement;
  lamps: { c: number; r: number }[];
}
let layer: Layer | null = null;

/** 바닥·웅덩이·불빛·벽·상자를 한 번만 그려 두는 밑그림 */
function groundLayer(game: Game, T: number, scale: number): Layer {
  if (layer && layer.game === game && layer.T === T && layer.scale === scale) return layer;
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(game.cols * T * scale);
  cv.height = Math.ceil(game.rows * T * scale);
  const g = cv.getContext("2d")!;
  g.scale(scale, scale);
  const lamps = lampsOf(game);

  // 바닥: 젖은 아스팔트 + 이음매
  for (let r = 0; r < game.rows; r++)
    for (let c = 0; c < game.cols; c++) {
      if (game.opaque(c, r)) continue;
      const v = hash(c, r);
      const l = 13 + Math.floor(v * 4);
      g.fillStyle = `rgb(${l + 6},${l + 11},${l + 22})`;
      g.fillRect(c * T, r * T, T, T);
      g.fillStyle = "rgba(8,10,15,0.35)";
      g.fillRect(c * T, r * T, T, 1);
      g.fillRect(c * T, r * T, 1, T);
      // 잔돌
      for (let k = 0; k < 3; k++) {
        g.fillStyle = hash(c, r, k + 1) > 0.5 ? "rgba(139,149,168,0.10)" : "rgba(0,0,0,0.18)";
        g.fillRect(c * T + hash(c, r, k + 10) * (T - 3), r * T + hash(c, r, k + 20) * (T - 3), 2, 2);
      }
    }
  // 웅덩이
  for (let r = 0; r < game.rows; r++)
    for (let c = 0; c < game.cols; c++) {
      if (game.opaque(c, r) || hash(c, r, 3) > 0.1) continue;
      const cx = c * T + T * (0.3 + hash(c, r, 4) * 0.4);
      const cy = r * T + T * (0.3 + hash(c, r, 5) * 0.4);
      g.fillStyle = "rgba(6,9,16,0.55)";
      g.beginPath();
      g.ellipse(cx, cy, T * (0.32 + hash(c, r, 6) * 0.25), T * 0.18, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(143,163,191,0.18)";
      g.lineWidth = 1;
      g.stroke();
    }
  // 불빛 번짐 (바닥에)
  g.save();
  g.globalCompositeOperation = "lighter";
  for (const lp of lamps) {
    const x = (lp.c + 0.5) * T;
    const y = (lp.r + 1.1) * T;
    const rad = T * 3.2;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "rgba(255,181,71,0.22)");
    gr.addColorStop(0.45, "rgba(255,181,71,0.07)");
    gr.addColorStop(1, "rgba(255,181,71,0)");
    g.fillStyle = gr;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    // 젖은 바닥에 길게 비친 빛
    g.fillStyle = "rgba(255,181,71,0.07)";
    g.fillRect(x - T * 0.06, y, T * 0.12, T * 1.6);
  }
  g.restore();

  // 벽: 위에서 본 지붕 + 바닥 쪽 벽돌 면
  for (let r = 0; r < game.rows; r++)
    for (let c = 0; c < game.cols; c++) {
      const ch = game.tiles[r][c];
      const x = c * T;
      const y = r * T;
      if (ch === "#") {
        g.fillStyle = "#222A3B";
        g.fillRect(x, y, T, T);
        g.fillStyle = "rgba(58,69,96,0.35)";
        if (!game.opaque(c, r - 1)) g.fillRect(x, y, T, 2);
        if (!game.opaque(c - 1, r)) g.fillRect(x, y, 2, T);
        if (!game.opaque(c + 1, r)) g.fillRect(x + T - 2, y, 2, T);
        if (!game.opaque(c, r + 1)) {
          const fh = Math.max(5, Math.round(T * 0.32));
          g.fillStyle = "#33405A";
          g.fillRect(x, y + T - fh, T, fh);
          g.strokeStyle = "rgba(14,18,26,0.55)";
          g.lineWidth = 1;
          g.beginPath();
          const row = fh / 2;
          g.moveTo(x, y + T - row);
          g.lineTo(x + T, y + T - row);
          const off = c % 2 ? T / 4 : (3 * T) / 4;
          g.moveTo(x + off, y + T - fh);
          g.lineTo(x + off, y + T - row);
          g.moveTo(x + ((off + T / 2) % T), y + T - row);
          g.lineTo(x + ((off + T / 2) % T), y + T);
          g.stroke();
          g.fillStyle = "rgba(8,10,15,0.5)";
          g.fillRect(x, y + T, T, Math.max(2, T * 0.08));
        }
      } else if (ch === "x") {
        // 나무 상자 (그림자 → 옆면 → 윗면 → 널빤지)
        g.fillStyle = "rgba(0,0,0,0.35)";
        g.fillRect(x + 3, y + 5, T - 4, T - 4);
        g.fillStyle = "#3A2E22";
        g.fillRect(x + 2, y + 2, T - 4, T - 4);
        g.fillStyle = "#57442F";
        g.fillRect(x + 2, y + 2, T - 4, T - 4 - Math.max(3, T * 0.14));
        g.strokeStyle = "#3A2E22";
        g.lineWidth = 1;
        g.beginPath();
        for (const k of [0.36, 0.62]) {
          g.moveTo(x + 3, y + T * k);
          g.lineTo(x + T - 3, y + T * k);
        }
        g.stroke();
        g.strokeStyle = "#7A6040";
        g.lineWidth = 1.5;
        g.strokeRect(x + 2.5, y + 2.5, T - 5, T - 5 - Math.max(3, T * 0.14));
      }
    }
  // 가로등 몸체
  for (const lp of lamps) {
    const x = (lp.c + 0.5) * T;
    const y = (lp.r + 1) * T - Math.max(5, T * 0.32);
    g.fillStyle = "#0E121A";
    g.fillRect(x - T * 0.16, y - 2, T * 0.32, 4);
    g.fillStyle = "#FFB547";
    g.beginPath();
    g.arc(x, y + 3, T * 0.09, 0, Math.PI * 2);
    g.fill();
    const gr = g.createRadialGradient(x, y + 3, 0, x, y + 3, T * 0.5);
    gr.addColorStop(0, "rgba(255,181,71,0.45)");
    gr.addColorStop(1, "rgba(255,181,71,0)");
    g.fillStyle = gr;
    g.fillRect(x - T * 0.5, y + 3 - T * 0.5, T, T);
  }
  layer = { game, T, scale, canvas: cv, lamps };
  return layer;
}

/** 위에서 본 우산 쓴 사람 (회색 우산 경비) */
function umbrellaPerson(
  ctx: CanvasRenderingContext2D,
  T: number,
  dir: number,
  r: number,
  canopy: string,
  rim: string,
  t: number,
) {
  ctx.save();
  ctx.rotate(dir);
  // 손전등을 든 손과 머리 (우산 앞쪽으로 살짝)
  ctx.fillStyle = "#11151F";
  ctx.beginPath();
  ctx.arc(T * 0.2, T * 0.1, T * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FFB547";
  ctx.beginPath();
  ctx.arc(T * 0.28, T * 0.1, T * 0.04, 0, Math.PI * 2);
  ctx.fill();
  // 우산 천: 8조각, 가장자리가 안으로 살짝 휜 모양
  const n = 8;
  const spin = Math.sin(t * 0.7) * 0.05;
  ctx.translate(-T * 0.03, 0);
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = spin + (i / n) * Math.PI * 2;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else {
      const m = a - Math.PI / n;
      ctx.quadraticCurveTo(Math.cos(m) * r * 0.86, Math.sin(m) * r * 0.86, px, py);
    }
  }
  ctx.closePath();
  ctx.fillStyle = canopy;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, T * 0.06);
  ctx.strokeStyle = rim;
  ctx.stroke();
  ctx.strokeStyle = "rgba(8,10,15,0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = spin + (i / n) * Math.PI * 2;
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97);
  }
  ctx.stroke();
  // 빗방울 반짝임
  ctx.fillStyle = "rgba(233,237,245,0.18)";
  ctx.beginPath();
  ctx.ellipse(-r * 0.3, -r * 0.3, r * 0.32, r * 0.16, -0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0E121A";
  ctx.beginPath();
  ctx.arc(0, 0, T * 0.035, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDog(ctx: CanvasRenderingContext2D, T: number, dir: number, t: number, rim: string) {
  ctx.save();
  ctx.rotate(dir);
  ctx.strokeStyle = "#6E4A2A";
  ctx.lineWidth = Math.max(2, T * 0.07);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-T * 0.26, 0);
  ctx.lineTo(-T * 0.42, Math.sin(t * 9) * T * 0.1);
  ctx.stroke();
  ctx.fillStyle = "#8A5C36";
  ctx.beginPath();
  ctx.ellipse(-T * 0.02, 0, T * 0.27, T * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rim;
  ctx.lineWidth = Math.max(1.5, T * 0.05);
  ctx.stroke();
  ctx.fillStyle = "#A06C40";
  ctx.beginPath();
  ctx.arc(T * 0.25, 0, T * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#5A3A20";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(T * 0.22, s * T * 0.06);
    ctx.lineTo(T * 0.2, s * T * 0.2);
    ctx.lineTo(T * 0.3, s * T * 0.1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#0E121A";
  ctx.beginPath();
  ctx.arc(T * 0.37, 0, T * 0.035, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx: CanvasRenderingContext2D, T: number, dir: number, t: number, moving: boolean) {
  ctx.save();
  ctx.rotate(dir);
  ctx.scale(1.18, 1.18);
  // 두건 끈 (움직이면 펄럭)
  const flap = moving ? Math.sin(t * 14) * T * 0.06 : 0;
  ctx.strokeStyle = "#3FBF93";
  ctx.lineWidth = Math.max(2, T * 0.06);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-T * 0.18, -T * 0.04);
  ctx.quadraticCurveTo(-T * 0.36, -T * 0.08 + flap, -T * 0.46, -T * 0.02 - flap);
  ctx.moveTo(-T * 0.18, T * 0.04);
  ctx.quadraticCurveTo(-T * 0.34, T * 0.1 - flap, -T * 0.44, T * 0.08 + flap);
  ctx.stroke();
  // 어깨 (어두운 옷)
  ctx.fillStyle = "#1B2230";
  ctx.beginPath();
  ctx.ellipse(0, 0, T * 0.17, T * 0.27, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#0A0D14";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // 민트 두건 (머리)
  ctx.fillStyle = "#5EE6B5";
  ctx.beginPath();
  ctx.arc(T * 0.02, 0, T * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2E9E7A";
  ctx.beginPath();
  ctx.arc(T * 0.02, 0, T * 0.15, Math.PI * 0.55, Math.PI * 1.45);
  ctx.closePath();
  ctx.fill();
  // 보는 쪽 (이마)
  ctx.fillStyle = "#0E121A";
  ctx.fillRect(T * 0.12, -T * 0.05, T * 0.05, T * 0.1);
  ctx.restore();
}

function drawRain(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, ox: number, oy: number) {
  ctx.strokeStyle = "rgba(170,190,220,0.28)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  const n = Math.round((w * h) / 5200);
  const vy = 520;
  const vx = -140;
  for (let i = 0; i < n; i++) {
    const sx = hash(i, 1, 9) * (w + 60);
    const sy = hash(i, 2, 9) * (h + 60);
    const sp = 0.75 + hash(i, 3, 9) * 0.5;
    const x = (((sx + vx * sp * t + ox) % (w + 60)) + (w + 60)) % (w + 60) - 30;
    const y = (((sy + vy * sp * t + oy) % (h + 60)) + (h + 60)) % (h + 60) - 30;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3.5 * sp, y + 13 * sp);
  }
  ctx.stroke();
}

/** 휴대폰 폭에 약 10.5칸이 보이는 고정 배율 */
export function tileSizeFor(w: number): number {
  return Math.max(30, Math.min(46, Math.round(w / 10.5)));
}

/** 카메라 중심(맵 좌표) → 화면 위치. 맵이 화면보다 작으면 가운데 */
export function cameraView(game: Game, cam: V, w: number, h: number, tile: number): View {
  const axis = (size: number, count: number, c: number) => {
    const full = count * tile;
    if (full <= size) return Math.floor((size - full) / 2);
    const o = size / 2 - c * tile;
    return Math.round(Math.min(0, Math.max(size - full, o)));
  };
  return { tile, ox: axis(w, game.cols, cam.x), oy: axis(h, game.rows, cam.y) };
}

function coneColor(g: Guard): string {
  if (g.state === "alert") return "rgba(255,93,93,0.30)";
  if (g.state === "suspect" || g.urgent) return "rgba(255,170,80,0.30)";
  return g.wary ? "rgba(255,200,90,0.24)" : "rgba(255,214,102,0.17)";
}

function drawCone(ctx: CanvasRenderingContext2D, game: Game, g: Guard, X: (x: number) => number, Y: (y: number) => number) {
  const { range, half } = game.viewOf(g);
  const n = 30;
  ctx.beginPath();
  ctx.moveTo(X(g.pos.x), Y(g.pos.y));
  for (let i = 0; i <= n; i++) {
    const a = g.dir - half + (2 * half * i) / n;
    const len = game.rayLen(g.pos, a, range);
    ctx.lineTo(X(g.pos.x + Math.cos(a) * len), Y(g.pos.y + Math.sin(a) * len));
  }
  ctx.closePath();
  ctx.fill();
}

function drawCameraCone(ctx: CanvasRenderingContext2D, game: Game, cam: Camera, X: (x: number) => number, Y: (y: number) => number) {
  const n = 20;
  ctx.beginPath();
  ctx.moveTo(X(cam.pos.x), Y(cam.pos.y));
  for (let i = 0; i <= n; i++) {
    const a = cam.dir - TUNE.cameraHalf + (2 * TUNE.cameraHalf * i) / n;
    const len = game.rayLen(cam.pos, a, TUNE.cameraRange);
    ctx.lineTo(X(cam.pos.x + Math.cos(a) * len), Y(cam.pos.y + Math.sin(a) * len));
  }
  ctx.closePath();
  ctx.fill();
}

function drawDoc(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.fillStyle = COLORS.doc;
  ctx.fillRect(x - s * 0.7, y - s, s * 1.4, s * 2);
  ctx.strokeStyle = "#6B5320";
  ctx.lineWidth = Math.max(1, s * 0.18);
  ctx.beginPath();
  for (const k of [-0.45, 0, 0.45]) {
    ctx.moveTo(x - s * 0.4, y + k * s);
    ctx.lineTo(x + s * 0.4, y + k * s);
  }
  ctx.stroke();
}

function drawClockIcon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, text: string | null) {
  ctx.fillStyle = COLORS.clock;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0E121A";
  ctx.beginPath();
  ctx.arc(x, y, r * 0.68, 0, Math.PI * 2);
  ctx.fill();
  if (text) {
    label(ctx, text, x, y, r * 0.9, COLORS.clock);
  } else {
    ctx.strokeStyle = COLORS.clock;
    ctx.lineWidth = Math.max(1.5, r * 0.18);
    ctx.beginPath();
    ctx.moveTo(x, y - r * 0.45);
    ctx.lineTo(x, y);
    ctx.lineTo(x + r * 0.32, y + r * 0.2);
    ctx.stroke();
  }
}

export interface RenderOpts {
  flowing: boolean;
  now: number;
  w: number;
  h: number;
  /** 돌멩이 던질 곳을 고르는 중 */
  aiming: boolean;
}

export function render(ctx: CanvasRenderingContext2D, game: Game, v: View, o: RenderOpts) {
  const T = v.tile;
  const X = (x: number) => v.ox + x * T;
  const Y = (y: number) => v.oy + y * T;

  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, o.w, o.h);

  // 보이는 칸만
  const c0 = Math.max(0, Math.floor(-v.ox / T) - 1);
  const c1 = Math.min(game.cols - 1, Math.ceil((o.w - v.ox) / T) + 1);
  const r0 = Math.max(0, Math.floor(-v.oy / T) - 1);
  const r1 = Math.min(game.rows - 1, Math.ceil((o.h - v.oy) / T) + 1);

  void r0;
  void r1;
  void c0;
  void c1;
  const scale = ctx.getTransform().a || 1;
  const lay = groundLayer(game, T, scale);
  {
    // 화면에 보이는 부분만 옮겨 그려요
    const sx = Math.max(0, -v.ox);
    const sy = Math.max(0, -v.oy);
    const sw = Math.min(game.cols * T - sx, o.w - Math.max(0, v.ox));
    const sh = Math.min(game.rows * T - sy, o.h - Math.max(0, v.oy));
    if (sw > 0 && sh > 0)
      ctx.drawImage(lay.canvas, sx * scale, sy * scale, sw * scale, sh * scale, Math.max(0, v.ox), Math.max(0, v.oy), sw, sh);
  }

  // 빗방울 떨어지는 동그라미 (시간이 멈추면 같이 멈춰요)
  {
    const t = game.time;
    ctx.strokeStyle = "rgba(170,190,220,0.22)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 26; i++) {
      const life = 0.9;
      const ph = t / life + hash(i, 0, 11);
      const gen = Math.floor(ph);
      const k = ph - gen;
      const wx = c0 + hash(i, gen, 12) * (c1 - c0 + 1);
      const wy = r0 + hash(i, gen, 13) * (r1 - r0 + 1);
      if (game.opaque(Math.floor(wx), Math.floor(wy))) continue;
      const rr = T * (0.05 + k * 0.22);
      ctx.moveTo(X(wx) + rr, Y(wy));
      ctx.ellipse(X(wx), Y(wy), rr, rr * 0.6, 0, 0, Math.PI * 2);
    }
    ctx.stroke();
  }

  // 출구
  {
    const locked = !game.exitOpen;
    const ex = X(game.exit.c);
    const ey = Y(game.exit.r);
    const pulse = 0.5 + 0.5 * Math.sin(o.now / 400);
    if (!locked) {
      const gr = ctx.createRadialGradient(ex + T / 2, ey + T / 2, 0, ex + T / 2, ey + T / 2, T * 1.6);
      gr.addColorStop(0, `rgba(94,230,181,${0.22 + pulse * 0.12})`);
      gr.addColorStop(1, "rgba(94,230,181,0)");
      ctx.fillStyle = gr;
      ctx.fillRect(ex - T, ey - T, T * 3, T * 3);
    }
    ctx.fillStyle = locked ? "#1A2030" : "rgba(94,230,181,0.18)";
    ctx.fillRect(ex + 3, ey + 3, T - 6, T - 6);
    ctx.strokeStyle = locked ? "rgba(140,150,170,0.6)" : COLORS.player;
    ctx.lineWidth = 2;
    ctx.setLineDash(locked ? [4, 3] : []);
    ctx.strokeRect(ex + 3, ey + 3, T - 6, T - 6);
    ctx.setLineDash([]);
    ctx.fillStyle = locked ? "rgba(170,178,195,0.9)" : COLORS.player;
    ctx.font = `800 ${Math.round(T * 0.3)}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(locked ? "잠김" : "출구", ex + T / 2, ey + T / 2 + 1);
  }

  // 시야
  for (const g of game.guards) {
    if (g.state === "dead" || g.state === "spared") continue;
    const base = coneColor(g);
    const { range } = game.viewOf(g);
    const gx = X(g.pos.x);
    const gy = Y(g.pos.y);
    const gr = ctx.createRadialGradient(gx, gy, T * 0.3, gx, gy, range * T);
    gr.addColorStop(0, base);
    gr.addColorStop(1, base.replace(/[\d.]+\)$/, (m) => `${(parseFloat(m) * 0.45).toFixed(3)})`));
    ctx.fillStyle = gr;
    drawCone(ctx, game, g, X, Y);
  }

  for (const cam of game.cameras) {
    ctx.fillStyle = cam.cooldown > 0 ? "rgba(255,93,93,0.28)" : cam.suspicion > 0.01 ? "rgba(255,170,80,0.30)" : "rgba(143,163,191,0.18)";
    drawCameraCone(ctx, game, cam, X, Y);
  }

  // 소리 고리
  for (const n of game.noises) {
    const k = n.age / TUNE.noiseLife;
    ctx.beginPath();
    ctx.arc(X(n.pos.x), Y(n.pos.y), n.r * T * (0.35 + 0.65 * k), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(233,237,245,${0.45 * (1 - k)})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // 카메라 몸체
  for (const cam of game.cameras) {
    const cx = X(cam.pos.x);
    const cy = Y(cam.pos.y);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(cam.dir);
    ctx.fillStyle = COLORS.camera;
    ctx.fillRect(-T * 0.2, -T * 0.14, T * 0.36, T * 0.28);
    ctx.fillStyle = "#0E121A";
    ctx.fillRect(T * 0.12, -T * 0.08, T * 0.08, T * 0.16);
    ctx.restore();
    ctx.fillStyle = cam.cooldown > 0 ? COLORS.red : Math.sin(o.now / 300) > 0 ? COLORS.red : "#5A2A2A";
    ctx.beginPath();
    ctx.arc(cx, cy, T * 0.05, 0, Math.PI * 2);
    ctx.fill();
    if (cam.cooldown > 0) label(ctx, "!", cx, cy - T * 0.45, T * 0.2, COLORS.red);
    else if (cam.suspicion > 0.01) label(ctx, "?", cx, cy - T * 0.45, T * 0.2, COLORS.guard);
  }

  // 떨어진 돌멩이 자국
  ctx.fillStyle = "rgba(201,206,216,0.55)";
  for (const s of game.stones) {
    ctx.beginPath();
    ctx.arc(X(s.x), Y(s.y), T * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }

  // 주울 수 있는 아이템
  for (const it of game.pickups) {
    if (it.taken) continue;
    const ix = X(it.pos.x);
    const iy = Y(it.pos.y) + Math.sin(o.now / 300 + it.pos.x) * T * 0.04;
    ctx.fillStyle = "rgba(233,237,245,0.10)";
    ctx.beginPath();
    ctx.arc(ix, iy, T * 0.32, 0, Math.PI * 2);
    ctx.fill();
    if (it.kind === "stone") {
      ctx.fillStyle = COLORS.stone;
      ctx.beginPath();
      ctx.ellipse(ix, iy, T * 0.15, T * 0.11, 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (it.kind === "doc") {
      ctx.fillStyle = `rgba(232,196,104,${0.15 + 0.15 * Math.sin(o.now / 250)})`;
      ctx.beginPath();
      ctx.arc(ix, iy, T * 0.42, 0, Math.PI * 2);
      ctx.fill();
      drawDoc(ctx, ix, iy, T * 0.17);
    } else drawClockIcon(ctx, ix, iy, T * 0.17, null);
  }

  // 놓아 둔 알람 시계
  for (const c of game.clocks) {
    const cx = X(c.pos.x);
    const cy = Y(c.pos.y);
    if (c.ringing > 0) {
      const shake = Math.sin(o.now / 30) * T * 0.04;
      drawClockIcon(ctx, cx + shake, cy, T * 0.24, null);
    } else drawClockIcon(ctx, cx, cy, T * 0.24, String(Math.ceil(c.left)));
  }

  // 쓰러진 경비
  for (const b of game.bodies) {
    const bx = X(b.pos.x);
    const by = Y(b.pos.y);
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(b.dir);
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath();
    ctx.ellipse(0, 0, T * 0.4, T * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = b.isTarget ? "#4A3A66" : "#2A3242";
    ctx.beginPath();
    ctx.ellipse(-T * 0.04, 0, T * 0.3, T * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
    // 뒤집혀 떨어진 우산
    ctx.translate(T * 0.3, T * 0.18);
    ctx.fillStyle = b.isTarget ? "#6E5A8C" : "#55606F";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, T * 0.24, -0.4, Math.PI * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#0E121A";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-T * 0.22, -T * 0.16);
    ctx.stroke();
    ctx.restore();
    if (b.found) {
      ctx.strokeStyle = "rgba(255,93,93,0.6)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bx, by, T * 0.45, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 돌멩이 던질 수 있는 범위
  const pl = game.player;
  if (o.aiming) {
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = -o.now / 50;
    ctx.strokeStyle = "rgba(201,206,216,0.7)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(X(pl.pos.x), Y(pl.pos.y), TUNE.throwRange * T, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "rgba(201,206,216,0.06)";
    ctx.beginPath();
    ctx.arc(X(pl.pos.x), Y(pl.pos.y), TUNE.throwRange * T, 0, Math.PI * 2);
    ctx.fill();
  }

  // 플레이어가 갈 길
  if (pl.path.length) {
    ctx.fillStyle = "rgba(94,230,181,0.55)";
    let prev = pl.pos;
    for (const p of pl.path) {
      const d = Math.hypot(p.x - prev.x, p.y - prev.y);
      const steps = Math.floor(d / 0.35);
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        ctx.beginPath();
        ctx.arc(X(prev.x + (p.x - prev.x) * t), Y(prev.y + (p.y - prev.y) * t), Math.max(1.5, T * 0.05), 0, Math.PI * 2);
        ctx.fill();
      }
      prev = p;
    }
  }

  // 경비
  for (const g of game.guards) {
    if (g.state === "dead") continue;
    const gx = X(g.pos.x);
    const gy = Y(g.pos.y);
    const color = g.isTarget ? COLORS.target : g.kind === "dog" ? COLORS.dog : g.kind === "heavy" ? COLORS.heavy : COLORS.guard;
    void color;
    if (g.state === "spared") {
      ctx.globalAlpha = 0.6;
      ctx.save();
      ctx.translate(gx, gy);
      umbrellaPerson(ctx, T, g.dir, T * 0.2, "#3A3050", "rgba(183,140,255,0.6)", 0);
      ctx.restore();
      ctx.globalAlpha = 1;
      label(ctx, "…", gx, gy - T * 0.6, T * 0.22, COLORS.ink);
      if (g.name) nameTag(ctx, g.name, gx, gy + T * 0.62, T);
      continue;
    }

    if (game.killable(g)) {
      const pulse = 0.5 + 0.5 * Math.sin(o.now / 140);
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.lineDashOffset = -o.now / 60;
      ctx.strokeStyle = COLORS.kill;
      ctx.lineWidth = 2.5 + pulse;
      ctx.beginPath();
      ctx.arc(gx, gy, T * 0.58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(gx, gy + T * 0.08, T * 0.33, T * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(gx, gy);
    const hot = g.state === "alert" || g.urgent;
    if (g.kind === "dog") drawDog(ctx, T, g.dir, game.time, hot ? COLORS.red : "#3A2614");
    else if (g.kind === "heavy") {
      umbrellaPerson(ctx, T, g.dir, T * 0.36, "#3E4658", hot ? COLORS.red : "#C9CED8", game.time);
      // 앞을 막는 우산 방패
      ctx.rotate(g.dir);
      ctx.strokeStyle = "#C9CED8";
      ctx.lineWidth = Math.max(3, T * 0.1);
      ctx.beginPath();
      ctx.arc(T * 0.05, 0, T * 0.4, -0.85, 0.85);
      ctx.stroke();
      ctx.strokeStyle = "#7C8798";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const a of [-0.5, 0, 0.5]) {
        ctx.moveTo(T * 0.05 + Math.cos(a) * T * 0.35, Math.sin(a) * T * 0.35);
        ctx.lineTo(T * 0.05 + Math.cos(a) * T * 0.45, Math.sin(a) * T * 0.45);
      }
      ctx.stroke();
    } else if (g.isTarget) umbrellaPerson(ctx, T, g.dir, T * 0.31, "#4A3A66", hot ? COLORS.red : COLORS.target, game.time);
    else umbrellaPerson(ctx, T, g.dir, T * 0.31, "#5A6275", hot ? COLORS.red : COLORS.guard, game.time);
    ctx.restore();

    if (g.isTarget) crown(ctx, gx, gy - T * 0.42, T * 0.16);
    if (g.name) nameTag(ctx, g.name, gx, gy + T * 0.62, T);

    // 머리 위 표시
    const iy = gy - T * (g.isTarget ? 0.95 : 0.7);
    const ir = T * 0.22;
    if (g.state === "alert" || g.urgent) {
      ctx.fillStyle = COLORS.red;
      ctx.beginPath();
      ctx.arc(gx, iy, ir, 0, Math.PI * 2);
      ctx.fill();
      if (g.state === "alert" && g.seeTimer > 0) {
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(gx, iy, ir + 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, g.seeTimer / TUNE.catchTime));
        ctx.stroke();
      }
      label(ctx, "!", gx, iy, ir, "#0E121A");
    } else if (g.suspicion > 0.01 || g.state === "investigate" || g.state === "search") {
      ctx.fillStyle = "#0E121A";
      ctx.beginPath();
      ctx.arc(gx, iy, ir, 0, Math.PI * 2);
      ctx.fill();
      const fill = g.state === "suspect" ? g.suspicion : Math.max(g.suspicion, 0.35);
      ctx.strokeStyle = COLORS.guard;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(gx, iy, ir, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fill);
      ctx.stroke();
      label(ctx, "?", gx, iy, ir, COLORS.guard);
    }
  }

  // 플레이어
  {
    const px = X(pl.pos.x);
    const py = Y(pl.pos.y);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(px, py + T * 0.08, T * 0.3, T * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    // 발밑 민트 고리 (어디 있는지 잘 보이게)
    ctx.strokeStyle = "rgba(94,230,181,0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(px, py + T * 0.04, T * 0.36, T * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.translate(px, py);
    drawPlayer(ctx, T, pl.dir, game.time, pl.path.length > 0 || !!pl.moveDir);
    ctx.restore();
  }

  drawRain(ctx, o.w, o.h, game.time, v.ox, v.oy);
  {
    const vg = ctx.createRadialGradient(o.w / 2, o.h / 2, Math.min(o.w, o.h) * 0.35, o.w / 2, o.h / 2, Math.max(o.w, o.h) * 0.75);
    vg.addColorStop(0, "rgba(5,7,12,0)");
    vg.addColorStop(1, "rgba(5,7,12,0.55)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, o.w, o.h);
  }

  // 화면 밖에서 나를 의심하거나 쫓는 경비 → 가장자리 화살표
  const m = 18;
  for (const g of game.guards) {
    if (g.state === "dead") continue;
    const hot = g.state === "alert" || g.urgent || g.state === "suspect";
    if (!hot) continue;
    const gx = X(g.pos.x);
    const gy = Y(g.pos.y);
    if (gx >= 0 && gx <= o.w && gy >= 0 && gy <= o.h) continue;
    const cx = o.w / 2;
    const cy = o.h / 2;
    const a = Math.atan2(gy - cy, gx - cx);
    const k = Math.min(Math.abs((o.w / 2 - m) / Math.cos(a)), Math.abs((o.h / 2 - m) / Math.sin(a)));
    const ax = cx + Math.cos(a) * k;
    const ay = cy + Math.sin(a) * k;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(a);
    ctx.fillStyle = g.state === "alert" || g.urgent ? COLORS.red : COLORS.guard;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -9);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    label(ctx, g.state === "suspect" ? "?" : "!", ax - Math.cos(a) * 20, ay - Math.sin(a) * 20, 9, ctx.fillStyle as string);
  }

  // 시간이 멈췄을 때 살짝 푸르게
  if (!o.flowing && game.status === "play") {
    ctx.fillStyle = "rgba(60,90,160,0.14)";
    ctx.fillRect(0, 0, o.w, o.h);
  }
}

/**
 * [지도] 전체 지도. 지금 위치만 보여 주고 경비가 다니는 길은 그리지 않아요.
 */
export function renderMap(ctx: CanvasRenderingContext2D, game: Game, w: number, h: number, now: number) {
  const T = Math.max(4, Math.floor(Math.min((w - 16) / game.cols, (h - 16) / game.rows)));
  const ox = Math.floor((w - T * game.cols) / 2);
  const oy = Math.floor((h - T * game.rows) / 2);
  const X = (x: number) => ox + x * T;
  const Y = (y: number) => oy + y * T;

  ctx.fillStyle = "#0A0D14";
  ctx.fillRect(0, 0, w, h);
  for (let r = 0; r < game.rows; r++)
    for (let c = 0; c < game.cols; c++) {
      ctx.fillStyle = game.opaque(c, r) ? (game.tiles[r][c] === "x" ? COLORS.crate : COLORS.wall) : "#161C29";
      ctx.fillRect(X(c), Y(r), T, T);
    }

  // 출구
  const locked = !game.exitOpen;
  ctx.fillStyle = locked ? "rgba(140,150,170,0.5)" : COLORS.player;
  ctx.fillRect(X(game.exit.c) + 1, Y(game.exit.r) + 1, T - 2, T - 2);

  // 시야 (옅게)
  for (const g of game.guards) {
    if (g.state === "dead") continue;
    ctx.fillStyle = g.state === "alert" ? "rgba(255,93,93,0.22)" : "rgba(255,214,102,0.12)";
    drawCone(ctx, game, g, X, Y);
  }

  for (const cam of game.cameras) {
    ctx.fillStyle = cam.cooldown > 0 ? "rgba(255,93,93,0.25)" : "rgba(143,163,191,0.16)";
    drawCameraCone(ctx, game, cam, X, Y);
    ctx.fillStyle = COLORS.camera;
    ctx.fillRect(X(cam.wall.c) + T * 0.2, Y(cam.wall.r) + T * 0.2, T * 0.6, T * 0.6);
  }
  for (const it of game.pickups) {
    if (it.taken) continue;
    if (it.kind === "stone") {
      ctx.fillStyle = COLORS.stone;
      ctx.beginPath();
      ctx.arc(X(it.pos.x), Y(it.pos.y), T * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else if (it.kind === "doc") drawDoc(ctx, X(it.pos.x), Y(it.pos.y), Math.max(3, T * 0.4));
    else drawClockIcon(ctx, X(it.pos.x), Y(it.pos.y), T * 0.34, null);
  }
  for (const c of game.clocks) drawClockIcon(ctx, X(c.pos.x), Y(c.pos.y), T * 0.4, null);

  for (const b of game.bodies) {
    ctx.strokeStyle = b.isTarget ? COLORS.target : COLORS.body;
    ctx.lineWidth = Math.max(1.5, T * 0.14);
    const s = T * 0.28;
    const bx = X(b.pos.x);
    const by = Y(b.pos.y);
    ctx.beginPath();
    ctx.moveTo(bx - s, by - s);
    ctx.lineTo(bx + s, by + s);
    ctx.moveTo(bx + s, by - s);
    ctx.lineTo(bx - s, by + s);
    ctx.stroke();
  }

  for (const g of game.guards) {
    if (g.state === "dead") continue;
    const gx = X(g.pos.x);
    const gy = Y(g.pos.y);
    const hot = g.state === "alert" || g.urgent;
    if (g.state === "spared") {
      ctx.fillStyle = "rgba(183,140,255,0.45)";
      ctx.beginPath();
      ctx.arc(gx, gy, T * 0.38, 0, Math.PI * 2);
      ctx.fill();
    } else if (g.isTarget) {
      ctx.fillStyle = COLORS.target;
      ctx.beginPath();
      ctx.arc(gx, gy, T * 0.42, 0, Math.PI * 2);
      ctx.fill();
      crown(ctx, gx, gy - T * 0.5, T * 0.26);
    } else {
      // 경비: 바라보는 쪽을 가리키는 세모
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(g.dir);
      ctx.fillStyle = hot ? COLORS.red : g.kind === "dog" ? COLORS.dog : g.kind === "heavy" ? COLORS.heavy : COLORS.guard;
      ctx.beginPath();
      ctx.moveTo(T * 0.45, 0);
      ctx.lineTo(-T * 0.3, -T * 0.32);
      ctx.lineTo(-T * 0.3, T * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // 나: 깜빡이는 고리
  const px = X(game.player.pos.x);
  const py = Y(game.player.pos.y);
  const pulse = 0.5 + 0.5 * Math.sin(now / 250);
  ctx.strokeStyle = `rgba(94,230,181,${0.35 + pulse * 0.5})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, py, T * (0.7 + pulse * 0.3), 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.player;
  ctx.beginPath();
  ctx.arc(px, py, T * 0.38, 0, Math.PI * 2);
  ctx.fill();
}

function nameTag(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, T: number) {
  ctx.font = `700 ${Math.max(10, Math.round(T * 0.26))}px ${FONT}`;
  const w = ctx.measureText(name).width + 10;
  const h = Math.max(14, T * 0.36);
  ctx.fillStyle = "rgba(14,18,26,0.85)";
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.fillStyle = COLORS.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(name, x, y + 1);
}

function crown(ctx: CanvasRenderingContext2D, x: number, baseY: number, s: number) {
  ctx.fillStyle = COLORS.target;
  ctx.beginPath();
  ctx.moveTo(x - s * 1.3, baseY);
  ctx.lineTo(x - s * 1.1, baseY - s * 1.3);
  ctx.lineTo(x - s * 0.4, baseY - s * 0.6);
  ctx.lineTo(x, baseY - s * 1.4);
  ctx.lineTo(x + s * 0.4, baseY - s * 0.6);
  ctx.lineTo(x + s * 1.1, baseY - s * 1.3);
  ctx.lineTo(x + s * 1.3, baseY);
  ctx.closePath();
  ctx.fill();
}

function label(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.font = `900 ${Math.round(r * 1.4)}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(s, x, y + 1);
}
