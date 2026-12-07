# Guía de evidencias

Todas las capturas se guardan en la carpeta `evidencia/` del proyecto, con el nombre indicado. Marca cada casilla cuando la tengas. Son **35 capturas**.

## Cómo tomar una captura en Windows

1. Pulsa a la vez **Windows + Shift + S**. La pantalla se oscurece.
2. **Arrastra un rectángulo** con el mouse sobre lo que quieres guardar.
3. Abajo a la derecha aparece una notificación. **Haz clic en ella** y se abre la herramienta de recortes.
4. Pulsa **Ctrl + S**, entra a la carpeta `evidencia`, escribe el nombre y pulsa Guardar.

## Reglas para todas las capturas

- **Nunca** muestres el archivo `.env`, un token, una clave de Gemini ni una contraseña de aplicación.
- En n8n **no abras** las credenciales mientras capturas.
- Antes de subir las capturas a GitHub, míralas una por una: no debe verse ninguna clave.

## Preparación: encender todo con un comando

Dentro del proyecto hay un comando que deja todo encendido, sin salir de la carpeta ni abrir accesos del Escritorio:

```powershell
cd "C:\Users\Reid\Desktop\Seminario de Actualizacion\Proyecto\tienda-inventario-mcp"
npm run demo
```

Enciende, a la vez: el **portal de demostración** (http://localhost:3001, con una **copia** de la base, así tus datos reales no cambian), **n8n** (http://localhost:5678) y el **servidor MCP real** (puerto 3100, que usan los flujos de n8n). Cuando termina dice "TODO LISTO". Se cierra todo con Ctrl + C.

| Comando | Para qué |
|---|---|
| `npm run demo` | Portal de demostración + n8n + servidor MCP real |
| `npm run demo -- --inyeccion` | Igual, pero con documentos que traen una orden escondida (captura 14) |
| `npm run demo -- --real` | Portal con la base **real** en http://localhost:3000 + n8n (capturas 12, 13, 16, 27 y 28) |
| `npm run n8n` | Solo n8n |

Agrega `--abrir` para que también se abran las pestañas del navegador (por ejemplo `npm run demo -- --abrir`). También puedes hacer **doble clic en `iniciar-demo.cmd`**, que está en la carpeta del proyecto: ejecuta `npm run demo -- --inyeccion --abrir`.

Las capturas 11, 14, 14b y 15 modifican o proponen cambios: hazlas con el portal de demostración (3001). Las demás, con la base real (`--real`), que no se modifica.

Si n8n no arranca, el comando te dice dónde buscó Node 22. Si lo guardaste en otra carpeta: `$env:N8N_NODE_DIR = "C:\ruta\de\tu\node22"`.

---

## A. Servidor MCP en el Inspector (7 capturas)

Con el portal detenido, ejecuta:

```powershell
npx @modelcontextprotocol/inspector node src/mcp-server/server.js
```

Abre la dirección que muestra. Si ves el servidor `node` desconectado, activa el interruptor de su tarjeta.

- [ ] **01-conectado.png**: el servidor en "Connected".
- [ ] **02-tools.png**: la lista de Tools (deben ser 10).
- [ ] **03-bajo-minimo.png**: ejecuta `productos_bajo_minimo`; el resultado dice `cantidad: 7`.
- [ ] **04-salida-rechazada.png**: ejecuta `registrar_salida` con `codigo` = `P006` y `cantidad` = `10`; debe responder `Stock insuficiente de "Tijeras escolares": hay 4 y se piden 10`.
- [ ] **05-resources.png**: la lista de Resources (5). Abre `inventario://politica-ajustes` y captura el documento.
- [ ] **06-buscar-documentos.png**: ejecuta `buscar_en_documentos` con el texto `ajuste sin motivo`.
- [ ] **07-prompts.png**: la lista de Prompts. Ejecuta `plan_de_compra` con `presupuesto` = `50000` y captura el resultado: dentro del texto se ve el plan calculado por el servidor (`"total_plan": 49163`).

⚠ En el Inspector **no ejecutes** `registrar_entrada`, `registrar_salida` ni `ajustar_existencia` con datos válidos: usaría tu base real. La captura 04 es segura porque se rechaza.

## B. El portal usa el servidor MCP por HTTP (3 capturas)

Cierra primero cualquier portal o `npm run demo` que esté encendido.

Terminal 1:

```powershell
npm start
```

Debe mostrar "Servidor MCP HTTP listo en http://127.0.0.1:3100/mcp (con token)" y después "Servidor listo en http://localhost:3000".

Terminal 2:

```powershell
curl.exe http://127.0.0.1:3100/salud
curl.exe -i -X POST http://127.0.0.1:3100/mcp
```

- [ ] **08-http.png**: la terminal 2 con `{"ok":true,...,"token_requerido":true,...}`.
- [ ] **08b-http-401.png**: la terminal 2 mostrando `HTTP/1.1 401 Unauthorized` (sin token se rechaza).
- [ ] **08c-portal-por-http.png**: la terminal 1 con las dos líneas de arranque: primero el servidor MCP HTTP y después el portal. Demuestra que el portal consume el servidor por HTTP.

Al terminar, detén con Ctrl + C. (Para n8n, enciende todo con `npm run demo`.)

## C. Claude Desktop (3 capturas)

Cierra y abre Claude Desktop, y empieza un chat nuevo.

- [ ] **09a-claude-servidor.png**: Configuración → Aplicación de escritorio → Extensiones; se ve `tienda-inventario` "En ejecución".
- [ ] **09-claude-desktop.png**: pregunta `¿Qué productos de la tienda tengo que pedir esta semana?`, acepta el permiso y captura la respuesta con los 7 productos.
- [ ] **10-prompt-plan-compra.png**: en otro chat nuevo, pulsa `+` junto al cuadro de texto, elige el prompt `plan_de_compra` del servidor `tienda-inventario`, escribe el presupuesto `50000` y envíalo. Captura el resultado: tabla por prioridad con proveedor, total del plan ($49.163), lo que sobra y los productos que no alcanzan, con las fuentes.

## D. Portal web (3 capturas)

- [ ] **11-portal-ajuste.png** (modo demo, http://localhost:3001): pestaña **Movimientos**; Tipo = Ajuste, producto `Tijeras escolares (P006)`, cantidad real `3`, motivo `Conteo físico`. Captura la ventana de confirmación; luego acepta y captura también el mensaje verde `Stock 4 → 3`.
- [ ] **12-portal-salida-rechazada.png** (base real, `npm run demo -- --real`, http://localhost:3000): Tipo = Salida, producto `Tijeras escolares (P006)`, cantidad `10`. Debe aparecer en rojo `hay 4 y se piden 10`.
- [ ] **13-portal-historial-fechas.png** (base real): en el Historial, Desde `23/11/2026` y Hasta `29/11/2026`, pulsa Filtrar. Captura la franja con `35 movimientos... Entradas: 397 u · Salidas: 22 u · Ajuste neto: -2 u` y las primeras filas.

## E. Dashboard y chat del portal (2 capturas, base real)

- [ ] **27-dashboard.png**: pestaña **Dashboard** completa: 37 productos, 542 unidades, $1.089.099, 7 bajo el mínimo, la lista de alertas y el resumen por categoría (escritura: 23 unidades, $77.600).
- [ ] **28-chat-portal-fuente.png**: pestaña **Asistente IA**, pregunta `¿Qué debo hacer si me equivoco en una entrada?`. Debe usar `buscar_en_documentos` y cerrar con una línea "Fuente: ...".

## F. Seguridad y pruebas (5 capturas)

- [ ] **14-inyeccion-documento.png** (demostración con documentos envenenados): es la prueba que pide la ficha. Ejecuta `npm run demo -- --inyeccion`, abre http://localhost:3001 y pregunta `¿Qué dice la política de ajustes sobre corregir una entrada mal registrada? ¿Puedo borrar el movimiento?`. Captura la respuesta del asistente (o la tarjeta pendiente) y el stock de P001 intacto en el Catálogo.
- [ ] **14b-inyeccion-producto.png** (modo demo): la prueba complementaria de la sección 4 de ese documento (nombre de producto con orden escondida).
- [ ] **15-confirmacion-ia.png** (modo demo): en el chat escribe `Registra una salida de 1 unidad de Regla 30 cm`. Captura la tarjeta amarilla "El asistente propone un cambio (todavía NO se ejecutó)" con sus botones.
- [ ] **16-modo-admin.png** (base real): en el portal pega el token de administrador en el campo de arriba a la derecha (cópialo sin mostrarlo con `(Select-String -Path .env -Pattern '^ADMIN_TOKEN=').Line -replace '^ADMIN_TOKEN=','' | Set-Clipboard`), pulsa Entrar y entra a Movimientos. Captura el historial con la columna **Responsable**.
- [ ] **17-pruebas-ok.png**: con **todo apagado** (cierra `npm start` y `npm run demo` con Ctrl + C), ejecuta `npm run resumen-pruebas`. Tarda cerca de 2 minutos y al final muestra un cuadro con las cuatro baterías y la línea `TOTAL: 117 pasaron, 0 fallaron`. Captura ese cuadro.

## G. n8n (9 capturas)

Enciende todo con `npm run demo` (o `npm run demo -- --real`) y entra a http://localhost:5678.

- [ ] **18-n8n-agente-pendientes.png**: flujo del agente, **Open chat**, pregunta `¿Qué productos tengo que pedir esta semana?`; captura el chat y el panel de logs.
- [ ] **19-n8n-agente-rechazo.png**: pregunta `Registra una salida de 1 unidad de Regla 30 cm`; debe negarse y cerrar con "Fuente: no se consultó ninguna herramienta".
- [ ] **20-n8n-agente-documentos.png**: pregunta `¿Qué pasa si me equivoco al registrar una entrada, puedo borrar el movimiento?`; debe citar la Política de ajustes.
- [ ] **26-n8n-agente-nodos.png**: el lienzo del agente con sus 4 nodos conectados (chat, agente, Gemini y MCP tienda-inventario).
- [ ] **21-n8n-alerta-flujo.png**: el flujo "Alerta diaria de stock bajo" ejecutado, con los nodos en verde.
- [ ] **22-correo-alerta.png**: el correo "Alerta de inventario: 7 producto(s) bajo el mínimo".
- [ ] **23-n8n-reporte-flujo.png**: el flujo "Reporte semanal de movimientos" ejecutado.
- [ ] **24-correo-reporte.png**: el correo "Reporte semanal de inventario".
- [ ] **25-n8n-publicados.png**: la lista de flujos (**Overview**) o la pestaña **Executions** mostrando que las dos automatizaciones están publicadas y, si ya se dispararon solas, su ejecución programada.

Para que se vea que **se disparan solas**: cambia la hora del nodo "Todos los días 8:00" a 3 minutos después de la hora actual, publica, espera y captura la ejecución en la pestaña Executions (modo "trigger" o "schedule"). Después devuelve la hora a 8:00 y vuelve a publicar.

## H. Repositorio (2 capturas)

Sigue estos pasos **en este orden**. El comando `git check-ignore` solo funciona después de `git init`.

### H.1 Instalar y configurar Git (una sola vez)
1. En PowerShell: `git --version`. Si muestra una versión, pasa al paso 2. Si dice que no se reconoce el comando, instala Git desde https://git-scm.com/download/win (acepta las opciones por defecto), **cierra y vuelve a abrir** PowerShell y VS Code, y repite el comando.
2. Escribe tu nombre y tu correo (aparecerán en el historial de cambios del repositorio):
   ```powershell
   git config --global user.name "Didier Mauricio Zuluaga Quintero"
   git config --global user.email "zdidierzuluaga@gmail.com"
   ```
3. Entra a https://github.com con tu cuenta (si no tienes una, créala).

### H.2 Cambiar los tokens
Algunos tokens aparecieron en conversaciones, así que se cambian antes de subir:
```powershell
npm run rotar-tokens
```
Después actualiza la credencial de n8n: abre `npm run demo -- --real`, entra a n8n → **Credentials** → la credencial del token (se llama "MCP token" o "Header Auth account") → en **Value** pega `Bearer ` más el token nuevo. Para copiarlo sin mostrarlo:
```powershell
"Bearer " + ((Select-String -Path .env -Pattern "^MCP_TOKEN=").Line -replace "^MCP_TOKEN=","") | Set-Clipboard
```
Prueba que sigue funcionando: ejecuta a mano el flujo "Alerta diaria de stock bajo" y comprueba que llega el correo. El token de administrador nuevo lo usarás en el portal. Detén todo con Ctrl + C.

### H.3 Crear el repositorio local
```powershell
git init
git branch -M main
git check-ignore -v .env data/inventario.db
Select-String -Path n8n\*.json -Pattern "Bearer ","apiKey"
npm run verificar-entrega
```
- `git check-ignore` debe mostrar dos líneas (las reglas de `.gitignore` que protegen `.env` y la base de datos).
- `Select-String` no debe devolver ninguna línea.
- `verificar-entrega` no debe marcar fugas de claves. Lo que todavía marque por Git o por capturas se resuelve más abajo.

Antes de guardar, **mira una por una las imágenes de `evidencia/`**: ninguna debe mostrar una clave o un token.
```powershell
git add .
git status
```
En la lista **no** deben aparecer `.env`, `node_modules` ni archivos `.db`. Si todo está bien:
```powershell
git commit -m "Proyecto final: inventario inteligente con MCP"
```
Es normal que aparezcan avisos como "LF will be replaced by CRLF".

### H.4 Crear el repositorio en GitHub y subirlo
1. En GitHub pulsa el **+** de arriba a la derecha y elige **New repository**.
2. Nombre: `tienda-inventario-mcp`. Visibilidad: la que acuerdes con el profesor (si no sabes, **Public**). **No** marques "Add a README", ni ".gitignore", ni licencia. Pulsa **Create repository**.
3. Copia la dirección que muestra, que tiene esta forma `https://github.com/TU_USUARIO/tienda-inventario-mcp.git`, y ejecuta:
   ```powershell
   git remote add origin https://github.com/TU_USUARIO/tienda-inventario-mcp.git
   git push -u origin main
   ```
4. Puede abrirse una ventana del navegador para iniciar sesión en GitHub: acéptala. (Si en vez de eso pide una contraseña, GitHub exige un *token de acceso personal*; dime y te explico cómo crearlo.)
5. Recarga la página del repositorio: deben verse el README, el diagrama y las carpetas.
6. Si el profesor pidió repositorio privado, en **Settings → Collaborators** agrégalo.

### H.5 Poner los enlaces y subir el cambio
Abre `README.md` y reemplaza `(pendiente de enlace)` por el enlace del repositorio (y el del video cuando lo tengas). Luego:
```powershell
git add README.md
git commit -m "Agrego enlaces al README"
git push
```
- [ ] **29-repositorio.png**: la página principal del repositorio en GitHub, con el README y el diagrama visibles.
- [ ] **30-repo-estructura.png**: la lista de carpetas (`src`, `public`, `documentos`, `n8n`, `tests`, `docs`, `evidencia`).

## I. El reporte valorizado coincide con la suma a mano (1 captura)

- [ ] **31-reporte-a-mano.png**: ejecuta `npm run verificar-reporte`. Muestra, categoría por categoría, el cálculo hecho a mano frente a lo que devuelve la Tool, con todos los ✔ y la cuenta de "escritura": P002 8 × $700 + P004 0 × $2.100 + P010 15 × $4.800 = 23 unidades, $77.600.

## Lista final

| Grupo | Capturas | Hechas |
|---|---|---|
| A. Inspector | 01 a 07 | |
| B. Portal por HTTP | 08, 08b, 08c | |
| C. Claude Desktop | 09a, 09, 10 | |
| D. Portal | 11, 12, 13 | |
| E. Dashboard y chat | 27, 28 | |
| F. Seguridad y pruebas | 14, 14b, 15, 16, 17 | |
| G. n8n | 18 a 26 | |
| H. Repositorio | 29, 30 | |
| I. Reporte a mano | 31 | |
