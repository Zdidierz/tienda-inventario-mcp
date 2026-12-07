# Arquitectura

![Diagrama de arquitectura](diagrama-arquitectura.png)

## Idea central

Las reglas de negocio viven en **un solo lugar**: el servidor MCP (`src/mcp-server/servidor-mcp.js`). Todo lo demás es un cliente que lo usa: el portal web, Claude Desktop, el MCP Inspector y n8n. **Ninguno toca la base de datos ni los documentos directamente.** Por eso una regla como "una salida mayor al stock se rechaza" se escribió una vez y se comporta igual en todos los clientes.

Es un solo servidor con dos formas de entrada, como pide la ficha:

| Cliente | Transporte |
|---|---|
| Claude Desktop, MCP Inspector | stdio (`src/mcp-server/server.js`) |
| Portal web (por su backend) y n8n | Streamable HTTP, con token (`src/mcp-server/http.js`) |

El servidor se construye con la función `crearServidor()`. Los dos arranques la reutilizan.

## Piezas

| Pieza | Archivo | Qué hace |
|---|---|---|
| Servidor MCP | `src/mcp-server/servidor-mcp.js` | 10 Tools, 5 Resources, 2 Prompts, validación con zod |
| Arranque stdio | `src/mcp-server/server.js` | Para Claude Desktop y el Inspector |
| Arranque HTTP | `src/mcp-server/http.js` | Sin estado, solo `127.0.0.1`, token y `Host` validado |
| Base de datos | `src/mcp-server/db.js` | SQLite en modo WAL; esquema con migración |
| Arranque del portal | `src/iniciar.js` (`npm start`) | Enciende el servidor MCP HTTP (o reutiliza el que ya corre con la misma base) y luego el portal |
| Backend del portal | `src/backend/servidor.js` | API propia, cabeceras de seguridad, límites y token de administrador |
| Cliente MCP | `src/backend/mcp-client.js` | El backend habla con el servidor MCP por HTTP |
| Asistente | `src/backend/asistente.js` | Gemini decide qué Tool usar; todo pasa por una puerta de seguridad |
| Confirmaciones | `src/backend/confirmaciones.js` | Guarda los cambios propuestos por la IA hasta que una persona los confirma |

## Flujos

**Formularios y tablas del portal.** No pasan por la IA: cada botón llama a un endpoint del backend, y este ejecuta la misma Tool por el cliente MCP (HTTP). El portal sigue funcionando aunque se agote la cuota gratuita de Gemini.

**Chat del portal.** El usuario escribe, el backend envía la pregunta a Gemini con la lista de Tools, Gemini elige una, el cliente MCP la ejecuta y el resultado vuelve a Gemini, que redacta la respuesta citando la fuente. Si la Tool modifica datos, **no se ejecuta**: aparece una tarjeta con Confirmar y Cancelar.

**Claude Desktop.** Se conecta por stdio al mismo servidor. Claude pide permiso al usuario antes de usar cada Tool. El prompt `/plan_de_compra {presupuesto}` pide un presupuesto; **el servidor calcula el plan** y Claude solo lo presenta.

**n8n.** Habla con el servidor MCP por HTTP, con `MCP_TOKEN`. La alerta diaria y el reporte semanal llaman a Tools de lectura; el agente (Gemini + MCP Client) solo recibe 5 Tools de lectura y no puede pedir el responsable, porque el servidor HTTP exige además `X-Admin-Token`.

## Decisiones de diseño

- **Dos transportes.** stdio para clientes locales de escritorio y HTTP para el portal y n8n, que corren como otros procesos. Con WAL y `busy_timeout`, varios procesos escriben en la misma base sin bloquearse (hay una prueba con 20 escrituras simultáneas).
- **No se reutiliza un servidor con otra base.** Si el puerto 3100 ya tiene un servidor MCP que usa otra base o otros documentos, `npm start` se niega a usarlo, para no modificar datos equivocados.
- **Tool, Resource y Prompt.** Lo que cambia o consulta datos es una Tool; los documentos de referencia son Resources en Markdown; las plantillas que el usuario invoca (`/reporte_semanal`, `/plan_de_compra {presupuesto}`) son Prompts.
- **Los cálculos son del servidor.** Totales, faltantes, valores y el plan de compra con presupuesto los calcula el código; el modelo solo los explica.
- **Fuente citada.** Una Tool devuelve datos cortos y un Resource entrega el documento completo; `buscar_en_documentos` permite que un agente que no lee Resources también cite los documentos.
- **Seguridad en el código, no en el prompt.** La confirmación de cambios y la protección de datos personales las impone el servidor; el texto de la instrucción del modelo no es una defensa suficiente.
