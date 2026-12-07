import "dotenv/config";
import express from "express";
import { createHash, timingSafeEqual } from "node:crypto";
import { fileURLToPath } from "node:url";
import { conectarMCP, cerrarMCP, ejecutarTool, leerResource } from "./mcp-client.js";
import { preguntar } from "./asistente.js";
import { confirmarCambio, cancelarCambio } from "./confirmaciones.js";

const app = express();

// Cabeceras de seguridad: se envían en todas las respuestas.
app.disable("x-powered-by"); // no anunciar que se usa Express
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff", // el navegador no adivina tipos de archivo
    "X-Frame-Options": "DENY", // la página no se puede incrustar en otra
    "Content-Security-Policy": "default-src 'self'", // solo recursos de este mismo sitio
    "Referrer-Policy": "no-referrer",
  });
  next();
});
app.use(express.json({ limit: "10kb" }));
app.use(express.static(fileURLToPath(new URL("../../public/", import.meta.url))));

// ---------- Utilidades ----------

// Toma solo los campos permitidos del cuerpo de la petición.
const tomar = (obj, campos) =>
  Object.fromEntries(campos.filter((c) => obj?.[c] !== undefined).map((c) => [c, obj[c]]));

// La API conserva sus nombres (precio_compra, precio_venta, stock_minimo);
// las Tools del servidor usan los de la ficha del caso (costo, precio, minimo).
const A_TOOL = { precio_compra: "costo", precio_venta: "precio", stock_minimo: "minimo" };
const renombrar = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [A_TOOL[k] ?? k, v]));

// Ejecuta una Tool MCP y traduce el resultado a una respuesta HTTP.
async function usarTool(res, nombre, argumentos) {
  const r = await ejecutarTool(nombre, argumentos);
  if (!r.ok) {
    const interno = /error interno/i.test(r.texto);
    return res
      .status(interno ? 500 : 400)
      .json({ ok: false, error: r.texto.replace(/^ERROR:\s*/, "") });
  }
  return res.json({ ok: true, ...JSON.parse(r.texto) });
}

// Límite simple: máximo de peticiones por minuto y por dirección.
function crearLimitador(maximo, mensajeError) {
  const ventanas = new Map();
  return (req, res, next) => {
    const ahora = Date.now();
    const recientes = (ventanas.get(req.ip) ?? []).filter((t) => ahora - t < 60_000);
    if (recientes.length >= maximo) return res.status(429).json({ ok: false, error: mensajeError });
    recientes.push(ahora);
    ventanas.set(req.ip, recientes);
    next();
  };
}
const limitarChat = crearLimitador(10, "Demasiadas preguntas seguidas. Espera un momento.");
const limitarAcciones = crearLimitador(30, "Demasiadas acciones seguidas. Espera un momento.");
const limitarAdmin = crearLimitador(10, "Demasiados intentos. Espera un momento.");

// Administrador: quien envía el token correcto en la cabecera X-Admin-Token. Si ADMIN_TOKEN no está en .env, nadie lo es.
// Los datos personales (nombre del responsable de cada movimiento) solo se entregan a un administrador.
const hash = (t) => createHash("sha256").update(String(t)).digest();
function esAdmin(req) {
  const esperado = process.env.ADMIN_TOKEN;
  const recibido = req.get("x-admin-token");
  if (!esperado || !recibido) return false;
  return timingSafeEqual(hash(esperado), hash(recibido)); // mismo largo siempre y tiempo constante
}

// ---------- Endpoints ----------

app.get("/api/salud", (req, res) =>
  res.json({ ok: true, servicio: "tienda-inventario", hora: new Date().toISOString() })
);

// Sin ?busqueda= lee el Resource del catálogo; con ?busqueda= usa la Tool consultar_existencias.
app.get("/api/productos", async (req, res) => {
  const busqueda = String(req.query.busqueda ?? "").trim();
  if (busqueda) return usarTool(res, "consultar_existencias", { texto: busqueda });
  const productos = JSON.parse(await leerResource("inventario://catalogo"));
  res.json({ ok: true, encontrados: productos.length, productos });
});

app.post("/api/productos", (req, res) =>
  usarTool(
    res,
    "registrar_producto",
    renombrar(tomar(req.body, ["codigo", "nombre", "categoria", "precio_compra", "precio_venta", "stock_minimo"]))
  )
);

app.patch("/api/productos/:codigo", (req, res) =>
  usarTool(res, "actualizar_producto", {
    ...renombrar(tomar(req.body, ["nombre", "categoria", "precio_compra", "precio_venta", "stock_minimo", "activo"])),
    codigo: req.params.codigo, // siempre el de la dirección, nunca el del cuerpo
  })
);

// Entrada o salida. Para una entrada, "proveedor" (o, por compatibilidad, "motivo") es el proveedor.
app.post("/api/movimientos", (req, res) => {
  const b = req.body ?? {};
  const comunes = tomar(b, ["codigo", "cantidad", "responsable"]);
  if (b.tipo === "entrada") {
    const proveedor = b.proveedor ?? b.motivo;
    return usarTool(res, "registrar_entrada", proveedor === undefined ? comunes : { ...comunes, proveedor });
  }
  if (b.tipo === "salida") return usarTool(res, "registrar_salida", { ...comunes, ...tomar(b, ["motivo"]) });
  return res.status(400).json({ ok: false, error: 'El tipo de movimiento debe ser "entrada" o "salida".' });
});

// Corrección por conteo físico (movimiento de ajuste; nunca se borran movimientos).
app.post("/api/ajustes", (req, res) =>
  usarTool(res, "ajustar_existencia", tomar(req.body, ["codigo", "cantidad_real", "motivo", "responsable"]))
);

app.get("/api/movimientos", (req, res) => {
  const args = {};
  for (const c of ["codigo", "tipo", "desde", "hasta"]) if (req.query[c]) args[c] = String(req.query[c]);
  if (req.query.limite) args.limite = Number(req.query.limite);
  if (esAdmin(req)) args.incluir_responsable = true; // el navegador no puede pedirlo por su cuenta
  return usarTool(res, "movimientos", args);
});

app.get("/api/admin/verificar", limitarAdmin, (req, res) =>
  esAdmin(req) ? res.json({ ok: true }) : res.status(401).json({ ok: false, error: "Token de administrador incorrecto o no configurado." })
);

app.get("/api/stock-bajo", (req, res) => usarTool(res, "productos_bajo_minimo", {}));

app.get("/api/reporte", (req, res) => {
  const args = req.query.categoria ? { categoria: String(req.query.categoria) } : {};
  return usarTool(res, "reporte_valorizado", args);
});

app.post("/api/chat", limitarChat, async (req, res) => {
  const mensaje = String(req.body?.mensaje ?? "").trim();
  if (mensaje.length < 1 || mensaje.length > 500) {
    return res.status(400).json({ ok: false, error: "El mensaje debe tener entre 1 y 500 caracteres." });
  }
  const idRecibido = req.body?.interaccionId;
  if (idRecibido !== undefined && idRecibido !== null && (typeof idRecibido !== "string" || idRecibido.length > 512)) {
    return res.status(400).json({ ok: false, error: "El identificador de la conversación no es válido." });
  }
  const previa = typeof idRecibido === "string" ? idRecibido : null;

  try {
    const r = await preguntar(mensaje, previa, req.ip);
    res.json({ ok: true, ...r });
  } catch (e) {
    console.error("Error en /api/chat:", e.message);
    const cuota = e?.status === 429 || /429|RESOURCE_EXHAUSTED|quota/i.test(e.message ?? "");
    res.status(cuota ? 503 : 502).json({
      ok: false,
      error: cuota
        ? "La IA llegó a su límite de uso gratuito. El resto del sistema sigue funcionando; intenta de nuevo más tarde."
        : "No se pudo obtener respuesta de la IA.",
    });
  }
});

// Confirmar o cancelar un cambio que propuso el asistente. Solo se envía el identificador:
// lo que se ejecuta es lo que el servidor guardó, nunca lo que diga el navegador.
const idValido = (id) => typeof id === "string" && id.length > 0 && id.length <= 64;

app.post("/api/chat/confirmar", limitarAcciones, async (req, res) => {
  const id = req.body?.id;
  if (!idValido(id)) return res.status(400).json({ ok: false, error: "Falta el identificador de la acción." });
  const r = await confirmarCambio(id, req.ip);
  if (r.estado === "noexiste") {
    return res.status(404).json({ ok: false, error: "Esa acción no existe, ya se usó o venció. Pídesela de nuevo al asistente." });
  }
  if (!r.ok) return res.status(400).json({ ok: false, error: r.texto.replace(/^ERROR:\s*/, "") });
  return res.json({ ok: true, ...JSON.parse(r.texto) });
});

app.post("/api/chat/cancelar", limitarAcciones, (req, res) => {
  const id = req.body?.id;
  if (!idValido(id)) return res.status(400).json({ ok: false, error: "Falta el identificador de la acción." });
  return cancelarCambio(id, req.ip)
    ? res.json({ ok: true, mensaje: "Cambio cancelado" })
    : res.status(404).json({ ok: false, error: "Esa acción no existe, ya se usó o venció." });
});

// ---------- Errores ----------

app.use("/api", (req, res) => res.status(404).json({ ok: false, error: "Ruta no encontrada." }));

app.use((err, req, res, next) => {
  if (err.type === "entity.too.large") {
    return res.status(413).json({ ok: false, error: "La petición es demasiado grande (máximo 10 KB)." });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ ok: false, error: "El cuerpo de la petición no es un JSON válido." });
  }
  console.error("Error no controlado:", err);
  res.status(500).json({ ok: false, error: "Error interno del servidor." });
});

// ---------- Arranque ----------

const PORT = Number(process.env.PORT) || 3000;
await conectarMCP();
const servidor = app.listen(PORT, "127.0.0.1", () => {
  console.log(`Servidor listo en http://localhost:${PORT}`);
});

process.on("SIGINT", async () => {
  await cerrarMCP();
  servidor.close();
  process.exit(0);
});