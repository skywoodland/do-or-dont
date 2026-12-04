import { Game, Guard, TUNE } from "./game";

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
  route: "rgba(242,165,65,0.28)",
  body: "#55606F",
  ink: "#E9EDF5",
};

export function fitView(game: Game, w: number, h: number): View {
  const tile = Math.floor(Math.min(w / game.cols, h / game.rows));
  return { tile, ox: Math.floor((w - tile * game.cols) / 2), oy: Math.floor((h - tile * game.rows) / 2) };
}

function coneColor(g: Guard): string {
  if (g.state === "alert") return "rgba(255,93,93,0.30)";
  if (g.state === "suspect" || g.urgent) return "rgba(255,170,80,0.30)";
  return g.wary ? "rgba(255,200,90,0.24)" : "rgba(255,214,102,0.17)";
}

export function render(
  ctx: CanvasRenderingContext2D,
  game: Game,
  v: View,
  o: { flowing: boolean; now: number; w: number; h: number },
) {
  const T = v.tile;
  const X = (x: number) => v.ox + x * T;
  const Y = (y: number) => v.oy + y * T;

  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, o.w, o.h);

  // 바닥
  for (let r = 0; r < game.rows; r++)
    for (let c = 0; c < game.cols; c++) {
      if (game.opaque(c, r)) continue;
      ctx.fillStyle = (r + c) % 2 ? COLORS.floorA : COLORS.floorB;
      ctx.fillRect(X(c), Y(r), T, T);
    }

  // 출구
  {
    const locked = game.level.objective === "target" && game.targetAlive;
    const ex = X(game.exit.c);
    const ey = Y(game.exit.r);
    const pulse = 0.5 + 0.5 * Math.sin(o.now / 400);
    ctx.fillStyle = locked ? "rgba(140,150,170,0.18)" : `rgba(94,230,181,${0.16 + pulse * 0.14})`;
    ctx.fillRect(ex + 2, ey + 2, T - 4, T - 4);
    ctx.strokeStyle = locked ? "rgba(140,150,170,0.6)" : COLORS.player;
    ctx.lineWidth = 2;
    ctx.strokeRect(ex + 3, ey + 3, T - 6, T - 6);
    ctx.fillStyle = locked ? "rgba(170,178,195,0.9)" : COLORS.player;
    ctx.font = `800 ${Math.round(T * 0.32)}px Pretendard, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(locked ? "잠김" : "출구", ex + T / 2, ey + T / 2 + 1);
  }

  // 순찰 길 (점선)
  ctx.save();
  ctx.setLineDash([T * 0.12, T * 0.22]);
  ctx.lineWidth = Math.max(1.5, T * 0.05);
  ctx.strokeStyle = COLORS.route;
  for (const g of game.guards) {
    if (g.state === "dead" || g.route.length < 2) continue;
    ctx.beginPath();
    g.route.forEach((w, i) => (i ? ctx.lineTo(X(w.p.x), Y(w.p.y)) : ctx.moveTo(X(w.p.x), Y(w.p.y))));
    if (g.route.length > 2) ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();

  // 시야
  for (const g of game.guards) {
    if (g.state === "dead") continue;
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
    ctx.fillStyle = coneColor(g);
    ctx.fill();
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
  for (let r = 0; r < game.rows; r++)
    for (let c = 0; c < game.cols; c++) {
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

  // 플레이어가 갈 길
  const pl = game.player;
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
    const color = g.isTarget ? COLORS.target : COLORS.guard;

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
    ctx.beginPath();
    ctx.arc(0, 0, T * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#0E121A";
    ctx.fillRect(T * 0.12, -T * 0.11, T * 0.2, T * 0.22);
    ctx.restore();

    if (g.isTarget) {
      const s = T * 0.16;
      ctx.fillStyle = COLORS.target;
      ctx.beginPath();
      ctx.moveTo(gx - s * 1.3, gy - T * 0.42);
      ctx.lineTo(gx - s * 1.1, gy - T * 0.42 - s * 1.3);
      ctx.lineTo(gx - s * 0.4, gy - T * 0.42 - s * 0.6);
      ctx.lineTo(gx, gy - T * 0.42 - s * 1.4);
      ctx.lineTo(gx + s * 0.4, gy - T * 0.42 - s * 0.6);
      ctx.lineTo(gx + s * 1.1, gy - T * 0.42 - s * 1.3);
      ctx.lineTo(gx + s * 1.3, gy - T * 0.42);
      ctx.closePath();
      ctx.fill();
    }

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
    // 두건 끝
    ctx.fillStyle = "#2E9E7A";
    ctx.beginPath();
    ctx.arc(0, 0, T * 0.27, Math.PI * 0.6, Math.PI * 1.4);
    ctx.lineTo(-T * 0.42, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 시간이 멈췄을 때 살짝 푸르게
  if (!o.flowing && game.status === "play") {
    ctx.fillStyle = "rgba(60,90,160,0.14)";
    ctx.fillRect(v.ox, v.oy, game.cols * T, game.rows * T);
  }
}

function label(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.font = `900 ${Math.round(r * 1.4)}px Pretendard, system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(s, x, y + 1);
}
