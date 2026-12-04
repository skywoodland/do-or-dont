import type { LevelDef } from "./levels";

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
};

export type GState = "patrol" | "suspect" | "alert" | "investigate" | "search" | "return" | "dead";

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
  | "lost"
  | "won";

export type ItemKind = "stone" | "clock";
export interface Pickup {
  pos: V;
  kind: ItemKind;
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
  player: { pos: V; dir: number; path: V[]; dest: Tile | null; running: boolean; noiseT: number };
  guards: Guard[] = [];
  bodies: Body[] = [];
  noises: Noise[] = [];
  time = 0;
  status: "play" | "won" | "lost" = "play";
  lostReason = "";
  stats = { alerts: 0, kills: 0, bodiesFound: 0 };
  events: GameEvent[] = [];
  items = { stone: 0, clock: 0 };
  pickups: Pickup[] = [];
  clocks: Clock[] = [];
  /** 떨어진 돌멩이 자국 */
  stones: V[] = [];
  readonly speedMul: number;
  readonly targetTotal: number;
  private onExit = false;

  constructor(level: LevelDef) {
    this.level = level;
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
        if (ch === "o" || ch === "a") {
          this.pickups.push({ pos: center({ c, r }), kind: ch === "o" ? "stone" : "clock", taken: false });
          return ".";
        }
        return ch;
      }),
    );
    this.exit = exit;
    this.items = { stone: level.items?.stone ?? 0, clock: level.items?.clock ?? 0 };
    this.speedMul = level.guardSpeed ?? 1;
    this.targetTotal = level.guards.filter((g) => g.target).length;
    this.player = { pos: center(start), dir: -Math.PI / 2, path: [], dest: null, running: false, noiseT: 0 };

    level.guards.forEach((def, i) => {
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
      });
    });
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

  clearDest() {
    this.player.dest = null;
    this.player.path = [];
  }

  get targetAlive(): boolean {
    return this.guards.some((g) => g.isTarget && g.state !== "dead");
  }

  get targetsLeft(): number {
    return this.guards.filter((g) => g.isTarget && g.state !== "dead").length;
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
    const wide = g.wary || g.state === "alert";
    return { range: wide ? TUNE.waryRange : TUNE.range, half: wide ? TUNE.waryHalf : TUNE.half };
  }

  canSee(g: Guard, p: V): boolean {
    if (g.state === "dead") return false;
    const { range, half } = this.viewOf(g);
    const d = dist(g.pos, p);
    if (d > range) return false;
    if (d > 0.05 && Math.abs(angDiff(g.dir, angleTo(g.pos, p))) > half) return false;
    return this.los(g.pos, p);
  }

  killable(g: Guard): boolean {
    if (g.state === "dead") return false;
    const p = this.player.pos;
    if (dist(g.pos, p) > TUNE.killDist) return false;
    if (Math.abs(angDiff(g.dir, angleTo(g.pos, p))) < TUNE.killAngle) return false;
    return this.los(g.pos, p);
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
      if (!this.killable(g)) continue;
      const d = dist(pt, g.pos);
      if (d < bd) {
        bd = d;
        best = g;
      }
    }
    if (!best) return false;
    best.state = "dead";
    best.path = [];
    this.bodies.push({ pos: { ...best.pos }, dir: best.dir, found: false, isTarget: best.isTarget });
    this.stats.kills++;
    this.player.dir = angleTo(this.player.pos, best.pos);
    this.events.push("kill");
    if (best.isTarget) this.events.push("targetDown");
    this.addNoise(best.pos, TUNE.killNoise);
    return true;
  }

  private addNoise(pos: V, r: number) {
    this.noises.push({ pos: { ...pos }, r, age: 0 });
    for (const g of this.guards) {
      if (g.state === "dead" || g.state === "alert" || g.state === "suspect") continue;
      if (g.state === "investigate" && g.urgent) continue;
      if (dist(g.pos, pos) > r) continue;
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
    let left = speed * this.speedMul * dt;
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

  private updateGuard(g: Guard, dt: number) {
    if (g.state === "dead") return;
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
    if (pl.path.length) {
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
      if (this.targetAlive) this.events.push("exitLocked");
      else {
        this.status = "won";
        this.events.push("won");
        return;
      }
    }
    this.onExit = atExit;

    for (const g of this.guards) {
      this.updateGuard(g, dt);
      if (this.status !== "play") return;
    }

    for (const n of this.noises) n.age += dt;
    this.noises = this.noises.filter((n) => n.age < TUNE.noiseLife);
  }
}
