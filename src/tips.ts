/**
 * 새 요소가 처음 나올 때 보여 주는 도움말 카드.
 * 그림은 게임 화면과 같은 색으로 그린 작은 SVG예요.
 */
export type TipKey =
  | "move"
  | "time"
  | "vision"
  | "wait"
  | "suspect"
  | "alert"
  | "kill"
  | "run"
  | "target"
  | "body"
  | "map"
  | "stone"
  | "clock"
  | "choice"
  | "item"
  | "camera"
  | "dog"
  | "heavy";

export interface Tip {
  title: string;
  lines: string[];
  svg: string;
}

const C = {
  floor: "#1C2333",
  wall: "#3A4560",
  guard: "#F2A541",
  cone: "rgba(255,214,102,0.32)",
  player: "#5EE6B5",
  target: "#B78CFF",
  red: "#FF5D5D",
  exit: "#5EE6B5",
  ink: "#E9EDF5",
  stone: "#C9CED8",
  clock: "#6FB6FF",
};

const frame = (inner: string) =>
  `<svg viewBox="0 0 240 120" xmlns="http://www.w3.org/2000/svg" role="img"><rect width="240" height="120" rx="14" fill="${C.floor}"/>${inner}</svg>`;

const guard = (x: number, y: number, dirDeg: number, color = C.guard) =>
  `<g transform="translate(${x} ${y}) rotate(${dirDeg})"><circle r="11" fill="${color}" stroke="#0E121A" stroke-width="2"/><rect x="5" y="-4" width="7" height="8" rx="2" fill="#0E121A"/></g>`;

const player = (x: number, y: number) =>
  `<g transform="translate(${x} ${y})"><circle r="10" fill="${C.player}" stroke="#0E121A" stroke-width="2"/></g>`;

const cone = (x: number, y: number, dirDeg: number, len = 90, half = 36) => {
  const a1 = ((dirDeg - half) * Math.PI) / 180;
  const a2 = ((dirDeg + half) * Math.PI) / 180;
  return `<path d="M${x} ${y} L${x + Math.cos(a1) * len} ${y + Math.sin(a1) * len} A${len} ${len} 0 0 1 ${x + Math.cos(a2) * len} ${y + Math.sin(a2) * len} Z" fill="${C.cone}"/>`;
};

const finger = (x: number, y: number) =>
  `<g transform="translate(${x} ${y})"><circle r="16" fill="none" stroke="${C.ink}" stroke-opacity=".5" stroke-width="2"/><circle r="7" fill="${C.ink}"/></g>`;

export const TIPS: Record<TipKey, Tip> = {
  move: {
    title: "조이스틱을 끄는 동안 움직여요",
    lines: ["아래 반투명 조이스틱을 끄는 쪽으로 걸어가요.", "손을 떼면 그 자리에 바로 멈춰요.", "초록 출구까지 가면 임무 완료예요. 위치·크기는 [?] > 조작 설정에서 바꿔요."],
    svg: frame(
      `${player(40, 60)}<path d="M54 60 H120" stroke="${C.player}" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/><circle cx="178" cy="60" r="30" fill="rgba(233,237,245,0.10)" stroke="rgba(233,237,245,0.45)" stroke-width="2"/><circle cx="194" cy="60" r="13" fill="rgba(233,237,245,0.55)"/>${finger(204, 70)}`,
    ),
  },
  time: {
    title: "내가 움직일 때만 세상이 움직여요",
    lines: ["손을 떼면 경비도, 시간도 모두 멈춰요.", "멈춘 동안 천천히 둘러보고 다음 수를 정하세요.", "화면 위 표시로 지금 시간이 흐르는지 알 수 있어요."],
    svg: frame(
      `${cone(70, 60, 0, 70)}${guard(70, 60, 0)}<g transform="translate(170 60)"><rect x="-22" y="-26" width="14" height="52" rx="4" fill="${C.ink}"/><rect x="8" y="-26" width="14" height="52" rx="4" fill="${C.ink}"/></g>`,
    ),
  },
  vision: {
    title: "노란 부채꼴은 경비의 시야예요",
    lines: ["부채꼴 안에 들어가면 들켜요.", "벽 뒤는 보지 못해요. 시야도 벽에서 잘려요.", "경비는 정해진 길을 되풀이해요. 멈춘 동안 잘 지켜보세요."],
    svg: frame(
      `<path d="M40 60 L170 20 L170 104 Z" fill="${C.cone}"/><path d="M118 44 L170 33 L170 120 L118 120 Z" fill="${C.floor}"/><rect x="118" y="44" width="22" height="58" fill="${C.wall}"/>${guard(40, 60, 0)}${player(160, 78)}`,
    ),
  },
  wait: {
    title: "기다리기",
    lines: ["아래 [기다리기]를 누르고 있으면 제자리에서 시간만 흘러요.", "떼면 다시 멈춰요.", "경비가 지나가길 기다릴 때 써요."],
    svg: frame(
      `<rect x="50" y="34" width="140" height="52" rx="26" fill="${C.ink}" fill-opacity=".1" stroke="${C.ink}" stroke-opacity=".4"/><circle cx="84" cy="60" r="14" fill="none" stroke="${C.ink}" stroke-width="3"/><path d="M84 52 V60 L90 64" stroke="${C.ink}" stroke-width="3" fill="none" stroke-linecap="round"/><text x="108" y="66" fill="${C.ink}" font-size="17" font-weight="700" font-family="sans-serif">기다리기</text>`,
    ),
  },
  suspect: {
    title: "'?'가 차오르면 위험해요",
    lines: ["시야에 잠깐 들어가면 경비 머리 위에 '?'가 차올라요.", "가득 차기 전에 시야 밖으로 나가면 괜찮아요.", "많이 찼다면 경비가 마지막으로 본 곳을 확인하러 와요."],
    svg: frame(
      `${cone(70, 70, 0, 80)}${guard(70, 70, 0)}<circle cx="70" cy="36" r="13" fill="#0E121A" stroke="${C.guard}" stroke-width="3" stroke-dasharray="50 100"/><text x="70" y="42" text-anchor="middle" fill="${C.guard}" font-size="17" font-weight="800" font-family="sans-serif">?</text>${player(140, 84)}`,
    ),
  },
  alert: {
    title: "'!'는 들킨 거예요",
    lines: ["경비가 나를 쫓아와요.", "1초 넘게 계속 보이면 실패예요.", "벽 뒤로 숨으면 경비는 마지막으로 본 곳을 찾아봐요."],
    svg: frame(
      `${guard(70, 70, 0)}<circle cx="70" cy="36" r="13" fill="${C.red}"/><text x="70" y="42" text-anchor="middle" fill="#0E121A" font-size="17" font-weight="900" font-family="sans-serif">!</text><rect x="120" y="30" width="20" height="70" fill="${C.wall}"/>${player(170, 66)}`,
    ),
  },
  kill: {
    title: "등 뒤나 옆에서 처치해요",
    lines: ["경비의 등 뒤나 옆에 바짝 붙으면 경비 둘레에 주황 고리가 떠요.", "그때 오른쪽 아래 [처치] 버튼이 켜져요. 누르면 조용히 처치해요 (경비를 눌러도 돼요).", "정면에서는 안 돼요."],
    svg: frame(
      `${cone(130, 60, 0, 90)}${guard(130, 60, 0)}<circle cx="130" cy="60" r="20" fill="none" stroke="#FF8A3D" stroke-width="3" stroke-dasharray="5 5"/>${player(98, 60)}<path d="M40 60 H80" stroke="${C.player}" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round"/>`,
    ),
  },
  run: {
    title: "달리기는 발소리가 나요",
    lines: ["[달리기]를 켜면 빨라지지만 발소리 고리가 퍼져요.", "고리 안의 경비는 그 자리를 확인하러 와요.", "일부러 소리를 내서 경비를 자리에서 끌어낼 수 있어요."],
    svg: frame(
      `<circle cx="70" cy="60" r="46" fill="none" stroke="${C.ink}" stroke-opacity=".25" stroke-width="2"/><circle cx="70" cy="60" r="28" fill="none" stroke="${C.ink}" stroke-opacity=".45" stroke-width="2"/>${player(70, 60)}${guard(160, 60, 180)}<text x="160" y="36" text-anchor="middle" fill="${C.guard}" font-size="17" font-weight="800" font-family="sans-serif">?</text>`,
    ),
  },
  target: {
    title: "보라색 왕관이 이번 대상이에요",
    lines: ["대상을 처치해야 출구가 열려요.", "대상도 다른 경비처럼 볼 수 있어요.", "옆이나 뒤로 다가가세요."],
    svg: frame(
      `${cone(120, 50, 90, 60)}${guard(120, 50, 90, C.target)}<path d="M108 26 l4 -10 l8 7 l8 -7 l4 10 z" fill="${C.target}"/><rect x="30" y="86" width="26" height="22" rx="4" fill="${C.exit}" fill-opacity=".25" stroke="${C.exit}"/>`,
    ),
  },
  body: {
    title: "쓰러진 경비가 발견되면",
    lines: ["다른 경비가 쓰러진 경비를 보면 그곳으로 달려가요.", "그 뒤로는 모든 경비의 시야가 넓어지고 더 빨리 알아채요.", "아무도 보지 않을 때 처치하세요."],
    svg: frame(
      `<g transform="translate(70 70)"><circle r="11" fill="#55606F"/><path d="M-6 -6 L6 6 M6 -6 L-6 6" stroke="#0E121A" stroke-width="3"/></g>${cone(170, 60, 180, 80, 44)}${guard(170, 60, 180)}<circle cx="170" cy="28" r="12" fill="${C.red}"/><text x="170" y="34" text-anchor="middle" fill="#0E121A" font-size="16" font-weight="900" font-family="sans-serif">!</text>`,
    ),
  },
  map: {
    title: "[지도]로 전체를 봐요",
    lines: ["화면은 나를 따라 움직여요. 맵 전체는 위쪽 [지도] 버튼으로 봐요.", "지도를 여는 동안 시간은 멈춰요. 나·경비·대상·아이템·출구가 지금 있는 곳에 보여요.", "경비가 다니는 길은 지도에 나오지 않아요. 직접 지켜보세요."],
    svg: frame(
      `<rect x="40" y="16" width="160" height="88" rx="8" fill="#0E121A" stroke="${C.wall}" stroke-width="2"/><rect x="58" y="30" width="40" height="30" fill="${C.wall}"/><rect x="132" y="56" width="50" height="30" fill="${C.wall}"/><circle cx="72" cy="86" r="6" fill="${C.player}"/><circle cx="120" cy="40" r="5" fill="${C.guard}"/><circle cx="160" cy="36" r="5" fill="${C.guard}"/><circle cx="110" cy="76" r="6" fill="${C.target}"/><circle cx="186" cy="28" r="4" fill="${C.clock}"/>`,
    ),
  },
  stone: {
    title: "돌멩이로 시선을 끌어요",
    lines: ["아래 [돌멩이]를 누르고, 던질 곳을 눌러요. 점선 원 안, 벽 너머가 아닌 곳에 던질 수 있어요.", "떨어진 곳에서 소리가 나고, 근처 경비가 확인하러 가요.", "바닥의 돌멩이를 밟으면 주워요."],
    svg: frame(
      `${player(50, 80)}<path d="M50 80 Q110 10 170 70" fill="none" stroke="${C.stone}" stroke-width="2" stroke-dasharray="4 6"/><circle cx="170" cy="70" r="6" fill="${C.stone}"/><circle cx="170" cy="70" r="24" fill="none" stroke="${C.ink}" stroke-opacity=".4" stroke-width="2"/>${guard(205, 40, 135)}<text x="205" y="22" text-anchor="middle" fill="${C.guard}" font-size="16" font-weight="800" font-family="sans-serif">?</text>`,
    ),
  },
  clock: {
    title: "알람 시계는 5초 뒤에 울려요",
    lines: ["아래 [시계]를 누르면 내 자리에 놓여요.", "5초 뒤 2초 동안 크게 울려서 경비와 대상을 불러요.", "놓고 반대쪽으로 움직이면 길이 열려요. 바닥의 시계를 밟으면 주워요."],
    svg: frame(
      `<g transform="translate(70 62)"><circle r="20" fill="${C.clock}"/><circle r="14" fill="#0E121A"/><text y="6" text-anchor="middle" fill="${C.clock}" font-size="16" font-weight="900" font-family="sans-serif">5</text></g><circle cx="70" cy="62" r="40" fill="none" stroke="${C.clock}" stroke-opacity=".4" stroke-width="2"/>${guard(150, 50, 180)}${guard(190, 80, 200)}${player(200, 22)}`,
    ),
  },
  choice: {
    title: "할래, 말래",
    lines: ["이름 있는 인물 옆에 가면 시간이 멈추고 [처치할래] [말래]를 골라요.", "말래를 고르면 그 사람은 두고 임무를 이어 가요. 어느 쪽도 정답은 없어요.", "고른 것은 이야기의 끝을 바꿔요."],
    svg: frame(
      `${guard(70, 60, 0, C.target)}${player(40, 60)}<rect x="120" y="28" width="96" height="28" rx="14" fill="${C.red}"/><text x="168" y="47" text-anchor="middle" fill="#0E121A" font-size="14" font-weight="800" font-family="sans-serif">처치할래</text><rect x="120" y="66" width="96" height="28" rx="14" fill="#2A3242"/><text x="168" y="85" text-anchor="middle" fill="${C.ink}" font-size="14" font-weight="800" font-family="sans-serif">말래</text>`,
    ),
  },
  item: {
    title: "금빛 서류가 목표 물건이에요",
    lines: ["반짝이는 금빛 서류를 밟으면 주워요.", "목표 물건을 모두 주워야 출구가 열려요.", "[지도]에서도 위치를 볼 수 있어요."],
    svg: frame(
      `<g transform="translate(120 60)"><rect x="-18" y="-24" width="36" height="48" rx="4" fill="#E8C468"/><path d="M-10 -10 H10 M-10 0 H10 M-10 10 H4" stroke="#6B5320" stroke-width="3" stroke-linecap="round"/></g>${player(60, 60)}`,
    ),
  },
  camera: {
    title: "감시 카메라",
    lines: ["벽의 카메라는 좌우로 돌며 봐요. 처치할 수 없어요.", "카메라에 '!'가 뜨면 근처 경비들이 그 자리로 달려와요.", "카메라가 반대쪽을 볼 때 지나가세요."],
    svg: frame(
      `<rect x="20" y="20" width="200" height="16" fill="${C.wall}"/><g transform="translate(120 36)"><rect x="-10" y="-6" width="20" height="14" rx="3" fill="#8FA3BF"/><circle cx="0" cy="8" r="4" fill="${C.red}"/></g><path d="M120 44 L80 110 L160 110 Z" fill="${C.cone}"/>${player(200, 90)}`,
    ),
  },
  dog: {
    title: "경비견",
    lines: ["경비견은 빠르고, 가까이 가면 등 뒤에서도 냄새로 알아채요.", "처치할 수 없어요. 소리로 멀리 보내거나 피해 가세요.", "개는 소리를 경비보다 멀리서 들어요."],
    svg: frame(
      `<circle cx="100" cy="64" r="36" fill="none" stroke="${C.guard}" stroke-opacity=".5" stroke-width="2" stroke-dasharray="4 5"/><g transform="translate(100 64)"><ellipse rx="13" ry="10" fill="#B07A4A" stroke="#0E121A" stroke-width="2"/><circle cx="-8" cy="-9" r="4" fill="#B07A4A"/><circle cx="8" cy="-9" r="4" fill="#B07A4A"/></g>${player(160, 64)}`,
    ),
  },
  heavy: {
    title: "중무장 경비",
    lines: ["방패를 든 중무장 경비는 느리지만, 옆에서는 처치되지 않아요.", "바로 등 뒤로 다가가야 빨간 고리가 떠요.", "소리로 돌려세운 뒤 뒤로 가는 것도 방법이에요."],
    svg: frame(
      `${cone(130, 60, 0, 80)}<g transform="translate(130 60)"><circle r="13" fill="#7C8798" stroke="#0E121A" stroke-width="2"/><rect x="9" y="-12" width="6" height="24" rx="2" fill="#C9CED8"/></g><circle cx="130" cy="60" r="22" fill="none" stroke="${C.red}" stroke-width="3" stroke-dasharray="5 5"/>${player(100, 60)}<path d="M100 92 l-10 10 M100 28 l-10 -10" stroke="${C.ink}" stroke-opacity=".3" stroke-width="2"/>`,
    ),
  },
};

const SEEN_KEY = "do-or-dont:tips:v1";

export function seenTips(): Set<TipKey> {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]"));
  } catch {
    return new Set();
  }
}

export function markSeen(keys: TipKey[]) {
  const s = seenTips();
  keys.forEach((k) => s.add(k));
  localStorage.setItem(SEEN_KEY, JSON.stringify([...s]));
}
