// Servidor MCP por HTTP (Streamable HTTP). Usa las mismas Tools, Resources y Prompts que stdio.
//   npm run mcp-http      ->  http://127.0.0.1:3100/mcp
// Sin estado: cada petición crea su propio servidor, así no hay sesiones que se queden colgadas.
import "dotenv/config";
import { createHash, timingSafeEqual } from "node:crypto";
import { createMcpExpressApp } from "@modelcontextprotocol/sdk/server/express.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { crearServidor, CARPETA_DOCS } from "./servidor-mcp.js";
import { RUTA_DB } from "./db.js";

const HOST = "127.0.0.1"; // solo este equipo
const PUERTO = Number(process.env.MCP_HTTP_PORT) || 3100;
const TOKEN = process.env.MCP_TOKEN || ""; // si existe, se exige en cada petición
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || ""; // identifica al administrador: único que puede pedir datos personales

// createMcpExpressApp activa la protección contra DNS rebinding para localhost.
const app = createMcpExpressApp({ host: HOST });
app.disable("x-powered-by");

function tokenValido(cabecera) {
  const esperado = Buffer.from(`Bearer ${TOKEN}`);
  const recibido = Buffer.from(cabecera ?? "");
  return recibido.length === esperado.length && timingSafeEqual(recibido, esperado);
}

// El administrador envía además la cabecera X-Admin-Token. Sin ella (por ejemplo, un agente de n8n), el servidor
// ignora incluir_responsable aunque el modelo lo pida.
const resumen = (t) => createHash("sha256").update(String(t)).digest();
function esAdmin(cabecera) {
  if (!ADMIN_TOKEN || !cabecera) return false;
  return timingSafeEqual(resumen(ADMIN_TOKEN), resumen(cabecera));
}

app.use("/mcp", (req, res, next) => {
  if (TOKEN && !tokenValido(req.headers.authorization)) {
    return res.status(401).json({ jsonrpc: "2.0", error: { code: -32001, message: "No autorizado: falta el token o es incorrecto." }, id: null });
  }
  next();
});

app.get("/salud", (req, res) => res.json({ ok: true, servicio: "tienda-inventario-mcp-http", token_requerido: Boolean(TOKEN), base_datos: RUTA_DB, documentos: CARPETA_DOCS }));

app.post("/mcp", async (req, res) => {
  const servidor = crearServidor({ permitirResponsable: esAdmin(req.headers["x-admin-token"]) });
  const transporte = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on("close", () => {
    transporte.close();
    servidor.close();
  });
  try {
    await servidor.connect(transporte);
    await transporte.handleRequest(req, res, req.body);
  } catch (e) {
    console.error("Error en /mcp:", e.message);
    if (!res.headersSent) res.status(500).json({ jsonrpc: "2.0", error: { code: -32603, message: "Error interno del servidor." }, id: null });
  }
});

// Sin sesiones: GET y DELETE no aplican.
const noPermitido = (req, res) => res.status(405).set("Allow", "POST").json({ jsonrpc: "2.0", error: { code: -32000, message: "Método no permitido: use POST." }, id: null });
app.get("/mcp", noPermitido);
app.delete("/mcp", noPermitido);

const http = app.listen(PUERTO, HOST, () => {
  console.error(`Servidor MCP HTTP listo en http://${HOST}:${PUERTO}/mcp${TOKEN ? " (con token)" : " (sin token)"}`);
});
process.on("SIGINT", () => http.close(() => process.exit(0)));
