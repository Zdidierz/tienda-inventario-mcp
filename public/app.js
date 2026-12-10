// ---------- Utilidades ----------
const $ = (s) => document.querySelector(s);
const cop = (n) => "$" + Number(n).toLocaleString("es-CO");
const num = (n) => Number(n).toLocaleString("es-CO");

// Crea un elemento y le pone texto con textContent (nunca innerHTML).
function el(tag, props = {}, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") e.className = v;
    else if (k === "text") e.textContent = v;
    else e.setAttribute(k, v);
  }
  hijos.forEach((h) => e.append(h));
  return e;
}

// Token de administrador: vive solo en esta pestaña (sessionStorage) y se envía en una cabecera.
let adminToken = "";
try { adminToken = sessionStorage.getItem("adminToken") || ""; } catch { /* sin almacenamiento */ }
let esAdmin = false;

async function api(ruta, metodo = "GET", cuerpo) {
  const r = await fetch(ruta, {
    method: metodo,
    headers: { "Content-Type": "application/json", ...(adminToken ? { "X-Admin-Token": adminToken } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const d = await r.json().catch(() => ({ ok: false, error: "Respuesta inválida del servidor." }));
  if (!d.ok) throw new Error(d.error || "Error desconocido.");
  return d;
}

// Construye una tabla. columnas: [{ titulo, valor: (fila) => texto | nodo, clase?: (fila) => texto }]
function tabla(columnas, filas, vacio = "Sin datos.") {
  if (!filas.length) return el("p", { class: "vacio", text: vacio });
  const thead = el("thead", {}, el("tr", {}, ...columnas.map((c) => el("th", { class: c.num ? "num" : "", text: c.titulo }))));
  const tbody = el("tbody");
  for (const f of filas) {
    tbody.append(
      el("tr", {}, ...columnas.map((c) => el("td", { class: [c.num ? "num" : "", c.clase ? c.clase(f) : ""].join(" ").trim(), text: "" }, c.valor(f))))
    );
  }
  return el("table", {}, thead, tbody);
}

const pildora = (clase, texto) => el("span", { class: "pildora " + clase, text: texto });
const etiquetaCat = (c) => el("span", { class: "etiqueta-cat", text: c ?? "Sin categoría" });
const codigoTxt = (c) => el("span", { class: "codigo", text: c });
// Barra de proporción (ancho como porcentaje, por CSSOM: la CSP no permite style en el HTML).
function barra(valor, maximo, clase = "") {
  const rel = el("div", { class: "barra-relleno " + clase });
  rel.style.width = Math.max(4, Math.min(100, maximo ? (valor / maximo) * 100 : 0)) + "%";
  return el("div", { class: "barra" }, el("div", { class: "barra-pista" }, rel), el("span", { text: num(valor) }));
}

function mostrar(contenedor, nodo) {
  contenedor.replaceChildren(nodo);
}

function mensaje(elemento, texto, ok) {
  elemento.textContent = texto;
  elemento.className = "mensaje " + (ok ? "ok" : "error");
}

// ---------- Pestañas ----------
const TITULOS = {
  dashboard: ["Resumen del inventario", "Cifras calculadas por el servidor MCP"],
  catalogo: ["Catálogo de productos", "Registra productos y consulta su existencia"],
  movimientos: ["Movimientos", "Entradas, salidas y ajustes; nada se borra"],
  chat: ["Asistente de inventario", "Responde con las herramientas del servidor MCP y cita la fuente"],
};
document.querySelectorAll("#tabs button").forEach((b) =>
  b.addEventListener("click", () => {
    document.querySelectorAll("#tabs button").forEach((x) => x.classList.remove("activa"));
    b.classList.add("activa");
    document.querySelectorAll(".panel").forEach((p) => (p.hidden = p.id !== b.dataset.tab));
    const [t, sub] = TITULOS[b.dataset.tab];
    $("#titulo-seccion").textContent = t;
    $("#subtitulo-seccion").textContent = sub;
  })
);

// ---------- Datos ----------
let productos = [];

async function cargarDashboard() {
  try {
    const [rep, bajo] = await Promise.all([api("/api/reporte"), api("/api/stock-bajo")]);
    const datos = [
      ["Productos", num(rep.productos)],
      ["Unidades en stock", num(rep.unidades)],
      ["Valor a costo", cop(rep.valor_costo)],
      ["Valor a precio de venta", cop(rep.valor_venta)],
      ["Utilidad potencial", cop(rep.utilidad_potencial)],
      ["Bajo el mínimo", num(rep.bajo_minimo)],
    ];
    $("#tarjetas").replaceChildren(
      ...datos.map(([etiqueta, valor]) =>
        el("div", { class: "tarjeta" + (etiqueta === "Bajo el mínimo" && rep.bajo_minimo > 0 ? " alerta" : "") },
          el("div", { class: "valor", text: valor }),
          el("div", { class: "etiqueta", text: etiqueta }))
      )
    );

    mostrar($("#alertas"), tabla([
      { titulo: "Código", valor: (p) => codigoTxt(p.codigo) },
      { titulo: "Producto", valor: (p) => p.nombre },
      { titulo: "Categoría", valor: (p) => etiquetaCat(p.categoria) },
      { titulo: "Stock frente al mínimo", valor: (p) => barra(p.stock_actual, p.stock_minimo) },
      { titulo: "Mínimo", valor: (p) => num(p.stock_minimo), num: true },
      { titulo: "Faltante", valor: (p) => num(p.faltante), num: true, clase: () => "bajo" },
    ], bajo.productos, "No hay productos bajo el mínimo."));

    // Tabla genérica: usa las claves que devuelva el reporte por categoría.
    const cats = rep.por_categoria ?? [];
    if (cats.length) {
      const maxCosto = Math.max(...cats.map((c) => c.valor_costo));
      mostrar($("#categorias"), tabla([
        { titulo: "Categoría", valor: (c) => etiquetaCat(c.categoria) },
        { titulo: "Productos", valor: (c) => num(c.productos), num: true },
        { titulo: "Unidades", valor: (c) => num(c.unidades), num: true },
        { titulo: "Valor a costo", valor: (c) => cop(c.valor_costo), num: true },
        { titulo: "Peso en el inventario", valor: (c) => barra(c.valor_costo, maxCosto, "cat") },
      ], cats));
    } else {
      mostrar($("#categorias"), el("p", { class: "vacio", text: "Sin datos." }));
    }
  } catch (e) {
    mostrar($("#alertas"), el("p", { class: "mensaje error", text: "No se pudo cargar el dashboard: " + e.message }));
  }
}

function pintarCatalogo() {
  const q = $("#buscar").value.trim().toLowerCase();
  const filtrados = productos.filter(
    (p) => p.nombre.toLowerCase().includes(q) || p.codigo.toLowerCase().includes(q)
  );
  mostrar($("#tabla-productos"), tabla([
    { titulo: "Código", valor: (p) => codigoTxt(p.codigo) },
    { titulo: "Nombre", valor: (p) => p.nombre },
    { titulo: "Categoría", valor: (p) => etiquetaCat(p.categoria) },
    { titulo: "P. compra", valor: (p) => cop(p.precio_compra), num: true },
    { titulo: "P. venta", valor: (p) => cop(p.precio_venta), num: true },
    { titulo: "Stock", valor: (p) => num(p.stock_actual), num: true, clase: (p) => (p.stock_actual < p.stock_minimo ? "bajo" : "") },
    { titulo: "Mínimo", valor: (p) => num(p.stock_minimo), num: true },
    { titulo: "Estado", valor: (p) =>
        !p.activo ? pildora("inactivo", "Inactivo")
        : p.stock_actual === 0 ? pildora("agotado", "Agotado")
        : p.stock_actual < p.stock_minimo ? pildora("bajo-min", "Bajo el mínimo")
        : pildora("normal", "Disponible") },
  ], filtrados, "No hay productos que coincidan."));
}

function llenarSelects() {
  const opciones = (conTodos) => [
    ...(conTodos ? [el("option", { value: "", text: "Todos" })] : []),
    ...productos.map((p) => el("option", { value: p.codigo, text: `${p.nombre} (${p.codigo})` })),
  ];
  $("#select-producto").replaceChildren(...opciones(false));
  $("#filtro-codigo").replaceChildren(...opciones(true));
}

async function cargarCatalogo() {
  try {
    const d = await api("/api/productos"); // lee el Resource inventario://catalogo
    productos = d.productos;
    pintarCatalogo();
    llenarSelects();
  } catch (e) {
    mostrar($("#tabla-productos"), el("p", { class: "mensaje error", text: "No se pudo cargar el catálogo: " + e.message }));
  }
}

async function cargarMovimientos() {
  const desde = $("#filtro-desde").value, hasta = $("#filtro-hasta").value;
  $("#msg-historial").textContent = "";
  if (desde && hasta && desde > hasta) {
    mensaje($("#msg-historial"), "La fecha 'Desde' no puede ser posterior a 'Hasta'.", false);
    return;
  }
  const params = new URLSearchParams({ limite: "50" });
  if ($("#filtro-codigo").value) params.set("codigo", $("#filtro-codigo").value);
  if ($("#filtro-tipo").value) params.set("tipo", $("#filtro-tipo").value);
  if (desde) params.set("desde", desde);
  if (hasta) params.set("hasta", hasta);
  try {
    const d = await api("/api/movimientos?" + params);
    // Los totales los calcula el servidor sobre TODO el rango, no solo sobre las filas mostradas.
    $("#totales-historial").textContent =
      `${num(d.total_movimientos)} movimientos en el filtro` +
      (d.cantidad < d.total_movimientos ? ` (se muestran los ${num(d.cantidad)} más recientes)` : "") +
      ` · Entradas: ${num(d.unidades_entradas)} u · Salidas: ${num(d.unidades_salidas)} u · Ajuste neto: ${d.ajuste_neto > 0 ? "+" : ""}${num(d.ajuste_neto)} u`;
    const columnas = [
      { titulo: "Fecha", valor: (m) => m.fecha },
      { titulo: "Producto", valor: (m) => m.nombre },
      { titulo: "Tipo", valor: (m) => pildora(m.tipo, m.tipo) },
      { titulo: "Cantidad", valor: (m) => num(m.cantidad), num: true },
      { titulo: "Efecto en el stock", valor: (m) => (m.delta > 0 ? "+" : "") + num(m.delta), num: true, clase: (m) => (m.delta > 0 ? "efecto-mas" : "efecto-menos") },
      { titulo: "Proveedor / motivo", valor: (m) => m.proveedor ?? m.motivo ?? "—" },
    ];
    // El responsable es un dato personal: el servidor solo lo envía a un administrador.
    if (esAdmin) columnas.push({ titulo: "Responsable", valor: (m) => m.responsable ?? "—" });
    mostrar($("#tabla-movimientos"), tabla(columnas, d.movimientos, "No hay movimientos en ese filtro."));
  } catch (e) {
    $("#totales-historial").textContent = "";
    mostrar($("#tabla-movimientos"), el("p", { class: "mensaje error", text: "No se pudo cargar el historial: " + e.message }));
  }
}

async function refrescarTodo() {
  await Promise.all([cargarDashboard(), cargarCatalogo(), cargarMovimientos()]);
}

// ---------- Administrador ----------
function pintarAdmin(error) {
  const estado = $("#estado-admin");
  estado.textContent = error ?? (esAdmin ? "Modo administrador" : "Modo público");
  estado.className = "estado-admin" + (error ? " error" : esAdmin ? " activo" : "");
  $("#admin-token").hidden = esAdmin;
  $("#btn-admin-entrar").hidden = esAdmin;
  $("#btn-admin-salir").hidden = !esAdmin;
}

async function verificarAdmin() {
  if (!adminToken) { esAdmin = false; pintarAdmin(); return; }
  try {
    await api("/api/admin/verificar");
    esAdmin = true;
    pintarAdmin();
  } catch (e) {
    esAdmin = false;
    adminToken = "";
    try { sessionStorage.removeItem("adminToken"); } catch { /* nada */ }
    pintarAdmin("Token incorrecto");
  }
}

$("#btn-admin-entrar").addEventListener("click", async () => {
  const t = $("#admin-token").value.trim();
  if (!t) return;
  adminToken = t;
  $("#admin-token").value = "";
  await verificarAdmin();
  if (esAdmin) try { sessionStorage.setItem("adminToken", t); } catch { /* nada */ }
  cargarMovimientos();
});
$("#admin-token").addEventListener("keydown", (ev) => { if (ev.key === "Enter") $("#btn-admin-entrar").click(); });
$("#btn-admin-salir").addEventListener("click", () => {
  adminToken = "";
  esAdmin = false;
  try { sessionStorage.removeItem("adminToken"); } catch { /* nada */ }
  pintarAdmin();
  cargarMovimientos();
});

// ---------- Formularios ----------
$("#buscar").addEventListener("input", pintarCatalogo);
$("#btn-filtrar").addEventListener("click", cargarMovimientos);
$("#btn-limpiar").addEventListener("click", () => {
  for (const id of ["#filtro-codigo", "#filtro-tipo", "#filtro-desde", "#filtro-hasta"]) $(id).value = "";
  cargarMovimientos();
});

// El formulario cambia según el tipo: entrada pide proveedor; ajuste pide la cantidad REAL contada y un motivo.
function configurarTipo() {
  const tipo = $("#mov-tipo").value;
  $("#campo-proveedor").hidden = tipo !== "entrada";
  $("#mov-proveedor").required = tipo === "entrada";
  $("#campo-motivo").hidden = tipo === "entrada";
  $("#mov-motivo").required = tipo === "ajuste";
  $("#mov-motivo").minLength = tipo === "ajuste" ? 3 : 0;
  $("#etiqueta-cantidad").textContent = tipo === "ajuste" ? "Cantidad real contada" : "Cantidad";
  $("#mov-cantidad").min = tipo === "ajuste" ? "0" : "1";
  $("#ayuda-movimiento").textContent = {
    entrada: "Entrada: suma al stock. El proveedor es obligatorio.",
    salida: "Salida: resta del stock. No se permite sacar más de lo que hay.",
    ajuste: "Ajuste: escribe cuántas unidades hay realmente en el estante; el sistema registra la diferencia. Nada se borra.",
  }[tipo];
}
$("#mov-tipo").addEventListener("change", configurarTipo);
configurarTipo();

$("#form-producto").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const f = new FormData(ev.target);
  const cuerpo = {
    codigo: f.get("codigo").trim(),
    nombre: f.get("nombre").trim(),
    precio_compra: Number(f.get("precio_compra")),
    precio_venta: Number(f.get("precio_venta")),
    stock_minimo: Number(f.get("stock_minimo")),
  };
  const categoria = f.get("categoria").trim();
  if (categoria) cuerpo.categoria = categoria;
  try {
    const d = await api("/api/productos", "POST", cuerpo);
    mensaje($("#msg-producto"), d.mensaje + ": " + d.producto.nombre, true);
    ev.target.reset();
    refrescarTodo();
  } catch (e) {
    mensaje($("#msg-producto"), e.message, false);
  }
});

$("#form-movimiento").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const f = new FormData(ev.target);
  const tipo = f.get("tipo");
  const codigo = f.get("codigo");
  const cantidad = Number(f.get("cantidad"));
  const responsable = f.get("responsable").trim();
  const motivo = f.get("motivo").trim();
  let ruta = "/api/movimientos";
  let cuerpo;
  if (tipo === "ajuste") {
    const p = productos.find((x) => x.codigo === codigo);
    if (!confirm(`¿Ajustar "${p?.nombre ?? codigo}" de ${p?.stock_actual ?? "?"} a ${cantidad} unidades?\nQuedará registrado como un movimiento de ajuste.`)) return;
    ruta = "/api/ajustes";
    cuerpo = { codigo, cantidad_real: cantidad, motivo };
  } else {
    cuerpo = { codigo, tipo, cantidad };
    if (tipo === "entrada") cuerpo.proveedor = f.get("proveedor").trim();
    else if (motivo) cuerpo.motivo = motivo;
  }
  if (responsable) cuerpo.responsable = responsable;
  try {
    const d = await api(ruta, "POST", cuerpo);
    mensaje($("#msg-movimiento"),
      `${d.mensaje}: ${d.producto}. Stock ${d.stock_anterior} → ${d.stock_nuevo}` +
      (d.bajo_minimo ? " (queda bajo el mínimo)" : ""), true);
    ev.target.reset();
    configurarTipo();
    refrescarTodo();
  } catch (e) {
    mensaje($("#msg-movimiento"), e.message, false);
  }
});

// ---------- Chat ----------
let interaccionId = null;

function panelHerramientas(lista) {
  if (!lista?.length) return null;
  const caja = el("div", { class: "herramientas" },
    el("div", { class: "titulo", text: `Herramientas MCP ejecutadas (${lista.length})` }));
  for (const h of lista) {
    caja.append(
      el("div", { class: "herramienta" },
        el("strong", { text: h.nombre + " " }),
        el("span", { class: "insignia " + (h.ok ? "ok" : "error"), text: h.ok ? "OK" : "ERROR" }),
        el("pre", { text: "Argumentos: " + JSON.stringify(h.argumentos) }),
        el("pre", { text: "Resultado: " + String(h.resultado).slice(0, 600) }))
    );
  }
  return caja;
}

// Un cambio que propone el asistente NO se ejecuta hasta que la persona pulsa Confirmar.
function tarjetaPendiente(p) {
  const caja = el("div", { class: "pendiente" },
    el("div", { class: "titulo", text: "El asistente propone un cambio (todavía NO se ejecutó)" }),
    el("div", { text: p.descripcion }));
  const confirmar = el("button", { type: "button", text: "Confirmar" });
  const cancelar = el("button", { type: "button", class: "cancelar", text: "Cancelar" });
  const acciones = el("div", { class: "acciones" }, confirmar, cancelar);
  const cerrar = (clase, texto) => {
    caja.className = "pendiente " + clase;
    caja.replaceChildren(el("div", { text: texto }));
  };
  confirmar.addEventListener("click", async () => {
    confirmar.disabled = cancelar.disabled = true;
    try {
      const d = await api("/api/chat/confirmar", "POST", { id: p.id });
      cerrar("resuelto", `✔ ${d.mensaje}: ${d.producto ?? d.codigo ?? ""}` + (d.stock_nuevo !== undefined ? `. Stock ${d.stock_anterior} → ${d.stock_nuevo}` : ""));
      refrescarTodo();
    } catch (e) {
      cerrar("fallido", "✘ No se ejecutó: " + e.message);
    }
  });
  cancelar.addEventListener("click", async () => {
    confirmar.disabled = cancelar.disabled = true;
    try { await api("/api/chat/cancelar", "POST", { id: p.id }); cerrar("fallido", "Cambio cancelado. No se modificó nada."); }
    catch (e) { cerrar("fallido", e.message); }
  });
  caja.append(acciones);
  return caja;
}

function agregarBurbuja(clase, texto, extra) {
  const b = el("div", { class: "burbuja " + clase, text: texto });
  if (extra) b.append(extra);
  $("#conversacion").append(b);
  $("#conversacion").scrollTop = $("#conversacion").scrollHeight;
  return b;
}

$("#form-chat").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const texto = $("#mensaje").value.trim();
  if (!texto) return;
  $("#mensaje").value = "";
  $("#btn-enviar").disabled = true;
  agregarBurbuja("usuario", texto);
  const espera = agregarBurbuja("ia", "Pensando...");
  try {
    const d = await api("/api/chat", "POST", { mensaje: texto, interaccionId });
    interaccionId = d.interaccionId;
    espera.remove();
    const extra = el("div");
    for (const nodo of [panelHerramientas(d.herramientas), ...(d.pendientes ?? []).map(tarjetaPendiente)]) if (nodo) extra.append(nodo);
    agregarBurbuja("ia", d.respuesta || "(sin respuesta)", extra);
    if (d.herramientas?.length) refrescarTodo(); // el modelo pudo cambiar datos
  } catch (e) {
    espera.remove();
    agregarBurbuja("fallo", e.message);
  } finally {
    $("#btn-enviar").disabled = false;
    $("#mensaje").focus();
  }
});

verificarAdmin().then(refrescarTodo); // si hay un token guardado en esta pestaña, se comprueba antes de cargar los datos
