# Manual de procedimientos de inventario

> Documento de ejemplo del proyecto (procedimientos ficticios para el caso de estudio). Versión 1.0.

## Principios
- Todo cambio en las existencias queda registrado como un movimiento con fecha, cantidad y responsable.
- Los movimientos **nunca se borran ni se editan**. Si hay un error, se corrige con un ajuste (ver la política de ajustes).
- Las cifras (totales, valores, faltantes) las calcula el sistema, no se hacen a mano.

## Registrar una entrada
Se usa cuando llega mercancía. Datos obligatorios: código del producto, cantidad (entero positivo) y **proveedor**. Se recomienda indicar el responsable de quien recibió. La existencia aumenta en la cantidad recibida.

## Registrar una salida
Se usa por ventas, bajas por daño o consumo interno. Datos obligatorios: código del producto y cantidad. Se indica el motivo. **No se permite una salida mayor a la existencia disponible**: el sistema la rechaza y explica cuántas unidades hay.

## Registrar un producto nuevo
Se registra con código, nombre, categoría, precio de costo, precio de venta y existencia mínima. Empieza con 0 unidades; las existencias se cargan con una entrada.

## Alertas de existencia baja
Un producto está bajo el mínimo cuando su existencia es menor que la existencia mínima. La lista de productos bajo el mínimo se consulta a diario y es la base del plan de compra semanal.

## Datos personales
El único dato personal que maneja el sistema es el nombre del responsable de cada movimiento. Solo se muestra a quien se identifica como administrador y no debe compartirse fuera de la tienda.

## Reportes
- **Reporte valorizado**: unidades y valor del inventario al costo y a precio de venta, y utilidad potencial.
- **Reporte semanal**: entradas, salidas y ajustes de los últimos 7 días, más los productos bajo el mínimo.
