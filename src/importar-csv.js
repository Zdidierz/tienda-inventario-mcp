import { readFileSync } from "node:fs";

const BASE = "http://localhost:" + (process.env.PORT || 3000);
const args = process.argv.slice(2);
const archivo = args.find((a) => !a.startsWith("--")) ?? "data/productos-reales.csv";
const simular = args.includes("--simular");
const totalArg = args.find((a) => a.startsWith("--total="));
const totalEsperado = totalArg ? Number(totalArg.split("=")[1]) : null;

// ---------- 1. Leer el archivo ----------
let texto;
try {
  texto = readFileSync(archivo, "utf8");
} catch {
  console.error(`No se pudo abrir "${archivo}". Revisa el nombre y que esté en la carpeta data.`);
  process.exit(1);
}

const lineas = texto.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim() !== "");
if (lineas.length < 2) {
  console.error("El archivo debe tener la fila de títulos y al menos un producto.");
  process.exit(1);
}

const encabezado = lineas.shift().split(";").map((c) => c.trim());
const requeridas = ["codigo", "nombre", "categoria", "cantidad", "precio_compra", "precio_venta", "stock_minimo"];
const faltan = requeridas.filter((c) => !encabezado.includes(c));
if (faltan.length) {
  console.error("Faltan estas columnas en la primera línea del CSV: " + faltan.join(", "));
  process.exit(1);
}

// ---------- 2. Validar y agrupar ----------
const errores = [];
const productos = new Map(); // código -> producto (si el código se repite, se suman las cantidades)

lineas.forEach((linea, i) => {
  const n = i + 2; // número de línea dentro del archivo
  const celdas = linea.split(";").map((c) => c.trim());
  const f = Object.fromEntries(encabezado.map((c, j) => [c, celdas[j] ?? ""]));

  if (!f.codigo || !f.nombre) errores.push(`Línea ${n}: falta el código o el nombre.`);

  const num = {};
  for (const campo of ["cantidad", "precio_compra", "precio_venta", "stock_minimo"]) {
    const v = Number(f[campo]);
    if (f[campo] === "" || !Number.isInteger(v) || v < 0) {
      errores.push(`Línea ${n}: "${campo}" debe ser un número entero sin puntos ni comas (se leyó "${f[campo]}").`);
    }
    num[campo] = v;
  }

  if (!f.codigo) return;
  const previo = productos.get(f.codigo);
  if (previo) {
    previo.cantidad += num.cantidad;
    if (previo.nombre !== f.nombre) {
      errores.push(`Línea ${n}: el código ${f.codigo} se repite con otro nombre ("${f.nombre}" y "${previo.nombre}").`);
    }
  } else {
    productos.set(f.codigo, { codigo: f.codigo, nombre: f.nombre, categoria: f.categoria, ...num });
  }
});

const lista = [...productos.values()];
const totalUnidades = lista.reduce((suma, p) => suma + p.cantidad, 0);

if (totalEsperado !== null && totalUnidades !== totalEsperado) {
  errores.push(`El total de unidades del archivo es ${totalUnidades}, pero esperabas ${totalEsperado}. Revisa las cantidades.`);
}

if (errores.length) {
  console.error("\nSe encontraron problemas. No se cargó nada:\n");
  errores.forEach((e) => console.error(" - " + e));
  process.exit(1);
}

console.log(`\nProductos distintos: ${lista.length}. Unidades en total: ${totalUnidades}.`);
console.table(
  lista.map((p) => ({ codigo: p.codigo, nombre: p.nombre, cantidad: p.cantidad, costo: p.precio_compra, venta: p.precio_venta }))
);

if (simular) {
  console.log("Simulación terminada: no se cargó nada.");
  process.exit(0);
}

// ---------- 3. Cargar por la API (que usa las Tools MCP) ----------
async function llamar(metodo, ruta, cuerpo) {
  const r = await fetch(BASE + ruta, {
    method: metodo,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  return r.json().catch(() => ({ ok: false, error: "Respuesta inválida del servidor." }));
}

let creados = 0;
let omitidos = 0;
let fallidos = 0;

try {
  for (const p of lista) {
    const nuevo = {
      codigo: p.codigo,
      nombre: p.nombre,
      precio_compra: p.precio_compra,
      precio_venta: p.precio_venta,
      stock_minimo: p.stock_minimo,
    };
    if (p.categoria) nuevo.categoria = p.categoria;

    const r1 = await llamar("POST", "/api/productos", nuevo);
    if (!r1.ok) {
      if (/ya existe/i.test(r1.error ?? "")) {
        omitidos++;
        console.log(`- ${p.codigo} ${p.nombre}: ya existía, se omite (no se suma stock).`);
      } else {
        fallidos++;
        console.log(`✘ ${p.codigo} ${p.nombre}: ${r1.error}`);
      }
      continue;
    }

    if (p.cantidad > 0) {
      const r2 = await llamar("POST", "/api/movimientos", {
        codigo: p.codigo,
        tipo: "entrada",
        cantidad: p.cantidad,
        motivo: "Carga inicial desde factura de proveedor",
      });
      if (!r2.ok) {
        fallidos++;
        console.log(`✘ ${p.codigo} ${p.nombre}: se creó, pero falló la entrada de stock: ${r2.error}`);
        continue;
      }
    }

    creados++;
    console.log(`✔ ${p.codigo} ${p.nombre}: stock ${p.cantidad}`);
  }
} catch {
  console.error("No se pudo conectar con el servidor. ¿Está corriendo npm start en la otra terminal?");
  process.exit(1);
}

console.log(`\nResultado: ${creados} creados, ${omitidos} omitidos, ${fallidos} con error.`);
process.exit(fallidos ? 1 : 0);