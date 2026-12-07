// Arranque del servidor MCP por stdio (lo usan Claude Desktop, el Inspector y el backend).
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { crearServidor } from "./servidor-mcp.js";

const server = crearServidor();
await server.connect(new StdioServerTransport());
console.error("Servidor MCP tienda-inventario listo (stdio).");
