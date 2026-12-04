import "./style.css";
import { Game, Guard, V } from "./game";
import { SCENE_ART } from "./art/scenes";
import { CHAPTER_ART, ENDING_ART, TITLE_ART } from "./art/covers";
import { ENDINGS, EndingId, PLAYSTYLE_LINE, endingFor, loadStory, playstyle, reactionLine, saveStory, visibleLines } from "./story";
import type { StoryLine } from "./types";
import { LEVELS } from "./levels";
import { cameraView, render, renderMap, tileSizeFor, View } from "./render";
import { TIPS, TipKey, markSeen, seenTips } from "./tips";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const titleEl = $("title");
const playEl = $("play");
const modal = $("modal");
const sheet = $("sheet");
const canvas = $<HTMLCanvasElement>("cv");
const ctx = canvas.getContext("2d")!;
const stage = $("stage");
const clockEl = $("clock");
const toastEl = $("toast");
const waitBtn = $("btn-wait");
const runBtn = $("btn-run");
const stoneBtn = $<HTMLButtonElement>("btn-stone");
const clockBtn = $<HTMLButtonElement>("btn-clock");
const mapView = $("mapview");
const mapCanvas = $<HTMLCanvasElement>("map-cv");
const mapCtx = mapCanvas.getContext("2d")!;
const mapStage = $("map-stage");

// ───────────── 진행 기록 (이 기기에만) ─────────────

const PROGRESS_KEY = "do-or-dont:progress:v1";
type Progress = { unlocked: number; stars: Record<string, number> };
function loadProgress(): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? "");
    if (p && typeof p.unlocked === "number") return p;
  } catch {
    /* 처음 */
  }
  return { unlocked: 1, stars: {} };
}
function saveProgress(p: Progress) {
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
}

// ───────────── 상태 ─────────────

let game: Game | null = null;
let levelIndex = 0;
let view: View = { tile: 32, ox: 0, oy: 0 };
let cssW = 0;
let cssH = 0;
let holding = false;
let holdPointer: number | null = null;
let waitHeld = false;
let modalOpen = false;
let flowingShown: boolean | null = null;
/** 카메라 중심 (맵 좌표) */
let cam: V = { x: 0, y: 0 };
/** 누르고 있는 손가락의 화면 위치 — 화면이 움직여도 그 지점을 계속 향해요 */
let holdAt: { x: number; y: number } | null = null;
/** 화면 가장자리를 누르고 있으면 그쪽으로 쭉 가요 (가운데를 누르면 그 지점에 멈춰요) */
let holdEdge = false;
/** 앞서 보기: 실제로 움직인 방향을 천천히 따라가요 */
let lookOff: V = { x: 0, y: 0 };
let lastPos: V = { x: 0, y: 0 };

// ───────────── 조작 설정 (이 기기에만) ─────────────

/** x·y: 조이스틱 가운데, kx·ky: [처치] 버튼 가운데 (화면 비율) */
type Controls = { mode: "joystick" | "tap"; x: number; y: number; kx: number; ky: number; size: number; alpha: number; set: boolean };
const CONTROLS_KEY = "do-or-dont:controls:v1";
const DEFAULT_CONTROLS: Controls = { mode: "joystick", x: 0.24, y: 0.8, kx: 0.8, ky: 0.82, size: 58, alpha: 0.5, set: false };
function loadControls(): Controls {
  try {
    const c = JSON.parse(localStorage.getItem(CONTROLS_KEY) ?? "");
    if (c && (c.mode === "joystick" || c.mode === "tap")) return { ...DEFAULT_CONTROLS, ...c };
  } catch {
    /* 처음 */
  }
  return { ...DEFAULT_CONTROLS };
}
let controls = loadControls();
let setupOpen = false;
/** 조이스틱 방향 (길이 1) */
let joyDir: V | null = null;
let joyPointer: number | null = null;
const joyEl = $("joy");
const joyKnob = joyEl.querySelector<HTMLElement>(".joy-knob")!;
const killBtn = $<HTMLButtonElement>("btn-kill");
let killShown = false;
let aiming = false;
let mapOpen = false;
let itemsShown = "";

// ───────────── 첫 화면 ─────────────

function showTitle() {
  game = null;
  closeModal();
  playEl.classList.add("hidden");
  titleEl.classList.remove("hidden");
  const prog = loadProgress();
  const coverEl = $("cover-art");
  if (!coverEl.innerHTML) coverEl.innerHTML = TITLE_ART;
  const list = $("level-list");
  list.innerHTML = "";
  LEVELS.forEach((lv, i) => {
    if (i === 0 || LEVELS[i - 1].chapter !== lv.chapter) {
      const h = document.createElement("li");
      h.className = "chapter";
      h.innerHTML = `<div class="ch-art">${CHAPTER_ART[lv.chapter]}</div><span>${CHAPTER_NAMES[lv.chapter]}</span>`;
      list.appendChild(h);
    }
    const li = document.createElement("li");
    const locked = i + 1 > prog.unlocked;
    const s = prog.stars[lv.id] ?? 0;
    li.innerHTML = `<button ${locked ? "disabled" : ""}>
      <span class="n">${String(i + 1).padStart(2, "0")}</span>
      <span class="t"><b>${locked ? "잠긴 임무" : lv.title}</b><small>${locked ? "앞 임무를 마치면 열려요" : lv.subtitle}</small></span>
      <span class="stars">${[0, 1, 2].map((k) => `<span class="${k < s ? "on" : ""}">★</span>`).join("")}</span>
    </button>`;
    li.querySelector("button")!.addEventListener("click", () => startLevel(i));
    list.appendChild(li);
  });

  // 결말 목록
  const st = loadStory();
  const ids: EndingId[] = ["A", "B", "C"];
  const h = document.createElement("li");
  h.className = "chapter plain";
  h.innerHTML = `<span>결말 · ${st.endings.length}/3</span>`;
  list.appendChild(h);
  for (const id of ids) {
    const e = ENDINGS[id];
    const seen = st.endings.includes(id);
    const li = document.createElement("li");
    li.innerHTML = `<button ${seen ? "" : "disabled"} class="ending">
      <span class="n">${id}</span>
      <span class="t"><b>${seen ? e.title : "???"}</b><small>${seen ? "다시 보기" : st.endings.length ? e.hint : "이야기를 끝까지 가면 열려요"}</small></span>
    </button>`;
    if (seen) li.querySelector("button")!.addEventListener("click", () => showEnding(id, false));
    list.appendChild(li);
  }
}

const CHAPTER_NAMES: Record<number, string> = { 1: "1장 · 첫 일", 2: "2장 · 회색 우산", 3: "3장 · 장부의 주인" };

$("btn-howto").addEventListener("click", () => openTips(["move", "time", "vision", "wait", "kill", "map"], () => {}, "게임 방법"));

// ───────────── 임무 시작 ─────────────

function startLevel(i: number, quick = false) {
  levelIndex = i;
  const lv = LEVELS[i];
  game = new Game(lv, loadStory().choices);
  holding = false;
  waitHeld = false;
  flowingShown = null;
  waitBtn.classList.remove("on");
  titleEl.classList.add("hidden");
  playEl.classList.remove("hidden");
  $("lv-num").textContent = String(i + 1).padStart(2, "0");
  $("lv-title").textContent = lv.title;
  updateObjective();
  runBtn.classList.toggle("hidden", !lv.run);
  const hasStone = (lv.items?.stone ?? 0) > 0 || game.pickups.some((p) => p.kind === "stone");
  const hasClock = (lv.items?.clock ?? 0) > 0 || game.pickups.some((p) => p.kind === "clock");
  stoneBtn.classList.toggle("hidden", !hasStone);
  clockBtn.classList.toggle("hidden", !hasClock);
  itemsShown = "";
  setAiming(false);
  closeMap();
  setRun(false);
  cam = { ...game.player.pos };
  lookOff = { x: 0, y: 0 };
  lastPos = { ...game.player.pos };
  resize();

  const newTips = lv.tips.filter((k) => !seenTips().has(k));
  const showTips = () => {
    if (newTips.length) openTips(newTips, () => {}, "새로운 것");
    else closeModal();
  };
  const afterBrief = () => {
    if (i === 0 && !controls.set) openSetup(showTips);
    else showTips();
  };
  placeJoy();
  if (quick) afterBrief();
  else openBrief(i, afterBrief);
}

function updateObjective() {
  if (!game) return;
  const parts: string[] = [];
  if (game.targetTotal) parts.push(`대상 ${game.targetTotal - game.targetsLeft}/${game.targetTotal}`);
  if (game.docsTotal) parts.push(`${game.level.itemName ?? "목표 물건"} ${game.docsTotal - game.docsLeft}/${game.docsTotal}`);
  $("objective").textContent = parts.length
    ? game.exitOpen
      ? "출구가 열렸어요 · 출구로"
      : `${parts.join(" · ")} → 출구`
    : "들키지 않고 출구로";
}

function updateItems() {
  if (!game) return;
  const key = `${game.items.stone}|${game.items.clock}`;
  if (key === itemsShown) return;
  itemsShown = key;
  $("stone-count").textContent = `× ${game.items.stone}`;
  $("clock-count").textContent = `× ${game.items.clock}`;
  stoneBtn.disabled = game.items.stone <= 0;
  clockBtn.disabled = game.items.clock <= 0;
  if (game.items.stone <= 0) setAiming(false);
  // 주워서 처음 생긴 아이템이면 버튼을 보여 줘요
  if (game.items.stone > 0) stoneBtn.classList.remove("hidden");
  if (game.items.clock > 0) clockBtn.classList.remove("hidden");
}

function setAiming(on: boolean) {
  aiming = on;
  stoneBtn.setAttribute("aria-pressed", String(on));
}

stoneBtn.addEventListener("click", () => {
  if (!game || modalOpen || game.items.stone <= 0) return;
  setAiming(!aiming);
  if (aiming) {
    stopInput();
    toast("던질 곳을 누르세요 (점선 원 안)");
  }
});
clockBtn.addEventListener("click", () => {
  if (!game || modalOpen) return;
  if (game.placeClock()) {
    setAiming(false);
    toast("시계를 놓았어요. 5초 뒤에 울려요");
    tipOnce("clock");
  }
});

// ───────────── 전체 지도 ─────────────

function openMap() {
  if (!game || modalOpen) return;
  stopInput();
  setAiming(false);
  mapOpen = true;
  mapView.classList.remove("hidden");
  sizeMap();
}
function closeMap() {
  mapOpen = false;
  mapView.classList.add("hidden");
}
function sizeMap() {
  const r = mapStage.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  mapCanvas.width = Math.round(r.width * dpr);
  mapCanvas.height = Math.round(r.height * dpr);
  mapCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
$("btn-map").addEventListener("click", openMap);
$("btn-map-close").addEventListener("click", closeMap);
mapCanvas.addEventListener("click", closeMap);
new ResizeObserver(() => mapOpen && sizeMap()).observe(mapStage);

function setRun(on: boolean) {
  if (game) game.player.running = on;
  runBtn.setAttribute("aria-pressed", String(on));
  $("run-state").textContent = on ? "켜짐 · 소리 남" : "꺼짐";
}
runBtn.addEventListener("click", () => {
  if (!game) return;
  setRun(!game.player.running);
  if (game.player.running) toast("달리는 동안 발소리 고리가 퍼져요");
});

$("btn-menu").addEventListener("click", showTitle);
$("btn-restart").addEventListener("click", () => startLevel(levelIndex, true));
$("btn-help").addEventListener("click", () => {
  if (!game) return;
  const seen = seenTips();
  const order: TipKey[] = ["move", "time", "vision", "wait", "map", "suspect", "alert", "kill", "run", "stone", "clock", "target", "choice", "item", "body", "camera", "dog", "heavy"];
  const keys = order.filter((k) => seen.has(k) || game!.level.tips.includes(k));
  stopInput();
  openTips(keys, () => {}, "도움말", { label: "조작 설정", run: () => openSetup(() => {}) });
});

// ───────────── 아래 창 ─────────────

function openModal(html: string) {
  sheet.innerHTML = html;
  modal.classList.remove("hidden");
  modalOpen = true;
  stopInput();
}
function closeModal() {
  modal.classList.add("hidden");
  modalOpen = false;
}

function chatHtml(lines: StoryLine[], animate: boolean): string {
  let html = `<div class="chat">`;
  let prev = "";
  lines.forEach((m, k) => {
    const delay = animate ? `style="animation-delay:${k * 0.35}s"` : `style="animation:none"`;
    if (m.who !== "나" && prev !== m.who) html += `<div class="who" ${delay}>${m.who}</div>`;
    html += `<div class="msg ${m.who === "나" ? "me" : "them"}" ${delay}>${m.text}</div>`;
    prev = m.who;
  });
  return html + "</div>";
}

function openBrief(i: number, done: () => void) {
  const lv = LEVELS[i];
  const st = loadStory();
  const react = reactionLine(st, lv, LEVELS[i - 1]);
  const lines = [...(react ? [react] : []), ...visibleLines(lv.story, st)];
  const seen = st.seenBriefs.includes(lv.id);
  if (!seen) {
    st.seenBriefs.push(lv.id);
    saveStory(st);
  }
  const html = `${SCENE_ART[lv.id] ? `<div class="art">${SCENE_ART[lv.id]}</div>` : ""}<span class="pill">${CHAPTER_NAMES[lv.chapter].split(" · ")[0]} · 임무 ${String(i + 1).padStart(2, "0")}${seen ? " · 다시 보는 대화" : ""}</span><h2>${lv.title}</h2>${chatHtml(lines, !seen)}<div class="btns"><button class="btn primary" id="go">임무 시작</button></div>`;
  openModal(html);
  $("go").addEventListener("click", done);
}

/** [처치할래 / 말래] */
function openChoice(g: Guard) {
  if (!game) return;
  const name = g.name ?? "대상";
  const lines: StoryLine[] = [];
  if (g.plea) lines.push({ who: (["은방울", "먹구름", "수금원"].includes(name) ? name : "부엉") as StoryLine["who"], text: g.plea });
  openModal(`
    <span class="pill" style="background:#2a1830;color:var(--violet)">할래, 말래</span>
    <h2>${name}</h2>
    ${lines.length ? chatHtml(lines, true) : ""}
    <div class="btns">
      <button class="btn kill" id="c-kill">처치할래</button>
      <button class="btn" id="c-spare">말래</button>
    </div>
    <p class="choice-note">고른 것은 이야기의 끝을 바꿔요. 이 임무를 다시 하면 다시 고를 수 있어요.</p>`);
  const pick = (v: "kill" | "spare") => {
    closeModal();
    game?.resolveChoice(g, v);
    updateObjective();
    if (v === "spare") toast(`${name}은 그대로 두고 가요`);
  };
  $("c-kill").addEventListener("click", () => pick("kill"));
  $("c-spare").addEventListener("click", () => pick("spare"));
}

function showEnding(id: EndingId, fresh: boolean) {
  const st = loadStory();
  const e = ENDINGS[id];
  const style = playstyle(st, LEVELS);
  openModal(`
    <div class="art">${ENDING_ART[id]}</div>
    <span class="pill">결말 ${id}${fresh ? "" : " · 다시 보기"}</span>
    <h2>${e.title}</h2>
    <ul class="scene">${e.scene.map((l) => `<li>${l}</li>`).join("")}</ul>
    ${chatHtml(e.lines, true)}
    <p class="epilogue">${PLAYSTYLE_LINE[style]}</p>
    ${fresh ? `<p class="choice-note">결말 ${st.endings.length}/3 · 다른 선택을 하면 다른 결말이 열려요. 목록에서 선택 임무부터 다시 할 수 있어요.</p>` : ""}
    <div class="btns"><button class="btn primary" id="e-done">${fresh ? "처음 화면으로" : "닫기"}</button></div>`);
  $("e-done").addEventListener("click", () => (fresh ? showTitle() : (closeModal(), showTitle())));
}

function openTips(keys: TipKey[], done: () => void, pill = "새로운 것", extra?: { label: string; run: () => void }) {
  if (!keys.length) return done();
  let page = 0;
  const draw = () => {
    const tip = TIPS[keys[page]];
    const last = page === keys.length - 1;
    openModal(`
      <span class="pill">${pill}${keys.length > 1 ? ` ${page + 1}/${keys.length}` : ""}</span>
      <h2>${tip.title}</h2>
      ${tip.svg}
      <ul>${tip.lines.map((l) => `<li>${l}</li>`).join("")}</ul>
      ${keys.length > 1 ? `<div class="dots">${keys.map((_, k) => `<i class="${k === page ? "on" : ""}"></i>`).join("")}</div>` : ""}
      <div class="btns">
        ${extra ? `<button class="btn" id="tip-extra">${extra.label}</button>` : ""}
        ${page > 0 ? `<button class="btn" id="tip-prev">이전</button>` : ""}
        <button class="btn primary" id="tip-next">${last ? "알겠어요" : "다음"}</button>
      </div>`);
    $("tip-extra")?.addEventListener("click", () => {
      closeModal();
      extra?.run();
    });
    $("tip-prev")?.addEventListener("click", () => {
      page--;
      draw();
    });
    $("tip-next").addEventListener("click", () => {
      if (last) {
        markSeen(keys);
        closeModal();
        done();
      } else {
        page++;
        draw();
      }
    });
  };
  draw();
}

/** 처음 보는 요소면 멈추고 도움말을 보여 줘요 */
function tipOnce(key: TipKey): boolean {
  if (seenTips().has(key)) return false;
  openTips([key], () => {});
  return true;
}

function showResult() {
  if (!game) return;
  const lv = LEVELS[levelIndex];
  const s = game.stats;
  const checks = [
    { label: "임무 완료", ok: true, note: `${game.time.toFixed(1)}초` },
    { label: "한 번도 들키지 않기", ok: s.alerts === 0, note: s.alerts ? `${s.alerts}번 들킴` : "유령" },
    { label: "쓰러진 경비가 발견되지 않기", ok: s.bodiesFound === 0, note: s.kills ? `처치 ${s.kills}` : "처치 없음" },
  ];
  const stars = checks.filter((c) => c.ok).length;
  const prog = loadProgress();
  prog.stars[lv.id] = Math.max(prog.stars[lv.id] ?? 0, stars);
  prog.unlocked = Math.max(prog.unlocked, Math.min(LEVELS.length, levelIndex + 2));
  saveProgress(prog);
  const hasNext = levelIndex + 1 < LEVELS.length;
  // 이야기 기록: 선택 · 처치 수 · 지난 임무 결과
  const st = loadStory();
  Object.assign(st.choices, game.choices);
  st.guardKills[lv.id] = s.guardKills;
  st.last = { levelId: lv.id, kills: s.guardKills, alerts: s.alerts };
  let ending: EndingId | null = null;
  if (!hasNext) {
    ending = endingFor(st.choices);
    if (!st.endings.includes(ending)) st.endings.push(ending);
  }
  saveStory(st);
  const after = visibleLines(lv.after, st);
  openModal(`
    <span class="pill">임무 ${String(levelIndex + 1).padStart(2, "0")} 완료</span>
    <h2>${lv.title}</h2>
    <div class="result-stars">${[0, 1, 2].map((k) => `<span class="${k < stars ? "on" : ""}">★</span>`).join("")}</div>
    <ul class="checks">${checks.map((c) => `<li class="${c.ok ? "ok" : ""}"><span>${c.ok ? "✓" : "·"} ${c.label}</span><span>${c.note}</span></li>`).join("")}</ul>
    ${after.length ? chatHtml(after, true) : ""}
    <div class="btns">
      <button class="btn" id="r-again">다시 하기</button>
      <button class="btn primary" id="r-next">${hasNext ? "다음 임무" : "결말 보기"}</button>
    </div>`);
  $("r-again").addEventListener("click", () => startLevel(levelIndex, true));
  $("r-next").addEventListener("click", () => (hasNext ? startLevel(levelIndex + 1) : ending && showEnding(ending, true)));
}

function showFail() {
  if (!game) return;
  openModal(`
    <span class="pill" style="background:#3a1a1a;color:var(--red)">임무 실패</span>
    <h2 class="fail-title">들켰어요</h2>
    <ul>
      <li>${game.lostReason}.</li>
      <li>멈춘 동안 경비가 어디로 도는지 지켜보고, [기다리기]로 때를 기다려 보세요.</li>
      <li>돌멩이·시계로 경비를 다른 곳으로 보낼 수 있어요.</li>
      <li>'!'가 뜨면 곧장 벽 뒤로 숨으면 살 수 있어요.</li>
    </ul>
    <div class="btns">
      <button class="btn" id="f-menu">목록</button>
      <button class="btn primary" id="f-again">바로 다시</button>
    </div>`);
  $("f-menu").addEventListener("click", showTitle);
  $("f-again").addEventListener("click", () => startLevel(levelIndex, true));
}

// ───────────── 알림 ─────────────

let toastTimer = 0;
function toast(msg: string) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove("show"), 2200);
}

// ───────────── 입력 ─────────────

function stopInput() {
  holding = false;
  holdPointer = null;
  holdAt = null;
  holdEdge = false;
  waitHeld = false;
  joyEnd();
  waitBtn.classList.remove("on");
  game?.clearDest();
}

function nearEdge(e: { clientX: number; clientY: number }): boolean {
  const r = canvas.getBoundingClientRect();
  const mx = r.width * 0.16;
  const my = r.height * 0.12;
  return e.clientX - r.left < mx || r.right - e.clientX < mx || e.clientY - r.top < my || r.bottom - e.clientY < my;
}

function toWorld(e: { clientX: number; clientY: number }) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left - view.ox) / view.tile,
    y: (e.clientY - rect.top - view.oy) / view.tile,
  };
}

canvas.addEventListener("pointerdown", (e) => {
  if (!game || modalOpen || mapOpen || setupOpen || game.status !== "play") return;
  const p = toWorld(e);
  if (aiming) {
    if (game.throwStone(p)) {
      setAiming(false);
      toast("돌멩이가 떨어진 곳에서 소리가 나요");
    } else toast("닿지 않는 곳이에요 (점선 원 밖이거나 벽 너머)");
    return;
  }
  if (game.tryKillAt(p)) return;
  if (controls.mode === "joystick") return;
  holding = true;
  holdPointer = e.pointerId;
  holdAt = { x: e.clientX, y: e.clientY };
  holdEdge = nearEdge(e);
  canvas.setPointerCapture(e.pointerId);
  game.setDestPoint(p);
});
canvas.addEventListener("pointermove", (e) => {
  if (!game || !holding || e.pointerId !== holdPointer) return;
  holdAt = { x: e.clientX, y: e.clientY };
  holdEdge = nearEdge(e);
  game.setDestPoint(toWorld(e));
});
const release = (e: PointerEvent) => {
  if (e.pointerId !== holdPointer) return;
  holding = false;
  holdPointer = null;
  holdAt = null;
  holdEdge = false;
  game?.clearDest();
};
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", release);

waitBtn.addEventListener("pointerdown", (e) => {
  if (!game || modalOpen || mapOpen || setupOpen) return;
  waitHeld = true;
  waitBtn.classList.add("on");
  waitBtn.setPointerCapture(e.pointerId);
});
const waitUp = () => {
  waitHeld = false;
  waitBtn.classList.remove("on");
};
waitBtn.addEventListener("pointerup", waitUp);
waitBtn.addEventListener("pointercancel", waitUp);
waitBtn.addEventListener("contextmenu", (e) => e.preventDefault());

// PC: 스페이스 = 기다리기, R = 다시
window.addEventListener("keydown", (e) => {
  if (!game || modalOpen || setupOpen) return;
  if (e.key === "m" || e.key === "M") return mapOpen ? closeMap() : openMap();
  if (mapOpen) return;
  if (e.code === "Space") {
    e.preventDefault();
    waitHeld = true;
    waitBtn.classList.add("on");
  } else if (e.key === "r" || e.key === "R") startLevel(levelIndex, true);
  else if (e.code === "KeyE") killNow();
});
window.addEventListener("keyup", (e) => {
  if (e.code === "Space") waitUp();
});

// PC: 방향키·WASD = 조이스틱
const keysDown = new Set<string>();
const KEY_DIRS: Record<string, [number, number]> = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};
function keyJoy() {
  if (joyPointer !== null) return;
  let x = 0;
  let y = 0;
  for (const k of keysDown) {
    x += KEY_DIRS[k][0];
    y += KEY_DIRS[k][1];
  }
  const d = Math.hypot(x, y);
  joyDir = d ? { x: x / d, y: y / d } : null;
}
window.addEventListener("keydown", (e) => {
  if (!KEY_DIRS[e.code] || !game || modalOpen || setupOpen || mapOpen) return;
  e.preventDefault();
  keysDown.add(e.code);
  keyJoy();
});
window.addEventListener("keyup", (e) => {
  if (!KEY_DIRS[e.code]) return;
  keysDown.delete(e.code);
  keyJoy();
});
window.addEventListener("blur", () => {
  keysDown.clear();
  keyJoy();
});
window.addEventListener("blur", stopInput);

// ───────────── 화면 크기 ─────────────

// ───────────── 조이스틱 ─────────────

function placeJoy() {
  const ks = Math.round(controls.size * 0.8);
  const kx = Math.min(cssW - ks - 6, Math.max(ks + 6, controls.kx * cssW));
  const ky = Math.min(cssH - ks - 6, Math.max(ks + 6, controls.ky * cssH));
  killBtn.style.width = killBtn.style.height = `${ks * 2}px`;
  killBtn.style.left = `${kx - ks}px`;
  killBtn.style.top = `${ky - ks}px`;
  killBtn.style.setProperty("--joy-a", String(controls.alpha));
  const show = controls.mode === "joystick" || setupOpen;
  joyEl.classList.toggle("hidden", controls.mode !== "joystick");
  if (!show) return;
  const s = controls.size;
  const x = Math.min(cssW - s - 6, Math.max(s + 6, controls.x * cssW));
  const y = Math.min(cssH - s - 6, Math.max(s + 6, controls.y * cssH));
  joyEl.style.width = joyEl.style.height = `${s * 2}px`;
  joyEl.style.left = `${x - s}px`;
  joyEl.style.top = `${y - s}px`;
  joyEl.style.setProperty("--joy-a", String(controls.alpha));
}

function joyCenter() {
  const r = joyEl.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function joyMove(e: PointerEvent) {
  const c = joyCenter();
  const reach = controls.size * 0.62;
  let dx = e.clientX - c.x;
  let dy = e.clientY - c.y;
  const d = Math.hypot(dx, dy);
  if (d > reach) {
    dx = (dx / d) * reach;
    dy = (dy / d) * reach;
  }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  joyDir = d > reach * 0.22 ? { x: dx / Math.hypot(dx, dy), y: dy / Math.hypot(dx, dy) } : null;
}

function joyEnd() {
  joyPointer = null;
  joyDir = null;
  joyKnob.style.transform = "";
  joyEl.classList.remove("active");
  if (game) game.player.moveDir = null;
}

let dragFrom: { px: number; py: number; x: number; y: number } | null = null;
joyEl.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  joyEl.setPointerCapture(e.pointerId);
  if (setupOpen) {
    dragFrom = { px: e.clientX, py: e.clientY, x: controls.x, y: controls.y };
    return;
  }
  if (!game || modalOpen || mapOpen || game.status !== "play") return;
  joyPointer = e.pointerId;
  joyEl.classList.add("active");
  joyMove(e);
});
joyEl.addEventListener("pointermove", (e) => {
  if (setupOpen && dragFrom) {
    controls.x = Math.min(0.95, Math.max(0.05, dragFrom.x + (e.clientX - dragFrom.px) / cssW));
    controls.y = Math.min(0.95, Math.max(0.05, dragFrom.y + (e.clientY - dragFrom.py) / cssH));
    placeJoy();
    return;
  }
  if (e.pointerId === joyPointer) joyMove(e);
});
const joyUp = (e: PointerEvent) => {
  if (setupOpen) {
    dragFrom = null;
    // 화면 안으로 들어온 실제 자리로 저장
    const c = joyEl.getBoundingClientRect();
    const st = stage.getBoundingClientRect();
    controls.x = (c.left + c.width / 2 - st.left) / cssW;
    controls.y = (c.top + c.height / 2 - st.top) / cssH;
    return;
  }
  if (e.pointerId === joyPointer) joyEnd();
};
joyEl.addEventListener("pointerup", joyUp);
joyEl.addEventListener("pointercancel", joyUp);
joyEl.addEventListener("contextmenu", (e) => e.preventDefault());

let killDrag: { px: number; py: number; x: number; y: number } | null = null;
killBtn.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  if (setupOpen) {
    killBtn.setPointerCapture(e.pointerId);
    killDrag = { px: e.clientX, py: e.clientY, x: controls.kx, y: controls.ky };
    return;
  }
  killNow();
});
function killNow() {
  if (!game || modalOpen || mapOpen || setupOpen || game.status !== "play") return;
  // 가장 가까운 처치할 수 있는 경비
  const p = game.player.pos;
  const g = game.guards
    .filter((x) => game!.killable(x))
    .sort((a, b) => Math.hypot(a.pos.x - p.x, a.pos.y - p.y) - Math.hypot(b.pos.x - p.x, b.pos.y - p.y))[0];
  if (!g) return;
  if (g.choice) openChoice(g);
  else game.tryKillAt(g.pos);
}
killBtn.addEventListener("pointermove", (e) => {
  if (!setupOpen || !killDrag) return;
  controls.kx = Math.min(0.95, Math.max(0.05, killDrag.x + (e.clientX - killDrag.px) / cssW));
  controls.ky = Math.min(0.95, Math.max(0.05, killDrag.y + (e.clientY - killDrag.py) / cssH));
  placeJoy();
});
const killUp = () => {
  if (!setupOpen || !killDrag) return;
  killDrag = null;
  const c = killBtn.getBoundingClientRect();
  const st = stage.getBoundingClientRect();
  controls.kx = (c.left + c.width / 2 - st.left) / cssW;
  controls.ky = (c.top + c.height / 2 - st.top) / cssH;
};
killBtn.addEventListener("pointerup", killUp);
killBtn.addEventListener("pointercancel", killUp);
killBtn.addEventListener("contextmenu", (e) => e.preventDefault());

// ───────────── 조작 설정 창 ─────────────

const setupEl = $("joy-setup");
const sizeIn = $<HTMLInputElement>("joy-size");
const alphaIn = $<HTMLInputElement>("joy-alpha");
let setupDone: () => void = () => {};

function drawSetup() {
  setupEl.querySelectorAll<HTMLButtonElement>("#joy-mode button").forEach((b) => b.classList.toggle("on", b.dataset.mode === controls.mode));
  $("joy-sliders").classList.toggle("hidden", controls.mode !== "joystick");
  $("joy-hint").textContent =
    controls.mode === "joystick"
      ? "조이스틱과 [처치] 버튼을 끌어서 손에 편한 자리로 옮겨요. [처치]는 경비 옆·뒤에 붙어 주황 고리가 뜰 때만 켜져요."
      : "가고 싶은 곳을 누르고 있으면 그쪽으로 걸어가요. [처치] 버튼은 끌어서 옮길 수 있어요.";
  sizeIn.value = String(controls.size);
  alphaIn.value = String(Math.round(controls.alpha * 100));
  joyEl.classList.toggle("editing", controls.mode === "joystick");
  killBtn.classList.add("editing");
  placeJoy();
}

function openSetup(done: () => void) {
  stopInput();
  closeModal();
  setupOpen = true;
  setupDone = done;
  setupEl.classList.remove("hidden");
  drawSetup();
}

setupEl.querySelectorAll<HTMLButtonElement>("#joy-mode button").forEach((b) =>
  b.addEventListener("click", () => {
    controls.mode = b.dataset.mode as Controls["mode"];
    drawSetup();
  }),
);
sizeIn.addEventListener("input", () => {
  controls.size = Number(sizeIn.value);
  placeJoy();
});
alphaIn.addEventListener("input", () => {
  controls.alpha = Number(alphaIn.value) / 100;
  placeJoy();
});
$("joy-reset").addEventListener("click", () => {
  controls = { ...DEFAULT_CONTROLS, mode: controls.mode };
  drawSetup();
});
$("joy-done").addEventListener("click", () => {
  controls.set = true;
  localStorage.setItem(CONTROLS_KEY, JSON.stringify(controls));
  setupOpen = false;
  setupEl.classList.add("hidden");
  joyEl.classList.remove("editing");
  killBtn.classList.remove("editing");
  placeJoy();
  setupDone();
});

function resize() {
  const r = stage.getBoundingClientRect();
  cssW = r.width;
  cssH = r.height;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (game) view = cameraView(game, cam, cssW, cssH, tileSizeFor(cssW));
  placeJoy();
}
new ResizeObserver(resize).observe(stage);

// ───────────── 반복 ─────────────

let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (game && !playEl.classList.contains("hidden")) {
    let flowing = false;
    // 가장자리를 누르고 있을 때만, 화면이 움직여도 손가락 쪽으로 쭉 가요
    if (holding && holdAt && holdEdge && !modalOpen && !mapOpen && !setupOpen) {
      game.setDestPoint(toWorld({ clientX: holdAt.x, clientY: holdAt.y }));
    }
    const busy = modalOpen || mapOpen || setupOpen;
    game.player.moveDir = !busy && joyDir ? joyDir : null;
    if (!busy && game.status === "play") {
      flowing = waitHeld || (holding && game.player.path.length > 0) || (!!game.player.moveDir && game.canWalk(game.player.moveDir));
      if (flowing) {
        let left = dt;
        while (left > 1e-6 && game.status === "play") {
          const s = Math.min(left, 1 / 60);
          game.step(s);
          left -= s;
        }
      }
      handleEvents();
      const cand = !modalOpen && game.status === "play" ? game.choiceCandidate() : null;
      if (cand) openChoice(cand);
      if (!modalOpen && game.status === "play" && game.anyKillable()) tipOnce("kill");
    }
    const canKill = !busy && game.status === "play" && game.anyKillable();
    if (canKill !== killShown) {
      killShown = canKill;
      killBtn.classList.toggle("on", canKill);
    }
    if (flowing !== flowingShown) {
      flowingShown = flowing;
      clockEl.className = `clock ${flowing ? "flow" : "stop"}`;
      clockEl.textContent = flowing ? "▶ 시간 흐름" : "❚❚ 시간 멈춤";
    }
    // 카메라: 시간이 흐를 때만 움직여요 (손을 떼면 화면도 그 자리에 멈춰요).
    // 앞서 보기는 실제로 움직인 방향을 천천히 따라가서 모퉁이에서 휙 돌지 않아요.
    const pl = game.player;
    if (flowing) {
      const mx = pl.pos.x - lastPos.x;
      const my = pl.pos.y - lastPos.y;
      const md = Math.hypot(mx, my);
      if (md > 1e-4) {
        const ka = 1 - Math.exp(-md * 0.9);
        lookOff = { x: lookOff.x + ((mx / md) * 1.1 - lookOff.x) * ka, y: lookOff.y + ((my / md) * 1.1 - lookOff.y) * ka };
      }
      const tx = pl.pos.x + lookOff.x;
      const ty = pl.pos.y + lookOff.y;
      const k = 1 - Math.exp(-dt * 4);
      cam = { x: cam.x + (tx - cam.x) * k, y: cam.y + (ty - cam.y) * k };
    }
    lastPos = { ...pl.pos };
    view = cameraView(game, cam, cssW, cssH, tileSizeFor(cssW));
    updateItems();
    render(ctx, game, view, { flowing, now, w: cssW, h: cssH, aiming });
    if (mapOpen) {
      const r = mapStage.getBoundingClientRect();
      renderMap(mapCtx, game, r.width, r.height, now);
    }
  }
  requestAnimationFrame(frame);
}

function handleEvents() {
  if (!game) return;
  const evs = new Set(game.events);
  game.events = [];
  if (evs.has("lost")) return showFail();
  if (evs.has("won")) return showResult();
  if (evs.has("targetDown") || evs.has("kill")) updateObjective();
  if (evs.has("targetDown")) toast(game.targetsLeft ? `대상 처치. ${game.targetsLeft}명 남았어요` : "대상을 모두 처치했어요. 출구가 열렸어요");
  if (evs.has("pickupDoc")) {
    updateObjective();
    toast(game.exitOpen ? "다 챙겼어요. 출구가 열렸어요" : `${game.level.itemName ?? "목표 물건"} 확보`);
  }
  if (evs.has("cameraAlarm")) {
    if (!tipOnce("camera")) toast("카메라에 찍혔어요! 경비가 몰려와요");
  }
  if (evs.has("pickupStone")) toast("돌멩이를 주웠어요");
  if (evs.has("pickupClock")) toast("알람 시계를 주웠어요");
  if (evs.has("pickupStone") && tipOnce("stone")) return;
  if (evs.has("pickupClock") && tipOnce("clock")) return;
  if (evs.has("exitLocked")) toast("대상을 먼저 처치해야 출구가 열려요");
  if (evs.has("bodyFound")) {
    if (!tipOnce("body")) toast("쓰러진 경비가 발견됐어요. 모두 경계해요");
  }
  if (evs.has("alert")) {
    if (!tipOnce("alert")) toast("들켰어요! 벽 뒤로 숨으세요");
  } else if (evs.has("suspect")) tipOnce("suspect");
}

showTitle();
// 시험용: 주소 끝에 ?lv=2 를 붙이면 그 임무로 바로 들어가요
{
  const lv = Number(new URLSearchParams(location.search).get("lv"));
  if (lv >= 1 && lv <= LEVELS.length) {
    startLevel(lv - 1, true);
    if (new URLSearchParams(location.search).has("map")) openMap();
    // 시험용: 도움말 없이 바로 화면만
    if (new URLSearchParams(location.search).has("shot")) closeModal();
    if (new URLSearchParams(location.search).has("brief")) openBrief(lv - 1, closeModal);
    if (new URLSearchParams(location.search).has("setup")) openSetup(() => {});
  }
}
requestAnimationFrame(frame);
