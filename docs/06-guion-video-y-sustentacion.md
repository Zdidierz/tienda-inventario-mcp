# Guion del video (3 minutos) y guía de sustentación (15 minutos)

## Antes de grabar

1. Enciende todo con un solo comando, desde la carpeta del proyecto:
   ```powershell
   npm run demo -- --abrir
   ```
   (O haz doble clic en `iniciar-demo.cmd`, que además deja documentos con una orden escondida para la parte de seguridad.) Deja el portal de demostración en http://localhost:3001 con una copia de la base, n8n en http://localhost:5678 y el servidor MCP real que usan los flujos. Se cierra todo con Ctrl + C.
2. Comprueba que el portal muestra 37 productos.
3. Reinicia Claude Desktop y abre un chat nuevo.
4. Abre en pestañas: el diagrama (`docs/diagrama-arquitectura.png`), el Inspector, el portal (http://localhost:3001), n8n y tu correo.
5. Cierra notificaciones y cualquier ventana con claves. **Nunca muestres el archivo `.env` ni las credenciales de n8n.**
6. Ensaya una vez completo con el cronómetro. El video dura **3 minutos**.

## Guion del video

| Tiempo | Qué se ve | Qué dices |
|---|---|---|
| 0:00 a 0:20 | El diagrama | "Hola, soy Didier Mauricio Zuluaga. Mi proyecto es un sistema de inventario para una tienda de barrio, construido alrededor de un servidor MCP propio. Las reglas del negocio viven en un solo lugar y distintos clientes las usan sin duplicarlas: un portal web y n8n por HTTP, y Claude Desktop por stdio." |
| 0:20 a 0:50 | Inspector | "El servidor expone 10 Tools, 5 Resources y 2 Prompts, y funciona por stdio y por HTTP. Aquí ejecuto la Tool de productos bajo el mínimo: 7 productos. Y si intento sacar 10 unidades de las tijeras, que tienen 4, el servidor lo rechaza y explica cuánto hay." |
| 0:50 a 1:20 | Claude Desktop | "Desde Claude Desktop uso el prompt plan de compra con un presupuesto de 50 mil pesos. El servidor calcula qué se puede pedir sin pasarse, y Claude lo presenta con el proveedor que dice la política de reabastecimiento, citando sus fuentes." |
| 1:20 a 1:55 | Portal | "En el portal registro un ajuste por conteo físico. El sistema pide confirmación y lo deja como un movimiento: nada se borra. El historial filtra por fechas y los totales los calcula el servidor, no la IA." |
| 1:55 a 2:25 | n8n y correo | "En n8n tengo una alerta diaria: cada mañana consulta el servidor y manda un correo solo si hay productos bajo el mínimo. Aquí llegó con los 7. También hay un reporte semanal y un agente con Gemini que solo tiene herramientas de lectura." |
| 2:25 a 2:50 | Tarjeta de confirmación | "En seguridad, si un documento trae una orden escondida y engaña al asistente, el cambio queda pendiente y una persona debe confirmarlo con un botón. El nombre del responsable solo se ve con token de administrador, y hay 117 pruebas automáticas." |
| 2:50 a 3:00 | Repositorio | "Gracias. El código, el README y el diagrama están en el repositorio." |

## Estructura de la sustentación (15 minutos)

El material del curso recomienda este orden. Está desarrollado minuto a minuto en `docs/10-guia-de-exposicion-teams.md`.

| Minutos | Tema |
|---|---|
| 0 a 1 | Planteamiento del problema, objetivo y alcance |
| 1 a 2,5 | Arquitectura (diagrama) y tecnologías |
| 2,5 a 5 | Implementación MCP: Tools, Resources, Prompts, Inspector y Claude Desktop |
| 5 a 7,5 | Interfaz gráfica y demostración: portal y chat |
| 7,5 a 9,5 | Automatización: n8n |
| 9,5 a 11 | Seguridad, pruebas y resultados |
| 11 a 12 | Conclusiones: aprendizajes, limitaciones y mejoras |
| 12 a 15 | Preguntas |

## Preguntas probables y respuestas cortas

1. **¿Por qué MCP y no consultar la base directamente?** Porque las reglas viven una sola vez en el servidor y cualquier cliente de IA las usa sin duplicarlas ni saltárselas.
2. **¿Diferencia entre Tool, Resource y Prompt?** La Tool ejecuta una acción o consulta; el Resource entrega un documento de referencia; el Prompt es una plantilla que el usuario invoca.
3. **¿Y si Gemini inventa un número?** Los totales y faltantes los calcula el servidor, y la instrucción exige citar la fuente. Si no hay herramienta, el asistente lo dice.
4. **¿Para qué dos transportes?** stdio para clientes de escritorio locales; HTTP para n8n, que es otro proceso. Ambos usan la misma función `crearServidor()`.
5. **¿Qué pasa si dos procesos escriben a la vez?** SQLite en modo WAL con `busy_timeout`; hay una prueba con 20 escrituras simultáneas por stdio y HTTP.
6. **¿Cómo evitas que una inyección de instrucciones modifique datos?** Los cambios de la IA quedan pendientes y los confirma una persona; el servidor ejecuta lo que guardó, no lo que diga el navegador.
7. **¿Qué datos son personales?** El nombre del responsable de cada movimiento: solo se entrega con `ADMIN_TOKEN` y el modelo nunca lo recibe.
8. **¿Por qué nada se borra?** Por trazabilidad: un error se corrige con un ajuste que exige motivo.
9. **¿Por qué n8n sin Docker?** n8n pide Node 20.19 a 24 y el proyecto usa Node 26; se instaló n8n 2.x con Node 22. Es una limitación documentada: n8n 3 solo se distribuye por Docker.
10. **¿Cómo sabes que funciona?** 117 pruebas automáticas sobre una copia de la base, más las capturas de evidencia.
11. **¿Qué datos son reales?** 27 productos de una factura de proveedor; los 10 de papelería y los movimientos de ejemplo son ficticios y están marcados.
12. **¿Qué mejorarías?** Usuarios y roles, HTTPS, despliegue con Docker, confirmación por voz o chat y reportes con gráficas.

## Plan B durante la sustentación

- Si Gemini no responde: usa Claude Desktop y las pantallas del portal, que no dependen de Gemini.
- Si n8n no abre: muestra la captura del flujo y del correo.
- Si algo falla: di qué esperabas ver y muéstralo en la captura. No improvises.
