# Automatizaciones con n8n

Los dos flujos usan el servidor MCP por HTTP (`http://127.0.0.1:3100/mcp`). No consultan la base de datos directamente: toda cifra la calcula el servidor y n8n solo la presenta. Ambos flujos **solo leen**.

| Archivo | Cuándo se dispara | Qué hace |
|---|---|---|
| `alerta-diaria.json` | Todos los días a las 8:00 (hora de Bogotá) | Llama a `productos_bajo_minimo`. Si hay productos bajo el mínimo, envía un correo con la lista; si no hay, no envía nada. |
| `reporte-semanal.json` | Cada lunes a las 8:00 (hora de Bogotá) | Llama a `movimientos` (últimos 7 días) y a `reporte_valorizado`, y envía un resumen por correo. |

Cada flujo tiene además un disparador manual ("Ejecutar manualmente") para probarlo sin esperar la hora.

## Puesta en marcha

1. Define `MCP_TOKEN` en el archivo `.env` del proyecto (un texto largo y secreto) y arranca el servidor con `npm run mcp-http`. Debe decir `(con token)`.
2. Arranca n8n. Requiere Node entre 20.19 y 24.x (por ejemplo, un Node 22 portátil: `npx n8n`).
3. En n8n importa los dos archivos `.json` (menú del flujo, Import from file).
4. Crea dos credenciales y selecciónalas en los nodos:
   - **MCP token** (tipo Header Auth): nombre `Authorization`, valor `Bearer <tu MCP_TOKEN>`.
   - **Correo SMTP**: por ejemplo Gmail con una contraseña de aplicación (`smtp.gmail.com`, puerto 465, SSL/TLS activado).
5. Escribe tu correo en los campos "De" y "Para" del nodo de correo.
6. Publica (activa) cada flujo. Los flujos programados solo se disparan mientras n8n y el servidor MCP HTTP están en ejecución.

Las credenciales viven dentro de n8n y no se guardan en estos archivos.
