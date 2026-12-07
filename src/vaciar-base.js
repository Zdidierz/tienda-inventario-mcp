import Database from "better-sqlite3";
import { fileURLToPath } from "node:url";

const ruta = fileURLToPath(new URL("../data/inventario.db", import.meta.url));
const db = new Database(ruta, { fileMustExist: true });

if (!process.argv.includes("--confirmar")) {
  const p = db.prepare("select count(*) as n from productos").get().n;
  const m = db.prepare("select count(*) as n from movimientos").get().n;
  console.log(`La base tiene ${p} productos y ${m} movimientos.`);
  console.log("Para vaciarla por completo, ejecuta de nuevo con --confirmar.");
  process.exit(0);
}

db.exec("delete from movimientos; delete from productos;");
try {
  db.exec("delete from sqlite_sequence where name in ('productos','movimientos');");
} catch {
  // si la base no usa contadores automáticos, no hay nada que reiniciar
}
console.log("Base vaciada: 0 productos y 0 movimientos.");