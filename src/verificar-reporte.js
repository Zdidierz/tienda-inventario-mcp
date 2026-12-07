// "El reporte valorizado coincide con la suma calculada a mano" (criterio de aceptación de la ficha).
//   npm run verificar-reporte
// Recalcula el reporte con un método independiente (suma producto por producto, fuera del servidor)
// y lo compara con lo que devuelve la Tool reporte_valorizado.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { crearServidor } from "./mcp-server/servidor-mcp.js";
import { db } from "./mcp-server/db.js";

const [a, b] = InMemoryTransport.createLinkedPair();
await crearServidor().connect(a);
const cliente = new Client({ name: "verificar-reporte", version: "1.0.0" });
await cliente.connect(b);
const tool = JSON.parse((await cliente.callTool({ name: "reporte_valorizado", arguments: {} })).content[0].text);

// Cálculo a mano: una suma por cada producto, sin consultas agregadas.
const filas = db.prepare("SELECT codigo, nombre, categoria, stock_actual, precio_compra FROM productos WHERE activo = 1 ORDER BY categoria, codigo").all();
const porCategoria = new Map();
for (const f of filas) {
  const c = porCategoria.get(f.categoria) ?? { unidades: 0, valor: 0, detalle: [] };
  c.unidades += f.stock_actual;
  c.valor += f.stock_actual * f.precio_compra;
  c.detalle.push(`${f.codigo}: ${f.stock_actual} u × $${f.precio_compra.toLocaleString("es-CO")} = $${(f.stock_actual * f.precio_compra).toLocaleString("es-CO")}`);
  porCategoria.set(f.categoria, c);
}

let todoOk = true;
const linea = (nombre, mano, servidor, ok) => console.log(`  ${ok ? "✔" : "✘"} ${nombre.padEnd(14)} a mano: ${String(mano.unidades).padStart(4)} u  $${mano.valor.toLocaleString("es-CO").padStart(10)}   servidor: ${String(servidor.unidades).padStart(4)} u  $${servidor.valor_costo.toLocaleString("es-CO").padStart(10)}`);
console.log("\nReporte valorizado: cálculo a mano frente a la Tool reporte_valorizado\n");
for (const cat of tool.por_categoria) {
  const mano = porCategoria.get(cat.categoria) ?? { unidades: -1, valor: -1 };
  const ok = mano.unidades === cat.unidades && mano.valor === cat.valor_costo;
  todoOk &&= ok;
  linea(cat.categoria, mano, cat, ok);
}
const total = { unidades: filas.reduce((n, f) => n + f.stock_actual, 0), valor: filas.reduce((n, f) => n + f.stock_actual * f.precio_compra, 0) };
const okTotal = total.unidades === tool.unidades && total.valor === tool.valor_costo && filas.length === tool.productos;
todoOk &&= okTotal;
console.log("  " + "-".repeat(86));
linea("TOTAL", total, tool, okTotal);

const ejemplo = process.argv[2] ?? "escritura";
if (porCategoria.has(ejemplo)) {
  console.log(`\nCuenta a mano de la categoría "${ejemplo}":`);
  for (const d of porCategoria.get(ejemplo).detalle) console.log("  " + d);
  console.log(`  Total: ${porCategoria.get(ejemplo).unidades} unidades, $${porCategoria.get(ejemplo).valor.toLocaleString("es-CO")}`);
}
console.log(todoOk ? "\n✔ El reporte del servidor coincide con la suma calculada a mano." : "\n✘ Hay diferencias entre el reporte y la suma a mano.");
process.exit(todoOk ? 0 : 1);
