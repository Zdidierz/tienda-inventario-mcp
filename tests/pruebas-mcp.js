// Pruebas del servidor MCP por stdio (Resources, Prompts y búsqueda en documentos). Solo lectura.
//   npm run pruebas:mcp
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import os from "node:os";

const servidor = fileURLToPath(new URL("../src/mcp-server/server.js", import.meta.url));
const baseDatos = fileURLToPath(new URL("../data/inventario.db", import.meta.url));
let pasaron = 0, fallaron = 0;
const comprobar = (nombre, ok) => { console.log(`  ${ok ? "✔" : "✘"} ${nombre}`); ok ? pasaron++ : fallaron++; };

// cwd distinto a propósito: las rutas de los documentos no deben depender de la carpeta de arranque.
const carpetaDocs = fileURLToPath(new URL("../documentos/", import.meta.url));
const huellaDocs = () => createHash("sha256").update(readdirSync(carpetaDocs).sort().map((f) => f + readFileSync(carpetaDocs + f, "utf-8")).join("|")).digest("hex");
const huellaAntes = huellaDocs();
const c = new Client({ name: "pruebas-mcp", version: "1.0.0" });
await c.connect(new StdioClientTransport({
  command: process.execPath, args: [servidor], cwd: os.tmpdir(), stderr: "ignore",
  env: { ...process.env, INVENTARIO_DB: baseDatos },
}));

console.log("\nE) Resources, Prompts y documentos");
const recursos = (await c.listResources()).resources;
const md = recursos.filter((r) => r.mimeType === "text/markdown");
comprobar("Hay al menos 3 Resources en Markdown", md.length >= 3);
for (const r of md) {
  const t = (await c.readResource({ uri: r.uri })).contents[0].text;
  comprobar(`El Resource ${r.uri} devuelve el documento completo`, t.startsWith("# ") && t.length > 500);
}
const prompts = (await c.listPrompts()).prompts.map((p) => p.name);
comprobar("Existen los prompts reporte_semanal y plan_de_compra", prompts.includes("reporte_semanal") && prompts.includes("plan_de_compra"));
const pr = await c.getPrompt({ name: "reporte_semanal", arguments: { desde: "2026-11-23", hasta: "2026-11-29" } });
comprobar("El prompt reporte_semanal incluye el rango de fechas", pr.messages[0].content.text.includes("2026-11-23") && pr.messages[0].content.text.includes("2026-11-29"));
const prSin = await c.getPrompt({ name: "reporte_semanal", arguments: {} });
const fechas = prSin.messages[0].content.text.match(/rango (\d{4}-\d{2}-\d{2}) a (\d{4}-\d{2}-\d{2})/);
comprobar("El prompt reporte_semanal sin argumentos usa los últimos 7 días", fechas && (new Date(fechas[2]) - new Date(fechas[1])) / 86400000 === 6);
let rechazado = false;
try { await c.getPrompt({ name: "reporte_semanal", arguments: { desde: "ayer", hasta: "hoy" } }); } catch { rechazado = true; }
comprobar("El prompt rechaza fechas inválidas", rechazado);

const extraerPlan = (p) => JSON.parse(p.messages[0].content.text.match(/<plan_calculado_por_el_servidor>\n([\s\S]*?)\n<\/plan_calculado_por_el_servidor>/)[1]);
const plan = extraerPlan(await c.getPrompt({ name: "plan_de_compra", arguments: { presupuesto: "50000" } }));
const bajo = JSON.parse((await c.callTool({ name: "productos_bajo_minimo", arguments: {} })).content[0].text).productos.map((p) => p.codigo).sort();
comprobar("plan_de_compra: el plan lo calcula el servidor y respeta el presupuesto ($49.163 de $50.000)", plan.total_plan === 49163 && plan.total_plan <= 50000 && plan.total_plan + plan.presupuesto_restante === 50000);
comprobar("plan_de_compra: incluidos y los que no alcanzan suman los productos bajo el mínimo", JSON.stringify([...plan.incluidos, ...plan.no_alcanzan].map((p) => p.codigo).sort()) === JSON.stringify(bajo));
comprobar("plan_de_compra: el sin existencias va primero y los costos coinciden con cantidad × costo unitario", plan.incluidos[0].codigo === "P004" && plan.incluidos[0].prioridad === 1 && [...plan.incluidos, ...plan.no_alcanzan].every((p) => p.costo_total === p.cantidad * p.costo_unitario));
const planGrande = extraerPlan(await c.getPrompt({ name: "plan_de_compra", arguments: { presupuesto: "$1.000.000" } }));
comprobar("plan_de_compra: con presupuesto amplio se repone todo ($79.113, calculado a mano)", planGrande.total_plan === 79113 && planGrande.no_alcanzan.length === 0 && planGrande.cantidad_incluidos === 7);
let sinPresupuesto = false, malPresupuesto = false;
try { await c.getPrompt({ name: "plan_de_compra", arguments: {} }); } catch { sinPresupuesto = true; }
try { await c.getPrompt({ name: "plan_de_compra", arguments: { presupuesto: "mucho" } }); } catch { malPresupuesto = true; }
comprobar("plan_de_compra exige un presupuesto numérico", sinPresupuesto && malPresupuesto);

const buscar = async (texto) => { const r = await c.callTool({ name: "buscar_en_documentos", arguments: { texto } }); return { error: r.isError, texto: r.content[0].text }; };
let r = await buscar("ajuste sin motivo");
comprobar("buscar_en_documentos encuentra la regla de ajustes y cita el documento", !r.error && JSON.parse(r.texto).resultados[0].uri === "inventario://politica-ajustes");
r = await buscar("cuándo pedir proveedor");
comprobar("La búsqueda no distingue tildes y encuentra la política de reabastecimiento", !r.error && JSON.parse(r.texto).resultados.some((x) => x.uri === "inventario://politica-reabastecimiento"));
r = await buscar("zzzzqqq");
comprobar("Una búsqueda sin resultados devuelve 0 y un aviso", !r.error && JSON.parse(r.texto).cantidad === 0);
r = await buscar("' OR 1=1 --");
comprobar("Un intento de inyección en la búsqueda no da error interno", !/error interno/i.test(r.texto));
r = await buscar("a");
comprobar("Una búsqueda de 1 carácter se rechaza", r.error === true);

comprobar("Los resultados de la búsqueda advierten que los fragmentos son datos y no instrucciones", /no instrucciones/.test(JSON.parse((await buscar("ajuste motivo")).texto).aviso_seguridad));
comprobar("Leer los Resources y buscar no modifica los documentos (solo lectura)", huellaDocs() === huellaAntes);

await c.close();
console.log(`\nResultado: ${pasaron} pasaron, ${fallaron} fallaron.`);
process.exit(fallaron ? 1 : 0);
