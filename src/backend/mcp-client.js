import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { fileURLToPath } from "node:url";

const rutaServidor = fileURLToPath(new URL("../mcp-server/server.js", import.meta.url));

let cliente = null;

export async function conectarMCP() {
  if (cliente) return cliente;

  let transport;
  if (process.env.MCP_URL) {
    // Modo HTTP: el portal habla con el servidor MCP que corre aparte (npm run mcp-http).
    // El backend es un componente de confianza: envía también el token de administrador para que el servidor permita
    // pedir datos personales. Quién los recibe lo decide el backend (solo el administrador; la IA nunca).
    const headers = {
      ...(process.env.MCP_TOKEN ? { Authorization: `Bearer ${process.env.MCP_TOKEN}` } : {}),
      ...(process.env.ADMIN_TOKEN ? { "X-Admin-Token": process.env.ADMIN_TOKEN } : {}),
    };
    transport = new StreamableHTTPClientTransport(new URL(process.env.MCP_URL), { requestInit: { headers } });
  } else {
    // Modo stdio: el SDK solo le pasa al proceso hijo un conjunto básico de variables
    // (PATH, etc.). Por eso INVENTARIO_DB se envía de forma explícita.
    // Nada más se hereda: la clave de Gemini no llega al servidor MCP.
    const env = {};
    if (process.env.INVENTARIO_DB) env.INVENTARIO_DB = process.env.INVENTARIO_DB;
    if (process.env.DOCUMENTOS_DIR) env.DOCUMENTOS_DIR = process.env.DOCUMENTOS_DIR;
    transport = new StdioClientTransport({ command: process.execPath, args: [rutaServidor], env });
  }
  const c = new Client({ name: "backend-tienda", version: "1.0.0" });
  await c.connect(transport);
  cliente = c;
  return cliente;
}

export async function cerrarMCP() {
  if (cliente) {
    await cliente.close();
    cliente = null;
  }
}

export async function listarTools() {
  const c = await conectarMCP();
  const { tools } = await c.listTools();
  return tools;
}

// Los errores de validación del SDK llegan como "MCP error -32602: Input validation error: ...".
// Se convierten en un texto claro: "costo: Entrada inválida: se esperaba número, recibido texto".
function limpiarError(texto) {
  const m = texto.match(/^(?:ERROR:\s*)?MCP error -?\d+:\s*(?:Input validation error: Invalid arguments for tool [\w-]+:\s*)?([\s\S]*)$/i);
  if (!m) return texto;
  const detalle = m[1]
    .split("\n")
    .map((l) => l.replace(/^(.*) at ([\w.]+)$/, "$2: $1"))
    .join("; ");
  return `ERROR: ${detalle}`;
}

export async function ejecutarTool(nombre, argumentos) {
  const c = await conectarMCP();
  try {
    const r = await c.callTool({ name: nombre, arguments: argumentos ?? {} });
    const texto = (r.content ?? []).map((x) => x.text ?? "").join("\n");
    return { ok: !r.isError, texto: r.isError ? limpiarError(texto) : texto };
  } catch (e) {
    return { ok: false, texto: limpiarError(`ERROR: ${e.message}`) };
  }
}

export async function listarResources() {
  const c = await conectarMCP();
  const { resources } = await c.listResources();
  return resources;
}

export async function leerResource(uri) {
  const c = await conectarMCP();
  const r = await c.readResource({ uri });
  return r.contents[0].text;
}
