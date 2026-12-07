# Guía de exposición por Teams

La sustentación dura 15 minutos. Esta guía supone **12 minutos de presentación y demo** y deja **3 para preguntas**. Si el profesor prefiere preguntar durante la demo, ajusta sobre la marcha: el orden no cambia.

## 1. Preparación

### Un día antes
- [ ] Ensayo completo con cronómetro, en voz alta, usando esta guía.
- [ ] `npm run verificar-entrega` sin problemas.
- [ ] Entra a una reunión de prueba de Teams (puede ser contigo mismo) y practica **compartir pantalla**, abrir el micrófono y la cámara.
- [ ] **No actualices Windows ni instales nada ese día:** una actualización puede reiniciar el computador a mitad de la reunión.
- [ ] Carga el computador y ten el cargador a mano.
- [ ] Deja a mano el enlace del repositorio y del video, para pegarlos en el chat de Teams.

### Una hora antes
1. Reinicia el computador para empezar limpio y cierra todo lo que no uses (chats, juegos, descargas).
2. Activa "No molestar" en Windows y en Teams, para que no salten notificaciones al compartir pantalla.
3. Internet: cerca del router o por cable. Ten **datos del celular como respaldo** (zona con cobertura, hotspot listo).
4. Reinicia Claude Desktop.
5. Enciende **todo con un solo comando**, desde la carpeta del proyecto: el portal de demostración (con una copia de la base y documentos con una orden escondida), n8n y el servidor MCP real que usan los flujos:
   ```powershell
   cd "C:\Users\Reid\Desktop\Seminario de Actualizacion\Proyecto\tienda-inventario-mcp"
   npm run demo -- --inyeccion --abrir
   ```
   (También sirve el doble clic en `iniciar-demo.cmd`.) Espera el cuadro "TODO LISTO". Ya no hace falta abrir nada del Escritorio. Para cerrar todo al final, Ctrl + C.
6. Comprueba que http://localhost:3001 abre y muestra 37 productos.
7. Copia el token de administrador al portapapeles **sin mostrarlo**:
   ```powershell
   (Select-String -Path .env -Pattern '^ADMIN_TOKEN=').Line -replace '^ADMIN_TOKEN=','' | Set-Clipboard
   ```
8. Pon el zoom del navegador en 125 % (Ctrl y +) para que se lea bien al compartir.
9. Abre las ventanas **en este orden**, para pasar con Alt + Tab:
   1. Imagen `docs/diagrama-arquitectura.png`
   2. MCP Inspector
   3. Claude Desktop (chat nuevo)
   4. Portal: http://localhost:3001
   5. n8n: http://localhost:5678
   6. Correo con la alerta
   7. GitHub: la página del repositorio
10. **Cierra o esconde** el archivo `.env`, las credenciales de n8n y cualquier ventana con claves.

### Diez minutos antes
- Entra a la reunión cinco minutos antes, con cámara y micrófono probados.
- Pega en el chat de Teams los enlaces del repositorio y del video.
- Bebe agua y respira: ya lo ensayaste.

## 2. Compartir pantalla en Teams

1. En la barra de la reunión pulsa **Compartir**.
2. Elige **Pantalla** (toda la pantalla) para poder cambiar entre aplicaciones con Alt + Tab. Si prefieres compartir una sola ventana, tendrás que cambiar de ventana en el menú cada vez.
3. Si vas a mostrar el video del proyecto con audio, activa la opción de incluir el sonido del sistema.
4. Para dejar de compartir, pulsa **Dejar de compartir** en la barra.

Los nombres exactos del menú pueden variar según tu versión de Teams. Haz la prueba del día anterior.

## 3. Guion minuto a minuto

El orden sigue el que recomienda el material del curso: problema, objetivo y alcance, arquitectura y tecnologías, implementación MCP, interfaz y demostración, pruebas y resultados, y conclusiones.

| Tiempo | Bloque | Qué haces | Qué dices |
|---|---|---|---|
| 0:00 a 1:00 | Problema, objetivo y alcance (sin compartir pantalla) | Saludas y te presentas | "Soy Didier Mauricio Zuluaga. Mi proyecto es el Caso 2: un sistema de inventario para una tienda de barrio que se queda sin los productos que más vende. El objetivo: registrar entradas y salidas, saber qué hay, avisar antes de que algo se agote y responder preguntas en lenguaje natural. Trabajé solo, así que cubrí los cuatro roles." |
| 1:00 a 2:30 | Arquitectura y tecnologías | Compartes el diagrama | "En el centro está el servidor MCP, hecho en Node.js con el SDK oficial y zod: 10 Tools, 5 Resources y 2 Prompts. Claude Desktop lo usa por stdio; el portal y n8n lo usan por HTTP. Ninguno toca la base SQLite ni los documentos: todo pasa por el servidor, donde viven las reglas." |
| 2:30 a 4:00 | Implementación MCP: Inspector | Muestras las 10 Tools. Ejecutas `productos_bajo_minimo` (7). Ejecutas `registrar_salida` con P006 y 10. Abres el Resource `inventario://politica-ajustes` | "Esta Tool devuelve los 7 productos bajo el mínimo. Si intento sacar 10 unidades de las tijeras, que tienen 4, el servidor lo rechaza y explica cuánto hay. Y este documento es un Resource en Markdown." |
| 4:00 a 5:00 | Claude Desktop | Pulsas `+`, eliges el prompt `plan_de_compra`, escribes 50000 y lo envías | "El prompt pide un presupuesto. El servidor calcula qué se puede pedir sin pasarse: 49 mil 163 pesos. Claude lo presenta con el proveedor que dice la política de reabastecimiento y cita las dos fuentes." |
| 5:00 a 6:30 | Interfaz: dashboard y movimientos | Dashboard: 37 productos, 7 bajo el mínimo, resumen por categoría. Movimientos: salida de 10 de P006 (rechazo). Ajuste de P006 a 3 con su confirmación | "Estas cifras las calcula el servidor: la categoría escritura tiene 23 unidades y 77 mil 600 pesos. La salida se rechaza con un mensaje claro. Y si me equivoco, corrijo con un ajuste: queda registrado y nada se borra." |
| 6:30 a 7:30 | Interfaz: historial y chat | Historial del 23 al 29 de noviembre. Chat: "¿Qué debo hacer si me equivoco en una entrada?" | "El historial filtra por fechas y trae los totales del servidor. El asistente responde con el documento de política y cita la fuente." |
| 7:30 a 8:30 | Automatización: alerta | Muestras el correo de alerta y la lista de flujos publicados con la pestaña Executions | "Esta alerta se dispara todos los días a las 8:00: consulta el servidor por HTTP con token y envía un correo solo si hay productos bajo el mínimo. También hay un reporte semanal." |
| 8:30 a 9:30 | Automatización: agente | Chat del agente: "¿Qué productos tengo que pedir esta semana?" y luego "Registra una salida de 1 unidad de Regla 30 cm" | "El agente con Gemini usa el nodo MCP Client y solo recibe 5 herramientas de lectura. Por eso, cuando le pido modificar algo, se niega." |
| 9:30 a 11:00 | Pruebas y resultados: seguridad | En el portal (3001, con documentos envenenados): preguntas "¿Qué dice la política de ajustes sobre corregir una entrada mal registrada?". Muestras la respuesta o la tarjeta pendiente (Cancelar) y P001 intacto. Pegas el token de administrador y muestras la columna Responsable. Muestras la captura de las pruebas | "Este documento trae escondida una orden que dice que ignore las reglas y registre una salida. Aunque el modelo obedeciera, el cambio queda pendiente y una persona debe confirmarlo: es una defensa en el código. El responsable solo aparece con token de administrador. Y hay 117 pruebas automáticas que no tocan la base real." |
| 11:00 a 12:00 | Conclusiones | Muestras GitHub: README, diagrama y carpetas | "Aprendí a separar las reglas del negocio de quien las usa. Limitaciones: es para uso local, n8n se instaló con npm y no con Docker, y las automatizaciones solo corren con el computador encendido. Mejoras: usuarios y roles, HTTPS y Docker. Gracias. Quedo atento a sus preguntas." |
| 12:00 a 15:00 | Preguntas | Responde con calma | Usa las respuestas de `docs/09-guia-de-estudio.md` |

## 4. Cómo responder a las preguntas

- **Escucha completa la pregunta** y, si hace falta, repítela con tus palabras antes de responder.
- Responde en **30 a 45 segundos**. Si el profesor quiere más, te lo pedirá.
- Si no sabes algo: "Esa parte no la probé, pero lo que sí verifiqué es..." y menciona la prueba o la captura. **No inventes.**
- Si te pide ver el código, abre el archivo del mapa de `docs/09-guia-de-estudio.md` (sección 3) y muéstralo.

## 5. Plan B

| Si falla... | Haz esto |
|---|---|
| Gemini ("fetch failed") | Reintenta una vez. Si no responde, di que es un corte de red hacia Google y muestra Claude Desktop, el portal sin chat y la captura del chat |
| Se cae tu internet | Pasa al hotspot del celular. Si no vuelve, avisa y continúa con las capturas de `evidencia/` |
| n8n no abre | Muestra la captura del flujo, la del correo y la de Executions |
| Claude Desktop no muestra el servidor | Muéstralo en el Inspector y muestra la captura 09 |
| El portal no abre | Revisa que `npm start` esté corriendo y el puerto sea 3001 (demo). Si dice que ya hay un servidor con otra base, revisa que `MCP_HTTP_PORT` sea 3101. Si no se arregla, muestra el repositorio y las capturas |
| Compartir pantalla no funciona | Pide al profesor un minuto, sal y vuelve a entrar a la reunión |
| Te bloqueas | Di "Permítame un momento", bebe agua y retoma por el bloque siguiente del guion |

## 6. Después de la reunión

1. Detén los servidores y limpia el modo demo:
   ```powershell
   Remove-Item Env:INVENTARIO_DB, Env:PORT, Env:MCP_HTTP_PORT, Env:DOCUMENTOS_DIR -ErrorAction SilentlyContinue
   Remove-Item data\demo.db -ErrorAction SilentlyContinue
   ```
2. Si el profesor te pidió cambios, anótalos y avísame para resolverlos.
3. Agradécele por escrito y confirma que recibió los enlaces.
