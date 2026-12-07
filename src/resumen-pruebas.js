// Corre las 4 baterías de pruebas y muestra un resumen limpio (ideal para una sola captura).
//   npm run resumen-pruebas        (tarda unos 2 minutos; detén antes npm start / npm run demo)
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(new URL("../", import.meta.url));
const baterias = [
  { archivo: "tests/correr-pruebas.js", nombres: ["Sistema (API, reglas del caso, datos personales)", "Seguridad (confirmación y documento envenenado)"] },
  { archivo: "tests/pruebas-mcp.js", nombres: ["MCP (Resources, Prompts, plan de compra, solo lectura)"] },
  { archivo: "tests/pruebas-http.js", nombres: ["HTTP (transporte, token, portal por HTTP)"] },
];

const filas = [];
let hayFallos = false;
console.log("\nEjecutando las pruebas (cada una trabaja sobre una copia de la base; tarda unos 2 minutos)...\n");
for (const b of baterias) {
  process.stdout.write(`  ${b.archivo} ... `);
  const r = spawnSync(process.execPath, [b.archivo], { cwd: raiz, encoding: "utf-8", maxBuffer: 50 * 1024 * 1024, timeout: 280000 });
  const lineas = [...`${r.stdout}\n${r.stderr}`.matchAll(/Resultado: (\d+) pasaron, (\d+) fallaron/g)];
  if (lineas.length < b.nombres.length) { hayFallos = true; console.log("no terminó (revisa el archivo a mano)"); filas.push(...b.nombres.map((n) => ({ nombre: n, pasaron: 0, fallaron: -1 }))); continue; }
  console.log("listo");
  b.nombres.forEach((nombre, i) => {
    const pasaron = Number(lineas[i][1]), fallaron = Number(lineas[i][2]);
    if (fallaron > 0) hayFallos = true;
    filas.push({ nombre, pasaron, fallaron });
  });
}

console.log("\n=== RESUMEN DE PRUEBAS ===\n");
for (const f of filas) console.log(`  ${f.fallaron === 0 ? "✔" : "✘"} ${f.nombre.padEnd(62)} ${f.fallaron < 0 ? "sin resultado" : `${f.pasaron} pasaron, ${f.fallaron} fallaron`}`);
const total = filas.reduce((n, f) => n + f.pasaron, 0), malas = filas.reduce((n, f) => n + Math.max(f.fallaron, 0), 0);
console.log(`\n  TOTAL: ${total} pasaron, ${malas} fallaron\n`);
process.exit(hayFallos ? 1 : 0);
