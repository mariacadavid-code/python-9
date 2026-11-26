// Práctica personalizada del Laboratorio. Los ejercicios se adaptan al nivel del estudiante (1 a 5):
// vienen de la IA (Gemini, a través del Apps Script) y, si la IA no está disponible, del banco de ejercicios del curso.
// Cada ejercicio de la IA se verifica con Python real en el navegador antes de mostrarse.
import { CFG, h, esc, seedFrom, rng, normOut, toast } from "./util.js";
import * as api from "./api.js";
import { MISSIONS } from "./missions/index.js";
import { S, save, award, PRACTICE_RANKS, practiceRank } from "./state.js";
import { avatarSVG, avatarState } from "./avatar.js";
import { prepare, render, TYPE_INFO } from "./exercises.js";
import { runPython } from "./py.js";
import { buddy } from "./honti.js";
import { listenButton, plainText } from "./a11y.js";

const NAMES = PRACTICE_RANKS.map((r) => r.name);

// Qué sabe el estudiante según las misiones que ya abrió. La IA solo usa estos temas.
const TOPICS = {
  1: "print, variables, tipos de datos (int, float, str, bool), comentarios y asignación múltiple",
  2: "operaciones aritméticas (+ - * / // % **), jerarquía de operaciones y variables que se acumulan",
  3: "cadenas de texto: comillas, índices, slicing y métodos como upper, lower, replace y split",
  4: "input(), conversión con int() y float(), y f-strings",
  5: "booleanos, comparaciones, and, or, not, y condicionales if, elif y else",
  6: "listas: crear, índices, append, remove, len y sort",
  7: "bucles for con range y while, break y continue",
  8: "funciones con def, parámetros, valores por defecto y return",
};

// replaceChildren convierte null en el texto "null": se filtran los vacíos antes de pintar.
const put = (el, ...nodes) => el.replaceChildren(...nodes.filter((n) => n != null && n !== false));

const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Bogota" });

export const DAILY_LAB_GOAL = 3;
export const DAILY_LAB_COINS = 10;
export const RANK_UP_COINS = 15;

export function aiState() {
  const st = S.state;
  st.ai ??= { level: 1, ok: 0, no: 0, hist: [], seen: [], day: "", todayEx: 0, todayXp: 0, todaySolved: 0, done: 0, days: [] };
  const a = st.ai;
  if (!Array.isArray(a.days)) a.days = [];
  if (a.day !== today()) { a.day = today(); a.todayEx = 0; a.todayXp = 0; a.todaySolved = 0; }
  return a;
}

export function dailyLabProgress() {
  const a = aiState();
  const doneToday = Number(a.todaySolved) || 0;
  return {
    doneToday,
    goal: DAILY_LAB_GOAL,
    bonusDone: a.dailyBonusDay === today(),
    daysCount: a.days.length,
  };
}

// Registra un ejercicio resuelto en el Laboratorio (Práctica con IA o Repasa tus errores):
// cuenta para el reto diario (+10 Pycoins al 3.º) y para la insignia de 3 días distintos.
export function recordLabPractice() {
  const a = aiState();
  const d = today();
  a.todaySolved = (Number(a.todaySolved) || 0) + 1;
  if (!a.days.includes(d)) {
    a.days.push(d);
    a.days = a.days.slice(-60);
  }
  if (a.days.length >= 3) award("lab-racha3");
  let dailyBonus = 0;
  if (a.todaySolved >= DAILY_LAB_GOAL && a.dailyBonusDay !== d) {
    a.dailyBonusDay = d;
    S.state.coins = (Number(S.state.coins) || 0) + DAILY_LAB_COINS;
    dailyBonus = DAILY_LAB_COINS;
    toast(`🎯 ¡Reto diario de Honti cumplido! +${DAILY_LAB_COINS} Pycoins para tu avatar`, "win", 5000);
  }
  return { dailyBonus, doneToday: a.todaySolved, daysCount: a.days.length };
}

function unlockedMissions() {
  const list = MISSIONS.filter((m) => !m.soon && TOPICS[m.id] && (S.isTeacher || S.state.read["m" + m.id]));
  return list.length ? list : [MISSIONS[0]];
}

function unlockedTopics(focusMissionId = null) {
  const ms = unlockedMissions();
  if (focusMissionId) {
    const target = ms.find((m) => m.id === focusMissionId);
    if (target) {
      const others = ms.filter((m) => m.id !== focusMissionId).map((m) => TOPICS[m.id]);
      return [...others, TOPICS[target.id]];
    }
  }
  return ms.map((m) => TOPICS[m.id]);
}

// Respaldo cuando la IA no está disponible: un ejercicio del curso que corresponde al nivel (y al tema elegido si hay).
const BANK_TYPES = { 1: ["predict"], 2: ["fill"], 3: ["parsons", "bug"], 4: ["code"] };
function bankPick(level, focusMissionId = null) {
  const pool = [];
  const ms = unlockedMissions();
  const filtered = focusMissionId ? ms.filter((m) => m.id === focusMissionId) : ms;
  const pickFrom = (list) => {
    for (const m of list) {
      for (const l of m.levels) {
        if (level === 5 ? l.extra : !l.extra && BANK_TYPES[level].includes(l.type)) pool.push(...l.exercises);
      }
    }
  };
  pickFrom(filtered.length ? filtered : ms);
  if (!pool.length) pickFrom(ms);
  if (!pool.length) for (const l of MISSIONS[0].levels) if (!l.extra) pool.push(...l.exercises);
  return rng(seedFrom(S.user.email, "banco", Date.now())).pick(pool);
}

const mdLite = (t) => esc(String(t)).replace(/`([^`]+)`/g, "<code>$1</code>");

function aiExercise(id, e) {
  return {
    id: "ia-" + id, type: "code", title: e.titulo, hint: e.pista || "Divide el problema en pasos pequeños.",
    gen: () => ({
      prompt: mdLite(e.enunciado),
      starter: e.codigo_inicial ? e.codigo_inicial + "\n" : "",
      solution: e.solucion,
      tests: e.pruebas.map((p) => ({ pre: p.antes || "", stdin: p.entradas || [] })),
      usesInput: e.pruebas.some((p) => (p.entradas || []).length),
    }),
  };
}

// La solución propuesta por la IA tiene que funcionar de verdad: sin errores y con salida en todas las pruebas.
async function verify(e) {
  const outs = [];
  for (const p of e.pruebas) {
    const r = await runPython((p.antes ? p.antes + "\n" : "") + e.solucion, p.entradas || [], 4000);
    if (r.err || !String(r.out).trim()) return false;
    outs.push(normOut(r.out));
  }
  const varies = e.pruebas.some((p) => p.antes) || e.pruebas.some((p) => (p.entradas || []).length);
  return !(e.pruebas.length > 1 && varies && new Set(outs).size < 2);
}

async function fetchExercise(a, focusMissionId = null) {
  const temas = unlockedTopics(focusMissionId);
  for (let intento = 0; intento < 2; intento++) {
    let r;
    try { r = await api.call("aiPractice", { nivel: a.level, temas, excluir: a.seen.slice(-60) }); } catch (e) { return { fallback: e.message }; }
    if (await verify(r.ejercicio)) {
      if (r.origen === "ia") api.call("aiReport", { id: r.id, ok: true }).catch(() => {});
      a.seen.push(r.id);
      a.seen = a.seen.slice(-120);
      return { ex: aiExercise(r.id, r.ejercicio), origen: r.origen };
    }
    api.call("aiReport", { id: r.id, ok: false }).catch(() => {});
  }
  return { fallback: "IA_ERROR" };
}

const FALLBACK_MSG = {
  IA_NO_ACTIVA: "La IA todavía no está activa, así que te pongo ejercicios del banco del curso, con tu mismo nivel.",
  IA_LIMITE_DIARIO: "Llegaste al límite de ejercicios nuevos con IA de hoy. Seguimos con el banco del curso.",
  IA_LIMITE_GLOBAL: "La IA está muy ocupada hoy. Seguimos con el banco del curso.",
  IA_LIMITE_GOOGLE: "La IA está muy ocupada ahora. Seguimos con el banco del curso.",
};

export function aiPanel({ celebrate } = {}) {
  const a = aiState();
  const honti = buddy(`¡Hola! Estás en el nivel ${a.level}. Pide un ejercicio cuando quieras.`, "hi");
  const scaleEl = h("div", { class: "ai-scale" });
  const pipsEl = h("div", { class: "ai-pips" });
  const coachEl = h("p", { class: "muted" });
  const limitEl = h("p", { class: "muted", style: { fontSize: "0.85rem" } });
  const stage = h("div", { class: "ai-stage" });
  const placeEl = h("div", { class: "ai-place" });
  const topicEl = h("div", { class: "topic-pills" });
  const dailyEl = h("p", { class: "muted", style: { fontSize: "0.85rem", margin: "4px 0 0" } });
  const askBtn = h("button", { class: "btn primary big" }, "Dame un ejercicio");
  let selectedMission = null;
  let busy = false;

  function paintTopics() {
    const ms = unlockedMissions();
    const pill = (id, label) => h("button", {
      type: "button",
      class: `topic-pill ${selectedMission === id ? "on" : ""}`,
      disabled: busy,
      onclick: () => { selectedMission = id; paintTopics(); },
    }, label);
    topicEl.replaceChildren(
      pill(null, "🎲 Sorpréndeme"),
      ...ms.map((m) => pill(m.id, `${m.emoji} M${m.id}: ${m.title}`)),
    );
  }

  function paintMeta() {
    scaleEl.replaceChildren(...NAMES.map((n, i) => h("div", { class: i + 1 === a.level ? "on" : i + 1 < a.level ? "past" : "" }, h("b", {}, i + 1), h("span", {}, n))));
    pipsEl.replaceChildren(...a.hist.slice(-5).map((v) => h("i", { class: v ? "y" : "n" })));
    const need = 3 - a.ok;
    coachEl.textContent = a.level >= 5 ? "Estás en el nivel más alto. Mantén el ritmo."
      : `Con ${need} acierto${need === 1 ? "" : "s"} seguido${need === 1 ? "" : "s"} sin pistas, subes al nivel ${a.level + 1}.`;
    limitEl.textContent = `Hoy: ${a.todayEx} de ${CFG.AI_DAILY_EX} ejercicios · ${a.todayXp} de ${CFG.AI_DAILY_XP} puntos posibles`;
    const dp = dailyLabProgress();
    dailyEl.textContent = dp.bonusDone
      ? `🎯 Reto diario cumplido (${dp.doneToday}/${dp.goal}) · Días practicados: ${dp.daysCount}`
      : `🎯 Reto de hoy: ${dp.doneToday}/${dp.goal} resueltos para ganar +${DAILY_LAB_COINS} Pycoins · Días practicados: ${dp.daysCount}`;
    askBtn.disabled = busy || a.todayEx >= CFG.AI_DAILY_EX;
    paintTopics();
    const pr = practiceRank(a.level);
    const placedOk = a.placed && !a.placed.skipped;
    const days = placedOk ? Math.max(0, Math.ceil(7 - (Date.now() - a.placed.at) / 864e5)) : 0;
    placeEl.replaceChildren(
      h("div", {}, h("p", { class: "eyebrow" }, "Tu rango"), h("p", { class: "goal-big" }, `${pr.name} · nivel ${a.level}`),
        h("p", { class: "muted", style: { fontSize: "0.85rem" } }, placedOk ? "Tu ubicación ya está hecha." : "Aún no hiciste tu prueba de ubicación: son 5 preguntas y la IA te pone en tu rango.")),
      h("button", { class: placedOk ? "btn" : "btn primary", disabled: busy || !canPlace(), onclick: placement },
        !placedOk ? "Hacer mi prueba de ubicación" : canPlace() ? "Repetir mi ubicación" : `Podrás repetirla en ${days} día${days === 1 ? "" : "s"}`));
  }

  const canPlace = () => S.isTeacher || !a.placed || a.placed.skipped || Date.now() - a.placed.at >= 7 * 864e5;

  // 3 aciertos seguidos sin pistas suben de nivel; 3 ejercicios fallidos seguidos lo bajan un paso.
  function register(kind) {
    const before = a.level;
    if (kind === "ok") { a.ok++; a.no = 0; a.hist.push(1); if (a.ok >= 3 && a.level < 5) { a.level++; a.ok = 0; } }
    else if (kind === "help") { a.ok = 0; a.no = 0; a.hist.push(1); }
    else { a.ok = 0; a.no++; a.hist.push(0); if (a.no >= 3 && a.level > 1) { a.level--; a.no = 0; } }
    a.hist = a.hist.slice(-10);
    if (a.level >= 3) award("ia-nivel3");
    if (a.level > (a.max || 1)) {
      a.max = a.level;
      S.state.coins = (Number(S.state.coins) || 0) + RANK_UP_COINS;
      toast(`🏅 ¡Nueva medalla de rango: ${practiceRank(a.level).name}! +${RANK_UP_COINS} Pycoins`, "win", 5000);
    }
    return a.level - before;
  }

  async function load() {
    if (busy) return;
    if (a.todayEx >= CFG.AI_DAILY_EX) {
      put(stage, h("p", { class: "banner" }, `Hoy ya practicaste ${CFG.AI_DAILY_EX} ejercicios. ¡Buen trabajo! Mañana seguimos.`));
      return;
    }
    busy = true;
    paintMeta();
    honti.say("Déjame pensar un ejercicio a tu medida…", "think");
    put(stage, h("p", { class: "center loading" }, "Honti está preparando tu ejercicio…"));
    const level = a.level;
    const r = await fetchExercise(a, selectedMission);
    const ex = r.fallback ? bankPick(level, selectedMission) : r.ex;
    const origin = r.fallback ? "banco" : r.origen === "ia" ? "ia" : "banco-ia";
    const inst = await prepare(ex, seedFrom(S.user.email, ex.id, Date.now() % 100000));
    const view = render(inst);
    a.todayEx++;
    save();

    let wrong = 0, usedHint = false, solved = false, failedCounted = false;
    const feedback = h("div", { class: "feedback", hidden: true });
    const checkBtn = h("button", { class: "btn primary big" }, "Comprobar ✔");
    const hintBtn = h("button", { class: "btn ghost", onclick: () => {
      usedHint = true; hintBtn.disabled = true;
      feedback.hidden = false; feedback.className = "feedback hint";
      put(feedback, h("strong", {}, "💡 Pista: "), h("span", {}, ex.hint || "Divide el problema en pasos pequeños."));
      honti.say("Buena idea pedir una pista. Pensar con ayuda también es aprender.", "think");
    } }, "💡 Pista");
    const nextBtn = h("button", { class: "btn primary", onclick: () => { busy = false; load(); } }, "Siguiente ejercicio ▶");
    const listen = listenButton(() => [ex.title, plainText(inst.data.prompt || TYPE_INFO[ex.type].ask)].join(". "));

    checkBtn.onclick = async () => {
      if (solved) return;
      checkBtn.disabled = true; checkBtn.textContent = "Revisando…";
      const res = await view.check();
      checkBtn.textContent = "Comprobar ✔"; checkBtn.disabled = false;
      feedback.hidden = false;
      if (res.ok) {
        solved = true;
        const firstTry = wrong === 0 && !usedHint;
        const base = (CFG.AI_XP[level - 1] || 10) + (firstTry ? 5 : 0);
        const gain = Math.min(base, Math.max(0, CFG.AI_DAILY_XP - a.todayXp));
        const coinsGain = Math.round(gain / 5);
        S.state.xp += gain;
        S.state.coins = (Number(S.state.coins) || 0) + coinsGain;
        a.todayXp += gain; a.done++;
        const delta = failedCounted ? 0 : register(firstTry ? "ok" : "help");
        recordLabPractice();
        save({ ejercicio: ex.id, tipo: "ia", correcto: true, xp: gain });
        feedback.className = "feedback ok";
        put(feedback, 
          h("strong", {}, gain ? `🎉 ¡Correcto! +${gain} puntos${coinsGain ? ` (+${coinsGain} Pycoins)` : ""}` : "🎉 ¡Correcto!"),
          res.note ? h("div", { class: "muted" }, `💡 ${res.note}`) : null,
          gain === 0 ? h("div", { class: "muted" }, "Ya llegaste al tope de puntos de hoy. Practicar igual te sirve mucho.") : null,
          delta > 0 ? h("div", { class: "cheer" }, `¡Subiste al nivel ${a.level}!`) : null,
          h("div", { class: "row" }, a.todayEx < CFG.AI_DAILY_EX ? nextBtn : h("span", { class: "muted" }, "Ese fue tu último ejercicio de hoy. ¡Mañana seguimos!")));
        honti.say(delta > 0 ? `¡Subiste al nivel ${a.level}! Te lo ganaste con práctica.` : "¡Bien hecho! Sigamos con otro.", "cheer", true);
        celebrate?.();
        checkBtn.disabled = true; hintBtn.disabled = true;
      } else {
        wrong++;
        feedback.className = "feedback bad";
        put(feedback, h("strong", {}, res.msg), res.out != null && h("pre", { class: "console" }, res.out));
        honti.say("Sin afán. Mira otra vez y prueba de nuevo.", "hug");
        if (wrong >= 3 && !failedCounted) {
          failedCounted = true;
          const delta = register("fail");
          save();
          feedback.append(h("p", { class: "cheer" }, delta < 0 ? `Vamos un pasito atrás, al nivel ${a.level}, para afianzar. Así se llega más lejos.` : "Este estuvo difícil. Pide una pista o salta al siguiente."),
            h("div", { class: "row" }, a.todayEx < CFG.AI_DAILY_EX ? nextBtn : null));
        }
      }
      paintMeta();
    };

    const notice = r.fallback ? (FALLBACK_MSG[r.fallback] || "No pude traer un ejercicio de la IA. Te pongo uno del banco del curso.") : "";
    put(stage, 
      h("div", { class: "row", style: { justifyContent: "space-between" } },
        h("span", { class: `tagpill ${origin === "ia" ? "lime" : ""}` }, origin === "ia" ? "Hecho para ti con IA" : origin === "banco-ia" ? "Hecho con IA para tu nivel" : "Del banco del curso"),
        h("span", { class: "muted", style: { fontSize: "0.8rem" } }, `Nivel ${level} · ${NAMES[level - 1]}`)),
      notice ? h("p", { class: "muted", style: { fontSize: "0.85rem" } }, notice) : null,
      h("h2", {}, ex.title),
      h("p", { class: "ask" }, ex.type === "code" && origin !== "banco" ? "Escribe tu programa. Lo revisamos con pruebas automáticas." : TYPE_INFO[ex.type].ask),
      view.el,
      feedback,
      h("div", { class: "row" }, checkBtn, hintBtn, listen));
    honti.say(r.fallback ? "Aquí tienes uno de tu nivel. ¡Vamos!" : "¡Listo! Este lo preparé para ti.", "hi", true);
    busy = false;
    paintMeta();
  }

  // Prueba de ubicación: 5 preguntas que parten del nivel medio. Si acierta sube, si falla baja. El rango queda en el nivel más alto que resolvió.
  async function placement() {
    if (busy) return;
    busy = true;
    paintMeta();
    const probe = { level: 3, seen: a.seen };
    let highest = 0, right = 0;
    const results = [];
    for (let i = 1; i <= 5; i++) {
      honti.say(`Pregunta ${i} de 5. Sin pistas, a tu ritmo.`, "think");
      put(stage, h("p", { class: "center loading" }, `Preparando la pregunta ${i} de 5…`));
      const lvl = probe.level;
      const r = await fetchExercise(probe);
      a.seen = probe.seen;
      const ex = r.fallback ? bankPick(lvl) : r.ex;
      const inst = await prepare(ex, seedFrom(S.user.email, ex.id, "ub", Date.now() % 100000));
      const view = render(inst);
      const ok = await new Promise((resolve) => {
        let wrong = 0;
        const feedback = h("div", { class: "feedback", hidden: true });
        const check = h("button", { class: "btn primary big" }, "Comprobar ✔");
        const skip = h("button", { class: "btn ghost", onclick: () => resolve(false) }, "No lo sé");
        check.onclick = async () => {
          check.disabled = true; check.textContent = "Revisando…";
          const res = await view.check();
          check.disabled = false; check.textContent = "Comprobar ✔";
          if (res.ok) { resolve(wrong <= 1); return; }
          wrong++;
          feedback.hidden = false; feedback.className = "feedback bad";
          put(feedback, h("strong", {}, res.msg), res.out != null && h("pre", { class: "console" }, res.out));
          if (wrong >= 3) resolve(false);
        };
        put(stage,
          h("div", { class: "row", style: { justifyContent: "space-between" } }, h("span", { class: "tagpill lime" }, `Pregunta ${i} de 5`), h("span", { class: "muted", style: { fontSize: "0.8rem" } }, "Prueba de ubicación · sin pistas")),
          h("div", { class: "ai-steps" }, Array.from({ length: 5 }, (_, k) => h("i", { class: k < i - 1 ? "ok" : k === i - 1 ? "now" : "" }))),
          h("h2", {}, ex.title),
          h("p", { class: "ask" }, r.fallback ? TYPE_INFO[ex.type].ask : "Escribe tu programa. Lo revisamos con pruebas automáticas."),
          view.el, feedback, h("div", { class: "row" }, check, skip));
      });
      results.push(ok);
      if (ok) { right++; highest = Math.max(highest, lvl); probe.level = Math.min(5, lvl + 1); } else probe.level = Math.max(1, lvl - 1);
    }
    // Si falló las dos últimas, ese nivel era su techo: se baja un escalón.
    if (results.slice(-2).every((x) => !x)) highest = Math.max(1, highest - 1);
    const placed = Math.max(1, highest);
    a.level = placed; a.max = Math.max(a.max || 1, placed); a.ok = 0; a.no = 0; a.hist = [];
    a.placed = { level: placed, at: Date.now() };
    award("ia-ubicacion");
    if (placed >= 3) award("ia-nivel3");
    save();
    const rank = practiceRank(placed);
    put(stage, h("div", { class: "placement-result" },
      h("div", { class: "pr-avatar", html: avatarSVG(avatarState(), 150) }),
      h("h2", {}, `Tu rango: ${rank.name}`),
      h("p", {}, `Respondiste bien ${right} de 5. Empiezas en el nivel ${placed} y ganas ${CFG.AI_XP[placed - 1]} puntos por ejercicio. Si lo haces bien, subes.`),
      h("div", { class: "row", style: { justifyContent: "center" } },
        h("button", { class: "btn primary", onclick: () => { busy = false; load(); } }, "Empezar a practicar"),
        h("a", { class: "btn", href: "#/perfil" }, "Ver mi perfil y compartir"))));
    honti.say(`¡Listo! Tu rango es ${rank.name}. ¡Qué buen comienzo!`, "cheer", true);
    celebrate?.();
    busy = false;
    paintMeta();
  }

  askBtn.onclick = load;
  paintMeta();
  return h("div", { class: "ai" },
    h("section", { class: "card ai-head" },
      honti.el,
      placeEl,
      h("div", { class: "ai-meta" },
        h("div", {}, h("p", { class: "eyebrow" }, "Tu nivel"), scaleEl),
        h("div", {}, h("p", { class: "eyebrow" }, "Últimos 5 ejercicios"), pipsEl, coachEl, limitEl, dailyEl)),
      h("div", {}, h("p", { class: "eyebrow" }, "¿Qué tema quieres practicar?"), topicEl),
      h("div", { class: "row" }, askBtn)),
    h("section", { class: "card" }, stage),
    h("section", { class: "card" },
      h("h3", {}, "Cómo te orienta Honti"),
      h("ul", { class: "reqs" },
        h("li", { class: "ok" }, h("span", { class: "ck" }, "↑"), "Sube de nivel con 3 aciertos seguidos sin pistas."),
        h("li", { class: "ok" }, h("span", { class: "ck" }, "↓"), "Baja un paso si 3 ejercicios seguidos se te hacen muy difíciles, para reforzar."),
        h("li", { class: "ok" }, h("span", { class: "ck" }, "✓"), "Cada ejercicio se revisa con Python antes de llegar a ti."),
        h("li", { class: "ok" }, h("span", { class: "ck" }, "⏱"), `Hay un tope diario (${CFG.AI_DAILY_EX} ejercicios y ${CFG.AI_DAILY_XP} puntos) para que practiques con calma.`))));
}

// ======================= Repasa tus errores (estilo Duolingo) =======================
function findCourseExercise(id) {
  for (const m of MISSIONS) {
    if (m.soon) continue;
    for (const l of m.levels) {
      const ex = l.exercises.find((x) => x.id === id);
      if (ex) return { mission: m, level: l, ex };
    }
  }
  return null;
}

// Reúne los ejercicios donde el estudiante falló (en misiones o exámenes) y separa pendientes vs. superados.
export function collectMistakes(st = S.state) {
  const map = new Map();
  const touch = (id) => {
    if (map.has(id)) return map.get(id);
    const found = findCourseExercise(id);
    if (!found) return null;
    const item = { id, ...found, fails: 0, examFails: 0, fromExam: false };
    map.set(id, item);
    return item;
  };
  for (const [id, n] of Object.entries(st?.fails || {})) {
    const count = Number(n) || 0;
    if (count <= 0) continue;
    const item = touch(id);
    if (item) item.fails += count;
  }
  for (const exInfo of Object.values(st?.exams || {})) {
    const missed = exInfo?.lastReview ? exInfo.lastReview.filter((r) => r && !r.ok).map((r) => r.exId) : exInfo?.missed || [];
    for (const id of missed) {
      const item = id && touch(id);
      if (item) { item.examFails += 1; item.fromExam = true; }
    }
  }
  const doneMap = st?.reviewDone || {};
  const pending = [];
  const mastered = [];
  for (const item of map.values()) {
    item.weight = item.fails + item.examFails * 2;
    if (item.weight > (Number(doneMap[item.id]) || 0)) pending.push(item);
    else mastered.push(item);
  }
  pending.sort((a, b) => Number(b.fromExam) - Number(a.fromExam) || b.weight - a.weight);
  return { pending, mastered };
}

function quickReviewItems(limit = 3) {
  const pool = [];
  for (const m of MISSIONS) {
    if (m.soon || !(S.isTeacher || S.state.read["m" + m.id])) continue;
    for (const l of m.levels) {
      if (l.extra) continue;
      for (const ex of l.exercises) pool.push({ id: ex.id, mission: m, level: l, ex, fails: 0, examFails: 0, fromExam: false, weight: 0, quick: true });
    }
  }
  if (!pool.length) {
    for (const l of MISSIONS[0].levels) {
      if (!l.extra) for (const ex of l.exercises) pool.push({ id: ex.id, mission: MISSIONS[0], level: l, ex, fails: 0, examFails: 0, fromExam: false, weight: 0, quick: true });
    }
  }
  return rng(seedFrom(S.user?.email || "demo", "repaso-rapido", Date.now() % 100000)).sample(pool, limit);
}

async function fetchFocusedAiExercise(a, item) {
  const base = unlockedTopics();
  const focus = `${TOPICS[item.mission.id] || item.mission.title} (refuerzo puntual en: ${item.ex.title})`;
  const temas = [...base.slice(0, 7), focus];
  for (let intento = 0; intento < 2; intento++) {
    let r;
    try { r = await api.call("aiPractice", { nivel: Math.min(4, Math.max(1, a.level || 2)), temas, excluir: a.seen.slice(-60) }); }
    catch (e) { return { fallback: e.message }; }
    if (await verify(r.ejercicio)) {
      if (r.origen === "ia") api.call("aiReport", { id: r.id, ok: true }).catch(() => {});
      a.seen.push(r.id);
      a.seen = a.seen.slice(-120);
      return { ex: aiExercise(r.id, r.ejercicio), origen: r.origen };
    }
    api.call("aiReport", { id: r.id, ok: false }).catch(() => {});
  }
  return { fallback: "IA_ERROR" };
}

export function reviewPanel({ celebrate } = {}) {
  const a = aiState();
  const honti = buddy("Equivocarse es parte de aprender. Aquí repasamos justo lo que te costó un poco más.", "hi");
  const headEl = h("div", {});
  const stage = h("div", { class: "ai-stage" });
  let busy = false;

  const grantReviewXp = (exId, amount = 15) => {
    const gain = Math.min(amount, Math.max(0, CFG.AI_DAILY_XP - a.todayXp));
    S.state.xp += gain;
    S.state.coins = (Number(S.state.coins) || 0) + Math.round(gain / 5);
    a.todayXp += gain;
    recordLabPractice();
    if (collectMistakes().mastered.length >= 5) award("sin-miedo");
    save({ ejercicio: "repaso-" + exId, tipo: "repaso", correcto: true, xp: gain });
    return gain;
  };

  function paintHome() {
    const { pending, mastered } = collectMistakes();
    const roundSize = Math.min(3, pending.length);
    if (pending.length) {
      honti.say(`Encontré ${pending.length} tema${pending.length === 1 ? "" : "s"} donde tropezaste un poco. Hagamos una ronda corta para volverlos tu fortaleza.`, "hi");
    } else {
      honti.say("¡Vas al día! No tienes errores pendientes por repasar. Si quieres, hacemos un repaso rápido de 3 retos.", "cheer");
    }

    const actions = h("div", { class: "row" },
      pending.length
        ? [
            h("button", { class: "btn primary big", disabled: busy, onclick: () => startRound(pending.slice(0, 3)) }, `🔁 Empezar ronda de repaso (${roundSize} reto${roundSize === 1 ? "" : "s"})`),
            h("button", { class: "btn lime", disabled: busy, onclick: () => startAiFocus(pending[0]) }, `🤖 Reto con IA sobre "${pending[0].ex.title}"`),
          ]
        : h("button", { class: "btn primary big", disabled: busy, onclick: () => startRound(quickReviewItems(3)) }, "🔁 Hacer repaso rápido (3 retos)"));

    put(headEl,
      honti.el,
      h("div", { class: "row", style: { justifyContent: "space-between" } },
        h("span", { class: "tagpill lime" }, `${pending.length} pendiente${pending.length === 1 ? "" : "s"} · ${mastered.length} superado${mastered.length === 1 ? "" : "s"}`),
        h("span", { class: "muted", style: { fontSize: "0.85rem" } }, `Tope diario compartido con IA: ${a.todayXp}/${CFG.AI_DAILY_XP} puntos`)),
      actions);

    if (pending.length) {
      put(stage,
        h("h2", {}, "Tus puntos por reforzar"),
        h("p", { class: "muted", style: { margin: "0 0 8px" } }, "Cuando resuelves un reto sin usar pista, se marca como superado y sale de esta lista."),
        h("ul", { class: "plain review-list" }, pending.slice(0, 12).map((item) => h("li", { class: "mistake-row" },
          h("div", {},
            h("strong", {}, `${item.mission.emoji} ${item.ex.title}`),
            h("div", { class: "muted", style: { fontSize: "0.84rem" } },
              `Misión ${item.mission.id}: ${item.mission.title} · ${item.fromExam ? "Falló en examen" : `${item.fails} fallo${item.fails === 1 ? "" : "s"}`}`)),
          h("div", { class: "row", style: { margin: 0 } },
            h("button", { class: "btn ghost", disabled: busy, onclick: () => startRound([item]) }, "Practicar"))))));
    } else {
      put(stage,
        h("div", { class: "review-done-card" },
          h("h2", {}, "¡Lista limpia!"),
          h("p", { class: "muted" }, mastered.length
            ? `Ya superaste ${mastered.length} error${mastered.length === 1 ? "" : "es"} anteriores. Cada vez que falles en un ejercicio o examen, aparecerá aquí para repasarlo con calma.`
            : "Aún no tienes errores registrados. Cuando tropieces en algún ejercicio o examen, aparecerá aquí para practicarlo con variantes nuevas.")));
    }
  }

  async function startAiFocus(item) {
    if (busy || !item) return;
    busy = true;
    honti.say(`Déjame crear un reto especial sobre "${item.ex.title}"…`, "think");
    put(stage, h("p", { class: "center loading" }, "Honti está preparando un ejercicio enfocado en tu error…"));
    const r = await fetchFocusedAiExercise(a, item);
    busy = false;
    if (r.fallback) {
      toast(FALLBACK_MSG[r.fallback] || "La IA no respondió ahora. Te pongo una variante nueva del mismo ejercicio.", "info", 3500);
      return startRound([item]);
    }
    return startRound([{ ...item, ex: r.ex, aiFocus: true }]);
  }

  async function startRound(items) {
    if (busy || !items.length) return;
    busy = true;
    let totalGain = 0;
    let totalCoins = 0;
    let masteredNow = 0;
    let solvedNow = 0;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      honti.say(`Reto ${i + 1} de ${items.length}: ${item.ex.title}. Léelo con calma.`, "think");
      put(stage, h("p", { class: "center loading" }, `Preparando reto ${i + 1} de ${items.length}…`));
      const inst = await prepare(item.ex, seedFrom(S.user?.email || "demo", "repaso", item.id, Date.now() % 100000, i));
      const view = render(inst);

      const outcome = await new Promise((resolve) => {
        let usedHint = false;
        let solved = false;
        const feedback = h("div", { class: "feedback", hidden: true });
        const checkBtn = h("button", { class: "btn primary big" }, "Comprobar ✔");
        const hintBtn = h("button", { class: "btn ghost", onclick: () => {
          usedHint = true;
          hintBtn.disabled = true;
          feedback.hidden = false;
          feedback.className = "feedback hint";
          put(feedback, h("strong", {}, "💡 Pista: "), h("span", {}, item.ex.hint || "Revisa el enunciado paso a paso."));
          honti.say("Buena idea pedir una pista. Si lo logras sin pista la próxima vez, queda superado.", "think");
        } }, "💡 Pista");
        const skipBtn = h("button", { class: "btn ghost", onclick: () => resolve({ ok: false, skipped: true }) }, i + 1 < items.length ? "Saltar ▶" : "Terminar");
        const listen = listenButton(() => [item.ex.title, plainText(inst.data.prompt || TYPE_INFO[item.ex.type].ask)].join(". "));

        checkBtn.onclick = async () => {
          if (solved) return;
          checkBtn.disabled = true;
          checkBtn.textContent = "Revisando…";
          const res = await view.check();
          checkBtn.disabled = false;
          checkBtn.textContent = "Comprobar ✔";
          feedback.hidden = false;
          if (res.ok) {
            solved = true;
            solvedNow++;
            let masteredThis = false;
            if (!item.quick && !usedHint) {
              S.state.reviewDone ??= {};
              S.state.reviewDone[item.id] = Math.max(Number(S.state.reviewDone[item.id]) || 0, item.weight || 1);
              masteredNow++;
              masteredThis = true;
            }
            const gain = grantReviewXp(item.id, 15);
            totalGain += gain;
            totalCoins += Math.round(gain / 5);
            feedback.className = "feedback ok";
            const msgNote = masteredThis
              ? "¡Error superado! Sale de tu lista de pendientes."
              : (!item.quick && usedHint ? "Lo lograste con pista: lo dejamos en tu lista para repasarlo una vez más sin ayuda." : "¡Excelente repaso!");
            put(feedback,
              h("strong", {}, gain ? `🎉 ¡Correcto! +${gain} puntos (+${Math.round(gain / 5)} Pycoins)` : "🎉 ¡Correcto!"),
              res.note ? h("div", { class: "muted" }, `💡 ${res.note}`) : null,
              h("div", { class: "muted" }, msgNote),
              h("div", { class: "row" }, h("button", { class: "btn primary", onclick: () => resolve({ ok: true }) }, i + 1 < items.length ? "Siguiente reto ▶" : "Ver resumen 🎉")));
            honti.say(masteredThis ? "¡Lo dominaste! Un error menos en tu lista." : "¡Bien hecho! Sigamos así.", "cheer", true);
            checkBtn.disabled = true;
            hintBtn.disabled = true;
            skipBtn.hidden = true;
          } else {
            feedback.className = "feedback bad";
            put(feedback, h("strong", {}, res.msg), res.out != null && h("pre", { class: "console" }, res.out));
            honti.say("Sin afán. Mira otra vez con calma o pide una pista.", "hug");
          }
        };

        const badgeText = item.aiFocus ? "🤖 Hecho con IA para tu error" : item.fromExam ? "📝 Repaso de examen" : item.quick ? "🔁 Repaso rápido" : "🔁 Repaso de error";
        put(stage,
          h("div", { class: "row", style: { justifyContent: "space-between", marginTop: 0 } },
            h("span", { class: "tagpill lime" }, `${badgeText} · ${i + 1} de ${items.length}`),
            h("span", { class: "muted", style: { fontSize: "0.82rem" } }, `Misión ${item.mission.id}: ${item.mission.title}`)),
          h("div", { class: "ai-steps" }, Array.from({ length: items.length }, (_, k) => h("i", { class: k < i ? "ok" : k === i ? "now" : "" }))),
          h("h2", {}, item.ex.title),
          h("p", { class: "ask" }, TYPE_INFO[item.ex.type].ask),
          view.el,
          feedback,
          h("div", { class: "row" }, checkBtn, hintBtn, listen, skipBtn));
      });
      if (outcome.skipped) continue;
    }

    busy = false;
    const { pending } = collectMistakes();
    honti.say(solvedNow ? "¡Excelente ronda de repaso! Cada intento te hace más fuerte." : "Cuando quieras volvemos a repasar.", "cheer", solvedNow > 0);
    if (solvedNow > 0) celebrate?.();
    put(stage,
      h("div", { class: "review-done-card" },
        h("h2", {}, solvedNow ? "🎉 ¡Ronda completada!" : "Ronda terminada"),
        h("p", {}, `Resolviste ${solvedNow} de ${items.length} reto${items.length === 1 ? "" : "s"}${masteredNow ? ` · ${masteredNow} error${masteredNow === 1 ? "" : "es"} superado${masteredNow === 1 ? "" : "s"}` : ""}.`),
        totalGain ? h("p", { class: "cheer" }, `+${totalGain} puntos y +${totalCoins} Pycoins`) : null,
        h("div", { class: "row center" },
          h("button", { class: "btn ghost", onclick: paintHome }, "Volver a mi lista"),
          pending.length ? h("button", { class: "btn primary", onclick: () => startRound(pending.slice(0, 3)) }, "Otra ronda de repaso") : null)));
  }

  paintHome();
  return h("div", { class: "ai" },
    h("section", { class: "card ai-head" }, headEl),
    h("section", { class: "card" }, stage));
}
