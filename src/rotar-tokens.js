// Genera tokens nuevos para MCP_TOKEN y ADMIN_TOKEN y los guarda en .env (sin mostrarlos).
//   npm run rotar-tokens
// Úsalo antes de subir el proyecto a GitHub o de grabar la demo.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const archivo = process.env.ENV_PATH ?? ".env";
if (!existsSync(archivo)) {
  console.error("No encuentro .env en esta carpeta. Ejecuta el comando dentro de la carpeta del proyecto.");
  process.exit(1);
}
let texto = readFileSync(archivo, "utf-8");
const fin = texto.includes("\r\n") ? "\r\n" : "\n";
for (const clave of ["MCP_TOKEN", "ADMIN_TOKEN"]) {
  const nuevo = `${clave}=${randomBytes(16).toString("hex")}`;
  const patron = new RegExp(`^${clave}=.*$`, "m");
  texto = patron.test(texto) ? texto.replace(patron, nuevo) : texto.replace(/\s*$/, fin) + nuevo + fin;
}
writeFileSync(archivo, texto);
console.log("Listo: MCP_TOKEN y ADMIN_TOKEN tienen valores nuevos en .env (no se muestran).");
console.log("\nAhora haz esto:");
console.log("1. Reinicia npm start, iniciar-mcp-http.cmd y Claude Desktop si estaban abiertos.");
console.log("2. En n8n, abre la credencial 'MCP token' (menú Credentials) y cambia el Value por:  Bearer <MCP_TOKEN nuevo>");
console.log("   Cópialo sin mostrarlo con:");
console.log('   "Bearer " + ((Select-String -Path .env -Pattern "^MCP_TOKEN=").Line -replace "^MCP_TOKEN=","") | Set-Clipboard');
console.log("3. El ADMIN_TOKEN nuevo lo escribes en el campo 'Token de administrador' del portal.");
