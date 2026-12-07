// Muestra el bloque que va en claude_desktop_config.json, con rutas absolutas de ESTE equipo.
//   npm run config-claude
import path from "node:path";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const servidor = fileURLToPath(new URL("./mcp-server/server.js", import.meta.url));
const baseDatos = path.resolve(path.dirname(servidor), "../../data/inventario.db");

const bloque = {
  mcpServers: {
    "tienda-inventario": {
      command: process.execPath, // ruta absoluta de node.exe: Claude Desktop no usa tu PATH
      args: [servidor],
      env: { INVENTARIO_DB: baseDatos },
    },
  },
};

console.log("Pega esto en claude_desktop_config.json (si ya tienes otros servidores, agrega solo la entrada \"tienda-inventario\" dentro de mcpServers):\n");
console.log(JSON.stringify(bloque, null, 2));
if (process.platform === "win32") {
  console.log("\nEl archivo está en: " + path.join(process.env.APPDATA ?? "%APPDATA%", "Claude", "claude_desktop_config.json"));
  console.log("(También: Claude Desktop → Configuración → Desarrollador → Editar configuración)");
}

// npm run config-claude -- --instalar : agrega la entrada al archivo de Claude Desktop sin tocar lo demás.
if (process.argv.includes("--instalar")) {
  const archivo = process.env.CLAUDE_CONFIG_PATH ?? path.join(process.env.APPDATA ?? "", "Claude", "claude_desktop_config.json");
  if (!existsSync(archivo)) {
    console.error(`\nNo encuentro ${archivo}. Ábrelo desde Claude Desktop → Configuración → Desarrollador → Editar configuración y vuelve a intentarlo.`);
    process.exit(1);
  }
  let config;
  try {
    config = JSON.parse(readFileSync(archivo, "utf-8"));
  } catch {
    console.error("\nEl archivo de configuración no es un JSON válido; no lo toqué.");
    process.exit(1);
  }
  copyFileSync(archivo, archivo + ".respaldo");
  config.mcpServers = { ...(config.mcpServers ?? {}), ...bloque.mcpServers };
  writeFileSync(archivo, JSON.stringify(config, null, 2));
  console.log(`\nListo. Agregué "tienda-inventario" a ${archivo}\n(copia del original: ${archivo}.respaldo).\nCierra Claude Desktop por completo (también en la bandeja del sistema) y ábrelo de nuevo.`);
}
