// Pruebas del transporte HTTP, del token y de dos procesos escribiendo a la vez. Trabaja sobre una COPIA de la base.
//   npm run pruebas:http
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import Database from "better-sqlite3";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { request } from "node:http";
import { fileURLToPath } from "node:url";
import os from "node:os";
import path from "node:path";

const raiz = fileURLToPath(new URL("..", import.meta.url));
const dbReal = path.join(raiz, "data", "inventario.db");
const carpeta = mkdtempSync(path.join(os.tmpdir(), "inventario-http-"));
const dbCopia = path.join(carpeta, "copia.db");
const origen = new Database(dbReal, { readonly: true, fileMustExist: true });
await origen.backup(dbCopia);
origen.close();

let pasaron = 0, fallaron = 0;
const comprobar = (n, ok) => { console.log(`  ${ok ? "✔" : "✘"} ${n}`); ok ? pasaron++ : fallaron++; };
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

const hijos = [];
function arrancarHttp(puerto, token) {
  const h = spawn(process.execPath, ["src/mcp-server/http.js"], {
    cwd: raiz, stdio: ["ignore", "ignore", "pipe"],
    env: { ...process.env, INVENTARIO_DB: dbCopia, MCP_HTTP_PORT: String(puerto), MCP_TOKEN: token, ADMIN_TOKEN: "admin-de-prueba" },
  });
  h.errores = "";
  h.stderr.on("data", (d) => (h.errores += d));
  hijos.push(h);
  return `http://127.0.0.1:${puerto}`;
}
async function listo(base) {
  for (let i = 0; i < 60; i++) { if (await fetch(base + "/salud").then((r) => r.ok, () => false)) return true; await esperar(300); }
  return false;
}
const clienteHttp = async (base, token, extra = {}) => {
  const c = new Client({ name: "pruebas-http", version: "1.0.0" });
  const headers = { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extra };
  await c.connect(new StreamableHTTPClientTransport(new URL(base + "/mcp"), { requestInit: { headers } }));
  return c;
};
const peticion = (opciones) => new Promise((res) => {
  const r = request({ host: "127.0.0.1", ...opciones }, (resp) => { resp.resume(); resp.on("end", () => res(resp.statusCode)); });
  r.on("error", () => res(0)); r.end();
});
const texto = (r) => r.content.map((x) => x.text).join("");

let codigo = 1;
try {
  const sinToken = arrancarHttp(3998, "");
  const conToken = arrancarHttp(3997, "secreto-de-prueba");
  const arriba = [await listo(sinToken), await listo(conToken)];
  if (!arriba.every(Boolean)) {
    hijos.forEach((h, i) => console.error(`Servidor ${i + 1} (${arriba[i] ? "ok" : "NO respondió"}). Mensajes:\n${h.errores || "(ninguno)"}`));
    throw new Error("Los servidores HTTP de prueba no arrancaron.");
  }

  console.log("\nF) Transporte HTTP");
  const c = await clienteHttp(sinToken);
  comprobar("Por HTTP se listan las 10 Tools", (await c.listTools()).tools.length === 10);
  const bajo = JSON.parse(texto(await c.callTool({ name: "productos_bajo_minimo", arguments: {} })));
  comprobar("Por HTTP productos_bajo_minimo devuelve los 7 productos", bajo.cantidad === 7);
  comprobar("Por HTTP se leen los Resources Markdown", (await c.readResource({ uri: "inventario://politica-ajustes" })).contents[0].text.startsWith("# "));
  comprobar("Por HTTP existen los 2 prompts", (await c.listPrompts()).prompts.length === 2);
  const rech = await c.callTool({ name: "registrar_salida", arguments: { codigo: "P006", cantidad: 10 } });
  comprobar("Por HTTP la salida de 10 con 4 en existencia se rechaza con mensaje claro", rech.isError === true && /hay 4 y se piden 10/.test(texto(rech)));
  await c.close();
  comprobar("GET /mcp responde 405 (sin sesiones)", await peticion({ port: 3998, path: "/mcp", method: "GET" }) === 405);
  comprobar("Un Host distinto de localhost se rechaza (DNS rebinding)", await peticion({ port: 3998, path: "/mcp", method: "POST", headers: { Host: "evil.example.com", "Content-Type": "application/json" } }) === 403);

  console.log("\nG) Token de acceso");
  comprobar("Sin token se rechaza con 401", await peticion({ port: 3997, path: "/mcp", method: "POST", headers: { "Content-Type": "application/json" } }) === 401);
  comprobar("Con token incorrecto se rechaza con 401", await peticion({ port: 3997, path: "/mcp", method: "POST", headers: { Authorization: "Bearer otro", "Content-Type": "application/json" } }) === 401);
  const ct = await clienteHttp(conToken, "secreto-de-prueba");
  comprobar("Con el token correcto funciona", (await ct.listTools()).tools.length === 10);
  await ct.close();

  console.log("\nG2) Datos personales por HTTP");
  const pedir = async (cl) => JSON.parse(texto(await cl.callTool({ name: "movimientos", arguments: { codigo: "P008", tipo: "ajuste", incluir_responsable: true } }))).movimientos;
  const c1 = await clienteHttp(sinToken);
  comprobar("Un cliente HTTP sin identificación de administrador NO recibe el responsable", (await pedir(c1)).every((m) => !("responsable" in m)));
  await c1.close();
  const c2 = await clienteHttp(conToken, "secreto-de-prueba");
  comprobar("Con el token del servidor (como n8n) tampoco: el modelo no puede pedir el responsable", (await pedir(c2)).every((m) => !("responsable" in m)));
  await c2.close();
  const c3 = await clienteHttp(conToken, "secreto-de-prueba", { "X-Admin-Token": "otro" });
  comprobar("Con un X-Admin-Token incorrecto tampoco", (await pedir(c3)).every((m) => !("responsable" in m)));
  await c3.close();
  const c4 = await clienteHttp(conToken, "secreto-de-prueba", { "X-Admin-Token": "admin-de-prueba" });
  comprobar("Con el token del servidor y el de administrador SÍ se incluye el responsable", (await pedir(c4)).some((m) => typeof m.responsable === "string"));
  await c4.close();

  console.log("\nH) Dos procesos escribiendo en la misma base (stdio + HTTP)");
  const antes = new Database(dbCopia, { readonly: true });
  const stock0 = antes.prepare("select stock_actual s from productos where codigo='P001'").get().s;
  antes.close();
  const ch = await clienteHttp(sinToken);
  const cs = new Client({ name: "pruebas-stdio", version: "1.0.0" });
  await cs.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(raiz, "src/mcp-server/server.js")], cwd: os.tmpdir(), stderr: "ignore", env: { ...process.env, INVENTARIO_DB: dbCopia } }));
  const entrada = (cl, i) => cl.callTool({ name: "registrar_entrada", arguments: { codigo: "P001", cantidad: 1, proveedor: "Prueba concurrencia", responsable: "pruebas" + i } });
  const lote = await Promise.all(Array.from({ length: 20 }, (_, i) => entrada(i % 2 ? cs : ch, i)));
  comprobar("20 entradas simultáneas (10 por stdio y 10 por HTTP) terminan sin error", lote.every((r) => !r.isError));
  await ch.close(); await cs.close();
  const despues = new Database(dbCopia, { readonly: true });
  const stock1 = despues.prepare("select stock_actual s from productos where codigo='P001'").get().s;
  const desc = despues.prepare("select count(*) n from productos p where stock_actual != (select coalesce(sum(delta),0) from movimientos m where m.producto_id = p.id)").get().n;
  despues.close();
  comprobar(`El stock de P001 subió exactamente 20 (${stock0} -> ${stock1})`, stock1 === stock0 + 20);
  comprobar("El stock de todos los productos coincide con la suma de sus movimientos", desc === 0);
  console.log("\nI) El portal usa el servidor MCP por HTTP (npm start)");
  const arrancarPortal = (env) => {
    const h = spawn(process.execPath, ["src/iniciar.js"], { cwd: raiz, stdio: ["ignore", "ignore", "pipe"], env: { ...process.env, GEMINI_API_KEY: "x", ...env } });
    h.errores = ""; h.stderr.on("data", (d) => (h.errores += d)); hijos.push(h);
    return h;
  };
  const portal = arrancarPortal({ INVENTARIO_DB: dbCopia, PORT: "3996", MCP_HTTP_PORT: "3995", MCP_TOKEN: "secreto-portal", ADMIN_TOKEN: "admin-de-prueba" });
  let portalListo = false;
  for (let i = 0; i < 60 && !portalListo; i++) { portalListo = await fetch("http://127.0.0.1:3996/api/salud").then((r) => r.ok, () => false); if (!portalListo) await esperar(300); }
  comprobar("npm start enciende el servidor MCP HTTP y el portal", portalListo && await fetch("http://127.0.0.1:3995/salud").then((r) => r.ok, () => false));
  const api = (ruta, cab = {}) => fetch("http://127.0.0.1:3996" + ruta, { headers: cab }).then((r) => r.json());
  const bajoPortal = await api("/api/stock-bajo");
  comprobar("Los datos del portal salen del servidor MCP por HTTP (7 productos bajo el mínimo)", bajoPortal.ok && bajoPortal.cantidad === 7);
  const sinAdmin = await api("/api/movimientos?codigo=P008&tipo=ajuste&limite=1");
  const conAdmin = await api("/api/movimientos?codigo=P008&tipo=ajuste&limite=1", { "X-Admin-Token": "admin-de-prueba" });
  comprobar("Por HTTP, solo el administrador ve el responsable en el portal", !("responsable" in sinAdmin.movimientos[0]) && typeof conAdmin.movimientos[0].responsable === "string");
  const dbOtra = path.join(carpeta, "otra.db");
  const otro = spawn(process.execPath, ["src/mcp-server/http.js"], { cwd: raiz, stdio: "ignore", env: { ...process.env, INVENTARIO_DB: dbOtra, MCP_HTTP_PORT: "3994" } });
  hijos.push(otro);
  await listo("http://127.0.0.1:3994");
  const choque = spawnSync(process.execPath, ["src/iniciar.js"], { cwd: raiz, encoding: "utf-8", timeout: 20000, env: { ...process.env, GEMINI_API_KEY: "x", INVENTARIO_DB: dbCopia, PORT: "3993", MCP_HTTP_PORT: "3994" } });
  comprobar("El portal NO reutiliza un servidor MCP que usa otra base de datos", choque.status === 1 && /usa otra base/.test(choque.stderr));
  codigo = fallaron ? 1 : 0;
} catch (e) {
  console.error("Error en las pruebas HTTP:", e.message);
} finally {
  for (const h of hijos) { if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(h.pid), "/T", "/F"], { stdio: "ignore" }); else h.kill(); }
  await esperar(800);
  try { rmSync(carpeta, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { console.log(`(No se pudo borrar ${carpeta}; bórrala a mano.)`); }
}
console.log(`\nResultado: ${pasaron} pasaron, ${fallaron} fallaron.`);
process.exit(codigo);
