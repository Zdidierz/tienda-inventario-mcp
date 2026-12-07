// Confirmación de cambios propuestos por el asistente de IA.
// El modelo NUNCA ejecuta un cambio por sí solo: lo propone, el servidor lo guarda como "pendiente"
// y solo se ejecuta cuando la persona lo confirma con el botón de la interfaz.
// Así, aunque un texto malicioso engañe al modelo (inyección de instrucciones), no se modifica nada sin una persona.
import { randomUUID } from "node:crypto";
import { ejecutarTool } from "./mcp-client.js";

// Tools que modifican datos. Todas las demás son de solo lectura.
export const MUTADORAS = new Set([
  "registrar_producto",
  "registrar_entrada",
  "registrar_salida",
  "ajustar_existencia",
  "actualizar_producto",
]);
const CON_RESPONSABLE = new Set(["registrar_entrada", "registrar_salida", "ajustar_existencia"]);
// El responsable de un cambio hecho por la IA lo fija el servidor; el modelo no puede atribuírselo a una persona.
export const RESPONSABLE_IA = "Asistente IA (confirmado por el usuario)";

const VIDA_MS = 10 * 60 * 1000; // una propuesta vence a los 10 minutos
const MAXIMO = 20; // tope de propuestas pendientes al mismo tiempo
const pendientes = new Map();

function purgar(ahora) {
  for (const [id, p] of pendientes) if (p.vence <= ahora) pendientes.delete(id);
}

const corto = (v) => String(v ?? "").slice(0, 80);

export function describir(nombre, a = {}) {
  switch (nombre) {
    case "registrar_entrada":
      return `ENTRADA de ${corto(a.cantidad)} unidades del producto ${corto(a.codigo)} (proveedor: ${corto(a.proveedor)})`;
    case "registrar_salida":
      return `SALIDA de ${corto(a.cantidad)} unidades del producto ${corto(a.codigo)}${a.motivo ? ` (motivo: ${corto(a.motivo)})` : ""}`;
    case "ajustar_existencia":
      return `AJUSTE del producto ${corto(a.codigo)} a ${corto(a.cantidad_real)} unidades (motivo: ${corto(a.motivo)})`;
    case "registrar_producto":
      return `CREAR el producto ${corto(a.codigo)} - ${corto(a.nombre)}`;
    case "actualizar_producto":
      return `MODIFICAR el producto ${corto(a.codigo)}: ${Object.keys(a).filter((k) => k !== "codigo").map(corto).join(", ") || "sin campos"}`;
    default:
      return `${nombre}`;
  }
}

export function proponerCambio(nombre, argumentos, ip, ahora = Date.now()) {
  purgar(ahora);
  if (pendientes.size >= MAXIMO) return null;
  const id = randomUUID();
  pendientes.set(id, { nombre, argumentos: { ...argumentos }, ip, vence: ahora + VIDA_MS });
  return { id, accion: nombre, descripcion: describir(nombre, argumentos) };
}

// Los argumentos salen de lo que se guardó al proponer, nunca de lo que envía el navegador al confirmar.
export async function confirmarCambio(id, ip, ahora = Date.now()) {
  purgar(ahora);
  const p = pendientes.get(id);
  if (!p || p.ip !== ip) return { estado: "noexiste" };
  pendientes.delete(id); // un solo uso
  const argumentos = { ...p.argumentos };
  if (CON_RESPONSABLE.has(p.nombre)) argumentos.responsable = RESPONSABLE_IA;
  const r = await ejecutarTool(p.nombre, argumentos);
  return { estado: "ejecutado", ...r };
}

export function cancelarCambio(id, ip, ahora = Date.now()) {
  purgar(ahora);
  const p = pendientes.get(id);
  if (!p || p.ip !== ip) return false;
  return pendientes.delete(id);
}
