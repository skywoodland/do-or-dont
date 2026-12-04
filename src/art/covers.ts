// 표지 그림: 첫 화면(TITLE_ART) · 장 표지(CHAPTER_ART) · 결말(ENDING_ART) SVG 문자열 (docs/art.md 기준)

const svg = (h: number, body: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 ${h}" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">${body}</svg>`;

/** 정해진 씨앗으로 늘 같은 자리에 내리는 빗줄기 (오른쪽 위 → 왼쪽 아래, 약 15°) */
function rain(seed: number, n: number, w: number, h: number, op: number, top = 0): string {
  let s = seed;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  let d = "";
  for (let i = 0; i < n; i++) {
    const len = 9 + Math.round(r() * 10);
    d += `M${Math.round(r() * (w + 20))} ${Math.round(top + r() * (h - top))}l-${Math.round(len * 0.27)} ${len}`;
  }
  return `<path d="${d}" stroke="#8B95A8" stroke-width=".8" opacity="${op}"/>`;
}

/** 불빛 번짐 radialGradient */
const glowDef = (id: string, op = 0.35) =>
  `<radialGradient id="${id}"><stop offset="0" stop-color="#FFB547" stop-opacity="${op}"/><stop offset="1" stop-color="#FFB547" stop-opacity="0"/></radialGradient>`;

/** 젖은 바닥에 세로로 길게 비친 불빛 */
const reflect = (x: number, y: number, w: number, h: number, op = 0.25, c = "#FFB547") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" opacity="${op}"/>`;

/** 창문 여러 개: [x, y] 목록, 같은 크기 */
const windows = (pts: number[][], w: number, h: number, op = 0.8) =>
  `<g fill="#FFB547" opacity="${op}">${pts.map(([x, y]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`).join("")}</g>`;

/** 접힌 회색 우산 상징 (꼭지 cx, y) */
const umbrella = (cx: number, y: number, s = 1, c = "#7C8798") =>
  `<g transform="translate(${cx} ${y}) scale(${s})" fill="${c}"><path d="M0 0L6 26L0 30L-6 26Z"/><path d="M-1 29h2v9a4 4 0 0 1-8 0h2a2 2 0 0 0 4 0Z"/></g>`;

/** '나': 작은 몸, 민트 두건(hood 색을 바꾸면 두건을 벗은 모습), 발끝 기준 */
const me = (x: number, y: number, s = 1, hood = "#5EE6B5", extra = "") =>
  `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-5" y="-15" width="4" height="13" fill="#161C28"/><rect x="1" y="-15" width="4" height="13" fill="#161C28"/><rect x="-6" y="-3" width="6" height="3" rx="1" fill="#3A4560"/><rect x="1" y="-3" width="6" height="3" rx="1" fill="#3A4560"/><path d="M-8-14L-7-30Q0-34 7-30L8-14Z" fill="#1F2738"/><path d="M-7-29Q-9-44 0-44Q9-44 7-29Q0-32-7-29Z" fill="${hood}"/><path d="M5-38L12-33L6-32Z" fill="${hood}"/><ellipse cx="-1" cy="-35" rx="4" ry="4.5" fill="#080A0F"/>${extra}</g>`;

/** 가로등: 기둥 x, 바닥 y, 등 높이 h */
const lamp = (x: number, y: number, h: number, gid: string) =>
  `<circle cx="${x + 10}" cy="${y - h + 4}" r="40" fill="url(#${gid})"/><path d="M${x} ${y}V${y - h}h12v3h-10V${y}Z" fill="#2A3242"/><rect x="${x + 6}" y="${y - h + 3}" width="9" height="3" fill="#FFB547"/>`;

/* ───────── 첫 화면 ───────── */

export const TITLE_ART: string = svg(
  300,
  `<defs><linearGradient id="cv-title-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#080A0F"/><stop offset="1" stop-color="#161C28"/></linearGradient>${glowDef("cv-title-glow", 0.4)}${glowDef("cv-title-glow2", 0.2)}</defs>` +
    `<rect width="360" height="300" fill="url(#cv-title-sky)"/>` +
    // 먼 빌딩 층
    `<path d="M0 200V150h30v-14h26v22h20v-30h34v62ZM250 200v-58h28v-20h30v26h22v-12h30v64Z" fill="#161C28"/>` +
    // 회색 우산 조직 본사 빌딩
    `<path d="M150 200V112h12V96h36v16h12v88Z" fill="#1F2738"/>` +
    windows([[158, 122], [170, 122], [190, 122], [158, 136], [182, 136], [170, 150], [190, 150], [158, 164]], 6, 5, 0.45) +
    `<circle cx="180" cy="82" r="26" fill="url(#cv-title-glow2)"/>` +
    umbrella(180, 58, 0.9) +
    `<circle cx="196" cy="100" r="1.5" fill="#FF5D5D"/>` +
    // 골목 양쪽 벽
    `<path d="M0 300V120l60 14l40 26v140Z" fill="#2A3242"/><path d="M360 300V110l-62 18l-38 30v142Z" fill="#2A3242"/>` +
    `<path d="M100 160v120l14-4V168ZM260 158v122l-14-4V166Z" fill="#1F2738"/>` +
    windows([[14, 168], [34, 172], [14, 196], [316, 160], [336, 156], [316, 190]], 10, 12, 0.75) +
    `<rect x="298" y="210" width="16" height="8" fill="#B78CFF" opacity=".8"/>` +
    // 바닥
    `<path d="M0 300L100 236h160L360 300Z" fill="#0E121A"/>` +
    lamp(70, 250, 92, "cv-title-glow") +
    reflect(78, 252, 4, 40, 0.3) +
    reflect(19, 260, 6, 30, 0.18) +
    reflect(321, 258, 6, 34, 0.18) +
    reflect(178, 238, 4, 22, 0.12) +
    reflect(302, 262, 5, 26, 0.22, "#B78CFF") +
    `<ellipse cx="180" cy="262" rx="12" ry="2.5" fill="#080A0F"/>` +
    me(180, 262, 0.8) +
    reflect(176, 263, 3, 10, 0.25, "#5EE6B5") +
    rain(7, 80, 360, 300, 0.4, 0),
);

/* ───────── 장 표지 ───────── */

const ch1 = svg(
  200,
  `<defs>${glowDef("cv-ch1-glow", 0.4)}</defs><rect width="360" height="200" fill="#0E121A"/>` +
    `<path d="M0 60h50v-20h40v30h60V50h70v20h50V36h50v34h50v90H0Z" fill="#161C28"/>` +
    windows([[10, 70], [62, 52], [180, 60], [286, 48], [320, 52]], 6, 5, 0.35) +
    // 상가 아케이드 지붕
    `<path d="M0 80h360v10H0Z" fill="#2A3242"/><path d="M0 90h360v70H0Z" fill="#1F2738"/>` +
    // 왼쪽 가게(불 켜짐), 오른쪽 가게(어두움)
    `<rect x="14" y="104" width="64" height="56" fill="#FFB547" opacity=".55"/><rect x="14" y="104" width="64" height="56" fill="none" stroke="#2A3242" stroke-width="4"/><path d="M46 104v56" stroke="#2A3242" stroke-width="3"/>` +
    `<rect x="282" y="104" width="64" height="56" fill="#161C28"/><rect x="292" y="94" width="40" height="7" fill="#B78CFF" opacity=".6"/>` +
    // 한씨 우산 수리점: 셔터
    `<rect x="110" y="96" width="140" height="64" fill="#3A4560"/>` +
    `<path d="M110 102h140M110 108h140M110 114h140M110 120h140M110 126h140M110 132h140M110 138h140M110 144h140M110 150h140M110 156h140" stroke="#2A3242" stroke-width="1.5"/>` +
    `<rect x="110" y="92" width="140" height="6" fill="#2A3242"/><rect x="174" y="152" width="12" height="4" fill="#161C28"/>` +
    // 펼친 우산 모양 간판 (불 꺼짐)
    `<path d="M150 88Q180 66 210 88Z" fill="#55606F"/><path d="M180 70v-4" stroke="#55606F" stroke-width="2"/>` +
    lamp(92, 160, 74, "cv-ch1-glow") +
    `<path d="M0 160h360v40H0Z" fill="#080A0F"/>` +
    reflect(100, 162, 4, 34, 0.3) +
    reflect(30, 162, 10, 22, 0.2) +
    reflect(60, 162, 6, 28, 0.15) +
    reflect(304, 162, 8, 18, 0.25, "#B78CFF") +
    reflect(110, 162, 140, 3, 0.4, "#3A4560") +
    me(266, 172, 0.55) +
    rain(11, 60, 360, 200, 0.4),
);

const ch2 = svg(
  200,
  `<defs>${glowDef("cv-ch2-glow", 0.35)}</defs><rect width="360" height="200" fill="#0E121A"/>` +
    // 본사 빌딩과 창고 실루엣
    `<path d="M220 140V30h20V16h40v14h20v110Z" fill="#161C28"/>` +
    windows([[230, 44], [262, 44], [246, 60], [282, 60], [230, 76], [270, 92]], 6, 5, 0.3) +
    umbrella(260, -4, 0.6) +
    `<circle cx="296" cy="34" r="1.6" fill="#FF5D5D"/>` +
    `<path d="M0 140V82l50-24l50 24v58ZM300 140V96l30-14l30 14v44Z" fill="#1F2738"/><rect x="34" y="104" width="32" height="36" fill="#161C28"/>` +
    // 지붕 덮인 야시장 천막
    `<path d="M60 96h250l-14 20H74Z" fill="#2A3242"/><path d="M74 116l18 10l18-10l18 10l18-10l18 10l18-10l18 10l18-10l18 10l18-10l18 10l18-10l18 10l14-10Z" fill="#2A3242"/>` +
    `<path d="M80 126v40M296 126v40M188 126v40" stroke="#3A4560" stroke-width="3"/>` +
    // 매달린 전구
    `<circle cx="110" cy="132" r="22" fill="url(#cv-ch2-glow)"/><circle cx="160" cy="132" r="22" fill="url(#cv-ch2-glow)"/><circle cx="230" cy="132" r="22" fill="url(#cv-ch2-glow)"/><circle cx="270" cy="132" r="22" fill="url(#cv-ch2-glow)"/>` +
    `<g fill="#FFB547"><circle cx="110" cy="132" r="2.5"/><circle cx="160" cy="132" r="2.5"/><circle cx="230" cy="132" r="2.5"/><circle cx="270" cy="132" r="2.5"/></g>` +
    // 노점 좌판
    `<path d="M90 148h80v18H90ZM200 148h86v18h-86Z" fill="#3A4560"/>` +
    `<g fill="#E8C468" opacity=".7"><rect x="98" y="144" width="10" height="4"/><rect x="120" y="143" width="14" height="5"/><rect x="150" y="144" width="8" height="4"/></g>` +
    `<rect x="214" y="140" width="22" height="8" fill="#B78CFF" opacity=".7"/>` +
    // 회색 우비 경비
    `<g fill="#55606F"><path d="M246 166l3-20q4-6 8 0l3 20Z"/><circle cx="253" cy="142" r="4"/></g>` +
    `<path d="M0 166h360v34H0Z" fill="#080A0F"/>` +
    reflect(108, 168, 4, 26, 0.25) +
    reflect(158, 168, 4, 22, 0.2) +
    reflect(228, 168, 4, 26, 0.25) +
    reflect(268, 168, 4, 20, 0.2) +
    reflect(216, 168, 10, 14, 0.25, "#B78CFF") +
    me(184, 176, 0.5) +
    rain(23, 55, 360, 200, 0.35),
);

const ch3 = svg(
  200,
  `<defs>${glowDef("cv-ch3-glow", 0.45)}</defs><rect width="360" height="200" fill="#0E121A"/>` +
    // 멀리 등대와 불빛
    `<path d="M300 94L200 72v30ZM300 94L360 84v18Z" fill="#FFB547" opacity=".12"/>` +
    `<circle cx="300" cy="94" r="30" fill="url(#cv-ch3-glow)"/>` +
    `<path d="M294 150l3-50h6l3 50Z" fill="#1F2738"/><rect x="295" y="90" width="10" height="8" fill="#FFB547"/><path d="M293 90l7-6l7 6Z" fill="#1F2738"/>` +
    // 크레인
    `<path d="M40 150V40h6v110ZM20 46h120v5H20ZM120 51v40" stroke="none" fill="#161C28"/><path d="M120 51v40" stroke="#161C28" stroke-width="1.5"/><rect x="113" y="91" width="14" height="6" fill="#161C28"/>` +
    // 컨테이너 더미
    `<rect x="0" y="118" width="70" height="32" fill="#2A3242"/><rect x="70" y="118" width="70" height="32" fill="#3A4560"/><rect x="20" y="86" width="70" height="32" fill="#1F2738"/>` +
    `<rect x="150" y="126" width="74" height="24" fill="#2A3242"/><rect x="162" y="102" width="74" height="24" fill="#55606F"/>` +
    `<path d="M10 120v28M20 120v28M30 120v28M40 120v28M50 120v28M60 120v28M80 120v28M90 120v28M100 120v28M110 120v28M120 120v28M130 120v28M30 88v28M40 88v28M50 88v28M60 88v28M70 88v28M80 88v28M172 104v20M184 104v20M196 104v20M208 104v20M220 104v20" stroke="#161C28" stroke-width="1.5"/>` +
    `<circle cx="226" cy="108" r="1.5" fill="#FF5D5D"/>` +
    // 부두와 바다
    `<rect x="0" y="150" width="250" height="8" fill="#1F2738"/><path d="M0 158h360v42H0Z" fill="#080A0F"/>` +
    `<path d="M0 150h360v8H250" fill="none"/>` +
    reflect(298, 158, 4, 40, 0.3) +
    `<path d="M280 168h36M288 176h22M276 186h44" stroke="#FFB547" stroke-width="1" opacity=".25"/>` +
    `<path d="M20 170h40M90 178h30M150 168h50M200 188h30" stroke="#2A3242" stroke-width="1"/>` +
    // 경비견 보리
    `<path d="M236 150v-8h-4l2-6l3 4h10l3-2v12h-2v-6h-10v6Z" fill="#55606F"/>` +
    me(140, 150, 0.5) +
    rain(37, 60, 360, 200, 0.4),
);

export const CHAPTER_ART: Record<1 | 2 | 3, string> = { 1: ch1, 2: ch2, 3: ch3 };

/* ───────── 결말 ───────── */

const endA = svg(
  200,
  `<defs><linearGradient id="cv-endA-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1F2738"/><stop offset=".55" stop-color="#3A4560"/><stop offset="1" stop-color="#FFB547" stop-opacity=".7"/></linearGradient>${glowDef("cv-endA-glow", 0.35)}</defs>` +
    `<rect width="360" height="200" fill="#3A4560"/><rect width="360" height="200" fill="url(#cv-endA-sky)"/>` +
    `<circle cx="300" cy="120" r="60" fill="url(#cv-endA-glow)"/>` +
    `<path d="M0 120V70h40V56h36v64ZM270 120V64h30V50h34v20h26v50Z" fill="#2A3242"/>` +
    // 셔터를 올린 우산 수리점
    `<path d="M60 160V70h240v90Z" fill="#1F2738"/><rect x="60" y="66" width="240" height="8" fill="#2A3242"/>` +
    `<rect x="110" y="88" width="140" height="72" fill="#FFB547" opacity=".55"/>` +
    `<rect x="110" y="82" width="140" height="8" fill="#55606F"/><path d="M110 86h140" stroke="#3A4560" stroke-width="1"/>` +
    // 안에 걸린 우산들
    `<g fill="#55606F"><path d="M130 112q12-12 24 0Z"/><path d="M168 104q12-12 24 0Z"/><path d="M206 112q12-12 24 0Z"/></g><path d="M142 112v14M180 104v16M218 112v14" stroke="#55606F" stroke-width="1.5"/>` +
    `<rect x="124" y="140" width="112" height="20" fill="#2A3242"/><rect x="140" y="134" width="20" height="6" fill="#E8C468"/>` +
    `<path d="M150 62Q180 40 210 62Z" fill="#7C8798"/><path d="M180 44v-4" stroke="#7C8798" stroke-width="2"/>` +
    `<rect x="72" y="92" width="26" height="30" fill="#2A3242"/><rect x="262" y="92" width="26" height="30" fill="#2A3242"/>` +
    // 젖은 바닥과 물웅덩이
    `<path d="M0 160h360v40H0Z" fill="#161C28"/>` +
    `<ellipse cx="100" cy="182" rx="56" ry="7" fill="#3A4560"/><ellipse cx="270" cy="178" rx="42" ry="5" fill="#3A4560"/>` +
    reflect(110, 162, 140, 6, 0.3) +
    reflect(84, 180, 30, 2, 0.5) +
    reflect(258, 176, 22, 2, 0.45) +
    me(196, 172, 0.6) +
    // 처마 끝 마지막 물방울
    `<g fill="#E9EDF5" opacity=".6"><circle cx="90" cy="80" r="1.2"/><circle cx="272" cy="84" r="1.2"/></g>`,
);

const endB = svg(
  200,
  `<defs>${glowDef("cv-endB-glow", 0.45)}${glowDef("cv-endB-ph", 0.5)}</defs><rect width="360" height="200" fill="#080A0F"/>` +
    // 먼 바다 수평선
    `<path d="M150 120h210v50H150Z" fill="#0E121A"/><path d="M240 140h40M290 150h50M300 132h40" stroke="#2A3242" stroke-width="1"/>` +
    // 등대 몸통과 문
    `<path d="M70 170L92 0h72l22 170Z" fill="#1F2738"/><path d="M92 40h72v8H92ZM86 90h84v8H86Z" fill="#161C28"/>` +
    `<circle cx="128" cy="140" r="44" fill="url(#cv-endB-glow)"/>` +
    `<path d="M108 170v-46q20-16 40 0v46Z" fill="#FFB547" opacity=".5"/><path d="M108 170v-46q20-16 40 0v46" fill="none" stroke="#2A3242" stroke-width="4"/>` +
    // 바닥
    `<path d="M0 170h360v30H0Z" fill="#0E121A"/>` +
    `<path d="M92 170h72l-20 30h-32Z" fill="#FFB547" opacity=".12"/>` +
    // 나오는 실루엣 (두건 없음): 손에 장부, 폴더폰 불빛
    `<g transform="translate(178 174)"><rect x="-6" y="-22" width="5" height="20" fill="#161C28"/><rect x="2" y="-22" width="5" height="20" fill="#161C28"/><path d="M-11-20L-9-48Q0-54 9-48L11-20Z" fill="#3A4560"/><circle cx="0" cy="-58" r="8" fill="#161C28"/><path d="M-8-58q0-11 8-11q8 0 8 11q-8-4-16 0Z" fill="#55606F"/>` +
    `<rect x="-20" y="-36" width="11" height="14" fill="#E8C468" transform="rotate(-8 -14 -29)"/><path d="M-18-32h7M-18-28h6" stroke="#55606F" stroke-width="1"/>` +
    `<circle cx="14" cy="-34" r="16" fill="url(#cv-endB-ph)"/><path d="M10-30l3-10h4l-1 4h-3l-2 6Z" fill="#3A4560"/><rect x="13" y="-39" width="3" height="3" fill="#FFB547"/></g>` +
    reflect(190, 176, 3, 20, 0.3) +
    reflect(118, 172, 20, 26, 0.18) +
    rain(51, 95, 360, 200, 0.5),
);

const endC = svg(
  200,
  `<defs>${glowDef("cv-endC-ph", 0.5)}${glowDef("cv-endC-far", 0.25)}</defs><rect width="360" height="200" fill="#0E121A"/>` +
    `<rect y="0" width="360" height="90" fill="#080A0F" opacity=".6"/>` +
    // 먼 항구 불빛
    `<circle cx="300" cy="96" r="30" fill="url(#cv-endC-far)"/><g fill="#FFB547" opacity=".6"><rect x="280" y="94" width="3" height="2"/><rect x="300" y="92" width="3" height="2"/><rect x="318" y="95" width="3" height="2"/></g>` +
    `<path d="M240 100h120v4H240Z" fill="#161C28"/>` +
    // 바다
    `<path d="M0 100h360v100H0Z" fill="#080A0F"/>` +
    `<path d="M10 120h50M80 132h40M150 118h60M240 128h50M40 150h60M260 160h70M120 176h50" stroke="#1F2738" stroke-width="1.2"/>` +
    reflect(300, 104, 3, 40, 0.18) +
    // 부두 끝
    `<path d="M0 150h150v10H0Z" fill="#2A3242"/><path d="M20 160v40M70 160v40M120 160v40" stroke="#1F2738" stroke-width="5"/><rect x="138" y="140" width="8" height="10" fill="#1F2738"/>` +
    // 떨어지는 장부와 물보라
    `<g transform="rotate(32 214 120)"><rect x="204" y="110" width="20" height="26" fill="#E8C468"/><path d="M208 116h12M208 121h12M208 126h9" stroke="#55606F" stroke-width="1"/></g>` +
    `<path d="M190 104l4 5M232 104l-4 5" stroke="#E8C468" stroke-width="1.5" opacity=".5"/>` +
    `<path d="M196 170q18-6 36 0M188 176q26-8 52 0" fill="none" stroke="#8B95A8" stroke-width="1" opacity=".5"/>` +
    `<path d="M150 112q40-24 62 2" fill="none" stroke="#8B95A8" stroke-width=".8" stroke-dasharray="2 4" opacity=".5"/>` +
    // '나'와 휴대폰 화면 불빛
    me(118, 150, 0.9, "#5EE6B5", `<circle cx="-10" cy="-22" r="14" fill="url(#cv-endC-ph)"/><rect x="-12" y="-26" width="4" height="7" fill="#FFB547"/>`) +
    reflect(106, 160, 4, 30, 0.2) +
    rain(67, 100, 360, 200, 0.45),
);

export const ENDING_ART: Record<"A" | "B" | "C", string> = { A: endA, B: endB, C: endC };
