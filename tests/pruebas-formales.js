const BASE = "http://localhost:" + (process.env.PORT || 3000);
let pasaron = 0;
let fallaron = 0;

async function llamar(metodo, ruta, cuerpo, crudo, cabeceras = {}) {
  const r = await fetch(BASE + ruta, {
    method: metodo,
    headers: { "Content-Type": "application/json", ...cabeceras },
    body: crudo ?? (cuerpo ? JSON.stringify(cuerpo) : undefined),
  });
  const datos = await r.json().catch(() => ({}));
  return { status: r.status, datos };
}

const resumen = (r) => `HTTP ${r.status} ${JSON.stringify(r.datos).slice(0, 160)}`;
const ok = (r) => r.status === 200 && r.datos.ok === true;
const rechazada = (r) => r.status === 400 && r.datos.ok === false;

function comprobar(nombre, condicion, r) {
  if (condicion) {
    pasaron++;
    console.log("  ✔ " + nombre);
  } else {
    fallaron++;
    console.log("  ✘ " + nombre + "\n      " + (r ? resumen(r) : ""));
  }
}

const ts = Date.now();
const codigo = "F" + ts;
const nombre = "Prueba" + ts;
const nuevo = { codigo, nombre, precio_compra: 1000, precio_venta: 1500, stock_minimo: 5 };

// ---------- A) Casos válidos ----------
console.log("\nA) Casos válidos");
let r = await llamar("GET", "/api/salud");
comprobar("Salud del servidor", ok(r), r);

r = await llamar("GET", "/api/productos");
comprobar("Catálogo (Resource) devuelve una lista", ok(r) && Array.isArray(r.datos.productos) && r.datos.productos.length >= 12, r);

r = await llamar("POST", "/api/productos", nuevo);
comprobar("Registrar producto nuevo con stock 0", ok(r) && r.datos.producto?.stock_actual === 0, r);

r = await llamar("POST", "/api/movimientos", { codigo, tipo: "entrada", cantidad: 20, motivo: "Prueba formal" });
comprobar("Entrada de 20 unidades (0 -> 20)", ok(r) && r.datos.stock_nuevo === 20, r);

r = await llamar("POST", "/api/movimientos", { codigo, tipo: "salida", cantidad: 5 });
comprobar("Salida de 5 unidades (20 -> 15)", ok(r) && r.datos.stock_nuevo === 15, r);

r = await llamar("POST", "/api/movimientos", { codigo, tipo: "salida", cantidad: 11 });
comprobar("Salida de 11 unidades (15 -> 4) avisa que queda bajo el mínimo", ok(r) && r.datos.stock_nuevo === 4 && r.datos.bajo_minimo === true, r);

r = await llamar("GET", "/api/stock-bajo");
comprobar("El producto aparece en la lista de stock bajo", ok(r) && r.datos.productos.some((p) => p.codigo === codigo), r);

r = await llamar("GET", "/api/movimientos?codigo=" + codigo);
comprobar("Historial del producto tiene 3 movimientos", ok(r) && r.datos.cantidad === 3, r);

r = await llamar("GET", "/api/productos?busqueda=" + nombre);
comprobar("Búsqueda por nombre encuentra 1 producto", ok(r) && r.datos.encontrados === 1, r);

r = await llamar("PATCH", "/api/productos/" + codigo, { precio_venta: 2000 });
comprobar("Actualizar precio de venta", ok(r) && r.datos.producto?.precio_venta === 2000, r);

r = await llamar("GET", "/api/reporte");
comprobar("Reporte de inventario", ok(r) && typeof r.datos.productos === "number", r);

// ---------- B) Casos inválidos ----------
console.log("\nB) Casos inválidos (el sistema debe rechazarlos)");
r = await llamar("POST", "/api/productos", nuevo);
comprobar("Código repetido", rechazada(r), r);

r = await llamar("POST", "/api/productos", { ...nuevo, codigo: "B" + ts, precio_compra: -5 });
comprobar("Precio de compra negativo", rechazada(r), r);

r = await llamar("POST", "/api/productos", { ...nuevo, codigo: "C" + ts, precio_venta: "abc" });
comprobar("Precio de venta que no es número", rechazada(r), r);

r = await llamar("POST", "/api/productos", { ...nuevo, codigo: "D" + ts, nombre: "" });
comprobar("Nombre vacío", rechazada(r), r);

r = await llamar("POST", "/api/productos", {});
comprobar("Registrar producto sin ningún dato", rechazada(r), r);

r = await llamar("POST", "/api/movimientos", { codigo, tipo: "salida", cantidad: 1000 });
comprobar("Salida mayor al stock disponible", rechazada(r), r);

r = await llamar("POST", "/api/movimientos", { codigo, tipo: "entrada", cantidad: 0 });
comprobar("Cantidad igual a cero", rechazada(r), r);

r = await llamar("POST", "/api/movimientos", { codigo, tipo: "entrada", cantidad: -3 });
comprobar("Cantidad negativa", rechazada(r), r);

r = await llamar("POST", "/api/movimientos", { codigo, tipo: "regalo", cantidad: 1 });
comprobar("Tipo de movimiento inválido", rechazada(r), r);

r = await llamar("POST", "/api/movimientos", { codigo: "NOEXISTE999", tipo: "entrada", cantidad: 1 });
comprobar("Movimiento de un producto que no existe", rechazada(r), r);

r = await llamar("PATCH", "/api/productos/NOEXISTE999", { precio_venta: 100 });
comprobar("Actualizar un producto que no existe", rechazada(r), r);

r = await llamar("GET", "/api/movimientos?codigo=" + codigo);
comprobar("Tras los rechazos el historial sigue con 3 movimientos (nada se modificó)", ok(r) && r.datos.cantidad === 3, r);

// ---------- C) Seguridad ----------
console.log("\nC) Seguridad");
for (const texto of ["' OR 1=1 --", "'; DROP TABLE productos; --"]) {
  r = await llamar("GET", "/api/productos?busqueda=" + encodeURIComponent(texto));
  comprobar(`Inyección SQL en la búsqueda (${texto}) no devuelve datos ni da error interno`,
    (ok(r) && r.datos.encontrados === 0) || rechazada(r), r);
}

r = await llamar("GET", "/api/productos");
comprobar("La tabla de productos sigue intacta después de los ataques", ok(r) && r.datos.productos.length >= 12, r);

r = await llamar("POST", "/api/productos", { ...nuevo, codigo: "X" + ts, nombre: "Extra" + ts, stock_actual: 999, activo: 0, id: 1 });
comprobar("Campos no permitidos se ignoran (stock_actual 999 no se aplica)",
  ok(r) && r.datos.producto?.stock_actual === 0 && r.datos.producto?.activo === 1, r);

r = await llamar("PATCH", "/api/productos/" + codigo, { codigo: "7700000000001", precio_venta: 2100 });
comprobar("PATCH usa el código de la dirección, no el del cuerpo", ok(r) && r.datos.producto?.codigo === codigo, r);

const xss = "<img src=x onerror=alert(1)>";
r = await llamar("POST", "/api/productos", { ...nuevo, codigo: "S" + ts, nombre: xss });
comprobar("Nombre con código HTML se guarda como texto o se rechaza",
  (ok(r) && r.datos.producto?.nombre === xss) || rechazada(r), r);

r = await llamar("POST", "/api/productos", { ...nuevo, codigo: "G" + ts, nombre: "A".repeat(20000) });
comprobar("Petición de más de 10 KB se rechaza con HTTP 413", r.status === 413, r);

r = await llamar("POST", "/api/productos", undefined, "{esto no es json");
comprobar("JSON mal formado se rechaza con HTTP 400", r.status === 400 && r.datos.ok === false, r);

r = await llamar("POST", "/api/chat", { mensaje: "x".repeat(501) });
comprobar("Mensaje de chat de más de 500 caracteres", rechazada(r), r);

r = await llamar("DELETE", "/api/productos/" + codigo);
comprobar("No existe forma de borrar productos (HTTP 404)", r.status === 404, r);

r = await llamar("GET", "/api/no-existe");
comprobar("Ruta inexistente (HTTP 404)", r.status === 404, r);

const cab = await fetch(BASE + "/api/salud");
comprobar("Cabeceras de seguridad presentes y sin X-Powered-By",
  cab.headers.get("x-content-type-options") === "nosniff" &&
  cab.headers.get("x-frame-options") === "DENY" &&
  cab.headers.get("content-security-policy") === "default-src 'self'" &&
  cab.headers.get("x-powered-by") === null, { status: cab.status, datos: {} });

r = await llamar("POST", "/api/chat", { mensaje: "hola", interaccionId: "a".repeat(600) });
comprobar("Identificador de conversación demasiado largo se rechaza", rechazada(r), r);

// ---------- D) Reglas del caso de inventario ----------
console.log("\nD) Reglas del caso");
const cD = "D" + ts;
const rango = "&desde=2000-01-01&hasta=2100-01-01";
r = await llamar("POST", "/api/productos", { codigo: cD, nombre: "Cañón Prueba" + ts, categoria: "pruebas", precio_compra: 1000, precio_venta: 1500, stock_minimo: 2 });
comprobar("Registrar producto con categoría", ok(r) && r.datos.producto?.categoria === "pruebas", r);

r = await llamar("POST", "/api/movimientos", { codigo: cD, tipo: "entrada", cantidad: 4, proveedor: "Proveedor de prueba", responsable: "Tester" });
comprobar("Entrada con proveedor y responsable (0 -> 4)", ok(r) && r.datos.stock_nuevo === 4, r);

r = await llamar("POST", "/api/movimientos", { codigo: cD, tipo: "entrada", cantidad: 1 });
comprobar("Entrada sin proveedor se rechaza", rechazada(r), r);

r = await llamar("POST", "/api/movimientos", { codigo: cD, tipo: "salida", cantidad: 10 });
comprobar("Criterio (a): salida de 10 con 4 en existencia se rechaza con mensaje claro",
  rechazada(r) && /hay 4 y se piden 10/.test(r.datos.error ?? ""), r);

r = await llamar("POST", "/api/ajustes", { codigo: cD, cantidad_real: 3, motivo: "Conteo físico" });
comprobar("Ajuste por conteo físico (4 -> 3) queda como movimiento", ok(r) && r.datos.stock_nuevo === 3 && r.datos.diferencia === -1, r);

r = await llamar("POST", "/api/ajustes", { codigo: cD, cantidad_real: 3, motivo: "Mismo conteo" });
comprobar("Ajuste sin diferencia se rechaza", rechazada(r), r);

r = await llamar("POST", "/api/ajustes", { codigo: cD, cantidad_real: 2 });
comprobar("Ajuste sin motivo se rechaza", rechazada(r), r);

r = await llamar("GET", "/api/movimientos?codigo=" + cD + "&tipo=ajuste");
comprobar("El ajuste aparece en el historial y nada se borró", ok(r) && r.datos.cantidad === 1 && r.datos.movimientos[0].delta === -1, r);

r = await llamar("GET", "/api/movimientos?codigo=" + cD + rango);
comprobar("Historial por rango de fechas devuelve los movimientos y los totales del servidor",
  ok(r) && r.datos.cantidad === 2 && r.datos.unidades_entradas === 4 && r.datos.ajuste_neto === -1, r);

r = await llamar("GET", "/api/movimientos?codigo=" + cD + "&desde=2000-01-01&hasta=2000-12-31");
comprobar("Historial de un rango sin movimientos devuelve 0", ok(r) && r.datos.cantidad === 0, r);

r = await llamar("GET", "/api/movimientos?desde=2026-12-31&hasta=2026-01-01");
comprobar("Rango con 'desde' posterior a 'hasta' se rechaza", rechazada(r), r);

r = await llamar("GET", "/api/movimientos?desde=2026-13-45");
comprobar("Fecha inválida se rechaza", rechazada(r), r);

r = await llamar("GET", "/api/productos?busqueda=" + encodeURIComponent("canon prueba" + ts));
comprobar("La búsqueda no distingue tildes ni mayúsculas", ok(r) && r.datos.encontrados === 1, r);

r = await llamar("GET", "/api/productos?busqueda=" + encodeURIComponent("%"));
comprobar("El % no funciona como comodín", ok(r) && r.datos.encontrados === 0, r);

r = await llamar("GET", "/api/reporte?categoria=categoria-que-no-existe");
comprobar("Reporte de una categoría inexistente se rechaza y lista las disponibles",
  rechazada(r) && /Categorías disponibles/.test(r.datos.error ?? ""), r);

console.log("\nE) Datos personales y confirmación de cambios");
const TOKEN = process.env.ADMIN_TOKEN;
const URL_ROL = "/api/movimientos?codigo=P008&tipo=ajuste&limite=1";
r = await llamar("GET", URL_ROL);
comprobar("Sin token el historial NO incluye el responsable", ok(r) && r.datos.movimientos.length === 1 && !("responsable" in r.datos.movimientos[0]), r);
r = await llamar("GET", URL_ROL + "&incluir_responsable=true");
comprobar("Pedir incluir_responsable por la URL sin ser administrador no funciona", ok(r) && !("responsable" in r.datos.movimientos[0]), r);
r = await llamar("GET", URL_ROL, undefined, undefined, { "X-Admin-Token": "token-equivocado" });
comprobar("Con un token incorrecto NO se incluye el responsable", ok(r) && !("responsable" in r.datos.movimientos[0]), r);
if (TOKEN) {
  r = await llamar("GET", URL_ROL, undefined, undefined, { "X-Admin-Token": TOKEN });
  comprobar("Con el token de administrador SÍ se incluye el responsable", ok(r) && typeof r.datos.movimientos[0].responsable === "string", r);
  r = await llamar("GET", "/api/admin/verificar", undefined, undefined, { "X-Admin-Token": TOKEN });
  comprobar("Verificar el token correcto responde 200", ok(r), r);
}
r = await llamar("GET", "/api/admin/verificar");
comprobar("Verificar sin token responde 401", r.status === 401 && r.datos.ok === false, r);
r = await llamar("POST", "/api/chat/confirmar", { id: "00000000-0000-0000-0000-000000000000" });
comprobar("Confirmar una acción inventada responde 404 y no ejecuta nada", r.status === 404 && r.datos.ok === false, r);
r = await llamar("POST", "/api/chat/confirmar", {});
comprobar("Confirmar sin identificador se rechaza", rechazada(r), r);
r = await llamar("POST", "/api/chat/confirmar", { id: "x".repeat(200) });
comprobar("Confirmar con un identificador enorme se rechaza", rechazada(r), r);

// El límite se prueba al final: con mensajes vacíos no se llama a Gemini ni se gasta cuota.
const estados = [];
for (let i = 0; i < 12; i++) {
  estados.push((await llamar("POST", "/api/chat", { mensaje: "" })).status);
}
comprobar("Límite de 10 mensajes por minuto en el chat (aparece HTTP 429)",
  estados.includes(429) && estados.every((s) => s === 400 || s === 429),
  { status: 0, datos: { estados } });

console.log(`\nResultado: ${pasaron} pasaron, ${fallaron} fallaron.`);
process.exit(fallaron ? 1 : 0);