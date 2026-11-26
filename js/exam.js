// Exámenes (checkpoints): pantalla completa obligatoria, sin pistas, y bloqueo si el estudiante se sale.
// Permite revisar en qué se equivocó y presentar un 2º intento con preguntas distintas (queda la mejor nota).
// Solo la profe puede volver a habilitar un examen bloqueado.
import { CFG, h, seedFrom, rng, toast, modal } from "./util.js";
import { call } from "./api.js";
import { S, save, award, flush } from "./state.js";
import { prepare, render, solutionText, TYPE_INFO } from "./exercises.js";
import { warmup } from "./py.js";
import * as sup from "./supervisor.js";
import { MISSIONS } from "./missions/index.js";

export const MAX_EXAM_ATTEMPTS = 2;

const root = () => document.getElementById("exam-root");
let pollTimer = null;
let clock = null;
let activeExam = null;

export const currentExamId = () => activeExam?.id || "";

function close() {
  clearInterval(pollTimer);
  clearInterval(clock);
  activeExam = null;
  sup.setMode("practica");
  sup.exitFullscreen();
  root().hidden = true;
  root().replaceChildren();
  document.dispatchEvent(new CustomEvent("state-changed"));
}

function screen(...children) {
  root().hidden = false;
  root().replaceChildren(h("div", { class: "exam-screen" }, ...children));
}

export function examLabel(id, info = {}) {
  if (info.title) return info.title;
  const mFin = String(id).match(/^final-m(\d+)$/);
  if (mFin) {
    const m = MISSIONS.find((x) => x.id === Number(mFin[1]));
    return m ? `Examen final · Misión ${m.id}: ${m.title}` : `Examen final · Misión ${mFin[1]}`;
  }
  const mCp = String(id).match(/^cp-(\d+)$/);
  if (mCp) return `Checkpoint · ${mCp[1]} ejercicios`;
  return id;
}

export function canRetakeExam(info) {
  if (!info) return false;
  const attempts = Number(info.attempts || 1);
  const best = Number(info.bestScore ?? info.score ?? 0);
  const total = Number(info.total || CFG.EXAM_QUESTIONS);
  return attempts < MAX_EXAM_ATTEMPTS && best < total;
}

function reviewCards(review = []) {
  if (!review.length) return h("p", { class: "muted center" }, "No hay detalle guardado para este intento.");
  return h("div", { class: "exam-review" }, review.map((item, i) => {
    const typeName = TYPE_INFO[item.type]?.name || item.type;
    return h("article", { class: `card review-item ${item.ok ? "ok" : "bad"}` },
      h("div", { class: "review-head" },
        h("strong", {}, `${item.ok ? "✅" : "❌"} Pregunta ${i + 1}: ${item.title}`),
        h("span", { class: "pill" }, typeName)),
      item.ok && item.note ? h("p", { class: "muted" }, item.note) : null,
      !item.ok && item.msg ? h("p", { class: "error" }, item.msg) : null,
      h("div", { class: "review-cols" },
        h("div", {},
          h("div", { class: "label" }, "Tu respuesta"),
          h("pre", { class: "console" }, item.yours?.trim() ? item.yours : "(vacía)")),
        !item.ok ? h("div", {},
          h("div", { class: "label" }, "Respuesta correcta"),
          h("pre", { class: "console expected-sol" }, item.solution || "")) : null));
  }));
}

// Ver la revisión de un examen ya presentado (desde Mi perfil o Inicio), con opción de 2º intento.
export function openExamReview(examId) {
  const info = S.state.exams?.[examId];
  if (!info) return;
  const title = examLabel(examId, info);
  const attempts = Number(info.attempts || 1);
  const best = Number(info.bestScore ?? info.score ?? 0);
  const total = Number(info.total || CFG.EXAM_QUESTIONS);
  const pe = { id: examId, mission: info.mission || 1, title, final: !!info.final };
  const retry = canRetakeExam(info);
  const hasMistakes = (info.lastReview || []).some((x) => !x.ok);
  screen(
    h("div", { class: "exam-badge" }, best / total >= 0.6 ? "📝" : "💪"),
    h("h1", {}, title),
    h("p", { class: "center" }, `Mejor nota: ${best} de ${total} · Intentos usados: ${attempts} de ${MAX_EXAM_ATTEMPTS}`),
    h("div", { class: "row center" },
      h("button", { class: "btn ghost", onclick: close }, "Volver"),
      hasMistakes ? h("button", { class: "btn lime", onclick: () => { close(); location.hash = "#/lab/repaso"; } }, "🔁 Repasar mis errores") : null,
      retry ? h("button", { class: "btn primary big", onclick: () => openExam(pe) }, `Repetir examen (intento ${attempts + 1} de ${MAX_EXAM_ATTEMPTS})`) : null),
    h("h2", { style: { marginTop: "20px" } }, "Revisión de tu último intento"),
    reviewCards(info.lastReview || []),
  );
}

// Solo cuentan los intentos entregados: un examen bloqueado y vuelto a habilitar no gasta intento.
const entregasDe = (s) => Number(s.entregas ?? (s.estado === "terminado" ? 1 : 0));

// Punto de entrada: muestra el examen pendiente (o un 2º intento solicitado) según su estado en el servidor.
export async function openExam(examOverride = null) {
  const pe = examOverride || S.state.pendingExam;
  if (!pe) return;
  activeExam = pe;
  screen(h("p", { class: "center" }, "Cargando examen…"), h("p", { class: "center muted" }, "Si tarda, es porque hay muchos estudiantes conectados. Espera unos segundos."));
  let status;
  try {
    status = await call("examStatus", { examId: pe.id });
  } catch (e) {
    screen(h("p", { class: "center" }, "No pudimos abrir el examen: " + e.message),
      h("div", { class: "row center" }, h("button", { class: "btn ghost", onclick: close }, "Volver"), h("button", { class: "btn primary", onclick: () => openExam(pe) }, "Reintentar")));
    return;
  }
  if (status.estado === "bloqueado") return lockedScreen(pe, status.motivo);
  const used = entregasDe(status);
  if (used >= MAX_EXAM_ATTEMPTS) {
    screen(
      h("div", { class: "exam-badge" }, "✅"),
      h("h1", {}, pe.title),
      h("p", { class: "center" }, `Ya usaste tus ${MAX_EXAM_ATTEMPTS} intentos en este examen.`),
      h("div", { class: "row center" }, h("button", { class: "btn primary", onclick: close }, "Volver")));
    return;
  }
  intro(pe, status.estado === "habilitado", used);
}

function intro(pe, reopened, usedAttempts = 0) {
  const nextTry = usedAttempts + 1;
  const startLabel = `Empezar intento ${nextTry} en pantalla completa 🚀`;
  const startBtn = h("button", { class: "btn primary big", disabled: true }, "Preparando Python… 🐍");
  const pyMsg = h("p", { class: "center muted", hidden: true });
  // El navegador solo deja activar la pantalla completa justo después del clic: Python debe estar listo antes.
  const loadPython = async () => {
    startBtn.disabled = true;
    startBtn.textContent = "Preparando Python… 🐍";
    pyMsg.hidden = true;
    try {
      await warmup();
      startBtn.textContent = startLabel;
      startBtn.onclick = () => begin(pe);
    } catch {
      pyMsg.textContent = "No pudimos cargar Python. Revisa tu conexión a internet. Tu examen NO fue bloqueado.";
      pyMsg.hidden = false;
      startBtn.textContent = "Reintentar";
      startBtn.onclick = loadPython;
    }
    startBtn.disabled = false;
  };
  screen(
    h("div", { class: "exam-badge" }, "📝"),
    h("h1", {}, pe.title),
    reopened && h("p", { class: "ok-note" }, "✅ Tu profe habilitó de nuevo el examen. Tendrás preguntas nuevas."),
    usedAttempts > 0 && !reopened && h("p", { class: "ok-note" }, `🔁 Intento ${nextTry} de ${MAX_EXAM_ATTEMPTS}: tendrás preguntas diferentes y te quedas con tu mejor nota.`),
    h("ul", { class: "rules" },
      h("li", {}, `${CFG.EXAM_QUESTIONS} preguntas y ${CFG.EXAM_MINUTES} minutos.`),
      h("li", {}, "Se hace en pantalla completa. Sin pistas, sin copiar ni pegar."),
      h("li", {}, "Al entregar verás en qué acertaste y en qué te equivocaste. Si no sacas 5/5, puedes repetirlo una vez más con preguntas distintas."),
      h("li", { class: "danger" }, "🔒 Si sales de la pantalla completa, cambias de pestaña o de ventana, el examen se BLOQUEA y solo tu profe lo puede habilitar."),
      h("li", {}, "Si recargas o cierras la página durante el examen, también se bloquea.")),
    h("div", { class: "row center" },
      h("button", { class: "btn ghost", onclick: close }, "Ahora no"),
      startBtn),
    pyMsg,
  );
  loadPython();
}

// Selecciona las preguntas evitando repetir exactamente las del intento anterior y asegurando siempre 5 preguntas.
function pickExamQuestions(pe, intento) {
  const examTypes = ["predict", "fill", "bug"];
  const mission = MISSIONS.find((m) => m.id === pe.mission) || MISSIONS[0];
  const practiced = mission.levels.filter((l) => l.exercises.some((x) => S.state.solved[x.id]));
  let pool = practiced.flatMap((l) => l.exercises).filter((x) => examTypes.includes(x.type));
  const seen = new Set(pool.map((x) => x.id));
  const addFrom = (list) => {
    for (const ex of list) {
      if (examTypes.includes(ex.type) && !seen.has(ex.id)) { seen.add(ex.id); pool.push(ex); }
    }
  };
  if (pool.length < CFG.EXAM_QUESTIONS) {
    // Completar con ejercicios ya practicados de misiones anteriores.
    for (const m of MISSIONS) {
      if (m.soon || m.id > mission.id) continue;
      addFrom(m.levels.flatMap((l) => l.exercises).filter((x) => S.state.solved[x.id]));
    }
  }
  if (pool.length < CFG.EXAM_QUESTIONS) {
    // Último respaldo (por ejemplo en modo prueba): ejercicios de la ruta principal de la misión.
    addFrom(mission.levels.filter((l) => !l.extra).flatMap((l) => l.exercises));
  }
  const r = rng(seedFrom(S.user.email, pe.id, intento));
  const prevIds = new Set(S.state.exams?.[pe.id]?.prevIds || []);
  const fresh = pool.filter((x) => !prevIds.has(x.id));
  const repeated = pool.filter((x) => prevIds.has(x.id));
  const chosen = r.sample(fresh, CFG.EXAM_QUESTIONS);
  if (chosen.length < CFG.EXAM_QUESTIONS) {
    chosen.push(...r.sample(repeated, CFG.EXAM_QUESTIONS - chosen.length));
  }
  return chosen;
}

async function begin(pe) {
  const fs = await sup.enterFullscreen();
  if (!fs) {
    toast("Tu navegador no dejó activar pantalla completa. Inténtalo de nuevo.", "warn");
    intro(pe, false, Number(S.state.exams?.[pe.id]?.attempts || 0));
    return;
  }
  let intento, numero;
  try {
    ({ intento, numero } = await call("examStart", { examId: pe.id }));
  } catch (e) {
    sup.exitFullscreen();
    if (e.message === "bloqueado") return lockedScreen(pe);
    screen(h("p", { class: "center" }, e.message), h("div", { class: "row center" }, h("button", { class: "btn", onclick: close }, "Volver")));
    return;
  }
  let locked = false;
  sup.setMode("examen", (tipo) => {
    if (locked) return;
    locked = true;
    clearInterval(clock);
    sup.setMode("practica");
    sup.exitFullscreen();
    lockedScreen(pe, tipo);
  });

  screen(h("p", { class: "center" }, "Preparando tus preguntas… 🐍"));
  const chosen = pickExamQuestions(pe, intento);
  const items = [];
  try {
    for (const [i, ex] of chosen.entries()) {
      const inst = await prepare(ex, seedFrom(S.user.email, pe.id, intento, i));
      items.push({ inst, view: render(inst, { exam: true }) });
    }
  } catch (e) {
    if (locked) return;
    locked = true;
    sup.setMode("practica");
    sup.exitFullscreen();
    screen(
      h("div", { class: "exam-badge" }, "⚠️"),
      h("h1", {}, "No pudimos preparar las preguntas"),
      h("p", { class: "center muted" }, String(e?.message || "Error al preparar el examen.")),
      h("div", { class: "row center" },
        h("button", { class: "btn ghost", onclick: close }, "Volver"),
        h("button", { class: "btn primary", onclick: () => openExam(pe) }, "Reintentar")));
    return;
  }
  if (locked) return;

  let left = CFG.EXAM_MINUTES * 60;
  const timer = h("span", { class: "timer" });
  const tick = () => {
    timer.textContent = `⏱️ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    timer.classList.toggle("low", left <= 60);
    if (left-- <= 0) submit(true);
  };
  // Confirmación propia: los diálogos nativos del navegador pueden sacar de pantalla completa.
  const askSubmit = () => modal({
    title: "¿Entregar el examen?",
    body: h("p", {}, "Después de entregar verás en qué acertaste y en qué te equivocaste."),
    actions: [{ label: "Seguir revisando", kind: "ghost" }, { label: "Sí, entregar", kind: "primary", onclick: () => { submit(false); } }],
  });
  const submitBtn = h("button", { class: "btn primary big", onclick: askSubmit }, "Entregar examen ✅");
  screen(
    h("div", { class: "exam-head" }, h("strong", {}, `${pe.title} · Intento ${numero || 1} de ${MAX_EXAM_ATTEMPTS}`), timer),
    items.map((it, i) => h("section", { class: "card exam-q" }, h("h3", {}, `Pregunta ${i + 1}`), it.view.el)),
    h("div", { class: "row center" }, submitBtn),
  );
  tick();
  clock = setInterval(tick, 1000);

  async function submit(auto) {
    if (locked) return;
    locked = true;
    clearInterval(clock);
    submitBtn.disabled = true;
    submitBtn.textContent = "Revisando…";
    let score = 0;
    const review = [];
    for (const it of items) {
      const res = await it.view.check();
      if (res.ok) score++;
      review.push({
        exId: it.inst.ex.id,
        title: it.inst.ex.title,
        type: it.inst.ex.type,
        ok: !!res.ok,
        note: res.note || "",
        // Textos recortados: la revisión se guarda dentro del progreso del estudiante.
        msg: res.ok ? "" : String(res.msg || "").slice(0, 200),
        yours: String(it.view.el.getAnswer?.() ?? "").slice(0, res.ok ? 120 : 400),
        solution: res.ok ? "" : solutionText(it.inst).slice(0, 500),
      });
    }
    const total = items.length;
    const st = S.state;
    const prev = st.exams[pe.id];
    const prevBest = prev ? Number(prev.bestScore ?? prev.score ?? 0) : -1;
    const bestScore = Math.max(prevBest, score);
    try {
      await call("examSubmit", { examId: pe.id, score, total, bestScore, intento, answers: review.map((x) => x.yours) });
    } catch (e) {
      sup.setMode("practica");
      sup.exitFullscreen();
      screen(h("p", { class: "center" }, "No se pudo entregar: " + e.message), h("div", { class: "row center" }, h("button", { class: "btn", onclick: close }, "Volver")));
      return;
    }
    sup.setMode("practica");
    sup.exitFullscreen();
    const rawGain = score * 10 + (score === total ? 20 : 0);
    const prevBestGain = prev ? Number(prev.bestGain ?? ((prev.score || 0) * 10 + (prev.score === prev.total ? 20 : 0))) : 0;
    const gain = Math.max(0, rawGain - prevBestGain);
    const prevHistory = prev?.history || (prev ? [{ intento: 1, score: prev.score, total: prev.total, at: prev.at }] : []);
    const completed = Number(prev?.attempts || 0) + 1;
    st.exams[pe.id] = {
      score: bestScore,
      bestScore,
      lastScore: score,
      total,
      at: Date.now(),
      mission: pe.mission,
      title: pe.title,
      final: !!pe.final,
      attempts: completed,
      bestGain: Math.max(prevBestGain, rawGain),
      history: [...prevHistory, { intento: completed, score, total, at: Date.now() }],
      prevIds: chosen.map((x) => x.id),
      lastReview: review,
    };
    st.xp += gain;
    st.coins += Math.round(gain / 5);
    if (st.pendingExam?.id === pe.id) st.pendingExam = null;
    if (score === total) award("examen-perfecto");
    if (pe.final) award(`mision-${pe.mission}`);
    save({ ejercicio: pe.id, tipo: "examen", correcto: score / total >= 0.6, xp: gain });
    await flush();

    const canRetry = completed < MAX_EXAM_ATTEMPTS && score < total;
    const noteLine = completed > 1
      ? `Tu mejor nota queda en ${bestScore} de ${total}.${gain ? ` Ganaste +${gain} puntos extra por mejorar.` : ""}`
      : (score / total >= 0.6 ? `¡Muy bien! Ganaste ${gain} puntos.` : `Ganaste ${gain} puntos. Revisa abajo tus respuestas y vuelve a intentarlo si quieres.`);

    screen(
      h("div", { class: "exam-badge" }, score === total ? "💯" : score / total >= 0.6 ? "🎉" : "💪"),
      h("h1", {}, `Sacaste ${score} de ${total}`),
      h("p", { class: "center muted" }, `Intento ${completed} de ${MAX_EXAM_ATTEMPTS}${auto ? " · Se acabó el tiempo" : ""}`),
      h("p", { class: "center" }, noteLine),
      h("div", { class: "row center" },
        h("button", { class: canRetry ? "btn ghost" : "btn primary big", onclick: close }, "Seguir"),
        score < total ? h("button", { class: "btn lime", onclick: () => { close(); location.hash = "#/lab/repaso"; } }, "🔁 Repasar mis errores") : null,
        canRetry ? h("button", { class: "btn primary big", onclick: () => openExam(pe) }, `🔁 Repetir examen (intento ${completed + 1} de ${MAX_EXAM_ATTEMPTS})`) : null),
      h("h2", { style: { marginTop: "22px" } }, "Revisión pregunta por pregunta"),
      reviewCards(review),
    );
  }
}

function lockedScreen(pe, motivo) {
  sup.setMode("practica");
  screen(
    h("div", { class: "exam-badge" }, "🔒"),
    h("h1", {}, "Examen bloqueado"),
    h("p", { class: "center" }, "Saliste del examen, así que se bloqueó. Tu profe ya recibió el aviso."),
    motivo && h("p", { class: "center muted" }, `Motivo: ${String(motivo).replace(/_/g, " ")}`),
    h("p", { class: "center" }, "Pídele a tu profe que lo habilite. Esta pantalla se actualiza sola."),
    h("div", { class: "row center" }, h("button", { class: "btn ghost", onclick: close }, "Volver al inicio")),
  );
  clearInterval(pollTimer);
  pollTimer = setInterval(async () => {
    try {
      const s = await call("examStatus", { examId: pe.id });
      if (s.estado === "habilitado") {
        clearInterval(pollTimer);
        intro(pe, true, entregasDe(s));
      }
    } catch {}
  }, 15000);
}
