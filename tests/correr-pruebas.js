// Corre las pruebas formales SIN tocar la base real:
//   1. Hace una copia de data/inventario.db en una carpeta temporal.
//   2. Arranca un servidor aparte (puerto 3999) que usa esa copia.
//   3. Ejecuta tests/pruebas-formales.js contra ese servidor.
//   4. Apaga el servidor y borra la copia.
import Database from "better-sqlite3";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import os from "node:os";
import path from "node:path";

const raiz = fileURLToPath(new URL("../", import.meta.url));
const dbReal = path.join(raiz, "data", "inventario.db");
const PUERTO = "3999";
const BASE = `http://127.0.0.1:${PUERTO}`;

if (!existsSync(dbReal)) {
  console.error("No existe data/inventario.db. Corre primero: npm run seed");
  process.exit(1);
}

// El puerto de pruebas debe estar libre; si no, se probaría otro servidor.
const ocupado = await fetch(`${BASE}/api/salud`).then(() => true, () => false);
if (ocupado) {
  console.error(`El puerto ${PUERTO} ya está en uso. Cierra lo que lo usa y vuelve a intentar.`);
  process.exit(1);
}

// 1. Copia consistente de la base (usa la función de respaldo de SQLite).
const carpetaTemp = mkdtempSync(path.join(os.tmpdir(), "inventario-pruebas-"));
const dbCopia = path.join(carpetaTemp, "inventario-prueba.db");
const origen = new Database(dbReal, { readonly: true, fileMustExist: true });
await origen.backup(dbCopia);
origen.close();
console.log("Copia de la base para pruebas creada. La base real no se toca.");

// 2. Servidor de pruebas en otro puerto y con la copia.
const entorno = { ...process.env, PORT: PUERTO, INVENTARIO_DB: dbCopia, ADMIN_TOKEN: "token-de-prueba-admin" };
const servidor = spawn(process.execPath, ["src/backend/servidor.js"], {
  cwd: raiz,
  env: entorno,
  stdio: ["ignore", "ignore", "pipe"],
});
let errores = "";
servidor.stderr.on("data", (d) => (errores += d));
let servidorCerrado = false;
servidor.on("exit", () => (servidorCerrado = true));

function apagar() {
  if (servidorCerrado) return;
  if (process.platform === "win32") {
    // /T mata también al proceso hijo (el servidor MCP) para liberar la copia.
    spawnSync("taskkill", ["/pid", String(servidor.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    servidor.kill();
  }
}

let codigo = 1;
try {
  // Esperar hasta 15 segundos a que responda.
  let listo = false;
  for (let i = 0; i < 30 && !listo && !servidorCerrado; i++) {
    listo = await fetch(`${BASE}/api/salud`).then((r) => r.ok, () => false);
    if (!listo) await new Promise((r) => setTimeout(r, 500));
  }
  if (!listo) {
    console.error("El servidor de pruebas no arrancó.\n" + errores);
  } else {
    // 3. Ejecutar las pruebas formales contra el servidor de pruebas.
    const r = spawnSync(process.execPath, ["tests/pruebas-formales.js"], {
      cwd: raiz,
      env: entorno,
      stdio: "inherit",
    });
    codigo = r.status ?? 1;
    // 4. Pruebas de la puerta de seguridad del asistente (usan su propia copia de la base).
    const r2 = spawnSync(process.execPath, ["tests/pruebas-seguridad.js"], { cwd: raiz, env: process.env, stdio: "inherit" });
    codigo = codigo || (r2.status ?? 1);
  }
} finally {
  // 5. Limpieza.
  apagar();
  await new Promise((r) => setTimeout(r, 800));
  try {
    rmSync(carpetaTemp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  } catch {
    console.log(`(No se pudo borrar la carpeta temporal ${carpetaTemp}; puedes borrarla a mano.)`);
  }
}
process.exit(codigo);