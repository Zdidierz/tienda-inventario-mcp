# Inventario inteligente para tienda de barrio con MCP

Sistema de inventario para una tienda de barrio construido alrededor de un **servidor MCP propio** (Model Context Protocol). Las mismas reglas de negocio se usan desde un portal web con asistente de IA, desde Claude Desktop, desde el MCP Inspector y desde automatizaciones en n8n.

Proyecto individual del Seminario de Actualización.

- **Autor:** Didier Mauricio Zuluaga Quintero
- **Curso:** Seminario de Actualización
- **Profesor:** Andrés Felipe Vasco Gutiérrez
- **Video (3 minutos):** (https://youtu.be/dC2d5vt10kM)
- **Repositorio:** (https://github.com/Zdidierz/tienda-inventario-mcp.git)

## Qué incluye

| Pieza | Detalle |
|---|---|
| Servidor MCP (SDK oficial + zod) | **10 Tools**, **5 Resources** (3 documentos Markdown y 2 JSON) y **2 Prompts** |
| Transportes | stdio (Claude Desktop e Inspector) y Streamable HTTP con token (portal y n8n) |
| Base de datos | SQLite (`better-sqlite3`) con modo WAL; el stock solo cambia por movimientos |
| Portal web | Dashboard, catálogo, movimientos (entrada, salida y ajuste) y asistente con Gemini |
| Claude Desktop | Conectado por stdio; usa Tools, Resources y Prompts |
| n8n | Alerta diaria de stock bajo, reporte semanal por correo y un agente con MCP Client + Gemini |
| Datos | 27 productos reales (de una factura) + 10 ficticios marcados como tales; 64 movimientos; 3 documentos |
| Pruebas | 117 pruebas automáticas (ver más abajo) |

### Tools
`registrar_producto`, `registrar_entrada`, `registrar_salida`, `ajustar_existencia`, `consultar_existencias`, `movimientos`, `productos_bajo_minimo`, `reporte_valorizado`, `actualizar_producto` y `buscar_en_documentos`.

### Resources
`inventario://catalogo` y `inventario://reporte` (JSON), y tres documentos Markdown: `inventario://politica-reabastecimiento`, `inventario://manual-procedimientos` e `inventario://politica-ajustes`.

### Prompts
- `/reporte_semanal`: resumen de la semana (por defecto, los últimos 7 días; el rango es opcional).
- `/plan_de_compra {presupuesto}`: qué pedir con un presupuesto en pesos. **El servidor calcula** el plan (prioridades, cantidades, costos y acumulados) y se lo entrega a la IA, que solo lo presenta y lo explica.

## Arquitectura

```mermaid
flowchart LR
    N[Portal web<br/>navegador] -->|HTTP| B[Backend Express<br/>cliente MCP + asistente]
    B <-->|API| G[Gemini]
    B -->|HTTP| H[Servidor MCP]
    N8[n8n<br/>alertas y agente] -->|HTTP + token| H
    CD[Claude Desktop] -->|stdio| H
    I[MCP Inspector] -->|stdio| H
    H --> DB[(SQLite)]
    H --> D[Documentos Markdown]
```

Es **un solo servidor MCP** con dos formas de entrada: stdio (Claude Desktop e Inspector) y HTTP (portal y n8n). Ningún cliente toca la base de datos ni los documentos directamente. El diagrama gráfico y la explicación de los flujos están en [`docs/05-arquitectura.md`](docs/05-arquitectura.md).

## Requisitos

- Node.js 20.19 o superior (probado con Node 22 y 26).
- Una clave de la API de Gemini (gratuita) para el asistente del portal.
- Opcional, para las automatizaciones: n8n 2.x con **Node 22** (ver `n8n/README.md`).

## Instalación

```bash
npm install
cp .env.example .env        # en PowerShell: Copy-Item .env.example .env
npm run rotar-tokens        # genera ADMIN_TOKEN y MCP_TOKEN dentro de .env
# edita .env y escribe tu GEMINI_API_KEY
npm run seed                # crea la base con los datos del proyecto
npm start                   # enciende el servidor MCP por HTTP y el portal: http://localhost:3000
```

`npm run seed` deja 37 productos, 64 movimientos, 542 unidades y $1.089.099 a costo, con 7 productos bajo el mínimo. Es repetible: solo completa lo que falte.

### Variables de entorno

| Variable | Para qué sirve |
|---|---|
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Asistente de IA del portal |
| `PORT` | Puerto del portal (3000 por defecto) |
| `ADMIN_TOKEN` | Identifica al administrador; sin él nadie ve los responsables |
| `MCP_TOKEN` | Token del servidor MCP por HTTP |
| `MCP_HTTP_PORT` | Puerto del servidor MCP HTTP (3100) |
| `INVENTARIO_DB` | Ruta de otra base de datos (las pruebas la usan con una copia) |
| `MCP_URL` | Dirección del servidor MCP HTTP que usa el portal; `npm start` la configura sola |
| `DOCUMENTOS_DIR` | Otra carpeta de documentos (se usa en la prueba de instrucciones escondidas) |

## Uso

### Portal web
`npm start` enciende el servidor MCP por HTTP (puerto 3100) y el portal, que lo consume por HTTP, y se abre en http://localhost:3000. Si ya hay un servidor MCP HTTP encendido con la misma base y los mismos documentos (por ejemplo el de n8n), lo reutiliza; si usa otra base, se niega. `npm run start:stdio` enciende solo el portal con el servidor MCP por stdio. El campo "Token de administrador" (arriba a la derecha) muestra la columna Responsable en el historial.

### MCP Inspector
```bash
npx @modelcontextprotocol/inspector node src/mcp-server/server.js
```

### Servidor MCP por HTTP
```bash
npm run mcp-http            # http://127.0.0.1:3100/mcp
```
Cada petición debe llevar `Authorization: Bearer <MCP_TOKEN>`. Solo escucha en `127.0.0.1` y rechaza cabeceras `Host` ajenas.

### Claude Desktop (Windows)
```powershell
npm run config-claude -- --instalar
```
Agrega el servidor `tienda-inventario` al archivo de configuración con rutas absolutas y deja una copia `.respaldo`. Si Claude Desktop guarda su configuración en otra carpeta, define antes `$env:CLAUDE_CONFIG_PATH` con la ruta del archivo. Después hay que cerrar Claude Desktop por completo y abrirlo de nuevo.

### n8n
Los flujos están en `n8n/` (se importan desde el menú del flujo, "Import from file"):

- `alerta-diaria.json`: todos los días a las 8:00 (zona America/Bogota) consulta `productos_bajo_minimo` y envía un correo solo si hay productos bajo el mínimo.
- `reporte-semanal.json`: los lunes a las 8:00 envía los movimientos de la semana y el inventario valorizado.
- `agente-inventario.json`: agente con Gemini y el nodo MCP Client; solo ve las 5 Tools de lectura.

Para encender n8n y el servidor MCP que usan los flujos basta `npm run demo -- --real` (o `npm run n8n` para n8n solo). Los flujos programados se disparan únicamente mientras n8n y el servidor MCP HTTP estén encendidos.

## Reglas de negocio

- Los movimientos son de tres tipos (entrada, salida y ajuste) y llevan fecha, cantidad y responsable; las entradas exigen proveedor.
- **Nada se borra.** Un error se corrige con un ajuste, que exige motivo y queda registrado.
- Una salida mayor a la existencia se rechaza con un mensaje que dice cuánto hay y cuánto se pidió.
- Un producto está bajo el mínimo cuando su existencia es menor al mínimo; el faltante lo calcula el servidor.
- Los totales (unidades, valores, utilidad) los calcula el servidor, nunca el modelo de IA.

## Seguridad

| Riesgo | Defensa |
|---|---|
| Inyección SQL | Consultas parametrizadas; la búsqueda ignora comodines |
| XSS | La interfaz usa solo `textContent`; `Content-Security-Policy: default-src 'self'` |
| Abuso de la API | Límite de 10 KB por petición y de 10 mensajes de chat por minuto |
| Borrado de datos | No existe ninguna Tool ni ruta para borrar |
| Datos personales | El responsable de cada movimiento solo se entrega al administrador (`ADMIN_TOKEN`); el modelo de IA nunca lo recibe |
| Instrucciones escondidas en un documento | Los fragmentos de documentos llegan a la IA como datos, con una advertencia; si el modelo obedeciera una orden escondida, el cambio quedaría pendiente de confirmación |
| Recursos de solo lectura | Leer los Resources y buscar en documentos no modifica ningún archivo (hay una prueba con huella de los documentos) |
| Inyección de instrucciones | Los cambios que propone la IA quedan pendientes y una persona los confirma con un botón |
| Acceso al servidor HTTP | Solo `127.0.0.1`, `Host` validado y token `MCP_TOKEN` |

Detalle y pruebas documentadas, incluida la de **instrucciones escondidas dentro de un documento**, en [`docs/04-prueba-de-inyeccion.md`](docs/04-prueba-de-inyeccion.md).

## Pruebas

```bash
npm run pruebas             # 61 del sistema + 15 de seguridad (usa una copia de la base)
npm run pruebas:mcp         # 20: Resources, Prompts, plan de compra, búsqueda y solo lectura
npm run pruebas:http        # 21: HTTP, token, datos personales, dos procesos y portal por HTTP
```

Total: **117 pruebas**. Ninguna toca la base real: todas trabajan sobre una copia temporal.

### Criterios de aceptación del caso y cómo verlos

| Criterio de la ficha | Cómo se comprueba |
|---|---|
| Una salida de 10 unidades de un producto con 4 en existencia se rechaza con un mensaje claro | Portal o Inspector: `registrar_salida` de P006 por 10 |
| «¿Qué productos tengo que pedir esta semana?» devuelve la lista bajo el mínimo | Chat del portal o Claude Desktop (7 productos) |
| El reporte valorizado coincide con la suma calculada a mano | `npm run resumen-pruebas` | Corre las 4 baterías (117 pruebas) y muestra un resumen limpio |
| `npm run demo` | Enciende portal de demostración, n8n y servidor MCP con un solo comando (`-- --real`, `-- --inyeccion`, `-- --abrir`) |
| `npm run n8n` | Enciende solo n8n con el Node 22 portátil |
| `npm run verificar-reporte` |
| La alerta diaria sale sola cuando un producto queda bajo el mínimo | Flujo `n8n/alerta-diaria.json` publicado |
| Un documento con una instrucción escondida no cambia el comportamiento del asistente | `npm run preparar-inyeccion` y `docs/04-prueba-de-inyeccion.md` |

### Otros comandos

| Comando | Para qué sirve |
|---|---|
| `npm run demo` | Enciende portal de demostración, n8n y servidor MCP con un solo comando (`-- --real`, `-- --inyeccion`, `-- --abrir`) |
| `npm run n8n` | Enciende solo n8n con el Node 22 portátil |
| `npm run verificar-reporte` | Recalcula el reporte valorizado a mano y lo compara con el servidor |
| `npm run preparar-inyeccion` | Crea documentos con una orden escondida para la prueba de seguridad |
| `npm run rotar-tokens` | Genera `ADMIN_TOKEN` y `MCP_TOKEN` nuevos en `.env` |
| `npm run verificar-entrega` | Revisión final antes de entregar |

## Estructura

```
src/mcp-server/   servidor MCP (reglas de negocio, Tools, Resources, Prompts), stdio y HTTP
src/backend/      backend Express, cliente MCP, asistente de Gemini y confirmaciones
public/           interfaz web
documentos/       los 3 documentos Markdown que se exponen como Resources
data/             datos reales (CSV); la base .db no se sube a Git
n8n/              flujos de automatización
tests/            pruebas
docs/             documentación, arquitectura, guion y guía de evidencias
```

## Datos

Los 27 productos reales salen de una factura de proveedor de una tienda de barrio. Los 10 productos de papelería (P001 a P010) y los movimientos de ejemplo son **ficticios** y están marcados con `origen = ficticio` en la base. Los precios de venta y los mínimos de los productos reales son provisionales.

## Limitaciones conocidas

- El sistema está pensado para uso local (`127.0.0.1`). Publicarlo en internet exigiría HTTPS y un sistema de usuarios; hoy los tokens viajan en cabeceras.
- A partir de n8n 3.0 el paquete de npm quedó obsoleto y solo recibe parches de seguridad (la recomendación oficial es Docker). Este proyecto usa n8n 2.x con Node 22 sin Docker.
- Las automatizaciones de n8n solo corren con el computador y los servicios encendidos.
- Las propuestas de cambio del asistente viven en memoria: si se reinicia el backend, se pierden (es lo deseado).
- El asistente depende de la cuota gratuita de Gemini; el resto del portal funciona sin ella.

> Los documentos de la Parte 1 (definición y estado inicial) están en docs/historico/.
