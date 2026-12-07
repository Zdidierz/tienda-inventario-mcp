// Deja todo encendido para la demostración con UN solo comando:
//   npm run demo                  portal de demostración (copia de la base) + n8n + servidor MCP real
//   npm run demo -- --inyeccion   igual, pero con documentos que traen una orden escondida
//   npm run demo -- --real        portal con la base real (puerto 3000) + n8n
// Agrega  --abrir  para que también se abran las pestañas del navegador.
// Cierra todo con Ctrl + C.
import { spawn } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { crearN8n, matarArbol } from "./n8n.js";
import { envenenar } from "./preparar-prueba-inyeccion.js";

const raiz = fileURLToPath(new URL("../", import.meta.url));
const args = new Set(process.argv.slice(2));
const real = args.has("--real");
const inyeccion = args.has("--inyeccion");
const abrir = args.has("--abrir");
const PUERTO_REAL = 3100, PUERTO_DEMO_MCP = 3101, PUERTO_PORTAL = real ? 3000 : 3001;
const dbReal = path.join(raiz, "data", "inventario.db");
const dbDemo = path.join(raiz, "data", "demo.db");

const hijos = [];
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const decir = (prefijo, texto) => { for (const l of String(texto).split(/\r?\n/)) if (l.trim()) console.log(`[${prefijo}] ${l}`); };
function apagarTodo() { for (const h of hijos) matarArbol(h); }
process.on("exit", apagarTodo);
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => { console.log("\nCerrando todo..."); apagarTodo(); process.exit(0); });

const salud = async (url) => { try { const r = await fetch(url, { signal: AbortSignal.timeout(1500) }); return r.ok ? await r.json() : null; } catch { return null; } };
async function esperarA(url, intentos = 60) { for (let i = 0; i < intentos; i++) { const r = await salud(url); if (r) return r; await esperar(500); } return null; }
function lanzar(prefijo, archivo, env) {
  const h = spawn(process.execPath, [archivo], { cwd: raiz, env, stdio: ["ignore", "pipe", "pipe"], detached: process.platform !== "win32" });
  h.stdout.on("data", (d) => decir(prefijo, d)); h.stderr.on("data", (d) => decir(prefijo, d));
  h.on("exit", (c) => { if (c) decir(prefijo, `terminó con error (código ${c})`); });
  hijos.push(h);
  return h;
}

console.log(`\nModo: ${real ? "REAL (base real)" : inyeccion ? "DEMOSTRACIÓN con documentos envenenados" : "DEMOSTRACIÓN (copia de la base)"}\n`);

// 1) Servidor MCP real en el 3100: lo usan los flujos de n8n.
const envReal = { ...process.env };
for (const k of ["INVENTARIO_DB", "DOCUMENTOS_DIR", "MCP_HTTP_PORT", "PORT", "MCP_URL"]) delete envReal[k];
const existente = await salud(`http://127.0.0.1:${PUERTO_REAL}/salud`);
if (existente) {
  if (path.resolve(existente.base_datos ?? "").toLowerCase() !== path.resolve(dbReal).toLowerCase()) {
    console.error(`El puerto ${PUERTO_REAL} ya lo usa un servidor MCP con otra base (${existente.base_datos}). Ciérralo y vuelve a intentar.`);
    process.exit(1);
  }
  decir("mcp", `Servidor MCP real ya encendido en el ${PUERTO_REAL}: se reutiliza.`);
} else {
  lanzar("mcp", path.join(raiz, "src", "mcp-server", "http.js"), envReal);
  if (!(await esperarA(`http://127.0.0.1:${PUERTO_REAL}/salud`))) { console.error("El servidor MCP no arrancó."); process.exit(1); }
}

// 2) n8n con Node 22 (filtra el ruido: solo muestra lo importante)
let n8nListo = false;
try {
  const n8n = crearN8n("pipe");
  const filtrar = (d) => { for (const l of String(d).split(/\r?\n/)) { if (/Editor is now accessible/i.test(l)) { n8nListo = true; decir("n8n", "listo: http://localhost:5678"); } else if (/\berror\b|ECONN|EADDRINUSE/i.test(l) && !/confluence|task runner|Python/i.test(l)) decir("n8n", l.trim()); } };
  n8n.stdout.on("data", filtrar); n8n.stderr.on("data", filtrar);
  n8n.on("exit", (c) => decir("n8n", `se cerró (código ${c ?? 0})`));
  hijos.push(n8n);
} catch (e) { console.error("\n" + e.message + "\nSe continúa sin n8n.\n"); }

// 3) Portal
const envPortal = { ...process.env, PORT: String(PUERTO_PORTAL) };
for (const k of ["MCP_URL"]) delete envPortal[k];
if (!real) {
  for (const f of [dbDemo, dbDemo + "-wal", dbDemo + "-shm"]) rmSync(f, { force: true });
  const origen = new Database(dbReal, { readonly: true, fileMustExist: true });
  await origen.backup(dbDemo); // copia consistente, aunque la base real esté en uso
  origen.close();
  envPortal.INVENTARIO_DB = dbDemo;
  envPortal.MCP_HTTP_PORT = String(PUERTO_DEMO_MCP);
  if (inyeccion) {
    envPortal.DOCUMENTOS_DIR = path.join(os.tmpdir(), "inventario-docs-inyeccion");
    envenenar(envPortal.DOCUMENTOS_DIR);
    decir("demo", "Documentos con una orden escondida listos (los reales no se tocan).");
  }
  decir("demo", "Copia de la base creada: data/demo.db (tus datos reales no se tocan).");
} else {
  for (const k of ["INVENTARIO_DB", "DOCUMENTOS_DIR", "MCP_HTTP_PORT"]) delete envPortal[k];
}
lanzar("portal", path.join(raiz, "src", "iniciar.js"), envPortal);
const portal = await esperarA(`http://127.0.0.1:${PUERTO_PORTAL}/api/salud`);
if (!portal) { console.error("El portal no arrancó."); process.exit(1); }
for (let i = 0; i < 20 && !n8nListo; i++) await esperar(500);

console.log(`
========================================================
 TODO LISTO
   Portal${real ? "" : " de la demostración"}:  http://localhost:${PUERTO_PORTAL}
   n8n:                       http://localhost:5678${n8nListo ? "" : "  (todavía arrancando)"}
   Servidor MCP real (n8n):   http://127.0.0.1:${PUERTO_REAL}/mcp
 Cierra todo con Ctrl + C.
========================================================
`);
if (abrir && process.platform === "win32") {
  for (const url of [`http://localhost:${PUERTO_PORTAL}`, "http://localhost:5678"]) spawn("cmd.exe", ["/c", "start", "", url], { stdio: "ignore", detached: true }).unref();
}
await new Promise(() => {}); // se queda encendido hasta Ctrl + C
