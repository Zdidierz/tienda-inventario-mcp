# Arquitectura, seguridad y pruebas (Parte 1)

## Cómo se comunican las piezas

    Navegador (interfaz propia: dashboard, catálogo, movimientos, chat)
         |  HTTP
         v
    Backend Express (Node.js)
         |-- Endpoints propios -----+
         |-- Asistente de IA        |
         |     |                    |
         |     v                    v
         |   Gemini (API gratuita)  Cliente MCP
         |     decide qué Tool         |  stdio
         |     usar                    v
         +-------------------------> Servidor MCP propio
                                       |-- 7 Tools ---> SQLite (productos y movimientos)
                                       +-- 2 Resources -> catálogo y reporte

Flujo del chat: el usuario escribe una instrucción, el backend la envía a Gemini junto con
la lista de Tools, Gemini decide cuál usar, el cliente MCP la ejecuta en el servidor MCP,
el servidor lee o modifica SQLite y el resultado vuelve a Gemini, que redacta la respuesta.
La interfaz muestra esa respuesta y, debajo, cada Tool que se ejecutó con sus argumentos
y su resultado, para comprobar que no es una simulación.

Flujo de formularios y tablas: no pasan por la IA. Cada botón llama a un endpoint del
backend y este ejecuta la misma Tool (o lee el mismo Resource) por el cliente MCP.
Así el sistema sigue funcionando aunque se agote la cuota gratuita de Gemini.

## Tools (7)
- registrar_producto: crea un producto con stock inicial 0.
- consultar_producto: busca por nombre o código.
- actualizar_producto: cambia nombre, categoría, precios, mínimo o estado (activo).
- registrar_movimiento: entrada o salida; es la única forma de cambiar el stock.
- consultar_stock_bajo: productos con existencias por debajo del mínimo.
- historial_movimientos: movimientos con filtros por producto, tipo y límite.
- generar_reporte_inventario: unidades, valor a costo y a venta, utilidad potencial y
  resumen por categoría.

## Resources (2)
- inventario://catalogo: lista completa de productos.
- inventario://reporte: reporte de existencias.
Un Resource es información de referencia que se lee sin ejecutar acciones; por eso el
catálogo se lee como Resource y las operaciones que cambian datos son Tools.

## Fuente de datos
Base de datos SQLite local (data/inventario.db) con dos tablas, productos y movimientos.
Los precios se guardan en pesos enteros.

## Seguridad y validaciones
- Doble validación: esquemas zod en cada Tool del servidor MCP y restricciones CHECK en la
  base de datos (stock no negativo, cantidad mayor que cero, código único).
- Consultas SQL parametrizadas, sin concatenar texto del usuario.
- El stock solo cambia por movimientos, dentro de una transacción.
- No existe borrado físico: los productos se desactivan.
- Cada endpoint toma solo los campos permitidos; los extras se ignoran.
- Tamaño máximo de petición de 10 KB; JSON inválido se rechaza con HTTP 400.
- Chat limitado a 500 caracteres y 10 mensajes por minuto, lo que también protege la cuota.
- El servidor escucha solo en 127.0.0.1.
- La clave de Gemini está en .env, que no se sube a ningún repositorio.
- La interfaz inserta los datos con textContent, así que un nombre con código HTML se
  muestra como texto y no se ejecuta.
- Las respuestas de error al usuario no revelan detalles internos.

## Pruebas
El script tests/pruebas-formales.js (comando: npm run pruebas) ejecuta 35 comprobaciones:
11 casos válidos, 12 inválidos y 12 de seguridad. Resultado actual: 35 pasaron, 0 fallaron.

## Límites conocidos (se trabajan en la Parte 2)
- No hay autenticación ni roles: cualquiera con acceso al computador usa el sistema.
- El límite del chat se guarda en memoria y se reinicia al reiniciar el servidor.
- La IA depende de la cuota del plan gratuito de Gemini.
- Las existencias se modifican solo con datos digitados; la carga automática desde la
  factura del proveedor queda como mejora.