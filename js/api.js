// Comunicación con el Apps Script de Serschool. Sin API_URL funciona en "modo demo" (localStorage).
import { CFG } from "./util.js";

let token = null;
let onSessionExpired = () => {};

export const isDemo = () => !CFG.API_URL;
export function setToken(t) { token = t; }
export function setSessionExpiredHandler(fn) { onSessionExpired = fn; }

export async function call(action, payload = {}) {
  if (isDemo()) return demo(action, payload);
  // text/plain evita la "preflight" CORS que Apps Script no soporta.
  // Si el servidor está saturado (muchos estudiantes a la vez) no se espera para siempre.
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 30000);
  let j;
  try {
    const res = await fetch(CFG.API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, token, ...payload }),
      signal: ctl.signal,
    });
    j = await res.json();
  } catch (e) {
    throw new Error(e.name === "AbortError" ? "El servidor está tardando mucho. Inténtalo de nuevo en un momento." : "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.");
  } finally {
    clearTimeout(timer);
  }
  if (!j.ok) {
    if (/sesi[oó]n/i.test(j.error)) onSessionExpired();
    throw new Error(j.error || "Error del servidor");
  }
  return j.data;
}

// Envío que sobrevive aunque la página se esté cerrando (para reportar salidas en examen).
export function beacon(action, payload = {}) {
  if (isDemo()) { demo(action, payload); return; }
  const body = JSON.stringify({ action, token, ...payload });
  if (!navigator.sendBeacon?.(CFG.API_URL, new Blob([body], { type: "text/plain;charset=utf-8" }))) {
    fetch(CFG.API_URL, { method: "POST", body, keepalive: true, headers: { "Content-Type": "text/plain;charset=utf-8" } }).catch(() => {});
  }
}

// --- Modo demo: imita al servidor dentro del navegador ------------------------------
const DEMO_KEY = "py9-demo-db";
let demoUser = null;
export function setDemoUser(u) { demoUser = u; }

function db() {
  try { return JSON.parse(localStorage.getItem(DEMO_KEY)) || {}; } catch { return {}; }
}
function saveDb(d) {
  try { localStorage.setItem(DEMO_KEY, JSON.stringify(d)); } catch {}
}

const DEFAULT_PRIZES = [
  { id: "chocolatina", premio: "Chocolatina Jet pequeña", costo: 2500, tipo: "individual", max: 1, requisitos: [], descripcion: "Elige 1 solo dulce entre Jet, Jumbo o Bolitas. Al reclamarlo tus Pycoins se reinician a 0." },
  { id: "jumbo", premio: "Chocolatina Jumbo pequeña", costo: 2500, tipo: "individual", max: 1, requisitos: [], descripcion: "Elige 1 solo dulce entre Jet, Jumbo o Bolitas. Al reclamarlo tus Pycoins se reinician a 0." },
  { id: "bolitas-jet", premio: "Bolitas de Jet", costo: 2500, tipo: "individual", max: 1, requisitos: [], descripcion: "Elige 1 solo dulce entre Jet, Jumbo o Bolitas. Al reclamarlo tus Pycoins se reinician a 0." },
  { id: "competente", premio: "Vale por un \"competente\"", costo: 4000, tipo: "individual", max: 1, requisitos: ["misiones8", "proyecto", "sin_bloqueos"], descripcion: "Convierte un bajo progreso o una nota no competente en competente. Solo se puede reclamar una vez." },
  { id: "clase-libre", premio: "Clase libre", costo: 6000, tipo: "grupal", max: 1, requisitos: [], descripcion: "Se gana cuando el promedio de experiencia (XP) de todo el grupo llega a la meta." },
];

const CANDY_IDS = ["chocolatina", "jumbo", "bolitas-jet"];
const WALLET_DAILY_SEND_LIMIT = 100;
const todayIso = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Bogota" });

function demoWalletSummary(d, email) {
  const earned = Math.max(0, Number(d.students[email]?.state?.coins) || 0);
  const t = todayIso();
  let received = 0, sent = 0, spent = 0, dailySent = 0;
  const history = [];
  for (const r of d.wallet || []) {
    const monto = Math.max(0, Number(r.monto) || 0);
    if (!monto) continue;
    if (r.para_email === email) {
      received += monto;
      history.push({ fecha: r.fecha, dir: "in", tipo: r.tipo, monto, otro: r.de_nombre || r.de_email, nota: r.nota || "" });
    } else if (r.de_email === email) {
      if (r.tipo === "transferencia") {
        sent += monto;
        if (String(r.fecha || "").slice(0, 10) === t) dailySent += monto;
      } else {
        spent += monto;
      }
      history.push({ fecha: r.fecha, dir: "out", tipo: r.tipo, monto, otro: r.para_nombre || r.para_email, nota: r.nota || "" });
    }
  }
  const balance = Math.max(0, earned + received - sent - spent);
  return {
    balance, earned, net: balance - earned, received, sent, spent,
    dailySent, dailyLimit: WALLET_DAILY_SEND_LIMIT,
    history: history.slice(-30).reverse(),
  };
}

// Compañeros a los que se puede enviar Pycoins: los del mismo grupo, identificados sin mostrar el correo.
const demoPeerId = (email) => "p" + [...email].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
function demoGroupMates(d, email) {
  const g = d.students[email]?.group;
  return g ? Object.entries(d.students).filter(([e, s]) => e !== email && !CFG.TEACHERS.includes(e) && s.group === g) : [];
}
const demoPeers = (d, email) => demoGroupMates(d, email)
  .map(([e, s]) => ({ id: demoPeerId(e), nombre: s.name || "Compañero", grupo: s.group }))
  .sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), "es"));

const DEMO_AI = {
  1: [{ titulo: "Mi mascota", enunciado: "Crea la variable `mascota` con el texto \"loro\" e imprime: Mi mascota es un loro", codigo_inicial: "# Escribe aquí tu programa", solucion: "mascota = \"loro\"\nprint(\"Mi mascota es un\", mascota)", pista: "Usa print con una coma entre el texto y la variable.", pruebas: [{ antes: "", entradas: [] }] }],
  2: [{ titulo: "Goles del partido", enunciado: "Las variables `goles1` y `goles2` ya existen. Imprime cuántos goles se hicieron en total.", codigo_inicial: "# goles1 y goles2 ya existen", solucion: "print(goles1 + goles2)", pista: "Suma las dos variables dentro del print.", pruebas: [{ antes: "goles1 = 2\ngoles2 = 1", entradas: [] }, { antes: "goles1 = 0\ngoles2 = 4", entradas: [] }, { antes: "goles1 = 3\ngoles2 = 3", entradas: [] }] }],
  3: [{ titulo: "Promedio de dos notas", enunciado: "Las variables `n1` y `n2` ya existen. Imprime su promedio.", codigo_inicial: "# n1 y n2 ya existen", solucion: "print((n1 + n2) / 2)", pista: "Primero suma, con paréntesis, y luego divide entre 2.", pruebas: [{ antes: "n1 = 4\nn2 = 2", entradas: [] }, { antes: "n1 = 5\nn2 = 5", entradas: [] }, { antes: "n1 = 3\nn2 = 1", entradas: [] }] }],
  4: [{ titulo: "Precio con descuento", enunciado: "Las variables `precio` y `descuento` (un porcentaje entero) ya existen. Imprime lo que se paga después de descontar.", codigo_inicial: "# precio y descuento ya existen", solucion: "pagas = precio - precio * descuento // 100\nprint(pagas)", pista: "El descuento es precio * descuento // 100. Réstaselo al precio.", pruebas: [{ antes: "precio = 20000\ndescuento = 10", entradas: [] }, { antes: "precio = 5000\ndescuento = 20", entradas: [] }, { antes: "precio = 12000\ndescuento = 50", entradas: [] }] }],
  5: [{ titulo: "Segundos a reloj", enunciado: "La variable `total` son segundos y ya existe. Imprime minutos y segundos así: `M min y S s`.", codigo_inicial: "# total ya existe", solucion: "print(total // 60, \"min y\", total % 60, \"s\")", pista: "Los minutos son total // 60 y los segundos sobrantes son total % 60.", pruebas: [{ antes: "total = 125", entradas: [] }, { antes: "total = 59", entradas: [] }, { antes: "total = 300", entradas: [] }] }],
};

function demo(action, p) {
  const d = db();
  d.students ??= {};
  d.exams ??= {};
  d.events ??= [];
  d.redeems ??= [];
  d.wallet ??= [];
  d.groups ??= ["9A"];
  // Dos compañeros de ejemplo en modo demo para probar transferencias de Pycoins en localhost.
  if (!d.seededPeers) {
    d.seededPeers = true;
    d.students["sofia.demo@serschool.edu.co"] ??= { name: "Sofía Morales (demo)", group: "9A", state: { xp: 120, coins: 35, solvedCount: 6, badges: [] }, last: new Date().toISOString() };
    d.students["mateo.demo@serschool.edu.co"] ??= { name: "Mateo Ruiz (demo)", group: "9A", state: { xp: 90, coins: 20, solvedCount: 4, badges: [] }, last: new Date().toISOString() };
  }
  const me = demoUser;
  const isT = CFG.TEACHERS.includes(me.email);
  const examKey = (id) => `${me.email}::${id}`;
  let out = null;
  const needTeacher = () => { if (!isT) throw new Error("Solo para docentes"); };
  switch (action) {
    case "login": {
      if (isT) { out = { state: null, exams: {}, prizes: DEFAULT_PRIZES, isTeacher: true, groups: d.groups, group: "" }; break; }
      const s = (d.students[me.email] ??= { name: me.name, state: null });
      s.name = me.name;
      s.last = new Date().toISOString();
      // Salir de un examen (recargar o cerrar) lo bloquea.
      for (const [k, ex] of Object.entries(d.exams)) {
        if (k.startsWith(me.email + "::") && ex.estado === "en_curso") {
          ex.estado = "bloqueado";
          ex.motivo = "Cerró o recargó la página durante el examen";
        }
      }
      const w = demoWalletSummary(d, me.email);
      out = { state: s.state, exams: myExams(d, me.email), prizes: DEFAULT_PRIZES, isTeacher: false, groups: d.groups, group: s.group || "", walletBalance: w.balance, walletNet: w.net };
      break;
    }
    case "setGroup": {
      const s = d.students[me.email];
      if (!d.groups.includes(p.group)) throw new Error("Ese grupo no existe.");
      if (s.group) throw new Error("Tu grupo ya está asignado. Pídele a tu profe que te lo cambie.");
      s.group = p.group;
      break;
    }
    case "save":
      if (isT) break;
      (d.students[me.email] ??= { name: me.name }).state = p.state;
      break;
    case "event":
      if (isT) break;
      d.events.unshift({ fecha: new Date().toISOString(), email: me.email, nombre: me.name, ...p.event });
      d.events = d.events.slice(0, 300);
      if (p.event.modo === "examen" && p.event.grave && p.event.examId) {
        const ex = (d.exams[examKey(p.event.examId)] ??= { intento: 0 });
        if (ex.estado === "en_curso") { ex.estado = "bloqueado"; ex.motivo = p.event.tipo; }
      }
      break;
    case "examStart": {
      const ex = (d.exams[examKey(p.examId)] ??= { intento: 0 });
      if (ex.estado === "bloqueado") throw new Error("bloqueado");
      ex.entregas ??= ex.estado === "terminado" ? 1 : 0;
      if (ex.entregas >= 2) throw new Error("Ya usaste tus 2 intentos en este examen");
      ex.estado = "en_curso";
      ex.intento = (ex.intento || 0) + 1;
      ex.inicio = new Date().toISOString();
      out = { intento: ex.intento, numero: ex.entregas + 1 };
      break;
    }
    case "examSubmit": {
      const ex = d.exams[examKey(p.examId)];
      if (!ex || ex.estado !== "en_curso") throw new Error("El examen no está en curso (¿fue bloqueado?)");
      const best = p.bestScore != null ? p.bestScore : p.score;
      Object.assign(ex, { estado: "terminado", nota: `${best}/${p.total}`, fin: new Date().toISOString(), entregas: (ex.entregas || 0) + 1 });
      break;
    }
    case "examStatus":
      out = d.exams[examKey(p.examId)] || { estado: "pendiente" };
      break;
    case "redeem": {
      const pr = DEFAULT_PRIZES.find((x) => x.id === p.prize.id);
      if (!pr) throw new Error("Ese premio ya no existe.");
      if (pr.tipo === "grupal") throw new Error("Este premio es del grupo: tu profe lo coordina cuando el grupo llegue a la meta.");
      if ((d.students[me.email]?.state?.xp || 0) < pr.costo) throw new Error("Todavía no tienes la experiencia (XP) necesaria.");
      const isCandy = CANDY_IDS.includes(pr.id);
      if (isCandy && d.redeems.some((c) => c.email === me.email && CANDY_IDS.includes(c.premio_id))) {
        throw new Error("Ya elegiste tu dulce. Solo se puede elegir 1 entre Jet, Jumbo o Bolitas de Jet.");
      }
      if (d.redeems.some((c) => c.email === me.email && c.premio_id === pr.id)) throw new Error("Ya reclamaste este premio. Solo se puede una vez.");
      d.redeems.unshift({ fecha: new Date().toISOString(), email: me.email, nombre: me.name, premio: pr.premio, costo: pr.costo, estado: "pendiente", detalle: p.resumen || "", premio_id: pr.id });
      let wAfter = demoWalletSummary(d, me.email);
      if (isCandy && wAfter.balance > 0) {
        d.wallet.push({ fecha: new Date().toISOString(), de_email: me.email, de_nombre: me.name, para_email: "PREMIOS", para_nombre: "Canje de dulce", tipo: "canje_dulce", monto: wAfter.balance, nota: "Reinicio de Pycoins al elegir " + pr.premio });
        wAfter = demoWalletSummary(d, me.email);
      }
      out = { walletBalance: wAfter.balance, walletNet: wAfter.net };
      break;
    }
    case "walletInfo": {
      out = { ...demoWalletSummary(d, me.email), peers: demoPeers(d, me.email) };
      break;
    }
    case "walletTransfer": {
      if (isT) throw new Error("Solo para estudiantes.");
      const toEmail = demoGroupMates(d, me.email).find(([email]) => demoPeerId(email) === p.to)?.[0] || "";
      const amount = Math.floor(Number(p.amount) || 0);
      const nota = String(p.nota || "").trim().slice(0, 60);
      if (!toEmail) throw new Error("Elige un compañero de tu grupo.");
      if (amount < 1) throw new Error("El monto debe ser al menos 1 Pycoin.");
      const toSt = d.students[toEmail];
      if (!toSt || CFG.TEACHERS.includes(toEmail)) throw new Error("No encontramos a ese compañero.");
      const w = demoWalletSummary(d, me.email);
      if (amount > w.balance) throw new Error("No tienes suficientes Pycoins en tu billetera.");
      if (w.dailySent + amount > WALLET_DAILY_SEND_LIMIT) throw new Error(`Máximo puedes enviar ${WALLET_DAILY_SEND_LIMIT} Pycoins al día (hoy ya enviaste ${w.dailySent}).`);
      d.wallet.push({ fecha: new Date().toISOString(), de_email: me.email, de_nombre: me.name, para_email: toEmail, para_nombre: toSt.name || toEmail, tipo: "transferencia", monto: amount, nota: nota || "Envío entre compañeros" });
      out = { ...demoWalletSummary(d, me.email), peers: demoPeers(d, me.email) };
      break;
    }
    case "walletSpend": {
      if (isT) { out = { balance: 9999, net: 0 }; break; }
      const amount = Math.floor(Number(p.amount) || 0);
      const item = String(p.item || "Avatar").trim().slice(0, 60);
      if (amount < 1) throw new Error("Monto inválido.");
      const w = demoWalletSummary(d, me.email);
      if (amount > w.balance) throw new Error(`Te faltan ${amount - w.balance} Pycoins.`);
      d.wallet.push({ fecha: new Date().toISOString(), de_email: me.email, de_nombre: me.name, para_email: "TIENDA", para_nombre: "Tienda de avatares", tipo: "compra_avatar", monto: amount, nota: item });
      const after = demoWalletSummary(d, me.email);
      out = { balance: after.balance, net: after.net };
      break;
    }
    case "aiPractice": {
      let off = false;
      try { off = localStorage.getItem("py9-demo-noai") === "1"; } catch {}
      if (off) throw new Error("IA_NO_ACTIVA");
      const lv = Math.max(1, Math.min(5, Number(p.nivel) || 1));
      const pool = DEMO_AI[lv];
      const e = pool[Math.floor(Math.random() * pool.length)];
      out = { id: "demo" + lv + Math.floor(Math.random() * 1000), origen: "ia", ejercicio: e };
      break;
    }
    case "aiReport":
      break;
    case "prizesInfo": {
      const g = d.students[me.email]?.group;
      const mates = Object.entries(d.students).filter(([e, x]) => !CFG.TEACHERS.includes(e) && g && x.group === g);
      const avg = mates.length ? Math.round(mates.reduce((a, [, x]) => a + (x.state?.xp || 0), 0) / mates.length) : 0;
      const w = demoWalletSummary(d, me.email);
      out = {
        prizes: DEFAULT_PRIZES,
        group: g ? { nombre: g, promedio: avg, estudiantes: mates.length, activos: mates.length } : null,
        incidentes: d.events.filter((e) => e.email === me.email && e.modo === "examen" && e.grave).length,
        canjes: d.redeems.filter((c) => c.email === me.email).map((c) => ({ premio: c.premio_id, estado: c.estado })),
        walletBalance: w.balance,
        walletNet: w.net,
      };
      break;
    }
    case "teacherOverview":
      needTeacher();
      out = {
        groups: d.groups,
        students: Object.entries(d.students).filter(([email]) => !CFG.TEACHERS.includes(email)).map(([email, s]) => {
          const st = s.state || {};
          const solved = {};
          for (const [id, v] of Object.entries(st.solved || {})) solved[id] = (v.firstTry ? 1 : 0) + (v.usedHint ? 2 : 0);
          return {
            email, nombre: s.name, grupo: s.group || "", xp: st.xp || 0, coins: st.coins || 0, resueltos: st.solvedCount || 0, ultimo: s.last,
            alertas: d.events.filter((e) => e.email === email).length,
            badges: st.badges || [], solved, fails: st.fails || {}, read: st.read || {}, exams: st.exams || {}, pendingExam: st.pendingExam?.id || "",
            ia: st.ai ? { nivel: st.ai.level || 1, hechos: st.ai.done || 0, hoy: st.ai.todayXp || 0 } : null,
            avatar: st.avatar ? { nick: st.avatar.nick || "" } : null,
          };
        }),
        exams: Object.entries(d.exams).map(([k, ex]) => ({ email: k.split("::")[0], nombre: d.students[k.split("::")[0]]?.name, examen: k.split("::")[1], ...ex })),
        events: d.events.slice(0, 250),
        redeems: d.redeems.map((r, i) => ({ fila: i, ...r })),
        transfers: (d.wallet || []).filter((b) => b.tipo === "transferencia").slice(-80).reverse().map((b) => ({ fecha: b.fecha, de: b.de_nombre || b.de_email, para: b.para_nombre || b.para_email, monto: Number(b.monto) || 0, nota: b.nota || "" })),
        prizes: DEFAULT_PRIZES,
      };
      break;
    case "teacherSetGroup": {
      needTeacher();
      if (p.group && !d.groups.includes(p.group)) throw new Error("Ese grupo no existe.");
      if (!d.students[p.email]) throw new Error("Estudiante no encontrado");
      d.students[p.email].group = p.group || "";
      break;
    }
    case "rosterAdd": {
      needTeacher();
      let added = 0, skipped = 0; const bad = [];
      for (const line of String(p.text || "").split(/\r?\n/)) {
        const m = line.trim().match(/^([^\s,;]+@[^\s,;]+)[\s,;]*(.*)$/);
        if (!m) { if (line.trim()) bad.push(line.trim()); continue; }
        const email = m[1].toLowerCase();
        if (!email.endsWith("@serschool.edu.co")) { bad.push(email); continue; }
        if (d.students[email]) { skipped++; continue; }
        d.students[email] = { name: m[2].trim() || email.split("@")[0].replace(/[._]+/g, " "), state: null, group: p.group || "" };
        added++;
      }
      out = { added, skipped, bad };
      break;
    }
    case "groupCreate":
      needTeacher();
      if (!p.name || p.name.length > 20) throw new Error("El nombre del grupo debe tener entre 1 y 20 caracteres.");
      if (!d.groups.includes(p.name)) d.groups.push(p.name);
      break;
    case "groupRename":
      needTeacher();
      if (d.groups.includes(p.newName)) throw new Error("Ya existe un grupo con ese nombre.");
      d.groups = d.groups.map((g) => (g === p.name ? p.newName : g));
      for (const s of Object.values(d.students)) if (s.group === p.name) s.group = p.newName;
      break;
    case "groupArchive":
      needTeacher();
      d.groups = d.groups.filter((g) => g !== p.name);
      break;
    case "redeemStatus":
      needTeacher();
      if (d.redeems[p.row]) d.redeems[p.row].estado = p.estado;
      break;
    case "unlock": {
      needTeacher();
      const ex = d.exams[`${p.email}::${p.examId}`];
      if (ex) { ex.estado = "habilitado"; ex.motivo = ""; }
      break;
    }
    default:
      throw new Error("Acción desconocida: " + action);
  }
  saveDb(d);
  return out;
}

function myExams(d, email) {
  const r = {};
  for (const [k, ex] of Object.entries(d.exams)) if (k.startsWith(email + "::")) r[k.split("::")[1]] = ex;
  return r;
}
