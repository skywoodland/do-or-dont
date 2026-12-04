// 임무 대화 장면 그림 12장 (SVG 360x200, 키는 임무 id) — 기준은 docs/art.md
type P = [number, number];

const svg = (defs: string, body: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 200" preserveAspectRatio="xMidYMid slice" width="100%" height="100%"><defs>${defs}</defs>${body}</svg>`;

const r1 = (n: number): string => String(Math.round(n * 10) / 10);
const pts = (p: P[]): string => p.map(([x, y]) => `${r1(x)},${r1(y)}`).join(" ");
const poly = (p: P[], fill: string, extra = ""): string => `<polygon points="${pts(p)}" fill="${fill}"${extra}/>`;

function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** 빗줄기: 오른쪽 위 → 왼쪽 아래 약 15° */
function rain(seed: number, n: number, op: number, x = 0, y = 0, w = 360, h = 200, len = 12): string {
  const r = rng(seed);
  let d = "";
  for (let i = 0; i < n; i++) {
    const l = len * (0.7 + r() * 0.6);
    d += `M${Math.round(x + r() * w)} ${Math.round(y + r() * (h - l))}l${r1(-l * 0.27)} ${Math.round(l)}`;
  }
  return `<path d="${d}" stroke="#8B95A8" stroke-width=".6" opacity="${op}"/>`;
}

/** 불빛 번짐 */
const glowDef = (id: string, a = 0.35): string =>
  `<radialGradient id="${id}"><stop offset="0" stop-color="#FFB547" stop-opacity="${a}"/><stop offset="1" stop-color="#FFB547" stop-opacity="0"/></radialGradient>`;
const skyDef = (id: string, top: string, bottom: string): string =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`;
const glow = (id: string, cx: number, cy: number, rx: number, ry = rx): string =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#${id})"/>`;

/** 젖은 바닥에 세로로 길게 비친 불빛 */
const streak = (x: number, y: number, w: number, h: number, op = 0.18, c = "#FFB547"): string =>
  `<rect x="${r1(x + w * 0.2)}" y="${y}" width="${r1(w * 0.6)}" height="${h}" fill="${c}" opacity="${r1(op * 0.45)}"/><rect x="${r1(x + w * 0.42)}" y="${y}" width="${r1(w * 0.16)}" height="${r1(h * 0.8)}" fill="${c}" opacity="${r1(op * 0.9)}"/>`;

/** 나: 작은 몸, 민트 두건, 어두운 옷, 젖은 운동화. (x,y)는 발 */
const me = (x: number, y: number, s = 1): string =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-3.5 0L-3 -9Q0 -11 3 -9L3.5 0Z" fill="#1F2738"/><circle cy="-12.5" r="3" fill="#5EE6B5"/><path d="M-2 -11.5l-3 2.5 1 .8 3-1.8z" fill="#5EE6B5"/><rect x="-4" y="-1" width="3" height="1.4" fill="#8B95A8"/><rect x="1" y="-1" width="3" height="1.4" fill="#8B95A8"/></g>`;

/** 회색 우비 경비 (등을 보이거나 옆모습) */
const guard = (x: number, y: number, s = 1, umbrella = true): string =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-6 0L-5 -16Q-5 -21 0 -22Q5 -21 5 -16L6 0Z" fill="#55606F"/><path d="M-4 -21Q0 -29 4 -21Q0 -19 -4 -21Z" fill="#7C8798"/><circle cy="-23" r="3.6" fill="#7C8798"/>${
    umbrella ? `<path d="M7 -2L8.5 -18L10 -2Z" fill="#7C8798"/><path d="M8.5 -2v3" stroke="#7C8798" stroke-width="1"/>` : ""
  }</g>`;

/** 접힌 회색 우산 상징 */
const emblem = (x: number, y: number, s = 1): string =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 -20L4 6L0 9L-4 6Z" fill="#7C8798"/><path d="M0 9v6q0 4 -4 4" stroke="#7C8798" stroke-width="1.6" fill="none"/><path d="M-2 -6l4 2M-3 1l5 2" stroke="#55606F" stroke-width="1"/></g>`;

const camera = (x: number, y: number, flip = false): string => {
  const f = flip ? -1 : 1;
  return `<g transform="translate(${x} ${y}) scale(${f} 1)"><polygon points="2,4 70,30 70,52" fill="#FF5D5D" opacity=".07"/><rect x="-2" y="-2" width="3" height="6" fill="#55606F"/><rect y="0" width="12" height="7" rx="1" fill="#7C8798"/><circle cx="10" cy="3.5" r="1.5" fill="#FF5D5D"><animate attributeName="opacity" values="1;.2;1" dur="1.6s" repeatCount="indefinite"/></circle></g>`;
};

// ───────── 1장: 상가와 불빛 ─────────

function firstNight(): string {
  // 복도 원근: 소실 영역 (150..210, 72..122)
  const L = (x: number, f: number): P => {
    const t = (72 * x) / 150;
    const b = 200 - (78 * x) / 150;
    return [x, t + f * (b - t)];
  };
  const R = (x: number, f: number): P => {
    const [px, py] = L(x, f);
    return [360 - px, py];
  };
  const shutter = (side: typeof L, x1: number, x2: number, lit: boolean): string => {
    let s = poly([side(x1, 0.3), side(x2, 0.3), side(x2, 0.88), side(x1, 0.88)], lit ? "#3A4560" : "#2A3242");
    if (lit) s += poly([side(x1, 0.5), side(x2, 0.5), side(x2, 0.88), side(x1, 0.88)], "#FFB547", ' opacity=".35"');
    s += poly([side(x1, 0.18), side(x2, 0.18), side(x2, 0.25), side(x1, 0.25)], lit ? "#B78CFF" : "#3A4560", lit ? ' opacity=".8"' : "");
    let d = "";
    for (let f = 0.38; f < (lit ? 0.5 : 0.86); f += 0.08) {
      const a = side(x1, f);
      const b = side(x2, f);
      d += `M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}`;
    }
    return s + `<path d="${d}" stroke="#161C28" stroke-width=".8"/>`;
  };
  const tube = (y: number, w: number, h: number, anim = ""): string =>
    `<g>${anim}${glow("sc-first-night-g", 180, y + 6, w * 0.9, w * 0.35)}<rect x="${180 - w / 2}" y="${y}" width="${w}" height="${h}" rx="1" fill="#FFB547"/></g>`;
  return svg(
    glowDef("sc-first-night-g", 0.4),
    `<rect width="360" height="200" fill="#0E121A"/>` +
      poly([[0, 0], [360, 0], [210, 72], [150, 72]], "#161C28") +
      poly([[0, 0], [150, 72], [150, 122], [0, 200]], "#1F2738") +
      poly([[360, 0], [210, 72], [210, 122], [360, 200]], "#1F2738") +
      poly([[0, 200], [150, 122], [210, 122], [360, 200]], "#161C28") +
      `<rect x="150" y="72" width="60" height="50" fill="#0E121A"/><rect x="172" y="92" width="16" height="30" fill="#2A3242"/><rect x="175" y="87" width="10" height="3" fill="#FFB547" opacity=".8"/>` +
      shutter(L, 8, 58, false) +
      shutter(L, 72, 108, true) +
      shutter(L, 118, 142, false) +
      shutter(R, 8, 58, false) +
      shutter(R, 72, 108, false) +
      shutter(R, 118, 142, true) +
      tube(10, 80, 3) +
      tube(34, 50, 2.5, `<animate attributeName="opacity" values="1;1;.15;1;.1;1;1" dur="2.6s" repeatCount="indefinite"/>`) +
      tube(52, 30, 2) +
      tube(63, 18, 1.5) +
      streak(172, 128, 16, 66, 0.14) +
      streak(55, 160, 26, 40, 0.12) +
      streak(268, 140, 20, 50, 0.1) +
      `<ellipse cx="226" cy="176" rx="22" ry="3" fill="#2A3242"/>` +
      me(110, 184, 1.6),
  );
}

function behind(): string {
  return svg(
    skyDef("sc-behind-s", "#0E121A", "#161C28") + glowDef("sc-behind-g", 0.4),
    `<rect width="360" height="200" fill="url(#sc-behind-s)"/>` +
      poly([[0, 0], [155, 58], [155, 122], [0, 200]], "#2A3242") +
      poly([[360, 0], [205, 58], [205, 122], [360, 200]], "#1F2738") +
      poly([[0, 200], [155, 122], [205, 122], [360, 200]], "#161C28") +
      `<path d="M30 0L30 190M44 6L44 184M30 60L150 104" stroke="#3A4560" stroke-width="3" fill="none"/>` +
      poly([[250, 40], [300, 22], [300, 168], [250, 148]], "#161C28") +
      `<rect x="282" y="14" width="10" height="4" fill="#FFB547"/>` +
      glow("sc-behind-g", 287, 30, 60, 50) +
      glow("sc-behind-g", 180, 80, 24) +
      `<rect x="176" y="76" width="8" height="3" fill="#FFB547"/>` +
      streak(278, 150, 18, 46, 0.14) +
      streak(174, 124, 12, 40, 0.12) +
      guard(184, 120, 0.9) +
      `<g fill="#3A4560"><rect x="210" y="160" width="40" height="30"/><rect x="216" y="140" width="28" height="20" fill="#2A3242"/></g>` +
      me(124, 190, 1.6) +
      `<rect x="48" y="150" width="68" height="44" fill="#3A4560"/><rect x="56" y="118" width="52" height="32" fill="#2A3242"/><rect x="66" y="96" width="34" height="22" fill="#3A4560"/>` +
      `<path d="M48 172h68M82 118v32M66 107h34" stroke="#1F2738" stroke-width="2"/>` +
      `<path d="M48 150h68" stroke="#55606F" stroke-width="1"/>` +
      rain(21, 40, 0.35),
  );
}

function footsteps(): string {
  let washers = "";
  for (let x = 112; x <= 248; x += 34)
    washers += `<circle cx="${x}" cy="146" r="11" fill="#1F2738" stroke="#3A4560" stroke-width="2"/><circle cx="${x}" cy="146" r="6" fill="#2A3242"/>`;
  let win = "";
  [92, 142, 192, 242].forEach((x, i) => {
    win += `<rect x="${x}" y="46" width="34" height="40" fill="${i === 2 ? "#FFB547" : "#161C28"}"${i === 2 ? ' opacity=".75"' : ""}/>`;
  });
  return svg(
    skyDef("sc-footsteps-s", "#0E121A", "#1F2738") + glowDef("sc-footsteps-g", 0.35),
    `<rect width="360" height="200" fill="url(#sc-footsteps-s)"/>` +
      `<path d="M0 60h30v-20h30v30h10V200H0ZM300 200V50h26v-18h34V200Z" fill="#161C28"/>` +
      `<rect x="70" y="28" width="220" height="146" fill="#2A3242"/><rect x="66" y="24" width="228" height="6" fill="#3A4560"/>` +
      win +
      `<path d="M196 86l3 -26q4 -6 8 -2l2 28z" fill="#55606F"/><circle cx="203" cy="57" r="4" fill="#7C8798"/>` +
      glow("sc-footsteps-g", 209, 66, 40) +
      `<rect x="120" y="102" width="120" height="9" rx="2" fill="#B78CFF" opacity=".85"/>` +
      `<rect x="88" y="118" width="184" height="50" fill="#FFB547" opacity=".3"/>` +
      washers +
      glow("sc-footsteps-g", 180, 142, 120, 40) +
      `<rect x="0" y="174" width="360" height="26" fill="#161C28"/>` +
      streak(96, 176, 168, 24, 0.12) +
      streak(196, 176, 26, 24, 0.12) +
      `<rect x="300" y="160" width="14" height="16" fill="#3A4560"/><rect x="298" y="157" width="18" height="4" fill="#55606F"/>` +
      `<path d="M52 170Q170 70 306 154" stroke="#E9EDF5" stroke-width="1" stroke-dasharray="2 5" fill="none" opacity=".55"/><circle cx="306" cy="154" r="2" fill="#8B95A8"/>` +
      me(46, 194, 1.6) +
      rain(31, 46, 0.35),
  );
}

function grayLedger(): string {
  return svg(
    glowDef("sc-gray-ledger-g", 0.45) + glowDef("sc-gray-ledger-w", 0.2),
    `<rect width="360" height="200" fill="#1F2738"/><rect y="150" width="360" height="50" fill="#161C28"/>` +
      `<rect x="214" y="22" width="112" height="86" fill="#0E121A"/>` +
      `<circle cx="244" cy="80" r="2" fill="#FFB547" opacity=".7"/><circle cx="290" cy="70" r="1.6" fill="#FFB547" opacity=".5"/><rect x="262" y="88" width="30" height="20" fill="#161C28"/>` +
      rain(41, 18, 0.4, 216, 24, 108, 82, 10) +
      `<path d="M214 22h112v86H214ZM270 22v86M214 65h112" stroke="#2A3242" stroke-width="4" fill="none"/>` +
      `<path d="M10 40h40v112H10Z" fill="#0E121A"/><path d="M50 40l14 6v100l-14 6Z" fill="#2A3242"/>` +
      `<circle cx="44" cy="92" r="4" fill="#5EE6B5"/><path d="M42 96h6v10h-6z" fill="#1F2738"/>` +
      `<path d="M160 118v-40q0-8 10-8h34q10 0 10 8v40Z" fill="#161C28"/><path d="M168 74q20-8 40 4l-4 40h-30Z" fill="#55606F"/><path d="M190 76l-6 30" stroke="#3A4560" stroke-width="2"/>` +
      glow("sc-gray-ledger-w", 140, 126, 140, 60) +
      poly([[56, 146], [276, 146], [254, 118], [80, 118]], "#3A4560") +
      `<rect x="66" y="146" width="200" height="40" fill="#2A3242"/><path d="M166 152v30" stroke="#1F2738" stroke-width="2"/>` +
      `<polygon points="104,82 128,82 172,132 76,132" fill="#FFB547" opacity=".16"/>` +
      poly([[122, 138], [174, 138], [168, 122], [127, 122]], "#E8C468") +
      `<path d="M130 126h36M129 130h38M128 134h24" stroke="#55606F" stroke-width=".8"/>` +
      glow("sc-gray-ledger-g", 140, 128, 50, 20) +
      `<ellipse cx="96" cy="126" rx="10" ry="3" fill="#55606F"/><path d="M96 126l10-30 10 -14" stroke="#55606F" stroke-width="2.4" fill="none"/>` +
      `<polygon points="104,80 128,80 122,70 110,70" fill="#3A4560"/><rect x="110" y="80" width="12" height="2" fill="#FFB547"/>` +
      glow("sc-gray-ledger-g", 116, 82, 26) +
      `<circle cx="228" cy="124" r="6" fill="#7C8798"/><circle cx="223" cy="118" r="2.4" fill="#7C8798"/><circle cx="233" cy="118" r="2.4" fill="#7C8798"/><path d="M228 124v-4M228 124h3" stroke="#161C28" stroke-width="1"/>`,
  );
}

// ───────── 2장: 회색 우산 구역 ─────────

function rainMarket(): string {
  const r = rng(52);
  let bulbs = "";
  for (let i = 0; i < 9; i++) {
    const x = 20 + i * 40;
    const y = 40 + Math.sin(i * 0.9) * 4 + 6;
    bulbs += `${glow("sc-rain-market-g", x, y, 18)}<circle cx="${x}" cy="${r1(y)}" r="2.2" fill="#FFB547"/>`;
  }
  const stall = (x: number, w: number, c: string): string => {
    let goods = "";
    for (let gx = x + 6; gx < x + w - 6; gx += 9)
      goods += `<rect x="${gx}" y="${126 - Math.round(r() * 6)}" width="6" height="${6 + Math.round(r() * 6)}" fill="${r() > 0.5 ? "#E8C468" : "#3A4560"}"/>`;
    return `<polygon points="${x - 4},92 ${x + w + 4},92 ${x + w},108 ${x},108" fill="${c}"/><path d="M${x} 108h${w}" stroke="#2A3242" stroke-width="2" stroke-dasharray="6 6"/><rect x="${x}" y="130" width="${w}" height="34" fill="#1F2738"/><rect x="${x}" y="108" width="2" height="22" fill="#2A3242"/><rect x="${x + w - 2}" y="108" width="2" height="22" fill="#2A3242"/>${goods}<rect x="${x}" y="108" width="${w}" height="22" fill="#FFB547" opacity=".12"/>`;
  };
  let ribs = "";
  for (let x = 0; x <= 360; x += 12) ribs += `M${x} 0v22`;
  return svg(
    glowDef("sc-rain-market-g", 0.35),
    `<rect width="360" height="200" fill="#0E121A"/>` +
      `<rect y="0" width="360" height="26" fill="#2A3242"/><path d="${ribs}" stroke="#1F2738" stroke-width="2"/><rect y="24" width="360" height="5" fill="#3A4560"/>` +
      rain(53, 16, 0.45, 0, 30, 360, 50, 9) +
      `<path d="M0 82h360" stroke="#161C28" stroke-width="4"/>` +
      `<path d="M0 40Q40 52 80 46T160 46T240 46T360 44" stroke="#55606F" stroke-width=".8" fill="none"/>` +
      bulbs +
      stall(14, 70, "#55606F") +
      stall(98, 62, "#3A4560") +
      stall(276, 76, "#55606F") +
      `<rect x="174" y="28" width="14" height="172" fill="#1F2738"/>` +
      camera(188, 52) +
      `<rect y="164" width="360" height="36" fill="#161C28"/>` +
      streak(40, 166, 14, 34, 0.14) +
      streak(120, 166, 12, 34, 0.12) +
      streak(300, 166, 16, 34, 0.14) +
      `<g transform="translate(150 170)"><path d="M-5 0L-4 -18Q0 -21 4 -18L5 0Z" fill="#161C28"/><path d="M-14 -20Q0 -34 14 -20Z" fill="#3A4560"/><path d="M0 -20v6" stroke="#3A4560"/></g>` +
      guard(240, 172, 1.25) +
      `<rect x="200" y="168" width="22" height="16" fill="#3A4560"/>` +
      me(214, 170, 1.3) +
      `<rect x="196" y="176" width="30" height="16" fill="#2A3242"/>`,
  );
}

function warehouseRow(): string {
  const house = (x: number, w: number, h: number, c: string, door: number): string => {
    const base = 150;
    const top = base - h;
    let lines = "";
    for (let y = base - door + 4; y < base; y += 4) lines += `M${x + w * 0.2} ${y}h${r1(w * 0.6)}`;
    return `<polygon points="${x},${base} ${x},${top} ${x + w / 2},${top - w * 0.22} ${x + w},${top} ${x + w},${base}" fill="${c}"/><rect x="${x + w * 0.2}" y="${base - door}" width="${r1(w * 0.6)}" height="${door}" fill="#161C28"/><path d="${lines}" stroke="#1F2738" stroke-width=".8"/>`;
  };
  return svg(
    skyDef("sc-warehouse-row-s", "#0E121A", "#1F2738") + glowDef("sc-warehouse-row-g", 0.35),
    `<rect width="360" height="200" fill="url(#sc-warehouse-row-s)"/>` +
      `<path d="M300 110V20h4v90M260 24h90v4h-90ZM290 28l-24 30M330 28v20" stroke="#161C28" stroke-width="3" fill="none"/><rect x="250" y="110" width="110" height="6" fill="#161C28"/>` +
      house(232, 50, 30, "#1F2738", 16) +
      house(160, 70, 42, "#2A3242", 22) +
      house(60, 96, 58, "#2A3242", 32) +
      house(-30, 86, 70, "#3A4560", 40) +
      `<rect x="98" y="120" width="20" height="30" fill="#FFB547" opacity=".35"/>` +
      glow("sc-warehouse-row-g", 108, 140, 36, 24) +
      `<rect x="92" y="78" width="16" height="12" fill="#FFB547" opacity=".8"/><path d="M98 90v-5q2-4 5 0v5z" fill="#B78CFF"/>` +
      glow("sc-warehouse-row-g", 100, 84, 26) +
      camera(154, 104, true) +
      `<path d="M150 150V96M150 96h8M244 150v-36h6" stroke="#55606F" stroke-width="1.6" fill="none"/>` +
      `<circle cx="158" cy="98" r="2" fill="#FFB547"/><circle cx="250" cy="116" r="1.6" fill="#FFB547"/>` +
      glow("sc-warehouse-row-g", 158, 100, 30) +
      glow("sc-warehouse-row-g", 250, 118, 20) +
      `<rect y="150" width="360" height="50" fill="#161C28"/><rect y="150" width="360" height="2" fill="#2A3242"/>` +
      streak(152, 152, 12, 48, 0.16) +
      streak(98, 152, 20, 40, 0.14) +
      streak(246, 152, 8, 30, 0.12) +
      guard(212, 168, 1.1) +
      `<rect x="26" y="168" width="30" height="22" fill="#2A3242"/><path d="M26 179h30" stroke="#1F2738"/>` +
      me(64, 190, 1.4) +
      rain(61, 50, 0.4),
  );
}

function pawnshop(): string {
  const r = rng(73);
  let items = "";
  for (let x = 24; x < 200; x += 16) {
    const k = r();
    items +=
      k < 0.4
        ? `<circle cx="${x}" cy="150" r="4" fill="none" stroke="#FFB547" stroke-width="1.4"/>`
        : k < 0.7
          ? `<rect x="${x - 4}" y="146" width="8" height="6" fill="#E8C468"/>`
          : `<path d="M${x} 141l2 12h-4z" fill="#7C8798"/>`;
  }
  let books = "";
  for (let x = 252; x < 312; x += 7) books += `<rect x="${x}" y="${60 + Math.round(r() * 6)}" width="5" height="${18 - Math.round(r() * 6)}" fill="#E8C468" opacity=".8"/>`;
  return svg(
    glowDef("sc-pawnshop-g", 0.4),
    `<rect width="360" height="200" fill="#1F2738"/><rect y="170" width="360" height="30" fill="#161C28"/>` +
      `<rect x="18" y="24" width="64" height="70" fill="#0E121A"/>` +
      rain(74, 14, 0.4, 20, 26, 60, 66, 9) +
      `<path d="M30 24v70M44 24v70M58 24v70M72 24v70" stroke="#3A4560" stroke-width="3"/><path d="M18 24h64v70H18Z" stroke="#2A3242" stroke-width="4" fill="none"/>` +
      `<path d="M140 0v34" stroke="#55606F"/><circle cx="140" cy="37" r="3" fill="#FFB547"/>` +
      glow("sc-pawnshop-g", 140, 50, 70, 50) +
      `<rect x="238" y="34" width="86" height="136" fill="#FFB547" opacity=".22"/><rect x="246" y="78" width="72" height="3" fill="#3A4560"/><rect x="246" y="102" width="72" height="3" fill="#3A4560"/>` +
      books +
      glow("sc-pawnshop-g", 281, 90, 60, 70) +
      `<path d="M232 34h6v136h-6ZM324 34h6v136h-6ZM232 30h98v6h-98Z" fill="#2A3242"/>` +
      `<g transform="translate(282 170)"><path d="M-11 0L-10 -36Q-9 -46 0 -47Q9 -46 10 -36L11 0Z" fill="#B78CFF"/><circle cy="-53" r="7" fill="#B78CFF"/><path d="M-7 -58q7-8 14 0q-7-3-14 0z" fill="#7C8798" opacity=".6"/>` +
      `<circle cx="-3" cy="-53" r="1.3" fill="#E9EDF5"/><circle cx="3" cy="-53" r="1.3" fill="#E9EDF5"/>` +
      `<rect x="-9" y="-34" width="18" height="13" fill="#E8C468"/><path d="M-7 -30h14M-7 -26h10" stroke="#55606F" stroke-width=".8"/>` +
      `<rect x="-13" y="-34" width="5" height="8" fill="#E9EDF5" opacity=".5"/><rect x="8" y="-34" width="5" height="8" fill="#E9EDF5" opacity=".5"/></g>` +
      camera(330, 30, true) +
      `<rect x="12" y="136" width="200" height="22" fill="#3A4560" opacity=".55"/>` +
      items +
      `<path d="M12 136h200v22H12Z" stroke="#7C8798" stroke-width="1.2" fill="none"/><rect x="12" y="158" width="200" height="28" fill="#2A3242"/><rect x="40" y="137" width="40" height="2" fill="#E9EDF5" opacity=".3"/>` +
      `<rect x="214" y="150" width="16" height="36" fill="#2A3242"/>` +
      me(224, 150, 1.4),
  );
}

function umbrellaHq(): string {
  let bolts = "";
  for (let a = 0; a < 6; a++) {
    const t = (a / 6) * Math.PI * 2;
    bolts += `<circle cx="${r1(322 + Math.cos(t) * 18)}" cy="${r1(104 + Math.sin(t) * 40)}" r="2.6" fill="#7C8798"/>`;
  }
  return svg(
    skyDef("sc-umbrella-hq-s", "#0E121A", "#1F2738") + glowDef("sc-umbrella-hq-g", 0.3),
    `<rect width="360" height="200" fill="#161C28"/><rect y="164" width="360" height="36" fill="#0E121A"/>` +
      `<rect x="14" y="18" width="128" height="110" fill="url(#sc-umbrella-hq-s)"/>` +
      `<path d="M20 128V70h18V50h16v78ZM62 128V40h26v88ZM96 128V82h20V60h20v68Z" fill="#2A3242"/>` +
      `<rect x="68" y="50" width="4" height="4" fill="#FFB547" opacity=".7"/><rect x="78" y="74" width="4" height="4" fill="#FFB547" opacity=".5"/><rect x="104" y="92" width="4" height="4" fill="#FFB547" opacity=".6"/><rect x="40" y="80" width="4" height="4" fill="#FFB547" opacity=".4"/>` +
      rain(81, 22, 0.45, 16, 20, 124, 106, 9) +
      `<path d="M14 18h128v110H14ZM78 18v110" stroke="#2A3242" stroke-width="5" fill="none"/>` +
      emblem(78, 152, 0.9) +
      `<circle cx="250" cy="104" r="58" fill="#2A3242"/><circle cx="250" cy="104" r="50" fill="#080A0F"/>` +
      `<path d="M212 84h76M206 110h88M212 136h76" stroke="#1F2738" stroke-width="3"/>` +
      `<path d="M250 54v12" stroke="#55606F"/><circle cx="250" cy="68" r="2.4" fill="#FFB547"/>` +
      glow("sc-umbrella-hq-g", 250, 86, 46, 40) +
      `<path d="M300 58Q348 64 348 104Q348 144 300 150Z" fill="#55606F"/><ellipse cx="322" cy="104" rx="24" ry="44" fill="#3A4560"/>` +
      bolts +
      `<circle cx="322" cy="104" r="8" fill="#55606F"/><path d="M322 92v24M310 104h24" stroke="#7C8798" stroke-width="2.4"/>` +
      streak(238, 166, 24, 34, 0.1) +
      me(236, 188, 1.6),
  );
}

// ───────── 3장: 바다와 어둠, 큰 불빛 하나 ─────────

function wetDocks(): string {
  const box = (x: number, y: number, w: number, h: number, c: string): string => {
    let d = "";
    for (let lx = x + 5; lx < x + w; lx += 5) d += `M${lx} ${y + 3}v${h - 6}`;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/><path d="${d}" stroke="#0E121A" stroke-width=".8" opacity=".6"/>`;
  };
  return svg(
    skyDef("sc-wet-docks-s", "#080A0F", "#161C28") + glowDef("sc-wet-docks-g", 0.4),
    `<rect width="360" height="200" fill="url(#sc-wet-docks-s)"/>` +
      `<rect y="104" width="360" height="40" fill="#0E121A"/><path d="M0 112h40M70 118h60M180 110h30M240 122h70M20 128h50" stroke="#1F2738" stroke-width="1.4"/>` +
      `<path d="M40 104V18h5v86M10 22h110v5H10ZM45 27l30 40M100 27v30" stroke="#161C28" stroke-width="4" fill="none"/>` +
      box(0, 112, 70, 32, "#1F2738") +
      box(0, 144, 70, 34, "#2A3242") +
      box(74, 126, 64, 52, "#161C28") +
      box(190, 116, 76, 30, "#1F2738") +
      box(196, 146, 70, 32, "#3A4560") +
      `<polygon points="318,40 230,178 360,178 360,90" fill="#FFB547" opacity=".1"/>` +
      `<path d="M322 178V36" stroke="#2A3242" stroke-width="3"/><rect x="310" y="32" width="20" height="8" fill="#55606F"/><rect x="312" y="40" width="16" height="2" fill="#FFB547"/>` +
      glow("sc-wet-docks-g", 320, 42, 54) +
      `<rect y="178" width="360" height="22" fill="#0E121A"/>` +
      streak(300, 178, 30, 22, 0.2) +
      `<g transform="translate(286 178)" fill="#080A0F"><path d="M-14 0v-8q0-6 6-7h14l4-5 2-7 2 6 2-5 1 8q4 2 3 6l-6 2v10h-3v-8h-14v8Z"/><path d="M-14 -12l-6-5" stroke="#080A0F" stroke-width="2"/></g>` +
      guard(250, 176, 1.15) +
      me(150, 176, 1.3) +
      rain(91, 60, 0.45),
  );
}

function umbrellaFactory(): string {
  const skel = (x: number, y: number, s: number, torn = false): string =>
    `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 -${y}V0" stroke="#3A4560" stroke-width=".8"/>${
      torn ? `<path d="M0 0Q-12 3 -18 12L-8 13Q-4 6 0 4Z" fill="#55606F" opacity=".7"/>` : ""
    }<path d="M0 0Q-14 4 -18 12M0 0Q-6 6 -8 13M0 0Q6 6 8 13M0 0Q14 4 18 12M0 0v18q0 4 -3 4" stroke="#7C8798" stroke-width="1.2" fill="none"/></g>`;
  let wins = "";
  for (let x = 14; x < 360; x += 50) wins += `<rect x="${x}" y="14" width="34" height="30" fill="#161C28"/><path d="M${x + 17} 14v30" stroke="#0E121A" stroke-width="2"/>`;
  return svg(
    glowDef("sc-umbrella-factory-g", 0.4),
    `<rect width="360" height="200" fill="#080A0F"/>` +
      wins +
      rain(101, 24, 0.3, 14, 14, 340, 30, 8) +
      `<path d="M0 60h360" stroke="#2A3242" stroke-width="3"/>` +
      skel(30, 80, 1) +
      skel(80, 92, 0.8, true) +
      skel(124, 76, 0.9) +
      skel(300, 84, 1, true) +
      skel(338, 74, 0.8) +
      `<path d="M210 0v50" stroke="#2A3242"/><polygon points="198,58 222,58 216,50 204,50" fill="#3A4560"/>` +
      `<polygon points="202,58 218,58 280,180 140,180" fill="#FFB547" opacity=".12"/>` +
      glow("sc-umbrella-factory-g", 210, 60, 40) +
      glow("sc-umbrella-factory-g", 210, 176, 80, 14) +
      `<rect x="10" y="130" width="70" height="50" fill="#161C28"/><rect x="18" y="116" width="40" height="14" fill="#1F2738"/><circle cx="64" cy="122" r="8" fill="#1F2738"/>` +
      `<rect x="290" y="138" width="70" height="42" fill="#161C28"/>` +
      `<rect y="180" width="360" height="20" fill="#0E121A"/>` +
      `<g transform="translate(216 180)"><path d="M-12 0L-11 -34Q-11 -44 0 -45Q11 -44 11 -34L12 0Z" fill="#55606F"/><circle cy="-50" r="6" fill="#7C8798"/>` +
      `<path d="M-26 -8Q-24 -40 4 -44Q-6 -26 -6 -6Z" fill="#7C8798"/><path d="M-6 -6Q-10 -28 4 -44M-16 -7Q-18 -32 4 -44" stroke="#55606F" stroke-width="1.2" fill="none"/></g>` +
      me(84, 180, 1.3),
  );
}

function manor(): string {
  return svg(
    skyDef("sc-meokgureum-manor-s", "#080A0F", "#161C28") + glowDef("sc-meokgureum-manor-g", 0.4),
    `<rect width="360" height="200" fill="url(#sc-meokgureum-manor-s)"/>` +
      `<path d="M0 30q40-20 90-8q30-18 70-4q50-14 90 6q60-12 110 4V0H0Z" fill="#0E121A"/>` +
      `<path d="M0 200V150Q90 120 150 128Q230 112 360 140V200Z" fill="#0E121A"/>` +
      `<path d="M120 132V70l40-30 40 30v-12h12v20l36-26 40 30v52Z" fill="#080A0F"/>` +
      `<rect x="134" y="84" width="12" height="16" fill="#161C28"/><rect x="262" y="88" width="12" height="16" fill="#FFB547" opacity=".35"/>` +
      `<path d="M186 132V96q0-14 14-14t14 14v36" fill="#FFB547" opacity=".85"/>` +
      glow("sc-meokgureum-manor-g", 200, 108, 50) +
      `<g transform="translate(202 132)"><path d="M-6 0L-6 -14Q-6 -24 2 -26Q7 -24 6 -16L5 0Z" fill="#080A0F" stroke="#B78CFF" stroke-width=".8"/><circle cx="4" cy="-27" r="3.4" fill="#080A0F" stroke="#B78CFF" stroke-width=".8"/><path d="M-9 0V-24q0-3 -3 -3" stroke="#080A0F" stroke-width="1.8" fill="none"/></g>` +
      `<path d="M30 200Q90 170 120 160T200 134" stroke="#161C28" stroke-width="6" fill="none"/>` +
      `<circle cx="70" cy="180" r="1.6" fill="#FFB547"/><circle cx="140" cy="152" r="1.4" fill="#FFB547" opacity=".8"/>` +
      glow("sc-meokgureum-manor-g", 70, 180, 14) +
      streak(196, 136, 10, 30, 0.12) +
      me(40, 196, 1.3) +
      rain(111, 56, 0.42),
  );
}

function lighthouse(): string {
  let bars = "";
  for (let x = 216; x <= 284; x += 8) bars += `M${x} 62v10`;
  return svg(
    skyDef("sc-lighthouse-s", "#080A0F", "#0E121A") + glowDef("sc-lighthouse-g", 0.45),
    `<rect width="360" height="200" fill="url(#sc-lighthouse-s)"/>` +
      `<rect y="140" width="360" height="60" fill="#080A0F"/><path d="M10 152h50M90 160h80M20 176h70M120 188h60M200 168h40" stroke="#161C28" stroke-width="1.4"/>` +
      `<polygon points="250,50 0,10 0,70" fill="#FFB547" opacity=".12"><animate attributeName="opacity" values=".12;.05;.12" dur="5s" repeatCount="indefinite"/></polygon>` +
      `<polygon points="250,50 360,30 360,62" fill="#FFB547" opacity=".08"/>` +
      streak(90, 142, 40, 58, 0.1) +
      `<polygon points="226,72 274,72 300,200 200,200" fill="#1F2738"/><path d="M216 110h68M208 150h84" stroke="#161C28" stroke-width="3"/>` +
      `<rect x="232" y="34" width="36" height="28" fill="#FFB547" opacity=".9"/><path d="M244 34v28M256 34v28" stroke="#3A4560" stroke-width="2"/>` +
      glow("sc-lighthouse-g", 250, 48, 110, 80) +
      `<polygon points="228,34 272,34 262,22 238,22" fill="#2A3242"/><path d="M250 22v-6" stroke="#2A3242" stroke-width="2"/>` +
      `<rect x="206" y="62" width="88" height="3" fill="#2A3242"/><path d="${bars}" stroke="#2A3242" stroke-width="1.4"/><rect x="206" y="72" width="88" height="3" fill="#3A4560"/>` +
      `<g transform="translate(220 72) scale(1.35)"><path d="M-7 0L-6 -24Q-6 -30 0 -31Q6 -30 6 -24L7 0Z" fill="#55606F"/><path d="M-6 -29L-4 -36L0 -32L4 -36L6 -29Z" fill="#7C8798"/><circle cy="-37" r="4" fill="#3A4560"/>` +
      `<path d="M-6 -22L-8 -12" stroke="#55606F" stroke-width="2.4"/><circle cx="-8" cy="-11" r="1.4" fill="#7C8798"/><circle cx="-8.2" cy="-10.6" r=".6" fill="#080A0F"/><path d="M0 -24v22" stroke="#3A4560" stroke-width=".8"/></g>` +
      rain(121, 44, 0.32),
  );
}

export const SCENE_ART: Record<string, string> = {
  "first-night": firstNight(),
  behind: behind(),
  footsteps: footsteps(),
  "gray-ledger": grayLedger(),
  "rain-market": rainMarket(),
  "warehouse-row": warehouseRow(),
  pawnshop: pawnshop(),
  "umbrella-hq": umbrellaHq(),
  "wet-docks": wetDocks(),
  "umbrella-factory": umbrellaFactory(),
  "meokgureum-manor": manor(),
  lighthouse: lighthouse(),
};
