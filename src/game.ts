import type { ChoiceKey, ChoiceValue, Cond, LevelDef } from "./types";

export type V = { x: number; y: number };
export type Tile = { c: number; r: number };

export const TAU = Math.PI * 2;
const rad = (d: number) => (d * Math.PI) / 180;

export function angDiff(a: number, b: number): number {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}
export const dist = (a: V, b: V) => Math.hypot(a.x - b.x, a.y - b.y);
const angleTo = (a: V, b: V) => Math.atan2(b.y - a.y, b.x - a.x);
const center = (t: Tile): V => ({ x: t.c + 0.5, y: t.r + 0.5 });

/** 게임 수치는 모두 여기서 조정해요 (단위: 칸, 초) */
export const TUNE = {
  walk: 2.4,
  run: 3.8,
  guardWalk: 1.5,
  guardFast: 2.4,
  guardCheck: 1.8,
  range: 4.5,
  half: rad(38),
  waryRange: 5.5,
  waryHalf: rad(46),
  turn: 5,
  turnFast: 9,
  /** '!' 상태에서 이만큼 계속 보이면 실패 */
  catchTime: 1.0,
  catchDist: 0.75,
  killDist: 1.1,
  /** 적이 바라보는 방향에서 이 각도 밖이면 옆·뒤 */
  killAngle: rad(63),
  /** '?'가 가득 차는 시간 = suspectBase + suspectFar × (거리/시야) 초 */
  suspectBase: 0.12,
  suspectFar: 0.4,
  runNoise: 6,
  runNoiseEvery: 0.35,
  /** 돌멩이: 던질 수 있는 거리·소리 범위 */
  throwRange: 6,
  stoneNoise: 5,
  /** 알람 시계: 놓은 뒤 울리기까지·울리는 시간·소리 범위 */
  clockDelay: 5,
  clockRing: 2,
  clockNoise: 6.5,
  killNoise: 1.8,
  searchTime: 3.5,
  noiseLife: 0.8,
  /** 경비견: 이동 배율 · 시야 · 냄새(방향 상관없이 알아채는 거리) · 소리를 듣는 거리 배율 */
  dogSpeed: 1.3,
  dogRange: 3.4,
  dogHalf: rad(50),
  dogSmell: 1.8,
  dogHear: 1.5,
  /** 중무장 경비: 이동 배율 · 바로 뒤에서만 처치 (바라보는 방향에서 이 각도 밖) */
  heavySpeed: 0.85,
  heavyKillAngle: rad(120),
  /** 카메라: 시야 · 알람이 울리면 이 거리 안 경비가 달려와요 · 다시 울리기까지 */
  cameraRange: 5.5,
  cameraHalf: rad(26),
  cameraCall: 9,
  cameraCooldown: 3,
};

export type GState = "patrol" | "suspect" | "alert" | "investigate" | "search" | "return" | "dead" | "spared";

export interface Waypoint {
  p: V;
  wait: number;
  looks: number[];
  lookEach: number;
}

export interface Guard {
  id: number;
  pos: V;
  dir: number;
  route: Waypoint[];
  idx: number;
  waiting: boolean;
  waitT: number;
  state: GState;
  suspicion: number;
  seeTimer: number;
  lastSeen: V | null;
  goal: V | null;
  path: V[];
  /** 쓰러진 사람을 보고 달려가는 중 ('!' 표시) */
  urgent: boolean;
  /** '?' 때문에 멈췄다가 다시 확인하러 갈 곳 (소리·쓰러진 경비) */
  resume: V | null;
  resumeUrgent: boolean;
  searchLeft: number;
  searchBase: number;
  isTarget: boolean;
  wary: boolean;
  kind: "guard" | "dog" | "heavy";
  name?: string;
  choice?: ChoiceKey;
  plea?: string;
}

export interface Camera {
  /** 시야가 시작되는 점 (벽 가장자리) */
  pos: V;
  wall: Tile;
  a0: number;
  a1: number;
  period: number;
  t: number;
  dir: number;
  suspicion: number;
  cooldown: number;
}

export interface Body {
  pos: V;
  dir: number;
  found: boolean;
  isTarget: boolean;
}

export interface Noise {
  pos: V;
  r: number;
  age: number;
}

export type GameEvent =
  | "suspect"
  | "alert"
  | "heard"
  | "bodyFound"
  | "exitLocked"
  | "kill"
  | "targetDown"
  | "pickupStone"
  | "pickupClock"
  | "clockRing"
  | "cameraAlarm"
  | "pickupDoc"
  | "spared"
  | "lost"
  | "won";

export type ItemKind = "stone" | "clock";
export interface Pickup {
  pos: V;
  kind: ItemKind | "doc";
  taken: boolean;
}
export interface Clock {
  pos: V;
  left: number;
  ringing: number;
  noiseT: number;
}

const OPAQUE = new Set(["#", "x"]);

export class Game {
  readonly level: LevelDef;
  readonly cols: number;
  readonly rows: number;
  readonly tiles: string[][];
  readonly exit: Tile;
  /** moveDir: 조이스틱 방향 (길이 1), 있으면 길(path) 대신 이쪽으로 걸어요 */
  player: { pos: V; dir: number; path: V[]; dest: Tile | null; destPt: V | null; moveDir: V | null; running: boolean; noiseT: number };
  guards: Guard[] = [];
  bodies: Body[] = [];
  noises: Noise[] = [];
  time = 0;
  status: "play" | "won" | "lost" = "play";
  lostReason = "";
  stats = { alerts: 0, kills: 0, guardKills: 0, bodiesFound: 0 };
  /** 이번 임무에서 고른 선택 */
  choices: Partial<Record<ChoiceKey, ChoiceValue>> = {};
  cameras: Camera[] = [];
  events: GameEvent[] = [];
  items = { stone: 0, clock: 0 };
  pickups: Pickup[] = [];
  clocks: Clock[] = [];
  /** 떨어진 돌멩이 자국 */
  stones: V[] = [];
  readonly speedMul: number;
  readonly targetTotal: number;
  private onExit = false;

  constructor(level: LevelDef, past: Partial<Record<ChoiceKey, ChoiceValue>> = {}) {
    this.level = level;
    const ok = (c?: Cond) => !c || past[c.choice] === c.is;
    this.rows = level.map.length;
    this.cols = level.map[0].length;
    let start: Tile = { c: 1, r: 1 };
    let exit: Tile = { c: 1, r: 1 };
    this.tiles = level.map.map((row, r) =>
      row.split("").map((ch, c) => {
        if (ch === "S") {
          start = { c, r };
          return ".";
        }
        if (ch === "E") {
          exit = { c, r };
          return ".";
        }
        if (ch === "o" || ch === "a" || ch === "k") {
          this.pickups.push({ pos: center({ c, r }), kind: ch === "o" ? "stone" : ch === "a" ? "clock" : "doc", taken: false });
          return ".";
        }
        return ch;
      }),
    );
    this.exit = exit;
    this.items = { stone: level.items?.stone ?? 0, clock: level.items?.clock ?? 0 };
    this.speedMul = level.guardSpeed ?? 1;
    const guardDefs = level.guards.filter((g) => ok(g.if));
    this.targetTotal = guardDefs.filter((g) => g.target).length;
    this.player = { pos: center(start), dir: -Math.PI / 2, path: [], dest: null, destPt: null, moveDir: null, running: false, noiseT: 0 };

    guardDefs.forEach((def, i) => {
      const route: Waypoint[] = def.route.map(([c, r], k) => ({
        p: center({ c, r }),
        wait: def.route.length === 1 ? Infinity : def.waits?.[k] ?? 1,
        looks: (def.looks?.[k] ?? []).map(rad),
        lookEach: def.lookEach ?? 1.4,
      }));
      const idx = def.startAt ?? 0;
      const wp = route[idx];
      const next = route[(idx + 1) % route.length];
      const dir = wp.looks[0] ?? (route.length > 1 ? angleTo(wp.p, next.p) : Math.PI / 2);
      this.guards.push({
        id: i,
        pos: { ...wp.p },
        dir,
        route,
        idx,
        waiting: true,
        waitT: 0,
        state: "patrol",
        suspicion: 0,
        seeTimer: 0,
        lastSeen: null,
        goal: null,
        path: [],
        urgent: false,
        resume: null,
        resumeUrgent: false,
        searchLeft: 0,
        searchBase: 0,
        isTarget: !!def.target,
        wary: false,
        kind: def.kind ?? "guard",
        name: def.name,
        choice: def.choice,
        plea: def.plea,
      });
    });

    for (const cd of level.cameras ?? []) {
      if (!ok(cd.if)) continue;
      const wall = { c: cd.at[0], r: cd.at[1] };
      const a0 = rad(cd.sweep[0]);
      const a1 = rad(cd.sweep[1]);
      const mid = a0 + angDiff(a0, a1) / 2;
      // 벽 옆의 바닥 쪽 가장자리에서 봐요
      let best = { x: 0, y: 1 };
      let bestD = Infinity;
      for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
        if (!this.walkable(wall.c + d.x, wall.r + d.y)) continue;
        const diff = Math.abs(angDiff(mid, Math.atan2(d.y, d.x)));
        if (diff < bestD) {
          bestD = diff;
          best = d;
        }
      }
      const c0 = center(wall);
      this.cameras.push({
        pos: { x: c0.x + best.x * 0.52, y: c0.y + best.y * 0.52 },
        wall,
        a0,
        a1: a0 + angDiff(a0, a1),
        period: cd.period ?? 6,
        t: 0,
        dir: a0,
        suspicion: 0,
        cooldown: 0,
      });
    }
  }

  // ───────────── 지형 ─────────────

  opaque(c: number, r: number): boolean {
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return true;
    return OPAQUE.has(this.tiles[r][c]);
  }
  opaqueAt(x: number, y: number): boolean {
    return this.opaque(Math.floor(x), Math.floor(y));
  }
  walkable(c: number, r: number): boolean {
    return !this.opaque(c, r);
  }

  /** 두 점 사이에 벽이 없는지 */
  los(a: V, b: V): boolean {
    const d = dist(a, b);
    const steps = Math.ceil(d / 0.05);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (this.opaqueAt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false;
    }
    return true;
  }

  /** 한 방향으로 벽까지 거리 (시야 그리기용) */
  rayLen(o: V, ang: number, max: number): number {
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    for (let r = 0.04; r < max; r += 0.04) {
      if (this.opaqueAt(o.x + dx * r, o.y + dy * r)) return r;
    }
    return max;
  }

  /** 몸 반지름을 생각해 곧게 걸어갈 수 있는지 */
  private lineWalkable(a: V, b: V): boolean {
    const d = dist(a, b);
    const steps = Math.max(1, Math.ceil(d / 0.1));
    const k = 0.26;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      if (
        this.opaqueAt(x - k, y - k) ||
        this.opaqueAt(x + k, y - k) ||
        this.opaqueAt(x - k, y + k) ||
        this.opaqueAt(x + k, y + k)
      )
        return false;
    }
    return true;
  }

  /** 칸 단위 A* → 곧게 펴기 */
  findPath(from: V, to: Tile): V[] {
    const sc = Math.floor(from.x);
    const sr = Math.floor(from.y);
    if (!this.walkable(to.c, to.r)) return [];
    if (sc === to.c && sr === to.r) return [center(to)];
    const W = this.cols;
    const key = (c: number, r: number) => r * W + c;
    const g = new Map<number, number>();
    const prev = new Map<number, number>();
    const open: { k: number; c: number; r: number; f: number }[] = [];
    const h = (c: number, r: number) => {
      const dx = Math.abs(c - to.c);
      const dy = Math.abs(r - to.r);
      return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
    };
    g.set(key(sc, sr), 0);
    open.push({ k: key(sc, sr), c: sc, r: sr, f: h(sc, sr) });
    const closed = new Set<number>();
    let found = false;
    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
      const cur = open.splice(bi, 1)[0];
      if (closed.has(cur.k)) continue;
      closed.add(cur.k);
      if (cur.c === to.c && cur.r === to.r) {
        found = true;
        break;
      }
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          const nc = cur.c + dc;
          const nr = cur.r + dr;
          if (!this.walkable(nc, nr)) continue;
          if (dc && dr && (!this.walkable(cur.c + dc, cur.r) || !this.walkable(cur.c, cur.r + dr))) continue;
          const nk = key(nc, nr);
          if (closed.has(nk)) continue;
          const ng = (g.get(cur.k) ?? 0) + (dc && dr ? Math.SQRT2 : 1);
          if (ng < (g.get(nk) ?? Infinity)) {
            g.set(nk, ng);
            prev.set(nk, cur.k);
            open.push({ k: nk, c: nc, r: nr, f: ng + h(nc, nr) });
          }
        }
    }
    if (!found) return [];
    const cells: V[] = [];
    let k = key(to.c, to.r);
    const sk = key(sc, sr);
    while (k !== sk) {
      cells.push({ x: (k % W) + 0.5, y: Math.floor(k / W) + 0.5 });
      const p = prev.get(k);
      if (p === undefined) break;
      k = p;
    }
    cells.reverse();
    // 곧게 펴기: 지금 자리에서 곧게 갈 수 있는 가장 먼 점으로
    const out: V[] = [];
    let at = from;
    let i = 0;
    while (i < cells.length) {
      let j = cells.length - 1;
      while (j > i && !this.lineWalkable(at, cells[j])) j--;
      out.push(cells[j]);
      at = cells[j];
      i = j + 1;
    }
    return out;
  }

  tileOf(p: V): Tile {
    return { c: Math.floor(p.x), r: Math.floor(p.y) };
  }

  // ───────────── 플레이어 ─────────────

  setDest(t: Tile) {
    if (this.status !== "play") return;
    if (!this.walkable(t.c, t.r)) return;
    const d = this.player.dest;
    if (d && d.c === t.c && d.r === t.r && this.player.path.length) return;
    // 이미 그 칸 가운데에 서 있으면 움직이지 않아요 (시간도 흐르지 않게)
    const here = { x: t.c + 0.5, y: t.r + 0.5 };
    if (dist(this.player.pos, here) < 0.05) {
      this.player.dest = t;
      this.player.path = [];
      return;
    }
    this.player.dest = t;
    this.player.path = this.findPath(this.player.pos, t);
  }

  /**
   * 누른 정확한 지점으로 (칸 가운데로 꺾지 않게). 벽 옆이면 몸이 닿지 않게 조금 띄워요.
   * 목적지가 조금(0.2칸 안)만 바뀌면 길을 다시 찾지 않아 흔들리지 않아요.
   */
  setDestPoint(p: V) {
    if (this.status !== "play") return;
    const t = this.tileOf(p);
    if (!this.walkable(t.c, t.r)) return;
    const m = 0.3;
    const lo = (open: boolean) => (open ? 0.02 : m);
    const x = Math.min(t.c + 1 - lo(this.walkable(t.c + 1, t.r)), Math.max(t.c + lo(this.walkable(t.c - 1, t.r)), p.x));
    const y = Math.min(t.r + 1 - lo(this.walkable(t.c, t.r + 1)), Math.max(t.r + lo(this.walkable(t.c, t.r - 1)), p.y));
    const pt = { x, y };
    const pl = this.player;
    if (pl.destPt && pl.path.length && dist(pl.destPt, pt) < 0.2) return;
    pl.dest = t;
    pl.destPt = pt;
    if (dist(pl.pos, pt) < 0.05) {
      pl.path = [];
      return;
    }
    const path = this.findPath(pl.pos, t);
    if (!path.length) {
      pl.path = [];
      return;
    }
    // 마지막 칸 가운데 대신 누른 지점으로 (곧게 갈 수 있으면 가운데를 건너뛰어요)
    const before = path.length >= 2 ? path[path.length - 2] : pl.pos;
    if (this.lineWalkable(before, pt)) path[path.length - 1] = pt;
    else path.push(pt);
    pl.path = path;
  }

  /** 몸(반지름 0.26)이 벽에 닿지 않는 자리인지 */
  private freeAt(x: number, y: number): boolean {
    const k = 0.26;
    return !(this.opaqueAt(x - k, y - k) || this.opaqueAt(x + k, y - k) || this.opaqueAt(x - k, y + k) || this.opaqueAt(x + k, y + k));
  }

  /** 조이스틱 방향으로 한 걸음 — 막히면 벽을 따라 미끄러져요. 움직였으면 true */
  private walkDir(d: V, len: number): boolean {
    // 막히면 걸음을 줄여 벽 바로 앞까지는 다가가요
    for (let k = 0; k < 6; k++, len /= 2) if (this.walkDirOnce(d, len)) return true;
    return false;
  }

  private walkDirOnce(d: V, len: number): boolean {
    const p = this.player.pos;
    const tries = [
      { x: p.x + d.x * len, y: p.y + d.y * len },
      { x: p.x + Math.sign(d.x) * len * Math.max(Math.abs(d.x), 0.5), y: p.y },
      { x: p.x, y: p.y + Math.sign(d.y) * len * Math.max(Math.abs(d.y), 0.5) },
    ];
    for (const t of tries) {
      if ((t.x === p.x && t.y === p.y) || !this.freeAt(t.x, t.y)) continue;
      this.player.pos = t;
      return true;
    }
    return false;
  }

  /** 지금 조이스틱 방향으로 움직일 수 있는지 (벽에 꽉 막혔으면 시간도 안 흘러요) */
  canWalk(d: V): boolean {
    const save = this.player.pos;
    const ok = this.walkDir(d, 0.05) && dist(save, this.player.pos) > 0.003;
    this.player.pos = save;
    return ok;
  }

  clearDest() {
    this.player.dest = null;
    this.player.destPt = null;
    this.player.path = [];
  }

  get targetAlive(): boolean {
    return this.targetsLeft > 0;
  }

  get targetsLeft(): number {
    return this.guards.filter((g) => g.isTarget && g.state !== "dead" && g.state !== "spared").length;
  }

  get docsTotal(): number {
    return this.pickups.filter((p) => p.kind === "doc").length;
  }

  get docsLeft(): number {
    return this.pickups.filter((p) => p.kind === "doc" && !p.taken).length;
  }

  /** 대상이 모두 정리되고 목표 물건을 모두 주웠는지 */
  get exitOpen(): boolean {
    return this.targetsLeft === 0 && this.docsLeft === 0;
  }

  // ───────────── 아이템 ─────────────

  /** 돌멩이를 던질 수 있는 곳인지 (닿는 거리 · 벽 너머 아님) */
  canThrowAt(pt: V): boolean {
    if (this.items.stone <= 0) return false;
    if (!this.walkable(Math.floor(pt.x), Math.floor(pt.y))) return false;
    if (dist(this.player.pos, pt) > TUNE.throwRange) return false;
    return this.los(this.player.pos, pt);
  }

  throwStone(pt: V): boolean {
    if (this.status !== "play" || !this.canThrowAt(pt)) return false;
    this.items.stone--;
    this.stones.push({ ...pt });
    this.player.dir = angleTo(this.player.pos, pt);
    this.addNoise(pt, TUNE.stoneNoise);
    return true;
  }

  placeClock(): boolean {
    if (this.status !== "play" || this.items.clock <= 0) return false;
    this.items.clock--;
    this.clocks.push({ pos: { ...this.player.pos }, left: TUNE.clockDelay, ringing: 0, noiseT: 0 });
    return true;
  }

  // ───────────── 적 ─────────────

  viewOf(g: Guard): { range: number; half: number } {
    if (g.kind === "dog") return { range: TUNE.dogRange, half: TUNE.dogHalf };
    const wide = g.wary || g.state === "alert";
    return { range: wide ? TUNE.waryRange : TUNE.range, half: wide ? TUNE.waryHalf : TUNE.half };
  }

  canSee(g: Guard, p: V): boolean {
    if (g.state === "dead" || g.state === "spared") return false;
    const { range, half } = this.viewOf(g);
    const d = dist(g.pos, p);
    // 경비견은 가까우면 등 뒤여도 냄새로 알아채요
    if (g.kind === "dog" && d <= TUNE.dogSmell) return this.los(g.pos, p);
    if (d > range) return false;
    if (d > 0.05 && Math.abs(angDiff(g.dir, angleTo(g.pos, p))) > half) return false;
    return this.los(g.pos, p);
  }

  killable(g: Guard): boolean {
    if (g.state === "dead" || g.state === "spared" || g.kind === "dog") return false;
    const p = this.player.pos;
    if (dist(g.pos, p) > TUNE.killDist) return false;
    const need = g.kind === "heavy" ? TUNE.heavyKillAngle : TUNE.killAngle;
    if (Math.abs(angDiff(g.dir, angleTo(g.pos, p))) < need) return false;
    if (g.state === "alert" && this.canSee(g, p)) return false;
    return this.los(g.pos, p);
  }

  /** [처치할래 / 말래]를 물어볼 인물 (옆·뒤로 다가갔을 때) */
  choiceCandidate(): Guard | null {
    if (this.status !== "play") return null;
    return this.guards.find((g) => g.choice && this.killable(g)) ?? null;
  }

  resolveChoice(g: Guard, v: ChoiceValue) {
    if (!g.choice || g.state === "dead" || g.state === "spared") return;
    this.choices[g.choice] = v;
    if (v === "kill") this.kill(g);
    else {
      g.state = "spared";
      g.path = [];
      g.suspicion = 0;
      this.events.push("spared");
    }
  }

  private kill(g: Guard) {
    g.state = "dead";
    g.path = [];
    this.bodies.push({ pos: { ...g.pos }, dir: g.dir, found: false, isTarget: g.isTarget });
    this.stats.kills++;
    if (!g.isTarget) this.stats.guardKills++;
    this.player.dir = angleTo(this.player.pos, g.pos);
    this.events.push("kill");
    if (g.isTarget) this.events.push("targetDown");
    this.addNoise(g.pos, TUNE.killNoise);
  }

  anyKillable(): boolean {
    return this.guards.some((g) => this.killable(g));
  }

  /** 누른 곳 가까이에 처치할 수 있는 적이 있으면 처치 */
  tryKillAt(pt: V): boolean {
    if (this.status !== "play") return false;
    let best: Guard | null = null;
    let bd = 0.8;
    for (const g of this.guards) {
      if (g.choice || !this.killable(g)) continue;
      const d = dist(pt, g.pos);
      if (d < bd) {
        bd = d;
        best = g;
      }
    }
    if (!best) return false;
    this.kill(best);
    return true;
  }

  private addNoise(pos: V, r: number) {
    this.noises.push({ pos: { ...pos }, r, age: 0 });
    for (const g of this.guards) {
      if (g.state === "dead" || g.state === "spared" || g.state === "alert" || g.state === "suspect") continue;
      if (g.state === "investigate" && g.urgent) continue;
      if (dist(g.pos, pos) > r * (g.kind === "dog" ? TUNE.dogHear : 1)) continue;
      this.investigate(g, pos, false);
      this.events.push("heard");
    }
  }

  private investigate(g: Guard, pos: V, urgent: boolean) {
    g.state = "investigate";
    g.urgent = urgent;
    g.goal = { ...pos };
    g.resume = { ...pos };
    g.resumeUrgent = urgent;
    g.path = this.findPath(g.pos, this.tileOf(pos));
    g.waiting = false;
  }

  private goReturn(g: Guard) {
    g.state = "return";
    g.urgent = false;
    g.path = this.findPath(g.pos, this.tileOf(g.route[g.idx].p));
  }

  private startSearch(g: Guard) {
    g.state = "search";
    g.resume = null;
    g.searchLeft = TUNE.searchTime;
    g.searchBase = g.dir;
    g.path = [];
  }

  /** 경로를 따라 움직이고, 도착하면 true */
  private moveAlong(g: Guard, speed: number, dt: number): { arrived: boolean; dir: number | null } {
    const kindMul = g.kind === "dog" ? TUNE.dogSpeed : g.kind === "heavy" ? TUNE.heavySpeed : 1;
    let left = speed * this.speedMul * kindMul * dt;
    let dir: number | null = null;
    while (left > 1e-6 && g.path.length) {
      const t = g.path[0];
      const d = dist(g.pos, t);
      if (d > 0.001) dir = angleTo(g.pos, t);
      if (d <= left) {
        g.pos = { ...t };
        g.path.shift();
        left -= d;
      } else {
        g.pos = { x: g.pos.x + ((t.x - g.pos.x) / d) * left, y: g.pos.y + ((t.y - g.pos.y) / d) * left };
        left = 0;
      }
    }
    return { arrived: g.path.length === 0, dir };
  }

  private lose(reason: string) {
    if (this.status !== "play") return;
    this.status = "lost";
    this.lostReason = reason;
    this.events.push("lost");
  }

  /** 카메라 알람: 근처 경비가 내 자리로 달려와요 */
  private cameraAlarm(cam: Camera) {
    const p = this.player.pos;
    this.stats.alerts++;
    this.events.push("cameraAlarm");
    for (const g of this.guards) {
      if (g.state === "dead" || g.state === "spared") continue;
      if (dist(g.pos, cam.pos) > TUNE.cameraCall && dist(g.pos, p) > TUNE.cameraCall) continue;
      g.state = "alert";
      g.seeTimer = 0;
      g.wary = true;
      g.lastSeen = { ...p };
      g.goal = { ...p };
      g.path = this.findPath(g.pos, this.tileOf(p));
    }
  }

  canCameraSee(cam: Camera, p: V): boolean {
    const d = dist(cam.pos, p);
    if (d > TUNE.cameraRange) return false;
    if (Math.abs(angDiff(cam.dir, angleTo(cam.pos, p))) > TUNE.cameraHalf) return false;
    return this.los(cam.pos, p);
  }

  private updateCamera(cam: Camera, dt: number) {
    cam.t += dt;
    const k = 0.5 - 0.5 * Math.cos((2 * Math.PI * cam.t) / cam.period);
    cam.dir = cam.a0 + (cam.a1 - cam.a0) * k;
    if (cam.cooldown > 0) {
      cam.cooldown -= dt;
      return;
    }
    const p = this.player.pos;
    if (this.canCameraSee(cam, p)) {
      const d = dist(cam.pos, p);
      cam.suspicion = Math.min(1, cam.suspicion + dt / (TUNE.suspectBase + TUNE.suspectFar * (d / TUNE.cameraRange)));
      this.events.push("suspect");
      if (cam.suspicion >= 1) {
        cam.suspicion = 0;
        cam.cooldown = TUNE.cameraCooldown;
        this.cameraAlarm(cam);
      }
    } else cam.suspicion = Math.max(0, cam.suspicion - dt * 0.5);
  }

  private updateGuard(g: Guard, dt: number) {
    if (g.state === "dead" || g.state === "spared") return;
    const p = this.player.pos;
    const sees = this.canSee(g, p);
    const d = dist(g.pos, p);
    let desired: number | null = null;

    // 보기
    if (sees) {
      g.lastSeen = { ...p };
      if (g.state === "alert") {
        g.seeTimer += dt;
        if (g.seeTimer >= TUNE.catchTime || d < TUNE.catchDist) {
          this.lose("경비에게 붙잡혔어요");
          return;
        }
      } else {
        const { range } = this.viewOf(g);
        const speed = g.wary ? 2 : 1;
        g.suspicion = Math.min(1, g.suspicion + (dt * speed) / (TUNE.suspectBase + TUNE.suspectFar * (d / range)));
        if (g.state !== "suspect") {
          g.state = "suspect";
          g.path = [];
          g.urgent = false;
        }
        this.events.push("suspect");
        if (g.suspicion >= 1) {
          g.state = "alert";
          g.seeTimer = 0;
          g.wary = true;
          g.goal = { ...p };
          g.path = this.findPath(g.pos, this.tileOf(p));
          this.stats.alerts++;
          this.events.push("alert");
        }
      }
    } else {
      if (g.state === "alert") g.seeTimer = Math.max(0, g.seeTimer - dt * 0.5);
      if (g.state !== "suspect") g.suspicion = Math.max(0, g.suspicion - dt * 0.4);
    }

    // 쓰러진 사람 발견
    if (g.state !== "alert") {
      for (const b of this.bodies) {
        if (b.found || !this.canSee(g, b.pos)) continue;
        b.found = true;
        this.stats.bodiesFound++;
        for (const o of this.guards) o.wary = true;
        this.investigate(g, b.pos, true);
        this.events.push("bodyFound");
        break;
      }
    }

    switch (g.state) {
      case "patrol": {
        const wp = g.route[g.idx];
        if (g.waiting) {
          g.waitT += dt;
          if (wp.looks.length) desired = wp.looks[Math.floor(g.waitT / wp.lookEach) % wp.looks.length];
          if (g.waitT >= wp.wait) {
            g.waiting = false;
            g.idx = (g.idx + 1) % g.route.length;
            g.path = this.findPath(g.pos, this.tileOf(g.route[g.idx].p));
          }
        } else {
          const m = this.moveAlong(g, TUNE.guardWalk, dt);
          desired = m.dir;
          if (m.arrived) {
            g.waiting = true;
            g.waitT = 0;
          }
        }
        break;
      }
      case "suspect": {
        if (g.lastSeen) desired = angleTo(g.pos, g.lastSeen);
        if (!sees) {
          if (g.suspicion >= 0.5 && g.lastSeen) this.investigate(g, g.lastSeen, false);
          else {
            g.suspicion = Math.max(0, g.suspicion - dt * 0.5);
            if (g.suspicion <= 0) {
              if (g.resume) this.investigate(g, g.resume, g.resumeUrgent);
              else this.goReturn(g);
            }
          }
        }
        break;
      }
      case "alert": {
        if (g.lastSeen && (!g.goal || dist(g.goal, g.lastSeen) > 0.6)) {
          g.goal = { ...g.lastSeen };
          g.path = this.findPath(g.pos, this.tileOf(g.lastSeen));
        }
        const m = this.moveAlong(g, TUNE.guardFast, dt);
        desired = sees ? angleTo(g.pos, p) : m.dir;
        if (m.arrived && !sees) {
          g.seeTimer = 0;
          g.suspicion = 0;
          this.startSearch(g);
        }
        break;
      }
      case "investigate": {
        const m = this.moveAlong(g, g.urgent ? TUNE.guardFast : TUNE.guardCheck, dt);
        desired = m.dir;
        if (m.arrived) this.startSearch(g);
        break;
      }
      case "search": {
        g.searchLeft -= dt;
        const t = TUNE.searchTime - g.searchLeft;
        const sweep = [0, 1.6, -1.6, 0][Math.floor(t / 0.65) % 4];
        desired = g.searchBase + sweep;
        if (g.searchLeft <= 0) this.goReturn(g);
        break;
      }
      case "return": {
        const m = this.moveAlong(g, TUNE.guardWalk, dt);
        desired = m.dir;
        if (m.arrived) {
          g.state = "patrol";
          g.urgent = false;
          g.waiting = true;
          g.waitT = 0;
        }
        break;
      }
    }

    if (desired !== null) {
      const fast = g.state === "alert" || g.state === "suspect" || g.urgent;
      const maxTurn = (fast ? TUNE.turnFast : TUNE.turn) * dt;
      const diff = angDiff(g.dir, desired);
      g.dir += Math.max(-maxTurn, Math.min(maxTurn, diff));
    }
  }

  // ───────────── 한 걸음 ─────────────

  /** 시간이 흐를 때만 불러요 */
  step(dt: number) {
    if (this.status !== "play") return;
    this.time += dt;

    // 플레이어
    const pl = this.player;
    if (pl.moveDir) {
      pl.path = [];
      const d = pl.moveDir;
      pl.dir = Math.atan2(d.y, d.x);
      const moved = this.walkDir(d, (pl.running ? TUNE.run : TUNE.walk) * dt);
      if (moved && pl.running) {
        pl.noiseT += dt;
        if (pl.noiseT >= TUNE.runNoiseEvery) {
          pl.noiseT = 0;
          this.addNoise(pl.pos, TUNE.runNoise);
        }
      }
    } else if (pl.path.length) {
      let left = (pl.running ? TUNE.run : TUNE.walk) * dt;
      while (left > 1e-6 && pl.path.length) {
        const t = pl.path[0];
        const d = dist(pl.pos, t);
        if (d > 0.001) pl.dir = angleTo(pl.pos, t);
        if (d <= left) {
          pl.pos = { ...t };
          pl.path.shift();
          left -= d;
        } else {
          pl.pos = { x: pl.pos.x + ((t.x - pl.pos.x) / d) * left, y: pl.pos.y + ((t.y - pl.pos.y) / d) * left };
          left = 0;
        }
      }
      if (pl.running) {
        pl.noiseT += dt;
        if (pl.noiseT >= TUNE.runNoiseEvery) {
          pl.noiseT = 0;
          this.addNoise(pl.pos, TUNE.runNoise);
        }
      }
    }

    // 아이템 줍기
    for (const it of this.pickups) {
      if (it.taken || dist(it.pos, pl.pos) > 0.45) continue;
      it.taken = true;
      if (it.kind === "doc") {
        this.events.push("pickupDoc");
        continue;
      }
      this.items[it.kind]++;
      this.events.push(it.kind === "stone" ? "pickupStone" : "pickupClock");
    }

    // 알람 시계
    for (const c of this.clocks) {
      if (c.left > 0) {
        c.left -= dt;
        if (c.left <= 0) {
          c.ringing = TUNE.clockRing;
          c.noiseT = 0;
          this.events.push("clockRing");
        }
      } else if (c.ringing > 0) {
        c.noiseT -= dt;
        if (c.noiseT <= 0) {
          c.noiseT = 0.5;
          this.addNoise(c.pos, TUNE.clockNoise);
        }
        c.ringing -= dt;
      }
    }
    this.clocks = this.clocks.filter((c) => c.left > 0 || c.ringing > 0);

    // 출구
    const pt = this.tileOf(pl.pos);
    const atExit = pt.c === this.exit.c && pt.r === this.exit.r;
    if (atExit && !this.onExit) {
      if (!this.exitOpen) this.events.push("exitLocked");
      else {
        this.status = "won";
        this.events.push("won");
        return;
      }
    }
    this.onExit = atExit;

    for (const cam of this.cameras) this.updateCamera(cam, dt);

    for (const g of this.guards) {
      this.updateGuard(g, dt);
      if (this.status !== "play") return;
    }

    for (const n of this.noises) n.age += dt;
    this.noises = this.noises.filter((n) => n.age < TUNE.noiseLife);
  }
}
