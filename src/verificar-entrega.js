// Revisión final antes de avisar al profesor:  npm run verificar-entrega
// Comprueba archivos, capturas de evidencia, que ninguna clave esté escrita en el proyecto y que la base tenga los datos esperados.
import { execSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const raiz = process.cwd();
let errores = 0, avisos = 0;
const ok = (t) => console.log(`  ✔ ${t}`);
const mal = (t) => { errores++; console.log(`  ✘ ${t}`); };
const aviso = (t) => { avisos++; console.log(`  ⚠ ${t}`); };
const hay = (r) => existsSync(path.join(raiz, r));

console.log("\n1) Archivos de la entrega");
const archivos = [
  "README.md", ".env.example", "package.json", "docs/diagrama-arquitectura.png", "docs/05-arquitectura.md",
  "docs/06-guion-video-y-sustentacion.md", "docs/04-prueba-de-inyeccion.md", "src/iniciar.js", "src/demo.js", "src/n8n.js", "iniciar-demo.cmd", "src/verificar-reporte.js", "documentos/politica-reabastecimiento.md", "documentos/manual-procedimientos.md",
  "documentos/politica-ajustes.md", "n8n/alerta-diaria.json", "n8n/reporte-semanal.json", "n8n/agente-inventario.json",
  "src/mcp-server/servidor-mcp.js", "src/mcp-server/http.js", "src/mcp-server/server.js", "tests/pruebas-formales.js",
];
for (const a of archivos) hay(a) ? ok(a) : mal(`Falta ${a}`);

console.log("\n2) Capturas de evidencia (carpeta evidencia/)");
const esperadas = ["01","02","03","04","05","06","07","08","08b","08c","09a","09","10","11","12","13","14","14b","15","16","17","18","19","20","21","22","23","24","25","26","27","28","29","30","31"];
const presentes = hay("evidencia") ? readdirSync(path.join(raiz, "evidencia")) : [];
if (!hay("evidencia")) mal("No existe la carpeta evidencia/");
const empieza = (f, id) => new RegExp(`^${id}(?![0-9a-z])`, "i").test(f);
const faltan = esperadas.filter((id) => !presentes.some((f) => empieza(f, id) && /\.(png|jpe?g|webp)$/i.test(f)));
const sobran = presentes.filter((f) => !esperadas.some((id) => empieza(f, id)) && /\.(png|jpe?g|webp)$/i.test(f));
faltan.length === 0 ? ok(`Están las ${esperadas.length} capturas`) : mal(`Faltan ${faltan.length} capturas: ${faltan.join(", ")}`);
if (faltan.length) aviso("Cada archivo debe empezar por su número, por ejemplo 19-n8n-agente-rechazo.png");
if (sobran.length) aviso(`Imágenes cuyo nombre no empieza por un número esperado: ${sobran.join(", ")}`);

console.log("\n3) Claves y datos privados");
const secretos = [];
if (hay(".env")) {
  for (const linea of readFileSync(path.join(raiz, ".env"), "utf-8").split(/\r?\n/)) {
    const m = linea.match(/^(GEMINI_API_KEY|MCP_TOKEN|ADMIN_TOKEN)=(.+)$/);
    if (m && m[2].trim().length >= 8) secretos.push({ nombre: m[1], valor: m[2].trim() });
  }
  secretos.length ? ok(`.env con ${secretos.length} claves para buscar`) : aviso(".env no tiene claves de 8 o más caracteres: no se puede comprobar fugas");
} else aviso("No hay .env en esta carpeta");
const omitir = new Set(["node_modules", ".git", "data", "evidencia"]);
const textos = /\.(md|js|json|html|css|txt|cmd|yml|yaml|example)$/i;
const revisados = [];
(function recorrer(dir) {
  for (const n of readdirSync(dir)) {
    const ruta = path.join(dir, n);
    if (omitir.has(n)) continue;
    if (statSync(ruta).isDirectory()) recorrer(ruta);
    else if (textos.test(n) && n !== ".env") revisados.push(ruta);
  }
})(raiz);
const fugas = [];
for (const f of revisados) {
  const contenido = readFileSync(f, "utf-8");
  for (const s of secretos) if (contenido.includes(s.valor)) fugas.push(`${path.relative(raiz, f)} contiene ${s.nombre}`);
}
fugas.length === 0 ? ok(`Ninguna clave aparece escrita en los ${revisados.length} archivos de texto`) : fugas.forEach((f) => mal(`Fuga: ${f}`));
aviso("Revisa a ojo que NINGUNA captura de evidencia/ muestre una clave (el script no puede leer imágenes)");

console.log("\n4) Git");
if (hay(".git")) {
  // Lo que "git add ." subiría: lo ya rastreado más lo nuevo que no está ignorado.
  const rastreados = (() => { try { return execSync("git ls-files --cached --others --exclude-standard", { cwd: raiz, encoding: "utf-8" }).split(/\r?\n/).filter(Boolean); } catch { return null; } })();
  if (rastreados === null) aviso("No se pudo ejecutar git");
  else {
    rastreados.includes(".env") ? mal("Git subiría tu .env (revisa .gitignore)") : ok(".env no se subiría");
    rastreados.some((f) => /\.db(-wal|-shm)?$/i.test(f)) ? mal("Git subiría archivos .db: " + rastreados.filter((f) => /\.db(-wal|-shm)?$/i.test(f)).join(", ") + " (revisa .gitignore)") : ok("Ninguna base de datos se subiría");
    rastreados.some((f) => f.startsWith("node_modules/")) ? mal("Git subiría node_modules") : ok("node_modules no se subiría");
    ok(`Git subiría ${rastreados.length} archivos`);
  }
  try {
    const remoto = execSync("git remote -v", { cwd: raiz, encoding: "utf-8" }).trim();
    remoto ? ok("Hay repositorio remoto configurado") : mal("No hay repositorio remoto: falta git remote add origin ...");
  } catch { aviso("No se pudo leer el remoto"); }
  try {
    const sin = execSync("git status --porcelain", { cwd: raiz, encoding: "utf-8" }).trim();
    sin ? aviso("Hay cambios sin guardar en Git (git add . y git commit)") : ok("Todo está guardado en un commit");
  } catch { /* nada */ }
} else mal("Todavía no es un repositorio Git (falta git init)");

console.log("\n5) Base de datos real (solo lectura)");
const ruta = path.join(raiz, "data", "inventario.db");
if (!existsSync(ruta)) mal("No existe data/inventario.db (ejecuta npm run seed)");
else {
  const d = new Database(ruta, { readonly: true });
  const p = d.prepare("select count(*) n from productos").get().n;
  const m = d.prepare("select count(*) n from movimientos").get().n;
  const b = d.prepare("select count(*) n from productos where stock_actual < stock_minimo and activo = 1").get().n;
  const desc = d.prepare("select count(*) n from productos p where stock_actual != (select coalesce(sum(delta),0) from movimientos m where m.producto_id = p.id)").get().n;
  d.close();
  p >= 30 ? ok(`${p} productos (mínimo pedido: 30)`) : mal(`Solo ${p} productos (mínimo pedido: 30)`);
  m >= 60 ? ok(`${m} movimientos (mínimo pedido: 60)`) : mal(`Solo ${m} movimientos (mínimo pedido: 60)`);
  desc === 0 ? ok("El stock de cada producto coincide con la suma de sus movimientos") : mal(`${desc} productos con stock que no cuadra con sus movimientos`);
  (p === 37 && m === 64 && b === 7) ? ok("Datos de verificación intactos: 37 productos, 64 movimientos, 7 bajo el mínimo") : aviso(`La base no está en el estado de verificación (37/64/7): tiene ${p}/${m}/${b}. Si hiciste movimientos reales está bien; si no, restaura con npm run seed en una base nueva`);
}

console.log(`\nResultado: ${errores} problemas, ${avisos} avisos.`);
console.log(errores === 0 ? "Listo para avisar al profesor (revisa los avisos)." : "Todavía hay pendientes: corrige los ✘ y vuelve a ejecutar.");
process.exit(errores ? 1 : 0);
