// Carga los datos de prueba: los 27 productos REALES (factura de proveedor, data/productos-reales.csv)
// y 10 productos FICTICIOS con su historial de movimientos. No duplica: lo que ya existe se omite.
//   npm run seed                          -> agrega lo que falte
//   npm run reset-db -- --confirmar       -> BORRA todo y reconstruye desde cero
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { db, crearTablas } from "./db.js";
import { crearProducto, mover, ajustar } from "./servidor-mcp.js";

if (process.argv.includes("--reset")) {
  if (!process.argv.includes("--confirmar")) {
    console.log("Esto BORRA todos los productos y movimientos (incluidos los reales).");
    console.log("Si estás seguro: npm run reset-db -- --confirmar");
    process.exit(1);
  }
  db.exec("DROP TABLE IF EXISTS movimientos; DROP TABLE IF EXISTS productos;");
  crearTablas();
  console.log("Tablas reiniciadas.");
}

const existe = (codigo) => Boolean(db.prepare("SELECT 1 FROM productos WHERE codigo = ?").get(codigo));

// ---------- 1. Productos reales (factura del proveedor de bebidas) ----------
const csv = readFileSync(fileURLToPath(new URL("../../data/productos-reales.csv", import.meta.url)), "utf8")
  .replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
const cab = csv.shift().split(";").map((c) => c.trim());
let reales = 0;
for (const linea of csv) {
  const c = Object.fromEntries(linea.split(";").map((v, i) => [cab[i], v.trim()]));
  if (existe(c.codigo)) continue;
  crearProducto({
    codigo: c.codigo, nombre: c.nombre, categoria: c.categoria || null,
    costo: Number(c.precio_compra), precio: Number(c.precio_venta), minimo: Number(c.stock_minimo), origen: "real",
  });
  if (Number(c.cantidad) > 0) {
    mover({
      codigo: c.codigo, tipo: "entrada", cantidad: Number(c.cantidad),
      proveedor: "Proveedor de bebidas", motivo: "Carga inicial desde factura de proveedor",
      responsable: "Administrador", fecha: "2026-11-26 18:49:25",
    });
  }
  reales++;
}

// ---------- 2. Productos ficticios (papelería de la ficha del caso) ----------
// codigo, nombre, categoria, costo, precio, minimo
const ficticios = [
  ["P001", "Cuaderno cuadriculado 100 hojas", "cuadernos", 3200, 4500, 10],
  ["P002", "Lapicero negro", "escritura", 700, 1200, 20],
  ["P003", "Resma papel carta", "papel", 14500, 18900, 5],
  ["P004", "Marcador borrable", "escritura", 2100, 3200, 6],
  ["P005", "Carpeta plástica", "archivo", 1100, 1800, 15],
  ["P006", "Tijeras escolares", "útiles", 2800, 4200, 5],
  ["P007", "Pegastic barra 21 g", "útiles", 1500, 2400, 8],
  ["P008", "Regla 30 cm", "útiles", 600, 1200, 10],
  ["P009", "Cinta pegante transparente", "útiles", 1300, 2000, 8],
  ["P010", "Colores x12", "escritura", 4800, 7000, 6],
];
// dia (noviembre de 2026), codigo, tipo, cantidad, proveedor o motivo, responsable
const L = "Laura Gómez", A = "Andrés Pérez", DE = "Distribuidora Escolar", PM = "Papelería Mayorista";
const movs = [
  ["03", "P001", "entrada", 40, DE, L], ["03", "P002", "entrada", 60, DE, L],
  ["04", "P003", "entrada", 12, PM, A], ["04", "P004", "entrada", 10, PM, A],
  ["05", "P005", "entrada", 50, DE, L], ["05", "P006", "entrada", 8, PM, L],
  ["06", "P007", "entrada", 20, DE, A], ["06", "P008", "entrada", 40, PM, A],
  ["07", "P009", "entrada", 25, PM, L], ["07", "P010", "entrada", 12, DE, L], ["25", "P010", "entrada", 6, DE, A],
  ["07", "P002", "salida", 12, "Venta", L], ["08", "P001", "salida", 6, "Venta", A],
  ["09", "P004", "salida", 4, "Venta", L], ["10", "P002", "salida", 15, "Venta", A],
  ["11", "P003", "salida", 3, "Venta", L], ["12", "P001", "salida", 5, "Venta", A], ["12", "P008", "salida", 6, "Venta", L],
  ["13", "P005", "salida", 6, "Venta", A], ["14", "P002", "salida", 10, "Venta", L],
  ["15", "P004", "salida", 3, "Venta", A], ["15", "P009", "salida", 5, "Venta", L],
  ["16", "P006", "salida", 2, "Venta", A], ["17", "P001", "salida", 4, "Venta", L],
  ["18", "P007", "salida", 5, "Venta", A], ["19", "P002", "salida", 9, "Venta", L],
  ["20", "P003", "salida", 3, "Venta", A], ["20", "P010", "salida", 3, "Venta", L],
  ["21", "P005", "salida", 4, "Venta", A], ["22", "P004", "salida", 3, "Venta", L],
  ["23", "P006", "salida", 2, "Venta", A], ["24", "P002", "salida", 6, "Venta", L],
  ["26", "P008", "salida", 4, "Venta", A], ["27", "P005", "salida", 2, "Venta", L], ["27", "P009", "salida", 5, "Venta", A],
  ["28", "P007", "salida", 3, "Baja por daño", L],
  ["29", "P008", "ajuste", 28, "Conteo físico: faltaban 2 unidades", L],
];
const filas = movs
  .map((m, i) => ({ m, fecha: `2026-11-${m[0]} ${String(9 + ((i * 7) % 9)).padStart(2, "0")}:${String((i * 13) % 60).padStart(2, "0")}:00` }))
  .sort((a, b) => a.fecha.localeCompare(b.fecha));

let nuevosFict = 0;
db.transaction(() => {
  for (const [codigo, nombre, categoria, costo, precio, minimo] of ficticios) {
    if (existe(codigo)) continue;
    crearProducto({ codigo, nombre, categoria, costo, precio, minimo, origen: "ficticio" });
    nuevosFict++;
  }
  if (nuevosFict > 0) {
    for (const { m: [, codigo, tipo, n, detalle, responsable], fecha } of filas) {
      if (tipo === "entrada") mover({ codigo, tipo, cantidad: n, proveedor: detalle, responsable, fecha });
      else if (tipo === "salida") mover({ codigo, tipo, cantidad: n, motivo: detalle, responsable, fecha });
      else ajustar({ codigo, cantidad_real: n, motivo: detalle, responsable, fecha });
    }
  }
})();

// ---------- 3. Resumen y comprobación de integridad ----------
const r = db.prepare(`SELECT COUNT(*) productos, SUM(stock_actual) unidades, SUM(stock_actual*precio_compra) valor_costo,
  SUM(stock_actual < stock_minimo) bajo_minimo FROM productos WHERE activo = 1`).get();
const m = db.prepare("SELECT COUNT(*) n FROM movimientos").get().n;
const descuadre = db.prepare(`SELECT COUNT(*) n FROM productos p
  WHERE p.stock_actual != COALESCE((SELECT SUM(delta) FROM movimientos WHERE producto_id = p.id), 0)`).get().n;
console.log(`Productos reales nuevos: ${reales}. Productos ficticios nuevos: ${nuevosFict}.`);
console.log(`Total: ${r.productos} productos, ${m} movimientos, ${r.unidades} unidades, valor a costo $${r.valor_costo}, ${r.bajo_minimo} bajo el mínimo.`);
console.log(descuadre === 0 ? "Integridad: el stock de cada producto coincide con la suma de sus movimientos. OK" : `ATENCIÓN: ${descuadre} productos con el stock descuadrado.`);
