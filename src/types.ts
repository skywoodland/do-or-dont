import type { TipKey } from "./tips";

/**
 * 임무 정의 형식.
 *
 * 맵 기호
 *  #  벽 (지나갈 수 없고 시야도 막아요)
 *  x  상자 (벽과 같아요)
 *  .  바닥
 *  S  시작 위치 (1개)
 *  E  출구 (1개)
 *  o  돌멩이 (밟으면 주워요)
 *  a  알람 시계 (밟으면 주워요)
 *  k  목표 물건 (장부 사본·첫 장 등, 이름은 LevelDef.itemName). 모두 주워야 출구가 열려요
 *
 * 좌표는 [열, 행] (0부터). 각도는 도(degree): 0 오른쪽 · 90 아래 · 180 왼쪽 · 270 위
 *
 * 출구가 열리는 조건: 대상(target)이 모두 처치되었거나 '말래'로 살려 두었고, 목표 물건(k)을 모두 주웠을 때.
 */

/** 이야기 선택 지점 (docs/story.md 6장) */
export type ChoiceKey = "collector" | "eunbangul" | "meokgureum" | "bueong";
export type ChoiceValue = "kill" | "spare";

/** 앞의 선택에 따라 넣거나 뺄 때 */
export interface Cond {
  choice: ChoiceKey;
  is: ChoiceValue;
}

export interface GuardDef {
  /** 순찰 지점 [열, 행]. 한 곳이면 그 자리에 서 있어요 */
  route: [number, number][];
  /** 지점마다 머무는 시간(초) */
  waits?: number[];
  /** 지점에서 머무는 동안 차례로 바라보는 방향 */
  looks?: number[][];
  /** 한 방향을 바라보는 시간(초) */
  lookEach?: number;
  /** 몇 번째 지점에서 시작할지 */
  startAt?: number;
  /** 이번 임무의 대상 (처치하거나, choice가 있으면 '말래'로 살려 둬도 돼요) */
  target?: boolean;
  /**
   * 종류
   *  guard  기본 경비
   *  dog    경비견: 빠르고, 시야는 짧지만 가까이(1.8칸 안) 오면 방향과 상관없이 냄새로 알아채요.
   *         소리를 더 멀리서 들어요. 처치할 수 없어요 — 피하거나 소리로 유인해요
   *  heavy  중무장 경비: 느리고, 등 뒤(바로 뒤 ±60°)에서만 처치돼요. 옆에서는 안 돼요
   */
  kind?: "guard" | "dog" | "heavy";
  /** 이름 있는 인물 (머리 위에 이름 표시) */
  name?: string;
  /** 이 인물 옆에 가면 [처치할래 / 말래] 선택 창이 떠요 */
  choice?: ChoiceKey;
  /** 선택 창에서 이 인물이 하는 말 한 줄 */
  plea?: string;
  /** 앞의 선택이 이럴 때만 나와요 */
  if?: Cond;
}

/** 벽에 붙은 감시 카메라: 좌우로 돌며 보고, 나를 알아채면 근처 경비를 불러요. 처치할 수 없어요 */
export interface CameraDef {
  /** 카메라가 붙은 벽 칸 [열, 행] — 반드시 '#' 칸 */
  at: [number, number];
  /** 이 두 각도 사이를 왕복하며 봐요 (도) */
  sweep: [number, number];
  /** 한 번 왕복하는 데 걸리는 시간(초), 기본 6 */
  period?: number;
  if?: Cond;
}

export type Speaker = "부엉" | "나" | "은방울" | "먹구름" | "철우" | "수금원" | "모르는 번호";

export interface StoryLine {
  who: Speaker;
  text: string;
  /** 앞의 선택이 이럴 때만 보여요 */
  if?: Cond;
  /** 결말을 하나라도 본 뒤에만 보이는 숨은 줄 */
  afterEnding?: boolean;
}

export interface LevelDef {
  id: string;
  chapter: 1 | 2 | 3;
  title: string;
  subtitle: string;
  map: string[];
  guards: GuardDef[];
  cameras?: CameraDef[];
  /** 목표 물건(k)의 이름. 예: "장부 사본" */
  itemName?: string;
  /** 이 임무에서 처음 보여 줄 도움말 */
  tips: TipKey[];
  /** 달리기 버튼을 보여 줄지 */
  run?: boolean;
  /** 처음 가진 아이템 */
  items?: { stone?: number; clock?: number };
  /** 경비 속도 배율 (뒤로 갈수록 빠르게) */
  guardSpeed?: number;
  /** 임무 앞 문자 대화 (3~6줄) */
  story: StoryLine[];
  /** 임무를 마친 뒤 한 줄 (결과 화면) */
  after?: StoryLine[];
}
