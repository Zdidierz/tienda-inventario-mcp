# Estado del proyecto: Inventario Inteligente para Tienda de Barrio con MCP

## Contexto
Actividad práctica de MCP (Seminario de Actualización). Trabajo individual, Reto 2:
inventario con servidor MCP y SQLite. Esta entrega es la Parte 1; el docente entrega la
Parte 2 en la clase siguiente a la sustentación. Debe tener servidor MCP funcional, mínimo
3 Tools, Resources, datos reales, validaciones, interfaz propia (no solo chat), pruebas,
documentación y sustentación en vivo. Rúbrica: Arquitectura MCP 30 %, Tools y Resources
20 %, Interfaz 20 %, IA y fuentes de datos 15 %, Pruebas/seguridad/errores 10 %,
Sustentación 5 %.

## Cómo quiero que trabajes conmigo
Explícame todo desde cero, un paso a la vez, indicando qué archivo crear o editar, qué
comando ejecutar y cómo verificar que funciona antes de continuar. Entorno: Windows,
PowerShell y VS Code. Los documentos de sustentación con redacción natural y profesional.

## Stack
Node v26.13.1, npm 11.20.0, "type": "module". Librerías: @modelcontextprotocol/sdk 1.32.2,
zod 4.6.7, better-sqlite3 13.2.0, express 5.3.0, dotenv y @google/genai 3.6.1.
IA: Gemini con la Interactions API; el modelo se define en .env (GEMINI_MODEL). La clave
está en .env y nunca se comparte.

## Estructura
- docs/: 01-definicion.md, 02-estado-del-proyecto.md, 03-arquitectura-y-seguridad.md
- src/mcp-server/: db.js, seed.js, server.js
- src/backend/: mcp-client.js, asistente.js, servidor.js
- src/: check-env.js, importar-csv.js, vaciar-base.js
- public/: index.html, styles.css, app.js
- data/: inventario.db, productos-reales.csv, prueba-importacion.csv, respaldo-real.db
- tests/: probar-servidor.js, probar-paso4.js, probar-asistente.js, probar-api.js,
  pruebas-formales.js
Comandos: npm start, npm run dev, npm run pruebas, npm run seed, npm run reset-db.

## Lo que ya funciona
- Servidor MCP (stdio) con 7 Tools y 2 Resources; validación en dos capas (zod y CHECK en
  la base), SQL parametrizado, sin borrado físico, stock solo por movimientos.
- Backend Express con API propia; cada endpoint usa una Tool o un Resource por el cliente
  MCP. Solo el chat depende de Gemini.
- Interfaz web con 4 pestañas: Dashboard, Catálogo, Movimientos y Asistente IA con panel
  de Tools ejecutadas.
- Pruebas formales: 35 de 35 pasan (npm run pruebas).
- Datos reales: 27 productos y 391 unidades cargados desde una factura de proveedor con
  src/importar-csv.js. Dashboard: $737.199 a costo y 4 productos bajo el mínimo.

## Decisiones
- El costo incluye IVA y es el promedio pagado cuando un código aparece en varias líneas.
- La línea de Natumalta 400 ml (unidad SIX) se cargó como 2 six-packs a $13.500.
- Provisionales: categorías, precio de venta (costo + 25 %, redondeado a 50) y stock
  mínimo 6 (1 para el six-pack). La tienda debe confirmarlos.

## Pendiente
1. Diagrama gráfico de la arquitectura para la presentación.
2. Guion de sustentación para una sola persona (9 puntos del enunciado) y ensayo de la demo.
3. Opcional: formulario para editar productos en la interfaz.
4. Parte 2 (ideas): importar la factura desde el XML, autenticación y roles, ciberseguridad.

## Notas
- Si PowerShell bloquea npm: Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
- No ejecutar npm run reset-db: borra los datos reales. npm run pruebas deja productos de
  prueba en la base.
- Restaurar los datos reales: detener el servidor, ejecutar
  Copy-Item data\respaldo-real.db data\inventario.db -Force y arrancar de nuevo.
- Los nombres de modelos de Gemini cambian; node src/check-env.js lista los disponibles.