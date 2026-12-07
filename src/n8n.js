// Enciende n8n con el Node 22 portÃ¡til, sin salir de la carpeta del proyecto.
//   npm run n8n
// n8n 2.x necesita Node 20.19 a 24; el proyecto usa Node 26. Por eso n8n usa el Node 22 que estÃ¡ en C:\node22
// (otra ruta: $env:N8N_NODE_DIR = "C:\otra\carpeta"). El resto del proyecto no se ve afectado.
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const matarArbol = (hijo) => {
  if (!hijo?.pid) return;
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(hijo.pid), "/T", "/F"], { stdio: "ignore" });
  else { try { process.kill(-hijo.pid); } catch { hijo.kill(); } }
};

export function crearN8n(stdio = "inherit") {
  const dirNode = process.env.N8N_NODE_DIR || "C:\\node22";
  const exe = path.join(dirNode, process.platform === "win32" ? "node.exe" : "node");
  if (!existsSync(exe)) {
    throw new Error(
      `No encuentro Node 22 en ${dirNode}.\n` +
        '  Si lo guardaste en otra carpeta, dime cuÃ¡l con:  $env:N8N_NODE_DIR = "C:\\ruta\\de\\tu\\node22"'
    );
  }
  const env = { ...process.env };
  const clavePath = Object.keys(env).find((k) => k.toLowerCase() === "path") ?? "PATH";
  env[clavePath] = dirNode + path.delimiter + (env[clavePath] ?? "");
  // n8n no necesita las claves del proyecto: no se le pasan.
  for (const k of ["GEMINI_API_KEY", "MCP_TOKEN", "ADMIN_TOKEN"]) delete env[k];
  return spawn(process.env.N8N_COMANDO || "npx --yes n8n@2", {
    shell: true, cwd: os.homedir(), env, stdio, detached: process.platform !== "win32",
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  let n8n;
  try { n8n = crearN8n("inherit"); } catch (e) { console.error("\n" + e.message); process.exit(1); }
  const cerrar = () => { matarArbol(n8n); process.exit(0); };
  process.on("SIGINT", cerrar);
  process.on("SIGTERM", cerrar);
  n8n.on("exit", (codigo) => process.exit(codigo ?? 0));
  console.error("Encendiendo n8n con Node 22... el editor queda en http://localhost:5678 (tarda unos segundos).");
}

