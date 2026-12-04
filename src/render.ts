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
};

const FONT = "Pretendard, system-ui, sans-serif";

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

  for (let r = r0; r <= r1; r++)
    for (let c = c0; c <= c1; c++) {
      if (game.opaque(c, r)) continue;
      ctx.fillStyle = (r + c) % 2 ? COLORS.floorA : COLORS.floorB;
      ctx.fillRect(X(c), Y(r), T, T);
    }

  // 출구
  {
    const locked = !game.exitOpen;
    const ex = X(game.exit.c);
    const ey = Y(game.exit.r);
    const pulse = 0.5 + 0.5 * Math.sin(o.now / 400);
    ctx.fillStyle = locked ? "rgba(140,150,170,0.18)" : `rgba(94,230,181,${0.16 + pulse * 0.14})`;
    ctx.fillRect(ex + 2, ey + 2, T - 4, T - 4);
    ctx.strokeStyle = locked ? "rgba(140,150,170,0.6)" : COLORS.player;
    ctx.lineWidth = 2;
    ctx.strokeRect(ex + 3, ey + 3, T - 6, T - 6);
    ctx.fillStyle = locked ? "rgba(170,178,195,0.9)" : COLORS.player;
    ctx.font = `800 ${Math.round(T * 0.32)}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(locked ? "잠김" : "출구", ex + T / 2, ey + T / 2 + 1);
  }

  // 시야
  for (const g of game.guards) {
    if (g.state === "dead") continue;
    ctx.fillStyle = coneColor(g);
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

  // 벽·상자
  for (let r = r0; r <= r1; r++)
    for (let c = c0; c <= c1; c++) {
      const ch = game.tiles[r][c];
      if (ch === "#") {
        ctx.fillStyle = COLORS.wall;
        ctx.fillRect(X(c), Y(r), T, T);
        if (!game.opaque(c, r + 1)) {
          ctx.fillStyle = COLORS.wallTop;
          ctx.fillRect(X(c), Y(r) + T - Math.max(2, T * 0.1), T, Math.max(2, T * 0.1));
        }
      } else if (ch === "x") {
        ctx.fillStyle = COLORS.crate;
        ctx.fillRect(X(c) + 2, Y(r) + 2, T - 4, T - 4);
        ctx.strokeStyle = COLORS.crateLine;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(X(c) + 4, Y(r) + 4);
        ctx.lineTo(X(c) + T - 4, Y(r) + T - 4);
        ctx.moveTo(X(c) + T - 4, Y(r) + 4);
        ctx.lineTo(X(c) + 4, Y(r) + T - 4);
        ctx.stroke();
      }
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
    ctx.fillStyle = b.isTarget ? "#6E5A8C" : COLORS.body;
    ctx.beginPath();
    ctx.ellipse(bx, by, T * 0.34, T * 0.24, b.dir, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0E121A";
    ctx.lineWidth = 2.5;
    const s = T * 0.12;
    ctx.beginPath();
    ctx.moveTo(bx - s, by - s);
    ctx.lineTo(bx + s, by + s);
    ctx.moveTo(bx + s, by - s);
    ctx.lineTo(bx - s, by + s);
    ctx.stroke();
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
    if (g.state === "spared") {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(gx, gy, T * 0.3, 0, Math.PI * 2);
      ctx.fill();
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
      ctx.strokeStyle = COLORS.red;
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
    ctx.rotate(g.dir);
    ctx.fillStyle = color;
    ctx.strokeStyle = "#0E121A";
    ctx.lineWidth = 2;
    if (g.kind === "dog") {
      ctx.beginPath();
      ctx.ellipse(0, 0, T * 0.3, T * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(T * 0.24, -T * 0.13, T * 0.08, 0, Math.PI * 2);
      ctx.arc(T * 0.24, T * 0.13, T * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#0E121A";
      ctx.beginPath();
      ctx.arc(T * 0.3, 0, T * 0.05, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, T * (g.kind === "heavy" ? 0.34 : 0.3), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#0E121A";
      ctx.fillRect(T * 0.12, -T * 0.11, T * 0.2, T * 0.22);
      if (g.kind === "heavy") {
        // 앞쪽 방패
        ctx.fillStyle = "#C9CED8";
        ctx.fillRect(T * 0.3, -T * 0.3, T * 0.1, T * 0.6);
      }
    }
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
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(pl.dir);
    ctx.fillStyle = COLORS.player;
    ctx.strokeStyle = "#0E121A";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, T * 0.27, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#2E9E7A";
    ctx.beginPath();
    ctx.arc(0, 0, T * 0.27, Math.PI * 0.6, Math.PI * 1.4);
    ctx.lineTo(-T * 0.42, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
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
