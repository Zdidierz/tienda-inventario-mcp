import Database from "better-sqlite3";
import { fileURLToPath } from "node:url";
import { mkdirSync } from "node:fs";
import path from "node:path";

const carpetaData = fileURLToPath(new URL("../../data/", import.meta.url));

// Por defecto se usa data/inventario.db. Si existe la variable INVENTARIO_DB,
// se usa esa base (así las pruebas trabajan con una copia y no tocan los datos reales).
const rutaDb = process.env.INVENTARIO_DB
  ? path.resolve(process.env.INVENTARIO_DB)
  : path.join(carpetaData, "inventario.db");

export const RUTA_DB = rutaDb;

mkdirSync(path.dirname(rutaDb), { recursive: true });

export const db = new Database(rutaDb);
db.pragma("busy_timeout = 5000"); // si otro proceso está escribiendo, espera hasta 5 s
db.pragma("journal_mode = WAL"); // varios procesos (stdio, HTTP, portal) pueden leer mientras otro escribe
db.pragma("foreign_keys = ON");

const VERSION = 2;

const SQL_PRODUCTOS = `
  CREATE TABLE IF NOT EXISTS productos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo TEXT NOT NULL UNIQUE,
    nombre TEXT NOT NULL,
    categoria TEXT,
    precio_compra INTEGER NOT NULL DEFAULT 0 CHECK (precio_compra >= 0),
    precio_venta INTEGER NOT NULL DEFAULT 0 CHECK (precio_venta >= 0),
    stock_actual INTEGER NOT NULL DEFAULT 0 CHECK (stock_actual >= 0),
    stock_minimo INTEGER NOT NULL DEFAULT 0 CHECK (stock_minimo >= 0),
    activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
    creado_en TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    origen TEXT NOT NULL DEFAULT 'real' CHECK (origen IN ('real', 'ficticio'))
  )`;

// delta = efecto del movimiento sobre el stock (+ suma, - resta).
// La suma de los delta de un producto siempre debe ser igual a su stock_actual.
const sqlMovimientos = (prefijo) => `
  CREATE TABLE ${prefijo} movimientos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    producto_id INTEGER NOT NULL REFERENCES productos(id),
    tipo TEXT NOT NULL CHECK (tipo IN ('entrada', 'salida', 'ajuste')),
    cantidad INTEGER NOT NULL CHECK (cantidad > 0),
    delta INTEGER NOT NULL,
    motivo TEXT,
    proveedor TEXT,
    responsable TEXT,
    fecha TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    CHECK (
      (tipo = 'entrada' AND delta = cantidad) OR
      (tipo = 'salida' AND delta = -cantidad) OR
      (tipo = 'ajuste' AND (delta = cantidad OR delta = -cantidad))
    )
  )`;

// Convierte una base de la Parte 1 (versión 1) a la versión 2 sin perder datos.
function migrarDesdeV1() {
  db.transaction(() => {
    const cols = db.prepare("PRAGMA table_info(productos)").all().map((c) => c.name);
    if (!cols.includes("origen")) {
      db.exec("ALTER TABLE productos ADD COLUMN origen TEXT NOT NULL DEFAULT 'real' CHECK (origen IN ('real', 'ficticio'))");
    }
    db.exec("ALTER TABLE movimientos RENAME TO movimientos_v1");
    db.exec(sqlMovimientos(""));
    db.exec(`INSERT INTO movimientos (id, producto_id, tipo, cantidad, delta, motivo, fecha)
             SELECT id, producto_id, tipo, cantidad,
                    CASE tipo WHEN 'entrada' THEN cantidad ELSE -cantidad END, motivo, fecha
             FROM movimientos_v1`);
    db.exec("DROP TABLE movimientos_v1");
  })();
}

export function crearTablas() {
  const hayProductos = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'productos'").get();
  const version = db.pragma("user_version", { simple: true });
  if (hayProductos && version < VERSION) migrarDesdeV1();

  db.exec(SQL_PRODUCTOS);
  db.exec(sqlMovimientos("IF NOT EXISTS"));
  db.exec("CREATE INDEX IF NOT EXISTS idx_mov_producto_fecha ON movimientos (producto_id, fecha)");
  db.pragma(`user_version = ${VERSION}`);
}

crearTablas();
