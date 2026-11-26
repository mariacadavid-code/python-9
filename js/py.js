// Cliente del worker de Python: cola de ejecuciones, límite de tiempo y reinicio.

let worker = null;
let ready = null;
let seq = 0;
const pending = new Map();
let chain = Promise.resolve();

function boot() {
  worker = new Worker(new URL("./py-worker.js", import.meta.url));
  ready = new Promise((resolve, reject) => pending.set(0, { resolve, reject }));
  const failAll = (msg) => {
    const err = new Error(msg);
    for (const [id, p] of pending.entries()) {
      pending.delete(id);
      if (id === 0) p.reject(err);
      else p.resolve({ out: "", err: { type: "InternalError", msg, line: null } });
    }
    try { worker?.terminate(); } catch {}
    worker = null;
    ready = null;
  };
  worker.onerror = (e) => failAll(e.message || "No se pudo cargar Python.");
  worker.onmessage = (e) => {
    const { id, ...rest } = e.data;
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id);
    if (id === 0 && !rest.ok) {
      failAll(rest.error || "No se pudo cargar Python.");
    } else {
      p.resolve(rest);
    }
  };
}

export function warmup() {
  if (!worker || !ready) boot();
  return ready;
}

function runOnce(code, stdin, timeoutMs) {
  return new Promise((resolve) => {
    const id = ++seq;
    const timer = setTimeout(() => {
      pending.delete(id);
      worker.terminate();
      worker = null;
      resolve({ out: "", err: { type: "Timeout", msg: `más de ${timeoutMs / 1000} segundos`, line: null } });
    }, timeoutMs);
    pending.set(id, { resolve: (r) => { clearTimeout(timer); resolve(r); } });
    worker.postMessage({ id, code, stdin });
  });
}

// Ejecuta código Python y devuelve { out, err }. Las ejecuciones van en fila, una a la vez.
export function runPython(code, stdin = [], timeoutMs = 5000) {
  const job = chain.then(async () => {
    await warmup();
    return runOnce(code, stdin, timeoutMs);
  });
  chain = job.catch(() => {});
  return job;
}
