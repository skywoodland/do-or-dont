import type { ChoiceKey, ChoiceValue, LevelDef, StoryLine } from "./types";

/**
 * 이야기 진행 기록 (이 기기에만). docs/story.md 6~9장.
 * - 선택은 그 임무를 다시 하면 새 선택으로 바뀌어요 (선택 지점부터 다시 하기)
 * - 처치 수는 결말을 정하지 않고 마지막 문장만 바꿔요
 */
export type EndingId = "A" | "B" | "C";

export interface StoryState {
  choices: Partial<Record<ChoiceKey, ChoiceValue>>;
  /** 임무별 마지막 완료 때 처치한 경비 수 (대상 제외) */
  guardKills: Record<string, number>;
  endings: EndingId[];
  /** 대화를 본 임무 */
  seenBriefs: string[];
  /** 바로 앞에 마친 임무의 결과 (다음 임무 첫 줄 반응용) */
  last?: { levelId: string; kills: number; alerts: number };
}

const KEY = "do-or-dont:story:v1";

export function loadStory(): StoryState {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "");
    if (s && typeof s === "object" && s.choices) return { guardKills: {}, endings: [], seenBriefs: [], ...s };
  } catch {
    /* 처음 */
  }
  return { choices: {}, guardKills: {}, endings: [], seenBriefs: [] };
}

export function saveStory(s: StoryState) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

/** 선택과 '결말 뒤 숨은 줄'에 맞는 대사만 */
export function visibleLines(lines: StoryLine[] | undefined, s: StoryState): StoryLine[] {
  return (lines ?? []).filter(
    (l) => (!l.if || s.choices[l.if.choice] === l.if.is) && (!l.afterEnding || s.endings.length > 0),
  );
}

/** 지난 임무 결과에 대한 부엉의 첫 줄 — 수치는 숨기고 말투로만 */
export function reactionLine(s: StoryState, level: LevelDef, prev: LevelDef | undefined): StoryLine | null {
  if (!prev || level.chapter === 1 || !s.last || s.last.levelId !== prev.id) return null;
  const { kills, alerts } = s.last;
  if (kills === 0 && alerts === 0) return { who: "부엉", text: "조용했네. 아무도 너 못 봤대." };
  if (kills >= 6) return { who: "부엉", text: `라디오에 나오더라. 경비 ${kills}.` };
  if (alerts >= 3) return { who: "부엉", text: "시끄러웠어. 다음엔 셈을 좀 하고 가." };
  if (kills > 0) return { who: "부엉", text: `${kills}명. 셈은 맞네.` };
  return { who: "부엉", text: "들키긴 했어도 아무도 안 다쳤네." };
}

export function endingFor(c: StoryState["choices"]): EndingId {
  if (c.bueong === "spare" && c.eunbangul === "spare") return "A";
  if (c.bueong === "kill" && c.meokgureum === "kill") return "B";
  return "C";
}

export type Playstyle = "ghost" | "normal" | "executioner";

export function playstyle(s: StoryState, levels: LevelDef[]): Playstyle {
  const total = levels.filter((l) => l.chapter >= 2).reduce((n, l) => n + (s.guardKills[l.id] ?? 0), 0);
  if (total <= 5) return "ghost";
  if (total >= 25) return "executioner";
  return "normal";
}

export interface Ending {
  id: EndingId;
  title: string;
  /** 결말 목록에서 아직 못 본 결말의 힌트 */
  hint: string;
  scene: string[];
  lines: StoryLine[];
}

export const ENDINGS: Record<EndingId, Ending> = {
  A: {
    id: "A",
    title: "갠 날",
    hint: "은방울과 부엉, 둘 다 살려 두면",
    scene: [
      "은방울이 장부를 신문사에 넘겼다.",
      "아침, 오랜만에 비가 그쳤다.",
      "아버지 가게의 녹슨 셔터를 올렸다. 부엉의 번호는 없는 번호가 되었다.",
    ],
    lines: [
      { who: "부엉", text: "할래, 말래?" },
      { who: "나", text: "이제 안 물어봐도 돼." },
    ],
  },
  B: {
    id: "B",
    title: "새 우산",
    hint: "먹구름과 부엉, 둘 다 처치하면",
    scene: [
      "장부를 쥐고 등대를 나왔다.",
      "몇 달 뒤, 새 폴더폰으로 모르는 아이에게 첫 문자를 보냈다.",
      "민트색 두건은 서랍 안에 있다.",
    ],
    lines: [
      { who: "나", text: "오늘이 첫 일이지? 긴장 풀어." },
      { who: "나", text: "우리 일은 늘 하나야. 할래, 말래." },
    ],
  },
  C: {
    id: "C",
    title: "젖은 새벽",
    hint: "그 밖의 길",
    scene: ["부두 끝에서 장부를 바다에 던졌다.", "비는 계속 온다.", "휴대폰이 울린다."],
    lines: [{ who: "모르는 번호", text: "할래, 말래?" }],
  },
};

export const PLAYSTYLE_LINE: Record<Playstyle, string> = {
  ghost: "아무도 그날 밤 나를 보지 못했다.",
  normal: "그날 밤의 셈은 나만 안다.",
  executioner: "다음 날 신문 1면에는 회색 우산 경비들의 이름이 실렸다.",
};
