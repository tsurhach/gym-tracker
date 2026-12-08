import { MUSCLES, MAJOR_MUSCLES } from "./constants.js";
import { newItem } from "./session.js";
import { t } from "./i18n/index.js";
import { BW_STAND_IN, bwMode, homeOk, isHeavy } from "./logic.js";

export const PRESETS = [
  {
    key: "full",
    get label() {
      return t("proposal.full");
    },
    workouts: [
      {
        get name() {
          return t("proposal.full");
        },
        muscles: MUSCLES,
      },
    ],
  },
  {
    key: "ul",
    get label() {
      return t("proposal.upperLower");
    },
    workouts: [
      {
        get name() {
          return t("proposal.upper");
        },
        muscles: [
          "Chest",
          "Back",
          "Shoulders",
          "Biceps",
          "Triceps",
          "Forearms",
        ],
      },
      {
        get name() {
          return t("proposal.lower");
        },
        muscles: ["Quads", "Hamstrings", "Glutes", "Calves", "Abs"],
      },
    ],
  },
  {
    key: "ppl",
    get label() {
      return t("proposal.ppl");
    },
    workouts: [
      {
        get name() {
          return t("proposal.push");
        },
        muscles: ["Chest", "Shoulders", "Triceps"],
      },
      {
        get name() {
          return t("proposal.pull");
        },
        muscles: ["Back", "Biceps", "Forearms"],
      },
      {
        get name() {
          return t("proposal.legs");
        },
        muscles: ["Quads", "Hamstrings", "Glutes", "Calves", "Abs"],
      },
    ],
  },
];

// "A", "B", ... "Z", then "27", "28", ...
export function blankWorkouts(n) {
  return Array.from({ length: Math.max(0, n) }, (_, i) => ({
    name: i < 26 ? String.fromCharCode(65 + i) : String(i + 1),
    muscles: [],
  }));
}

const MINOR_SOLO = ["Forearms", "Calves", "Abs"];

// How many exercises one muscle gets, given how many muscles are ticked.
function countFor(m, n) {
  if (n >= 7) return 1;
  if (n >= 4) return MAJOR_MUSCLES.includes(m) ? 2 : 1;
  return MINOR_SOLO.includes(m) && n > 1 ? 1 : 2;
}

// noEquip: false (gym), true (bodyweight only) or "home" (bodyweight + dumbbell/kettlebell, see homeOk).
// A muscle with none of its own (Biceps without home weights) gets its BW_STAND_IN moves.
export function proposeItems(muscles, library, goalKey, noEquip = false) {
  if (noEquip) library = library.filter((e) => homeOk(e, noEquip === "home"));
  const seen = new Set();
  const items = [];
  for (const m of muscles) {
    let own = library.filter((e) => e.primary === m);
    if (noEquip && !own.length) own = (BW_STAND_IN[m] ?? []).map((id) => library.find((e) => e.id === id)).filter((e) => e && !seen.has(e.id));
    for (const ex of own.slice(0, countFor(m, muscles.length))) {
      if (seen.has(ex.id)) continue;
      seen.add(ex.id);
      items.push(newItem(ex.id, goalKey, ex));
    }
  }
  return items;
}

// Settings switch "warm-up sets": the first heavy exercise of a workout gets 1 warm-up set (the order already puts the big lifts first).
function warmFirst(items, library, on) {
  const i = on ? items.findIndex((x) => isHeavy(library.find((e) => e.id === x.exerciseId))) : -1;
  return items.map((it, k) => (k === i ? { ...it, warm: 1 } : it));
}

export function buildPlan(drafts, library, goalKey, warmups = false) {
  return drafts.map((d) => ({
    id: crypto.randomUUID(),
    name: d.name,
    muscles: [...d.muscles],
    ...(d.noEquipment ? { noEquipment: true } : {}),
    ...(d.noEquipment && d.homeWeights ? { homeWeights: true } : {}),
    items: warmFirst(proposeItems(d.muscles, library, goalKey, bwMode(d)), library, warmups),
  }));
}
