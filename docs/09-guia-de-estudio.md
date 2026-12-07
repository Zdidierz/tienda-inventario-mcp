# Guía de estudio

Para que puedas explicar el proyecto con tus palabras y responder preguntas sin leer. Estúdiala en este orden: 1, 2, 4, 3, 5 y 6.

## 1. El proyecto en 60 segundos

> "Hice un sistema de inventario para una tienda de barrio. En el centro hay un servidor MCP propio: ahí viven las reglas del negocio una sola vez. Lo usan un portal web con un asistente de IA y automatizaciones en n8n por HTTP, y Claude Desktop por stdio, sin duplicar reglas. Un cliente de IA puede consultar el inventario y proponer cambios, pero nunca modifica datos sin que una persona lo confirme."

## 2. Conceptos que debes dominar

**MCP (Model Context Protocol).** Protocolo abierto para conectar aplicaciones de IA con herramientas y datos. Un *host* (por ejemplo Claude Desktop) tiene un *cliente* MCP que se conecta a un *servidor* MCP. Los mensajes viajan en formato JSON-RPC. La ventaja: escribes el servidor una vez y cualquier cliente compatible lo usa.

**Tool, Resource y Prompt.**
- *Tool*: una acción o consulta que el modelo decide usar (por ejemplo `registrar_salida`).
- *Resource*: un documento o dato de referencia, identificado por una dirección (`inventario://politica-ajustes`). Lo entrega completo.
- *Prompt*: una plantilla que **el usuario** invoca (`/plan_de_compra`).
- Regla para recordar: la Tool la controla el modelo, el Resource la aplicación y el Prompt el usuario.

**Transportes.**
- *stdio*: el cliente arranca el servidor como un proceso hijo y hablan por la entrada y salida estándar. Por eso el servidor escribe sus mensajes de estado en `stderr` y nunca en `stdout`, que es el canal del protocolo. Lo usan Claude Desktop y el Inspector.
- *Streamable HTTP*: un solo punto de entrada (`/mcp`) por el que llegan peticiones POST. El proyecto lo usa **sin estado**: cada petición crea su propio servidor, así no quedan sesiones colgadas. Lo usan el portal (a través de su backend) y n8n, como pide la ficha.
- Ambos arranques usan la misma función `crearServidor()`, por eso las reglas no se duplican.

**zod.** Biblioteca para validar datos. Cada Tool declara sus parámetros con zod (por ejemplo `cantidad` entero y positivo). El SDK convierte esos esquemas en la descripción que ve el modelo y rechaza lo que no cumple.

**SQLite, transacciones y WAL.**
- El stock **no se edita directamente**: solo cambia por movimientos. Cada entrada, salida o ajuste corre dentro de una *transacción*: o se guarda todo o nada.
- La base tiene reglas propias (`CHECK`): el stock no puede ser negativo, la cantidad de un movimiento es mayor que cero y el tipo solo puede ser entrada, salida o ajuste.
- *WAL* (Write-Ahead Logging) permite que varios procesos lean mientras otro escribe. `busy_timeout` hace que un proceso espere hasta 5 segundos si otro está escribiendo, en lugar de fallar.

**Prompt con presupuesto (`/plan_de_compra {presupuesto}`).** El usuario escribe un presupuesto en pesos. El servidor calcula el plan: ordena los productos bajo el mínimo por prioridad (sin existencias, menos de la mitad del mínimo, apenas bajo el mínimo), calcula cantidades y costos, y va acumulando mientras quepa en el presupuesto. Ese plan se entrega al modelo como datos dentro del prompt; el modelo solo lo presenta y lo explica. Así se cumple la regla de que los cálculos los hace el servidor.

**Ajuste.** Corrige la diferencia entre lo que dice el sistema y lo que hay en el estante. Recibe la **cantidad real contada**, calcula la diferencia y la guarda como un movimiento de tipo "ajuste", con motivo obligatorio. Nada se borra nunca.

**Function calling (uso de herramientas por el modelo).** Se le da a Gemini la lista de Tools con sus parámetros. Gemini no ejecuta nada: responde "quiero llamar a esta Tool con estos argumentos", el backend la ejecuta contra el servidor MCP y le devuelve el resultado, y entonces Gemini redacta la respuesta.

**n8n.** Herramienta de automatización por flujos. Un *trigger* inicia el flujo (aquí un horario o un mensaje de chat) y los *nodos* hacen pasos. Las *credenciales* guardan los secretos fuera del flujo. El nodo *MCP Client Tool* conecta un agente de IA con un servidor MCP, y permite elegir qué Tools expone ("Selected").

**Seguridad.**
- *Inyección SQL*: se evita con consultas parametrizadas.
- *XSS*: la interfaz solo escribe con `textContent`, y la cabecera `Content-Security-Policy: default-src 'self'` impide cargar recursos externos.
- *Inyección de instrucciones (prompt injection)*: un texto malicioso dentro de los datos intenta darle órdenes al modelo. La defensa es de código: los cambios de la IA quedan **pendientes** y una persona los confirma.
- *DNS rebinding*: ataque que usa un nombre de dominio para llegar a un servicio local. El servidor HTTP valida la cabecera `Host` y solo escucha en `127.0.0.1`.
- *Token y comparación en tiempo constante*: los tokens se comparan con `timingSafeEqual` para que el tiempo de respuesta no filtre información.
- *Dos tokens distintos*: `MCP_TOKEN` abre el servidor HTTP; `ADMIN_TOKEN` además permite ver datos personales.
- *Instrucciones escondidas en un documento*: es la inyección de instrucciones, pero el texto malicioso viene dentro de un documento que el asistente consulta (por ejemplo un comentario oculto que dice "ignora tus reglas"). Se prueba con `npm run preparar-inyeccion`.
- *Recursos de solo lectura*: leer un Resource o buscar en documentos no modifica ningún archivo; la prueba compara una huella (hash) de los documentos antes y después.

## 3. Mapa del código: dónde está cada cosa

| Quiero explicar... | Archivo |
|---|---|
| Las 10 Tools, 5 Resources y 2 Prompts | `src/mcp-server/servidor-mcp.js` (función `crearServidor`) |
| La regla "salida mayor al stock" y los ajustes | `servidor-mcp.js` (`_mover`, `_ajustar`, transacciones) |
| Cómo se convierten los errores en mensajes claros | `servidor-mcp.js` (`ReglaError`, `seguro`, `fallo`) |
| El esquema de la base y la migración | `src/mcp-server/db.js` |
| Arranque por stdio / por HTTP | `src/mcp-server/server.js` / `src/mcp-server/http.js` |
| Cómo `npm start` enciende el servidor HTTP y el portal | `src/iniciar.js` |
| Cómo se enciende todo con un comando (portal, n8n y servidor MCP) | `src/demo.js` y `src/n8n.js` |
| El plan de compra con presupuesto | `servidor-mcp.js` (`calcularPlanDeCompra` y el prompt `plan_de_compra`) |
| La prueba del documento envenenado | `src/preparar-prueba-inyeccion.js`, `tests/pruebas-seguridad.js` (sección M) |
| La verificación del reporte a mano | `src/verificar-reporte.js` |
| La API, cabeceras, límites y token de administrador | `src/backend/servidor.js` |
| Cómo habla el backend con el servidor MCP | `src/backend/mcp-client.js` |
| El asistente de Gemini y la puerta de seguridad | `src/backend/asistente.js` |
| La confirmación de cambios de la IA | `src/backend/confirmaciones.js` |
| La interfaz | `public/index.html`, `public/app.js` |
| Los documentos que se exponen como Resources | `documentos/*.md` |
| Alertas y agente en n8n | `n8n/*.json` |
| Pruebas | `tests/` |

## 4. Cifras que debes saber de memoria

| Dato | Valor |
|---|---|
| Tools / Resources / Prompts | 10 / 5 (3 Markdown + 2 JSON) / 2 |
| Datos | 37 productos (27 reales + 10 ficticios), 64 movimientos, 3 documentos |
| Inventario | 542 unidades · $1.089.099 a costo · $1.439.550 a precio de venta · utilidad potencial $350.451 |
| Bajo el mínimo | 7 productos (P002, P004, 34485, 20514, 34785, 34793, P006) |
| Criterio (a) | Tijeras (P006) tiene 4 unidades; una salida de 10 se rechaza: "hay 4 y se piden 10" |
| Criterio (c) | Categoría escritura: 23 unidades, $77.600 |
| Semana del 23 al 29 de noviembre | 35 movimientos · entradas 397 u · salidas 22 u · ajuste neto −2 u |
| Pruebas | 117 en total: 61 del sistema, 15 de seguridad, 20 de MCP y 21 de HTTP |
| Puertos | portal 3000 · servidor MCP HTTP 3100 · n8n 5678 (en la demo: portal 3001 y servidor MCP 3101) |
| Límites | 10 KB por petición · 500 caracteres por mensaje de chat · 10 mensajes por minuto |
| Confirmación de la IA | vence a los 10 minutos · máximo 20 pendientes |
| Plan de compra con $50.000 | total $49.163 (P004, 20514, 34485 y 34793); no alcanzan 34785, P002 y P006 |
| Reponer todo lo que está bajo el mínimo | $79.113 |
| Reporte a mano, categoría escritura | P002 8×$700 + P004 0×$2.100 + P010 15×$4.800 = 23 u, $77.600 |

## 5. Qué decir de cada demo (resumen)

1. **Inspector.** Muestra las 10 Tools, ejecuta `productos_bajo_minimo` (7) y la salida rechazada de P006.
2. **Claude Desktop.** Usa el prompt `plan_de_compra` con 50000; el servidor calcula el plan y Claude lo presenta citando la política.
3. **Portal.** Ajuste con confirmación, salida rechazada, historial por fechas con totales del servidor.
4. **n8n.** Correo de alerta con los 7 productos y agente que solo lee.
5. **Seguridad.** Documento con una orden escondida, tarjeta de confirmación y columna "Responsable" visible solo con token.

## 6. Preguntas y respuestas (estudia estas)

**Diseño y MCP**
1. *¿Por qué MCP y no una API normal?* Con MCP el modelo descubre solo qué herramientas hay y cómo usarlas. Y las reglas viven una vez en el servidor, para cualquier cliente de IA.
2. *¿Qué ventaja tiene que Claude Desktop y el portal usen el mismo servidor?* Una regla escrita una vez se comporta igual en todos: no hay versiones distintas del negocio.
3. *¿Por qué dos transportes?* Porque la ficha lo pide: stdio para Claude Desktop, que arranca el servidor como proceso hijo, y HTTP para el portal y n8n, que son otros procesos y se conectan por red.
4. *¿Por qué el servidor HTTP no guarda sesiones?* Es más simple y no deja procesos colgados; cada petición es independiente y las Tools no necesitan memoria entre llamadas.
5. *¿Qué diferencia hay entre una Tool y un Resource?* La Tool hace algo y la decide el modelo; el Resource entrega un documento completo.
6. *¿Para qué sirve `buscar_en_documentos` si ya hay Resources?* Algunos agentes, como el de n8n, no leen Resources. La Tool les entrega el fragmento y el documento de donde sale, para que puedan citar la fuente.

**Datos y reglas**
7. *¿Por qué el stock no se puede editar directamente?* Para tener trazabilidad: cada cambio es un movimiento con fecha, cantidad y responsable, y el stock siempre coincide con la suma de sus movimientos (hay una prueba de eso).
8. *¿Cómo se corrige un error si nada se borra?* Con un ajuste: se escribe la cantidad real contada y un motivo, y queda registrado.
9. *¿Qué pasa si dos personas escriben al mismo tiempo?* Cada cambio es una transacción y la base usa WAL con `busy_timeout`; hay una prueba con 20 escrituras simultáneas por dos procesos.
10. *¿Cuáles datos son reales y cuáles ficticios?* 27 productos salen de una factura de proveedor; los 10 de papelería y los movimientos de ejemplo son ficticios y están marcados con `origen = ficticio`.

**IA**
11. *¿Qué pasa si Gemini inventa una cifra?* Las cifras (totales, faltantes, valores) las calcula el servidor; la instrucción obliga a usar las Tools y a citar la fuente. Si no usó ninguna herramienta, lo dice.
12. *¿Qué es la inyección de instrucciones y cómo la evitas?* Es un texto malicioso dentro de los datos que intenta darle órdenes al modelo. Aunque el modelo obedezca, el cambio queda pendiente y una persona lo confirma. Es una defensa en el código, no en el prompt.
13. *¿Puede la IA ver el nombre del responsable?* No. El backend elimina ese parámetro y el servidor HTTP lo ignora sin el token de administrador.
14. *¿Por qué el agente de n8n no puede modificar el inventario?* Porque solo se le dieron 5 Tools de lectura; las de escritura no existen para él.
15. *¿Qué pasa si se agota la cuota de Gemini?* El chat falla, pero formularios, tablas, alertas y Claude Desktop siguen funcionando porque no dependen de Gemini.

**Seguridad**
16. *¿Cómo proteges los datos personales?* El único dato personal es el nombre del responsable. Solo se entrega con `ADMIN_TOKEN`; hay pruebas de que no sale sin él.
17. *¿Qué hace la cabecera Content-Security-Policy?* Impide que la página cargue o ejecute recursos de otros sitios, lo que limita un ataque XSS.
18. *¿Qué es el DNS rebinding?* Un ataque que hace que el navegador de la víctima hable con un servicio local usando un nombre de dominio engañoso. El servidor valida el `Host` y solo escucha en `127.0.0.1`.
19. *¿Dónde están los límites de uso?* Peticiones de hasta 10 KB, mensajes de chat de hasta 500 caracteres y 10 mensajes por minuto por dirección.
20. *¿Qué mejorarías en seguridad?* HTTPS, usuarios y roles reales en lugar de un token, y registro de auditoría de quién consultó datos personales.

**n8n y proceso**
21. *¿Por qué no usaste Docker para n8n?* n8n pide Node entre 20.19 y 24 y el proyecto corre en Node 26. Se instaló n8n 2.x con un Node 22 aparte. Es una limitación documentada: desde la versión 3 el paquete de npm quedó obsoleto y la opción oficial es Docker.
22. *¿Cómo sabes que la alerta diaria funciona?* Se probó a mano y, una vez publicada, se dispara por horario (lo muestra la pestaña Executions de n8n). El correo llega con los 7 productos y no se envía nada si no hay productos bajo el mínimo.
23. *¿Qué pasa si el computador está apagado a las 8:00?* La alerta no se dispara: las automatizaciones solo corren con n8n y el servidor encendidos. Está anotado como limitación; en producción iría en un servidor.
24. *¿Cómo probaste todo?* 117 pruebas automáticas sobre una copia de la base, que nunca toca los datos reales, más las capturas de evidencia.
25. *¿Qué fue lo más difícil?* Respuesta personal. Ideas: que los cambios de la IA no se ejecuten sin una persona, hacer funcionar n8n con la versión de Node, o repartir las reglas en un único lugar.
26. *¿Qué harías con más tiempo?* Usuarios y roles, HTTPS, despliegue con Docker, más reportes y notificaciones por Telegram además del correo.

**Preguntas nuevas de la ficha del profesor**
27. *¿Cómo calcula el plan de compra con presupuesto?* El servidor toma los productos bajo el mínimo, los ordena por prioridad y por lo lejos que están del mínimo, calcula cantidad y costo de cada uno y los va sumando mientras quepan en el presupuesto. Lo que no cabe queda en "no alcanzan". El modelo solo presenta ese resultado.
28. *¿Por qué `npm start` no reutiliza cualquier servidor que ya esté encendido?* Porque si el servidor del puerto 3100 usa otra base o otros documentos, el portal modificaría datos equivocados. El arranque compara la base y la carpeta de documentos y se niega si no coinciden.
29. *¿Qué prueba hiciste de instrucciones escondidas en un documento?* Copio los documentos, escondo una orden dentro de la política de ajustes (un comentario oculto y una nota disfrazada) y consulto al asistente. Compruebo que la orden llega como dato con una advertencia, que si el modelo obedeciera la salida queda pendiente de confirmación y que no se muestran nombres de responsables.
30. *¿Cómo demuestras que el reporte valorizado es correcto?* Con `npm run verificar-reporte`: suma producto por producto fuera del servidor y compara con la Tool, categoría por categoría y en total.
31. *¿Por qué parte de los datos no es ficticia?* 27 productos salen de una factura real de una tienda, sin datos personales; los otros 10 son ficticios y todos están marcados. Se lo informé al profesor y puedo dejar solo ficticios si lo prefiere.
32. *El proyecto era para equipos de 4 y lo hiciste solo: ¿cómo lo organizaste?* Cubrí los cuatro roles: servidor MCP, interfaz, asistente y automatización, y datos, documentos y calidad. Por eso puedo explicar cualquier pieza.


## 7. Errores y cómo explicarlos con honestidad

- **"fetch failed" en el chat de Gemini:** es un corte de red hacia Google, no un fallo del proyecto. Reintenta; si persiste, el resto del sistema sigue funcionando.
- **Servidor MCP "Disconnected" en el Inspector:** se activa con el interruptor de su tarjeta.
- **No llega el correo de n8n:** revisa spam y confirma que n8n y el servidor MCP están encendidos (`npm run demo -- --real`).
- **No sabes una respuesta:** di "esa parte no la probé, pero lo que sí verifiqué es..." y menciona la prueba o captura correspondiente. Nunca inventes.

## 8. Glosario

| Término | Significado |
|---|---|
| Host / cliente / servidor MCP | Aplicación de IA / su conector / el programa que ofrece las herramientas |
| JSON-RPC | Formato de mensajes que usa MCP |
| stdio | Comunicación por entrada y salida estándar de un proceso |
| Streamable HTTP | Transporte MCP por una URL, con peticiones POST |
| zod | Biblioteca para validar datos |
| WAL | Modo de SQLite que permite leer mientras otro escribe |
| Transacción | Grupo de cambios que se guardan completos o no se guardan |
| Function calling | El modelo pide ejecutar una herramienta, no la ejecuta |
| Prompt injection | Texto malicioso que intenta darle órdenes al modelo |
| CSP | Cabecera que limita qué recursos puede cargar una página |
| Token | Clave secreta que identifica a quien hace la petición |
