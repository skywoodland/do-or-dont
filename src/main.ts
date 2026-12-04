import "./style.css";
import { Game } from "./game";
import { LEVELS } from "./levels";
import { fitView, render, View } from "./render";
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

// ───────────── 첫 화면 ─────────────

function showTitle() {
  game = null;
  closeModal();
  playEl.classList.add("hidden");
  titleEl.classList.remove("hidden");
  const prog = loadProgress();
  const list = $("level-list");
  list.innerHTML = "";
  LEVELS.forEach((lv, i) => {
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
}

$("btn-howto").addEventListener("click", () => openTips(["move", "time", "vision", "wait", "kill"], () => {}, "게임 방법"));

// ───────────── 임무 시작 ─────────────

function startLevel(i: number, quick = false) {
  levelIndex = i;
  const lv = LEVELS[i];
  game = new Game(lv);
  holding = false;
  waitHeld = false;
  flowingShown = null;
  waitBtn.classList.remove("on");
  titleEl.classList.add("hidden");
  playEl.classList.remove("hidden");
  $("lv-num").textContent = String(i + 1).padStart(2, "0");
  $("lv-title").textContent = lv.title;
  $("objective").textContent = lv.objective === "target" ? "대상을 처치하고 출구로" : "들키지 않고 출구로";
  runBtn.classList.toggle("hidden", !lv.run);
  setRun(false);
  resize();

  const newTips = lv.tips.filter((k) => !seenTips().has(k));
  const afterBrief = () => {
    if (newTips.length) openTips(newTips, () => {}, "새로운 것");
    else closeModal();
  };
  if (quick) afterBrief();
  else openBrief(i, afterBrief);
}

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
  const order: TipKey[] = ["move", "time", "vision", "wait", "suspect", "alert", "kill", "run", "target", "body"];
  const keys = order.filter((k) => seen.has(k) || game!.level.tips.includes(k));
  stopInput();
  openTips(keys, () => {}, "도움말");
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

function openBrief(i: number, done: () => void) {
  const lv = LEVELS[i];
  let html = `<span class="pill">임무 ${String(i + 1).padStart(2, "0")}</span><h2>${lv.title}</h2><div class="chat">`;
  let prev = "";
  lv.story.forEach((m, k) => {
    const delay = `style="animation-delay:${k * 0.35}s"`;
    if (m.who !== "나" && prev !== m.who) html += `<div class="who" ${delay}>${m.who}</div>`;
    html += `<div class="msg ${m.who === "나" ? "me" : "them"}" ${delay}>${m.text}</div>`;
    prev = m.who;
  });
  html += `</div><div class="btns"><button class="btn primary" id="go">임무 시작</button></div>`;
  openModal(html);
  $("go").addEventListener("click", done);
}

function openTips(keys: TipKey[], done: () => void, pill = "새로운 것") {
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
        ${page > 0 ? `<button class="btn" id="tip-prev">이전</button>` : ""}
        <button class="btn primary" id="tip-next">${last ? "알겠어요" : "다음"}</button>
      </div>`);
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
  openModal(`
    <span class="pill">임무 ${String(levelIndex + 1).padStart(2, "0")} 완료</span>
    <h2>${lv.title}</h2>
    <div class="result-stars">${[0, 1, 2].map((k) => `<span class="${k < stars ? "on" : ""}">★</span>`).join("")}</div>
    <ul class="checks">${checks.map((c) => `<li class="${c.ok ? "ok" : ""}"><span>${c.ok ? "✓" : "·"} ${c.label}</span><span>${c.note}</span></li>`).join("")}</ul>
    <div class="btns">
      <button class="btn" id="r-again">다시 하기</button>
      <button class="btn primary" id="r-next">${hasNext ? "다음 임무" : "목록으로"}</button>
    </div>
    ${hasNext ? "" : `<p style="color:var(--sub);font-size:14px;text-align:center;margin-top:14px">시험판 임무는 여기까지예요.</p>`}`);
  $("r-again").addEventListener("click", () => startLevel(levelIndex, true));
  $("r-next").addEventListener("click", () => (hasNext ? startLevel(levelIndex + 1) : showTitle()));
}

function showFail() {
  if (!game) return;
  openModal(`
    <span class="pill" style="background:#3a1a1a;color:var(--red)">임무 실패</span>
    <h2 class="fail-title">들켰어요</h2>
    <ul>
      <li>${game.lostReason}.</li>
      <li>멈춘 동안 점선(경비가 다니는 길)을 보고, [기다리기]로 때를 기다려 보세요.</li>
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
  waitHeld = false;
  waitBtn.classList.remove("on");
  game?.clearDest();
}

function toWorld(e: PointerEvent) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left - view.ox) / view.tile,
    y: (e.clientY - rect.top - view.oy) / view.tile,
  };
}

canvas.addEventListener("pointerdown", (e) => {
  if (!game || modalOpen || game.status !== "play") return;
  const p = toWorld(e);
  if (game.tryKillAt(p)) return;
  holding = true;
  holdPointer = e.pointerId;
  canvas.setPointerCapture(e.pointerId);
  game.setDest({ c: Math.floor(p.x), r: Math.floor(p.y) });
});
canvas.addEventListener("pointermove", (e) => {
  if (!game || !holding || e.pointerId !== holdPointer) return;
  const p = toWorld(e);
  game.setDest({ c: Math.floor(p.x), r: Math.floor(p.y) });
});
const release = (e: PointerEvent) => {
  if (e.pointerId !== holdPointer) return;
  holding = false;
  holdPointer = null;
  game?.clearDest();
};
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", release);

waitBtn.addEventListener("pointerdown", (e) => {
  if (!game || modalOpen) return;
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
  if (!game || modalOpen) return;
  if (e.code === "Space") {
    e.preventDefault();
    waitHeld = true;
    waitBtn.classList.add("on");
  } else if (e.key === "r" || e.key === "R") startLevel(levelIndex, true);
});
window.addEventListener("keyup", (e) => {
  if (e.code === "Space") waitUp();
});
window.addEventListener("blur", stopInput);

// ───────────── 화면 크기 ─────────────

function resize() {
  const r = stage.getBoundingClientRect();
  cssW = r.width;
  cssH = r.height;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (game) view = fitView(game, cssW, cssH);
}
new ResizeObserver(resize).observe(stage);

// ───────────── 반복 ─────────────

let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (game && !playEl.classList.contains("hidden")) {
    let flowing = false;
    if (!modalOpen && game.status === "play") {
      flowing = waitHeld || (holding && game.player.path.length > 0);
      if (flowing) {
        let left = dt;
        while (left > 1e-6 && game.status === "play") {
          const s = Math.min(left, 1 / 60);
          game.step(s);
          left -= s;
        }
      }
      handleEvents();
      if (!modalOpen && game.status === "play" && game.anyKillable()) tipOnce("kill");
    }
    if (flowing !== flowingShown) {
      flowingShown = flowing;
      clockEl.className = `clock ${flowing ? "flow" : "stop"}`;
      clockEl.textContent = flowing ? "▶ 시간 흐름" : "❚❚ 시간 멈춤";
    }
    render(ctx, game, view, { flowing, now, w: cssW, h: cssH });
  }
  requestAnimationFrame(frame);
}

function handleEvents() {
  if (!game) return;
  const evs = new Set(game.events);
  game.events = [];
  if (evs.has("lost")) return showFail();
  if (evs.has("won")) return showResult();
  if (evs.has("targetDown")) toast("대상 처치. 이제 출구가 열렸어요");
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
  if (lv >= 1 && lv <= LEVELS.length) startLevel(lv - 1, true);
}
requestAnimationFrame(frame);
