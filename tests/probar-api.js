const BASE = "http://localhost:" + (process.env.PORT || 3000);

async function llamar(titulo, metodo, ruta, cuerpo) {
  const r = await fetch(BASE + ruta, {
    method: metodo,
    headers: { "Content-Type": "application/json" },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const datos = await r.json();
  console.log(`\n▶ ${titulo}\n  ${metodo} ${ruta}  ->  HTTP ${r.status}`);
  console.log("  " + JSON.stringify(datos).slice(0, 230));
}

const codigoNuevo = "TEST" + Date.now();
const nuevo = { codigo: codigoNuevo, nombre: "Producto de prueba", precio_compra: 1000, precio_venta: 1500, stock_minimo: 5 };

await llamar("1) Salud del servidor", "GET", "/api/salud");
await llamar("2) Catálogo (Resource)", "GET", "/api/productos");
await llamar("3) Buscar 'arroz' (Tool)", "GET", "/api/productos?busqueda=arroz");
await llamar("4) Stock bajo", "GET", "/api/stock-bajo");
await llamar("5) Reporte general", "GET", "/api/reporte");
await llamar("6) Registrar producto nuevo", "POST", "/api/productos", nuevo);
await llamar("7) Registrar el mismo código (debe fallar)", "POST", "/api/productos", nuevo);
await llamar("8) Precio negativo (debe fallar)", "POST", "/api/productos", { ...nuevo, codigo: "ABC123", precio_compra: -5 });
await llamar("9) Entrada de +10 papel higiénico", "POST", "/api/movimientos", { codigo: "7700000000012", tipo: "entrada", cantidad: 10, motivo: "Pedido proveedor" });
await llamar("10) Salida excesiva de arroz (debe fallar)", "POST", "/api/movimientos", { codigo: "7700000000001", tipo: "salida", cantidad: 1000 });
await llamar("11) Cambiar precio de venta del arroz", "PATCH", "/api/productos/7700000000001", { precio_venta: 2400 });
await llamar("12) Historial del papel higiénico", "GET", "/api/movimientos?codigo=7700000000012");
await llamar("13) Ruta inexistente (debe dar 404)", "GET", "/api/no-existe");
await llamar("14) Mensaje de chat vacío (debe fallar)", "POST", "/api/chat", { mensaje: "" });

if (process.argv.includes("--chat")) {
  await llamar("15) Chat con la IA", "POST", "/api/chat", { mensaje: "¿Qué productos debo pedir?" });
}