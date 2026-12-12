import { MUSCLES } from "../constants.js";
import { firstDayOf, muscleName, muscleTallyWeek, weekMuscles } from "../logic.js";
import { t, weekday } from "../i18n/index.js";
import { esc } from "../ui.js";
import { progressHead } from "./history.js";

const MARK = { trained: "&#10003;", missed: "!", rest: "&ndash;", planned: "" };

function weekCard(state, now) {
  const days = weekMuscles(state.sessions, state.settings.schedule, state.workouts, now, state.settings);
  const cell = (d) => {
    const label = d.state === "rest" ? t("muscles.rest") : d.workout ? esc(d.workout) : "";
    const note = d.state === "missed" ? t("muscles.missed") : d.isToday && d.state === "planned" ? t("muscles.today") : "";
    return `<div class="day ${d.state}${d.isToday ? " today" : ""}"><span class="dn">${weekday(d.dow, "narrow")}</span><span class="mk">${MARK[d.state]}</span><span class="wn">${label}</span>${
      d.muscles.length ? `<span class="ms">${d.muscles.map((m) => esc(muscleName(m))).join("<br>")}</span>` : note ? `<span class="ms muted">${note}</span>` : ""
    }</div>`;
  };
  return `<section class="card"><div class="top"><b>${t("muscles.weekTitle")}</b><a class="link" href="#/settings">${t("muscles.editSchedule")}</a></div>
    <div class="week">${days.map(cell).join("")}</div>
    <div class="legend small muted"><span>&#10003; ${t("muscles.lgTrained")}</span><span>! ${t("muscles.lgMissed")}</span><span>&ndash; ${t("muscles.lgRest")}</span><span>${t("muscles.lgToday")}</span></div></section>`;
}

export function render(root, ctx) {
  const now = Date.now();
  const tally = muscleTallyWeek(ctx.state.sessions, now, firstDayOf(ctx.state.settings));
  const max = Math.max(...MUSCLES.map((m) => tally[m]));
  const zero = MUSCLES.filter((m) => !tally[m]);
  const body = max
    ? `<section class="card">${MUSCLES.map(
        (
          m,
        ) => `<div class="row"><span class="grow">${esc(muscleName(m))}</span><span class="muted">${t("muscles.sets", { n: tally[m] })}</span></div>
      <div class="bar" aria-hidden="true"><i style="width:${(tally[m] / max) * 100}%"></i></div>`,
      ).join("")}</section>
      ${zero.length ? `<section class="card"><div class="stuck">${t("muscles.notTrained")}</div><div class="tags">${zero.map((m) => `<span class="tag">${esc(muscleName(m))}</span>`).join(" ")}</div></section>` : ""}`
    : `<section class="card"><p><b>${t("muscles.none")}</b></p><p class="muted">${t("muscles.noneHint")}</p></section>`;
  root.innerHTML = `${progressHead("muscles")}
    <p class="subtitle">${t("muscles.subtitle")}</p>${weekCard(ctx.state, now)}${body}`;
}
