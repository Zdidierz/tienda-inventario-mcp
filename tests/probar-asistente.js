import { preguntar } from "../src/backend/asistente.js";
import { cerrarMCP } from "../src/backend/mcp-client.js";

async function conversar(texto, previa) {
  console.log("\n🧑 " + texto);
  const r = await preguntar(texto, previa);
  for (const h of r.herramientas) {
    console.log(`   🔧 ${h.nombre}(${JSON.stringify(h.argumentos)}) -> ${h.ok ? "OK" : "ERROR"}`);
  }
  console.log("🤖 " + r.respuesta);
  return r.interaccionId;
}

try {
  let id = null;
  id = await conversar("¿Qué productos están por debajo del stock mínimo?", id);
  id = await conversar("Llegaron 30 unidades de huevos AA, regístralas como pedido del proveedor.", id);
  id = await conversar("Ahora vendí 500 unidades de arroz.", id);
  id = await conversar("¿Cuánto vale en total mi inventario al costo?", id);
} catch (e) {
  console.error("\nFALLÓ:", e.message);
} finally {
  await cerrarMCP();
  process.exit(0);
}