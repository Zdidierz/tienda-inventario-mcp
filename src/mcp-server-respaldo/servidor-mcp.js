// Núcleo del servidor MCP: reglas de negocio + definición de Tools y Resources.
// Lo usan el arranque por stdio (server.js), el seed y, más adelante, el arranque por HTTP.
// Así las reglas viven en un solo lugar.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { db } from "./db.js";

z.config(z.locales.es()); // mensajes de validación en español

// ---------- Reglas de negocio (las usan las Tools y el seed) ----------

// Error de regla de negocio: su mensaje se le muestra tal cual al usuario.
export class ReglaError extends Error {}

const COLUMNAS =
  "id, codigo, nombre, categoria, precio_compra, precio_venta, stock_actual, stock_minimo, activo, origen";

const normalizar = (t) =>
  String(t ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function crearProducto({ codigo, nombre, categoria = null, costo, precio, minimo = 0, origen = "real" }) {
  if (db.prepare("SELECT 1 FROM productos WHERE codigo = ?").get(codigo)) {
    throw new ReglaError(`Ya existe un producto con el código ${codigo}.`);
  }
  const info = db
    .prepare(
      `INSERT INTO productos (codigo, nombre, categoria, precio_compra, precio_venta, stock_minimo, origen)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(codigo, nombre, categoria, costo, precio, minimo, origen);
  return db.prepare(`SELECT ${COLUMNAS} FROM productos WHERE id = ?`).get(info.lastInsertRowid);
}

const productoActivo = (codigo) => {
  const p = db
    .prepare("SELECT id, codigo, nombre, stock_actual, stock_minimo FROM productos WHERE codigo = ? AND activo = 1")
    .get(codigo);
  if (!p) throw new ReglaError(`No existe un producto activo con el código ${codigo}.`);
  return p;
};

// Aplica un movimiento: actualiza el stock y guarda el registro (siempre dentro de una transacción).
function aplicar(p, tipo, cantidad, delta, { motivo = null, proveedor = null, responsable = null, fecha = null }) {
  db.prepare("UPDATE productos SET stock_actual = stock_actual + ? WHERE id = ?").run(delta, p.id);
  db.prepare(
    `INSERT INTO movimientos (producto_id, tipo, cantidad, delta, motivo, proveedor, responsable, fecha)
     VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now', 'localtime')))`
  ).run(p.id, tipo, cantidad, delta, motivo, proveedor, responsable, fecha);
  const stock_nuevo = p.stock_actual + delta;
  return {
    codigo: p.codigo,
    producto: p.nombre,
    tipo,
    cantidad,
    stock_anterior: p.stock_actual,
    stock_nuevo,
    stock_minimo: p.stock_minimo,
    bajo_minimo: stock_nuevo < p.stock_minimo,
  };
}

// .immediate() bloquea la escritura desde el inicio: dos procesos no pueden cruzarse.
const _mover = db.transaction((a) => {
  const p = productoActivo(a.codigo);
  if (a.tipo === "salida" && p.stock_actual < a.cantidad) {
    throw new ReglaError(`Stock insuficiente de "${p.nombre}": hay ${p.stock_actual} y se piden ${a.cantidad}.`);
  }
  return aplicar(p, a.tipo, a.cantidad, a.tipo === "entrada" ? a.cantidad : -a.cantidad, a);
});
export const mover = (a) => _mover.immediate(a);

const _ajustar = db.transaction((a) => {
  const p = productoActivo(a.codigo);
  const delta = a.cantidad_real - p.stock_actual;
  if (delta === 0) {
    throw new ReglaError(
      `El conteo (${a.cantidad_real}) coincide con el stock registrado de "${p.nombre}"; no hay nada que ajustar.`
    );
  }
  return { ...aplicar(p, "ajuste", Math.abs(delta), delta, a), diferencia: delta };
});
export const ajustar = (a) => _ajustar.immediate(a);

// Busca por código exacto o por palabras (sin tildes, sin mayúsculas y sin comodines).
export function buscarProductos(texto, max = 20) {
  const todos = db.prepare(`SELECT ${COLUMNAS} FROM productos WHERE activo = 1 ORDER BY nombre`).all();
  const exacto = todos.filter((p) => normalizar(p.codigo) === normalizar(texto));
  const palabras = normalizar(texto).split(/\s+/).filter(Boolean);
  const coinciden = exacto.length
    ? exacto
    : todos.filter((p) => {
        const h = normalizar(`${p.codigo} ${p.nombre} ${p.categoria ?? ""}`);
        return palabras.every((w) => h.includes(w));
      });
  return { encontrados: Math.min(coinciden.length, max), total_coincidencias: coinciden.length, productos: coinciden.slice(0, max) };
}

// "responsable" es un dato personal: solo se devuelve si se pide expresamente (incluir_responsable).
export function consultarMovimientos({ codigo, tipo, desde, hasta, limite = 50, incluir_responsable = false }) {
  if (desde && hasta && desde > hasta) throw new ReglaError("La fecha 'desde' no puede ser posterior a 'hasta'.");
  let filtro = "WHERE 1 = 1";
  const params = [];
  if (codigo) { filtro += " AND p.codigo = ?"; params.push(codigo); }
  if (tipo) { filtro += " AND m.tipo = ?"; params.push(tipo); }
  if (desde) { filtro += " AND date(m.fecha) >= ?"; params.push(desde); }
  if (hasta) { filtro += " AND date(m.fecha) <= ?"; params.push(hasta); }

  const totales = db
    .prepare(
      `SELECT COUNT(*) AS total_movimientos,
              COALESCE(SUM(CASE WHEN m.tipo = 'entrada' THEN m.cantidad END), 0) AS unidades_entradas,
              COALESCE(SUM(CASE WHEN m.tipo = 'salida' THEN m.cantidad END), 0) AS unidades_salidas,
              COALESCE(SUM(CASE WHEN m.tipo = 'ajuste' THEN m.delta END), 0) AS ajuste_neto
       FROM movimientos m JOIN productos p ON p.id = m.producto_id ${filtro}`
    )
    .get(...params);
  const movimientos = db
    .prepare(
      `SELECT m.id, m.fecha, p.codigo, p.nombre, m.tipo, m.cantidad, m.delta,
              m.motivo, m.proveedor${incluir_responsable ? ", m.responsable" : ""}
       FROM movimientos m JOIN productos p ON p.id = m.producto_id ${filtro}
       ORDER BY m.fecha DESC, m.id DESC LIMIT ?`
    )
    .all(...params, limite);
  return { cantidad: movimientos.length, ...totales, movimientos };
}

export function productosBajoMinimo() {
  const productos = db
    .prepare(
      `SELECT codigo, nombre, categoria, stock_actual, stock_minimo,
              (stock_minimo - stock_actual) AS faltante
       FROM productos WHERE activo = 1 AND stock_actual < stock_minimo
       ORDER BY faltante DESC, nombre`
    )
    .all();
  return { cantidad: productos.length, productos };
}

export function armarReporte(categoria = null) {
  const filtro = "activo = 1 AND (? IS NULL OR categoria = ?)";
  const params = [categoria, categoria];
  const resumen = db
    .prepare(
      `SELECT COUNT(*) AS productos,
              COALESCE(SUM(stock_actual), 0) AS unidades,
              COALESCE(SUM(stock_actual * precio_compra), 0) AS valor_costo,
              COALESCE(SUM(stock_actual * precio_venta), 0) AS valor_venta,
              COALESCE(SUM(CASE WHEN stock_actual < stock_minimo THEN 1 ELSE 0 END), 0) AS bajo_minimo
       FROM productos WHERE ${filtro}`
    )
    .get(...params);
  if (categoria && resumen.productos === 0) {
    const cats = db.prepare("SELECT DISTINCT categoria FROM productos WHERE activo = 1 AND categoria IS NOT NULL ORDER BY categoria").all();
    throw new ReglaError(
      `No hay productos activos en la categoría "${categoria}". Categorías disponibles: ${cats.map((c) => c.categoria).join(", ")}.`
    );
  }
  const por_categoria = db
    .prepare(
      `SELECT COALESCE(categoria, 'Sin categoría') AS categoria,
              COUNT(*) AS productos,
              SUM(stock_actual) AS unidades,
              SUM(stock_actual * precio_compra) AS valor_costo,
              SUM(stock_actual * precio_venta) AS valor_venta
       FROM productos WHERE ${filtro}
       GROUP BY categoria ORDER BY valor_costo DESC`
    )
    .all(...params);
  return {
    generado_en: new Date().toLocaleString("es-CO"),
    filtro_categoria: categoria,
    ...resumen,
    utilidad_potencial: resumen.valor_venta - resumen.valor_costo,
    por_categoria,
  };
}

// ---------- Documentos Markdown (Resources) y búsqueda en ellos ----------
// Las rutas salen de la ubicación de este archivo, no del directorio desde donde se arranca el servidor
// (Claude Desktop arranca el proceso en otra carpeta).
export const DOCUMENTOS = [
  { id: "politica-reabastecimiento", titulo: "Política de reabastecimiento", descripcion: "Cuándo, cuánto y a quién se le pide mercancía" },
  { id: "manual-procedimientos", titulo: "Manual de procedimientos de inventario", descripcion: "Cómo registrar entradas, salidas y productos; alertas y datos personales" },
  { id: "politica-ajustes", titulo: "Política de ajustes de inventario", descripcion: "Cómo se corrigen errores sin borrar movimientos" },
].map((d) => ({ ...d, uri: `inventario://${d.id}`, ruta: fileURLToPath(new URL(`../../documentos/${d.id}.md`, import.meta.url)) }));

const leerDocumento = (d) => readFileSync(d.ruta, "utf-8");

// Divide un documento en secciones (una por cada título "## ").
function secciones(d) {
  const texto = leerDocumento(d);
  return texto.split(/^## /m).map((bloque, i) => {
    const [titulo, ...resto] = bloque.split("\n");
    return { seccion: i === 0 ? d.titulo : titulo.trim(), texto: resto.join("\n").trim() || titulo.trim() };
  });
}

const PALABRAS_VACIAS = new Set(["de", "la", "el", "los", "las", "un", "una", "que", "en", "se", "por", "para", "con", "del", "y", "o", "es", "al", "lo", "como", "cuando", "cual", "hay"]);

export function buscarEnDocumentos(texto, max = 3) {
  const terminos = normalizar(texto).split(/[^a-z0-9ñ]+/).filter((t) => t.length > 2 && !PALABRAS_VACIAS.has(t));
  if (terminos.length === 0) throw new ReglaError("Escribe al menos una palabra clave para buscar en los documentos.");
  const encontrados = [];
  for (const d of DOCUMENTOS) {
    for (const sec of secciones(d)) {
      const cuerpo = normalizar(sec.seccion + " " + sec.texto);
      const puntos = terminos.reduce((n, t) => n + (cuerpo.includes(t) ? 1 : 0), 0);
      if (puntos > 0) encontrados.push({ puntos, documento: d.titulo, uri: d.uri, seccion: sec.seccion, fragmento: sec.texto.slice(0, 700) });
    }
  }
  encontrados.sort((a, b) => b.puntos - a.puntos);
  return {
    consulta: texto,
    cantidad: Math.min(encontrados.length, max),
    resultados: encontrados.slice(0, max).map(({ puntos, ...r }) => r),
    ...(encontrados.length === 0 && { aviso: "No se encontró nada en los documentos. Documentos disponibles: " + DOCUMENTOS.map((d) => d.titulo).join("; ") }),
  };
}

// ---------- Utilidades de las Tools ----------
const ok = (datos) => ({ content: [{ type: "text", text: JSON.stringify(datos, null, 2) }] });
const fallo = (mensaje) => ({ isError: true, content: [{ type: "text", text: `ERROR: ${mensaje}` }] });

// Si una regla de negocio falla, el usuario ve su mensaje. Cualquier otro error
// se registra en consola y el usuario solo ve un mensaje genérico.
const seguro = (nombre, fn) => async (args) => {
  try {
    return ok(await fn(args ?? {}));
  } catch (e) {
    if (e instanceof ReglaError) return fallo(e.message);
    if (e?.code === "SQLITE_CONSTRAINT_UNIQUE") return fallo("Ya existe un producto con ese código.");
    console.error(`Error en ${nombre}:`, e);
    return fallo("No se pudo completar la operación por un error interno.");
  }
};

const codigoZ = z.string().trim().min(3).max(30).describe("Código del producto (código de barras o SKU)");
const cantidadZ = z.number().int().min(1).max(100000).describe("Unidades, siempre un entero positivo");
const responsableZ = z.string().trim().min(2).max(60).optional()
  .describe("Persona responsable del movimiento (opcional)");
const fechaZ = (nombre) => z.iso.date().optional().describe(`${nombre}, formato AAAA-MM-DD, incluida en el rango`);

// ---------- Servidor ----------
export function crearServidor() {
  const server = new McpServer({ name: "tienda-inventario", version: "2.0.0" });

  server.registerTool(
    "registrar_producto",
    {
      description:
        "Registra un producto nuevo con su código, categoría, costo, precio de venta y existencia mínima. " +
        "Empieza con 0 unidades: las existencias se cargan con registrar_entrada. Precios en pesos colombianos, sin decimales.",
      inputSchema: {
        codigo: codigoZ,
        nombre: z.string().trim().min(2).max(80).describe("Nombre del producto"),
        categoria: z.string().trim().max(40).optional().describe("Categoría, por ejemplo Gaseosas"),
        costo: z.number().int().min(0).describe("Precio de costo en pesos"),
        precio: z.number().int().min(0).describe("Precio de venta en pesos"),
        minimo: z.number().int().min(0).default(0).describe("Existencia mínima antes de alertar"),
      },
    },
    seguro("registrar_producto", (a) => ({ mensaje: "Producto registrado", producto: crearProducto(a) }))
  );

  server.registerTool(
    "registrar_entrada",
    {
      description:
        "Registra una entrada (compra o llegada de mercancía): suma las unidades al stock y guarda el movimiento " +
        "con fecha, proveedor y responsable. Es obligatorio saber el proveedor.",
      inputSchema: {
        codigo: codigoZ,
        cantidad: cantidadZ,
        proveedor: z.string().trim().min(2).max(80).describe("Proveedor que entrega la mercancía"),
        responsable: responsableZ,
      },
    },
    seguro("registrar_entrada", (a) => ({ mensaje: "Entrada registrada", ...mover({ ...a, tipo: "entrada" }) }))
  );

  server.registerTool(
    "registrar_salida",
    {
      description:
        "Registra una salida (venta o baja): resta las unidades del stock. Rechaza la operación si las unidades " +
        "pedidas superan la existencia disponible. Avisa si el producto queda por debajo del mínimo.",
      inputSchema: {
        codigo: codigoZ,
        cantidad: cantidadZ,
        motivo: z.string().trim().min(2).max(100).default("Venta").describe("Venta, producto vencido, daño, etc."),
        responsable: responsableZ,
      },
    },
    seguro("registrar_salida", (a) => ({ mensaje: "Salida registrada", ...mover({ ...a, tipo: "salida" }) }))
  );

  server.registerTool(
    "ajustar_existencia",
    {
      description:
        "Corrige el stock de un producto a partir de un conteo físico. Los movimientos nunca se borran: el error " +
        "se corrige con un movimiento de ajuste que deja la diferencia registrada. Indica la cantidad real contada.",
      inputSchema: {
        codigo: codigoZ,
        cantidad_real: z.number().int().min(0).max(1000000).describe("Unidades realmente contadas en el estante"),
        motivo: z.string().trim().min(3).max(100).describe("Por qué se ajusta, por ejemplo: conteo físico"),
        responsable: responsableZ,
      },
    },
    seguro("ajustar_existencia", (a) => ({ mensaje: "Ajuste registrado", ...ajustar(a) }))
  );

  server.registerTool(
    "consultar_existencias",
    {
      description:
        "Consulta la existencia actual de uno o varios productos activos, por código exacto o por palabras del " +
        "nombre o la categoría (no distingue tildes ni mayúsculas). Devuelve precios, existencia y mínimo. Máximo 20 resultados.",
      inputSchema: { texto: z.string().trim().min(1).max(60).describe("Código o palabras del nombre") },
    },
    seguro("consultar_existencias", ({ texto }) => buscarProductos(texto))
  );

  server.registerTool(
    "movimientos",
    {
      description:
        "Historial de entradas, salidas y ajustes, del más reciente al más antiguo, con fecha, cantidad, proveedor o " +
        "motivo. Se puede filtrar por producto, tipo y rango de fechas. Incluye los totales de unidades " +
        "del filtro, calculados por el servidor. El nombre del responsable es un dato personal: solo se incluye con " +
        "incluir_responsable=true y únicamente para administradores.",
      inputSchema: {
        codigo: codigoZ.optional(),
        desde: fechaZ("Fecha inicial"),
        hasta: fechaZ("Fecha final"),
        tipo: z.enum(["entrada", "salida", "ajuste"]).optional().describe("Filtrar por tipo de movimiento"),
        limite: z.number().int().min(1).max(200).default(50).describe("Cuántos registros devolver"),
        incluir_responsable: z.boolean().default(false).describe("Dato personal: incluir el nombre del responsable (solo administradores)"),
      },
    },
    seguro("movimientos", (a) => consultarMovimientos(a))
  );

  server.registerTool(
    "productos_bajo_minimo",
    {
      description:
        "Lista los productos activos con existencia por debajo del mínimo, con lo que falta para llegar al mínimo. " +
        "Sirve para decidir qué pedir esta semana.",
    },
    seguro("productos_bajo_minimo", () => productosBajoMinimo())
  );

  server.registerTool(
    "reporte_valorizado",
    {
      description:
        "Reporte del inventario valorizado: productos, unidades, valor al costo y a precio de venta, utilidad " +
        "potencial, productos bajo el mínimo y totales por categoría. Se puede limitar a una categoría. " +
        "Todas las cifras las calcula el servidor.",
      inputSchema: { categoria: z.string().trim().max(40).optional().describe("Si se indica, solo esa categoría") },
    },
    seguro("reporte_valorizado", ({ categoria }) => armarReporte(categoria ?? null))
  );

  server.registerTool(
    "buscar_en_documentos",
    {
      description:
        "Busca palabras clave en los documentos de la tienda (política de reabastecimiento, manual de procedimientos, " +
        "política de ajustes) y devuelve los fragmentos más relevantes con el documento y la sección de donde salen. " +
        "Úsala para responder preguntas de reglas o procedimientos y cita siempre el documento. Solo lectura.",
      inputSchema: { texto: z.string().trim().min(2).max(100).describe("Palabras clave, por ejemplo: ajuste sin motivo") },
    },
    seguro("buscar_en_documentos", ({ texto }) => buscarEnDocumentos(texto))
  );

  const CAMPOS = { nombre: "nombre", categoria: "categoria", costo: "precio_compra", precio: "precio_venta", minimo: "stock_minimo" };
  server.registerTool(
    "actualizar_producto",
    {
      description:
        "Modifica datos de un producto (nombre, categoría, costo, precio, mínimo) o lo desactiva. NO cambia las " +
        "existencias: para eso están registrar_entrada, registrar_salida y ajustar_existencia. Los productos nunca se borran.",
      inputSchema: {
        codigo: codigoZ,
        nombre: z.string().trim().min(2).max(80).optional(),
        categoria: z.string().trim().max(40).optional(),
        costo: z.number().int().min(0).optional(),
        precio: z.number().int().min(0).optional(),
        minimo: z.number().int().min(0).optional(),
        activo: z.boolean().optional().describe("false para desactivar el producto, true para reactivarlo"),
      },
    },
    seguro("actualizar_producto", (a) => {
      const p = db.prepare("SELECT id FROM productos WHERE codigo = ?").get(a.codigo);
      if (!p) throw new ReglaError(`No existe un producto con el código ${a.codigo}.`);
      // Los nombres de columna salen de una lista fija, nunca del usuario.
      const cambios = [];
      const valores = [];
      for (const [campo, columna] of Object.entries(CAMPOS)) {
        if (a[campo] !== undefined) { cambios.push(`${columna} = ?`); valores.push(a[campo]); }
      }
      if (a.activo !== undefined) { cambios.push("activo = ?"); valores.push(a.activo ? 1 : 0); }
      if (cambios.length === 0) throw new ReglaError("No se indicó ningún campo para actualizar.");
      db.prepare(`UPDATE productos SET ${cambios.join(", ")} WHERE id = ?`).run(...valores, p.id);
      return { mensaje: "Producto actualizado", producto: db.prepare(`SELECT ${COLUMNAS} FROM productos WHERE id = ?`).get(p.id) };
    })
  );

  // ---------- Resources (solo lectura) ----------
  const json = (uri, datos) => ({ contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(datos, null, 2) }] });

  server.registerResource(
    "catalogo",
    "inventario://catalogo",
    { title: "Catálogo de productos", description: "Lista completa de productos activos con precios y existencias", mimeType: "application/json" },
    async (uri) => json(uri, db.prepare(`SELECT ${COLUMNAS} FROM productos WHERE activo = 1 ORDER BY nombre`).all())
  );

  server.registerResource(
    "reporte",
    "inventario://reporte",
    { title: "Reporte general de inventario", description: "Resumen actual del inventario: valores, totales y productos bajo el mínimo", mimeType: "application/json" },
    async (uri) => json(uri, armarReporte())
  );

  for (const d of DOCUMENTOS) {
    server.registerResource(
      d.id,
      d.uri,
      { title: d.titulo, description: d.descripcion, mimeType: "text/markdown" },
      async (uri) => ({ contents: [{ uri: uri.href, mimeType: "text/markdown", text: leerDocumento(d) }] })
    );
  }

  // ---------- Prompts (plantillas que el usuario invoca, por ejemplo /reporte_semanal) ----------
  const prompt = (texto) => ({ messages: [{ role: "user", content: { type: "text", text: texto } }] });

  server.registerPrompt(
    "reporte_semanal",
    {
      title: "Reporte semanal de inventario",
      description: "Resumen de la semana: movimientos, productos bajo el mínimo y valor del inventario",
      argsSchema: {
        desde: z.iso.date().describe("Primer día de la semana, AAAA-MM-DD"),
        hasta: z.iso.date().describe("Último día de la semana, AAAA-MM-DD"),
      },
    },
    ({ desde, hasta }) =>
      prompt(
        `Prepara el reporte semanal de inventario de la tienda para el rango ${desde} a ${hasta}.\n` +
          `1. Usa la Tool movimientos con desde=${desde} y hasta=${hasta} y resume entradas, salidas y ajustes, con los totales que devuelve el servidor.\n` +
          `2. Usa productos_bajo_minimo y lista lo que hay que pedir.\n` +
          `3. Usa reporte_valorizado para dar el valor del inventario al costo y a precio de venta.\n` +
          `4. Apóyate en la política de reabastecimiento (Resource inventario://politica-reabastecimiento o la Tool buscar_en_documentos) para las prioridades.\n` +
          `Reglas: no calcules nada tú, usa las cifras de las Tools. Cita de dónde sale cada dato (nombre de la Tool o del documento). Termina con 3 recomendaciones breves.`
      )
  );

  server.registerPrompt(
    "plan_de_compra",
    {
      title: "Plan de compra",
      description: "Qué pedir esta semana, ordenado por prioridad y agrupado por proveedor",
    },
    () =>
      prompt(
        "Arma el plan de compra de esta semana para la tienda.\n" +
          "1. Usa productos_bajo_minimo para saber qué falta y cuánto (columna faltante).\n" +
          "2. Lee la política de reabastecimiento (Resource inventario://politica-reabastecimiento o la Tool buscar_en_documentos) para aplicar las prioridades y los proveedores por categoría.\n" +
          "3. Presenta una tabla ordenada por prioridad con: producto, código, existencia, mínimo, faltante y proveedor sugerido.\n" +
          "Reglas: no inventes productos ni cantidades, usa solo lo que devuelven las Tools. Cita la política como fuente. No registres ningún cambio en el inventario."
      )
  );

  return server;
}
