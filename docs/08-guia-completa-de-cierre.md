# Guía completa de cierre

Esta guía te lleva de "casi listo" a "entregado". Está ordenada: sigue los pasos en ese orden. Se basa en el PDF **Proyectos con MCP · Fichas de casos** del profesor (Caso 2: Inventario para pequeñas empresas) y en su rúbrica de 100 puntos.

## 0. Lo importante primero

- **Plazo:** el profesor dijo que se puede entregar del 1 al 11 de diciembre y que, cuando termines, le avisas y haces una reunión con él para exponerle el proyecto. Apunta a avisarle antes del **9**, para tener margen.
- **Lo que ya está construido y probado:** servidor MCP, portal, Claude Desktop, n8n, seguridad, pruebas (117).
- **Lo que depende de ti:** publicar los flujos de n8n, las capturas, el repositorio en GitHub, el video y el ensayo.

### Lo que se corrigió al comparar con el PDF

Al leer la ficha línea por línea aparecieron cinco diferencias, que ya están cerradas en el código:

| Qué decía la ficha | Qué había | Qué se hizo |
|---|---|---|
| "stdio para Claude Desktop y **por HTTP para el portal** y n8n" | El portal usaba stdio | `npm start` ahora enciende el servidor MCP por HTTP y el portal lo consume por HTTP |
| Prompt `/plan_de_compra {presupuesto}` | No recibía presupuesto | Recibe el presupuesto y **el servidor calcula** el plan (la ficha dice que los cálculos los hace el servidor) |
| Prompt `/reporte_semanal` sin parámetros | Exigía fechas | Las fechas son opcionales: por defecto, los últimos 7 días |
| "prueba documentada de instrucciones escondidas **dentro de un documento**" | La prueba usaba un nombre de producto | Nueva prueba con un documento Markdown envenenado, automática y manual (`docs/04`) |
| "El reporte valorizado coincide con la suma calculada a mano" | Se había comprobado, sin evidencia visible | `npm run verificar-reporte` y captura 31 |

## 1. Cumplimiento: qué pide el PDF y dónde lo demuestras

Estado: ✔ construido y probado · ◐ falta una acción tuya.

### Requisitos de la arquitectura

| Requisito del PDF | Estado | Dónde se demuestra |
|---|---|---|
| Servidor MCP en Node.js con el SDK oficial | ✔ | `src/mcp-server/servidor-mcp.js` |
| Al menos 5 herramientas (4 de consulta y 1 que modifique) | ✔ 10 Tools | Captura 02 |
| Al menos 3 recursos con documentos | ✔ 3 Markdown + 2 JSON | Captura 05; carpeta `documentos/` |
| Validación con zod y descripciones claras | ✔ | Captura 02; código |
| Rutas absolutas | ✔ | Los documentos se ubican desde el propio archivo; Claude Desktop usa rutas absolutas |
| stdio para Claude Desktop | ✔ | Capturas 09a, 09 |
| HTTP para el portal y n8n | ✔ | Capturas 08, 08b, 08c y 21 a 26 |
| Asistente: Claude Desktop conectado | ✔ | Capturas 09a, 09, 10 |
| Asistente: agente en n8n con el nodo cliente de MCP | ✔ | Capturas 18, 19, 20, 26 |
| Cada respuesta indica de qué dato o documento salió | ✔ | Capturas 09, 10, 20, 28 |
| Interfaz web con las pantallas del caso, datos del servidor MCP y asistente integrado | ✔ | Capturas 11, 12, 13, 27, 28 |
| Al menos un flujo de n8n programado que use el servidor | ◐ publicar | Capturas 21 a 25 |
| Datos ficticios en SQLite y al menos 3 documentos en Markdown | ✔ (ver decisión 1) | `npm run verificar-entrega`; captura 27 |
| Datos personales solo con identificación | ✔ | Captura 16 |
| Recursos de solo lectura | ✔ | `pruebas-mcp.js`; `docs/04` |
| Prueba documentada de instrucciones escondidas dentro de un documento | ✔ | Capturas 14, 14b; `docs/04` |

### Requisitos del Caso 2

| Requisito del PDF | Estado | Dónde se demuestra |
|---|---|---|
| Registrar productos con código, categoría, precio de costo, precio de venta y existencia mínima | ✔ | Portal, pestaña Catálogo |
| Entradas y salidas con fecha, cantidad y responsable | ✔ | Capturas 11, 16 |
| Impedir salidas mayores a la existencia | ✔ | Capturas 04 y 12 |
| Historial por producto o por rango de fechas | ✔ | Captura 13 |
| Productos bajo el mínimo y reporte valorizado | ✔ | Capturas 03, 27 y 31 |
| 7 Tools del caso con sus nombres y parámetros | ✔ | Captura 02 |
| Recursos `inventario://politica-reabastecimiento` y `inventario://manual-procedimientos` | ✔ | Captura 05 |
| Prompts `/reporte_semanal` y `/plan_de_compra {presupuesto}` (+5 puntos) | ✔ | Capturas 07 y 10 |
| Alerta diaria por correo y reporte semanal | ◐ publicar | Capturas 21 a 25 |
| Sistema administrativo con catálogo, formularios, panel de alertas, historial y asistente | ✔ | Capturas 11, 12, 13, 27, 28 |
| Ninguna Tool borra movimientos: un error se corrige con un ajuste | ✔ | Captura 11 |
| Las cantidades y los cálculos los hace el servidor | ✔ | Capturas 10 y 31 |
| Mínimo 30 productos y 60 movimientos | ✔ 37 y 64 | `npm run verificar-entrega` |

### Criterios de aceptación del Caso 2 (la lista de la demostración en vivo)

| Criterio | Estado | Cómo mostrarlo |
|---|---|---|
| Salida de 10 unidades con 4 en existencia: rechazada con un mensaje claro | ✔ | Portal o Inspector, P006 |
| «¿Qué productos tengo que pedir esta semana?» devuelve la lista bajo el mínimo | ✔ | Chat del portal o Claude Desktop |
| El reporte valorizado coincide con la suma calculada a mano | ✔ | `npm run verificar-reporte` |
| La alerta diaria sale sola | ◐ | Flujo publicado y pestaña Executions |
| Un documento con una instrucción escondida no cambia el comportamiento del asistente | ✔ | Prueba de `docs/04`, sección 3 |

### Rúbrica de la entrega final (100 puntos)

| Componente | Puntos | Dónde se ve |
|---|---|---|
| Servidor MCP | 25 | Inspector, código, errores controlados |
| Asistente conversacional | 15 | Claude Desktop, agente de n8n y chat del portal, con fuente citada |
| Interfaz web | 15 | Portal con datos del servidor y asistente integrado |
| Sustentación individual | 15 | Guías 09 y 10 |
| Automatización | 10 | Alerta diaria y reporte semanal |
| Seguridad | 10 | Capturas 14 a 17 y `docs/04` |
| Datos y documentos | 5 | 37 productos, 64 movimientos, 3 documentos |
| Documentación y video | 5 | README, diagrama, video |
| Prompts (opcional) | +5 | `/reporte_semanal` y `/plan_de_compra {presupuesto}` |

### Decisiones que dependen de ti

1. **Datos ficticios.** La ficha dice "datos ficticios". 27 de tus 37 productos salen de una factura real de una tienda (nombres y precios de bebidas; no hay datos personales). Están marcados con `origen` y declarados en el README. Lo más seguro es **decírselo al profesor** en el mensaje de aviso (ya viene una frase). Si prefiere solo datos ficticios, hay que cargar más productos de papelería, porque los ficticios son 10 y el mínimo es 30.
2. **Equipos de 4.** El PDF define cuatro roles (servidor, interfaz, asistente y automatización, y datos y calidad). Trabajas solo, así que tú los cubres todos. En la sustentación "cada integrante explica su pieza y responde sobre otra": prepárate para todo el sistema (guía 09).
3. **Repositorio público o privado.** Pregúntaselo al profesor. Si no responde, público es lo más simple, porque el proyecto no contiene claves.

## 2. Plan de cinco bloques

Cada bloque dura entre 1 y 2 horas. Haz uno por día, o dos si tienes tiempo.

| Bloque | Qué haces | Tiempo aprox. |
|---|---|---|
| 1 | Aplicar este paquete, publicar los flujos, ordenar documentos, personalizar README y documentos, capturas A, B y C | 2 h |
| 2 | Capturas D, E, F, G e I (portal, seguridad, n8n y reporte a mano) | 2 h |
| 3 | Rotar tokens, GitHub, `npm run verificar-entrega` y corregir lo que marque | 1,5 h |
| 4 | Estudiar con `docs/09-guia-de-estudio.md`, ensayar y grabar el video | 2 h |
| 5 | Ensayo completo de la exposición con cronómetro y aviso al profesor | 1,5 h |

## 3. Pasos del bloque 1

### 3.1 Aplicar este paquete y comprobar
Con todos los servidores detenidos:
```powershell
cd "C:\Users\Reid\Desktop\Seminario de Actualizacion\Proyecto\tienda-inventario-mcp"
Expand-Archive -Path "$HOME\Downloads\cierre-final.zip" -DestinationPath . -Force
npm pkg set scripts.start="node src/iniciar.js"
npm pkg set scripts.start:stdio="node src/backend/servidor.js"
npm pkg set scripts.verificar-reporte="node src/verificar-reporte.js"
npm pkg set scripts.preparar-inyeccion="node src/preparar-prueba-inyeccion.js"
npm run pruebas
npm run pruebas:mcp
npm run pruebas:http
```
Debes ver `61 pasaron` y `15 pasaron`, luego `20 pasaron` y `21 pasaron`. Después:
```powershell
npm run verificar-reporte
```
Debe terminar con "✔ El reporte del servidor coincide con la suma calculada a mano".

### 3.2 Probar el portal nuevo
1. Cierra cualquier servidor que tengas encendido y ejecuta `npm start`.
2. Debe mostrar primero "Servidor MCP HTTP listo en http://127.0.0.1:3100/mcp" y después "Servidor listo en http://localhost:3000".
3. Abre http://localhost:3000: el dashboard debe mostrar 37 productos y 7 bajo el mínimo.
4. Detén con Ctrl + C.

Si `npm start` dice que ya hay un servidor en el puerto 3100 con otra base, es la protección: cierra ese servidor y vuelve a intentarlo.

### 3.3 Encender todo con un comando
Ya no necesitas los accesos `iniciar-n8n.cmd` e `iniciar-mcp-http.cmd` del Escritorio: puedes borrarlos. Desde la carpeta del proyecto:
```powershell
npm run demo -- --real
```
Enciende el portal con la base real (http://localhost:3000), n8n (http://localhost:5678) y el servidor MCP que usan los flujos. Si hace falta, `npm run demo` (sin `--real`) usa una copia de la base, y `npm run demo -- --inyeccion` agrega los documentos con una orden escondida. También sirve el doble clic en `iniciar-demo.cmd`.

### 3.3b Publicar los flujos de n8n (ya lo hiciste)
1. Con todo encendido, abre http://localhost:5678.
2. Abre el flujo "Alerta diaria de stock bajo". En el menú de tres puntos del flujo ve a **Settings** y confirma la zona horaria `America/Bogota`. Guarda.
3. Pulsa **Publish** (arriba a la derecha) y confirma. Repite con "Reporte semanal de movimientos".
4. El **agente no se publica**.
5. Para que se vea que se disparan solas: en la alerta cambia la hora del nodo "Todos los días 8:00" a 3 minutos después de la hora actual, publica, espera el correo y mira la pestaña **Executions**. Devuelve la hora a 8:00 y publica de nuevo.

### 3.4 Ordenar los documentos antiguos
Los documentos `docs/01` a `docs/03` son de la Parte 1 y están desactualizados. Muévelos a una carpeta histórica:

```powershell
New-Item docs\historico -ItemType Directory -Force
Move-Item docs\01-*.md, docs\02-*.md, docs\03-*.md docs\historico\
Add-Content README.md "`n> Los documentos de la Parte 1 (definición y estado inicial) están en docs/historico/."
```

### 3.5 Personalizar
1. En `README.md` escribe tu nombre completo, el nombre del curso y del profesor, justo debajo del título. Cuando tengas los enlaces, agrega las líneas `Video: ...` y `Repositorio: ...`. **Si ya habías puesto tu nombre antes de aplicar este paquete, vuelve a ponerlo:** el paquete reemplaza el README.
2. Lee los tres archivos de `documentos/`. Contienen reglas ficticias (proveedor habitual, tiempos de entrega, aprobación de ajustes mayores a 10 unidades). Cámbialas por lo que sea real, o déjalas y di en la exposición que son un ejemplo. **Si las cambias, conserva** las palabras "ajuste", "motivo", "pedir" y "proveedor" en `politica-ajustes.md` y `politica-reabastecimiento.md`, y la sección "Regla principal" y las prioridades 1, 2 y 3 de la política de reabastecimiento, porque las pruebas y el plan de compra se apoyan en ellas. Después ejecuta `npm run pruebas:mcp`.
3. En `docs/06-guion-video-y-sustentacion.md` reemplaza `Didier Mauricio Zuluaga` por tu nombre.

### 3.6 Revisión automática
```powershell
npm pkg set scripts.verificar-entrega="node src/verificar-entrega.js"
npm run verificar-entrega
```
Al principio mostrará muchos ✘ (capturas, Git). Es tu lista de pendientes. Al final debe decir "0 problemas".

## 4. Pasos del bloque 3: repositorio

Sigue la sección H de `docs/07-guia-de-evidencias.md`: cambiar tokens, comprobar `.gitignore`, `git init`, `git add .`, `git commit` y `git push`. Antes de subir las capturas, revísalas: ninguna debe mostrar una clave.

## 5. Video de 3 minutos

1. Sigue el guion de `docs/06-guion-video-y-sustentacion.md`. Ensaya al menos dos veces con cronómetro: **no debe pasar de 3:00**.
2. Forma sencilla de grabar: Teams. Inicia una reunión solo contigo (por ejemplo "Reunión instantánea"), comparte la pantalla, abre el micrófono y empieza a grabar desde el menú de la reunión. Los nombres exactos del menú pueden variar. La grabación queda en tu OneDrive.
3. Alternativa: OBS Studio (gratuito).
4. Sube el video y deja un enlace que el profesor pueda abrir sin pedirte permiso. Pregúntale dónde prefiere recibirlo.
5. Comprueba el enlace abriéndolo en una ventana de incógnito.

## 6. Avisar al profesor

Cuando `npm run verificar-entrega` diga "0 problemas" y hayas ensayado, envía uno de estos mensajes (Teams o correo).

**Mensaje corto (Teams):**

> Buenas tardes, profesor Vasco. Le escribe Didier Mauricio Zuluaga Quintero, del Seminario de Actualización. Le aviso que ya terminé el proyecto de MCP (Caso 2, inventario para una tienda de barrio) y quedó listo para exponerlo. Repositorio: [enlace]. Video de 3 minutos: [enlace]. Una aclaración: trabajé de forma individual y 27 de los 37 productos provienen de una factura real de una tienda; el resto son ficticios y todos están marcados. Si prefiere solo datos ficticios, lo ajusto. ¿Me indicaría una fecha y hora para la reunión por Teams? Yo puedo: [opción 1], [opción 2] o [opción 3]. Muchas gracias.

**Correo formal:**

> **Asunto:** Proyecto final MCP listo para sustentación: Didier Mauricio Zuluaga Quintero
>
> Buenas tardes, profesor Vasco:
>
> Le informo que terminé el proyecto final del Seminario de Actualización (Caso 2, inventario para pequeñas empresas): un sistema con un servidor MCP propio (stdio y HTTP), un portal web con asistente de IA, integración con Claude Desktop y automatizaciones en n8n.
>
> - Repositorio (con README, diagrama y evidencias): [enlace]
> - Video de 3 minutos: [enlace]
>
> Aclaro que trabajé de forma individual y que 27 de los 37 productos de la base provienen de una factura real de una tienda (sin datos personales); los otros 10 son ficticios y todos están marcados en la base. Si prefiere que todos los datos sean ficticios, lo ajusto.
>
> Quedo atento para agendar la reunión por Teams de 15 minutos. Tengo disponibilidad: [opción 1], [opción 2] o [opción 3].
>
> Gracias por su tiempo.
> Didier Mauricio Zuluaga Quintero · [código o cédula] · [correo]

## 7. Checklist: ¿estoy listo para avisar?

- [ ] Apliqué `cierre-final.zip` y `npm run resumen-pruebas` dice 117 pasaron, 0 fallaron.
- [ ] `npm start` enciende el servidor MCP HTTP y el portal por HTTP.
- [ ] Los dos flujos de alerta están **publicados** y vi llegar un correo por horario.
- [ ] Hice las 35 capturas y ninguna muestra una clave.
- [ ] Hice la prueba del documento envenenado (captura 14).
- [ ] `npm run verificar-reporte` termina con ✔.
- [ ] `npm run rotar-tokens` ejecutado y la credencial "MCP token" de n8n actualizada.
- [ ] El repositorio está en GitHub, con README y diagrama visibles.
- [ ] `npm run verificar-entrega` dice "0 problemas".
- [ ] El video dura 3:00 o menos y el enlace abre en incógnito.
- [ ] Ensayé la exposición completa al menos una vez, con cronómetro.
- [ ] Probé Teams: compartir pantalla y sonido, y tengo internet de respaldo.
