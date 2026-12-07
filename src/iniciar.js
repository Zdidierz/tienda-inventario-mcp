// npm start: enciende el servidor MCP por HTTP (si no está encendido) y el portal, que lo usa por HTTP.
// Así se cumple la arquitectura de la ficha: Claude Desktop usa stdio; el portal y n8n usan HTTP.
import "dotenv/config";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const PUERTO = Number(process.env.MCP_HTTP_PORT) || 3100;
const BASE = `http://127.0.0.1:${PUERTO}`;
const rutaHttp = fileURLToPath(new URL("./mcp-server/http.js", import.meta.url));
const raiz = fileURLToPath(new URL("../", import.meta.url));

const salud = async () => {
  try {
    const r = await fetch(`${BASE}/salud`, { signal: AbortSignal.timeout(1500) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
};
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

let hijo = null;
const apagar = () => { if (hijo && !hijo.killed) hijo.kill(); };
process.on("exit", apagar);
for (const senal of ["SIGINT", "SIGTERM"]) process.on(senal, () => { apagar(); process.exit(0); });

const existente = await salud();
if (existente) {
  // Ya hay un servidor MCP en ese puerto (por ejemplo, el de iniciar-mcp-http.cmd para n8n).
  // Solo se reutiliza si usa la misma base y los mismos documentos; si no, el portal modificaría datos ajenos.
  const base = path.resolve(process.env.INVENTARIO_DB ?? path.join(raiz, "data", "inventario.db"));
  const docs = path.resolve(process.env.DOCUMENTOS_DIR ?? path.join(raiz, "documentos"));
  const igual = (a, b) => (process.platform === "win32" ? path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase() : path.resolve(a) === path.resolve(b));
  if (!igual(existente.base_datos ?? "", base) || !igual(existente.documentos ?? "", docs)) {
    console.error(`\nYa hay un servidor MCP HTTP en el puerto ${PUERTO} que usa otra base o otros documentos:`);
    console.error(`  base que usa:      ${existente.base_datos}\n  base que esperabas: ${base}`);
    console.error("\nPara evitar modificar datos que no son, no se reutiliza. Haz una de estas dos cosas:");
    console.error("  - cierra la ventana de iniciar-mcp-http.cmd y vuelve a ejecutar npm start; o");
    console.error('  - usa otro puerto:  $env:MCP_HTTP_PORT = "3101"   y vuelve a ejecutar npm start.');
    process.exit(1);
  }
  console.error(`Servidor MCP HTTP ya encendido en ${BASE}: se reutiliza.`);
} else {
  hijo = spawn(process.execPath, [rutaHttp], { stdio: ["ignore", "inherit", "inherit"], env: process.env });
  hijo.on("exit", (codigo) => { if (codigo) { console.error(`El servidor MCP HTTP terminó con error (código ${codigo}).`); process.exit(1); } });
  let listo = false;
  for (let i = 0; i < 50 && !listo; i++) { await esperar(300); listo = Boolean(await salud()); }
  if (!listo) { console.error("El servidor MCP HTTP no arrancó a tiempo."); process.exit(1); }
}

process.env.MCP_URL = process.env.MCP_URL || `${BASE}/mcp`;
await import("./backend/servidor.js");
