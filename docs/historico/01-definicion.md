# Inventario Inteligente para Tienda de Barrio con MCP (Parte 1)

## Planteamiento del problema
Una tienda de barrio lleva su inventario de forma manual. Cuando llega un pedido de un
proveedor, cada producto se registra uno por uno, lo que toma tiempo y produce errores en
las existencias. Además, la tienda debe prepararse para la facturación electrónica, para lo
cual necesita información digital confiable de sus productos y movimientos.

## Objetivo
Construir un sistema de inventario donde un asistente de inteligencia artificial consulte y
modifique el inventario mediante un servidor MCP conectado a una base de datos SQLite, con
una interfaz web propia para operar y supervisar las existencias.

## Alcance de la Parte 1
- Servidor MCP propio en Node.js (transporte stdio) con base de datos SQLite.
- 7 Tools: registrar_producto, consultar_producto, actualizar_producto,
  registrar_movimiento, consultar_stock_bajo, historial_movimientos y
  generar_reporte_inventario.
- 2 Resources: inventario://catalogo e inventario://reporte.
- Backend Express que actúa como cliente MCP y se comunica con Gemini (API gratuita).
- Interfaz web propia: dashboard de existencias, catálogo, formularios, alertas de stock
  bajo, historial de movimientos y chat con un panel que muestra las Tools MCP ejecutadas.
- Validaciones y seguridad básica (ver docs/03-arquitectura-y-seguridad.md).
- Pruebas automáticas: 35 comprobaciones que se ejecutan con npm run pruebas.

## Fuente de datos
El inventario se cargó con los productos de una factura electrónica real de un proveedor de
bebidas de la tienda: 33 líneas que corresponden a 27 productos distintos y 391 unidades.
Los datos se transcribieron a un archivo CSV y un script de importación los carga por la API
del backend, es decir, a través de las mismas Tools MCP y con sus mismas validaciones.
Los precios de venta, las categorías y los stocks mínimos son provisionales, porque no
vienen en la factura y la tienda debe confirmarlos.

## Fuera de alcance de la Parte 1
Emisión de factura electrónica ante la DIAN, lectura automática de la factura del proveedor
(archivo XML o fotografía), autenticación y roles, punto de venta, reportes de rentabilidad
y formulario de edición de productos en la interfaz.

## Flujo principal
1. El usuario escribe una instrucción en el chat o usa los formularios de la interfaz.
2. El backend envía el mensaje a Gemini junto con las Tools disponibles.
3. Gemini decide qué Tool usar y el cliente MCP la ejecuta en el servidor MCP.
4. El servidor lee o modifica SQLite y devuelve el resultado.
5. La interfaz muestra la respuesta y las herramientas MCP que se ejecutaron.