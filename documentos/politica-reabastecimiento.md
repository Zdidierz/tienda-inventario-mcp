# Política de reabastecimiento

> Documento de ejemplo del proyecto (reglas ficticias de la tienda para el caso de estudio). Versión 1.0.

## Objetivo
Evitar quedarse sin mercancía y no acumular inventario que no rota. Esta política dice cuándo hay que pedir y a quién.

## Cuándo se debe pedir
Un producto se debe pedir cuando su existencia es **menor que su existencia mínima**. La existencia mínima de cada producto está en el catálogo. Un producto con existencia igual al mínimo todavía no se pide, pero se vigila.

## Cuánto se debe pedir
- Como mínimo, la cantidad que falta para llegar a la existencia mínima (columna "faltante" de la lista de productos bajo el mínimo).
- Se recomienda pedir un poco más que el faltante en los productos de alta rotación (gaseosas, aguas y jugos), para no volver a pedir la semana siguiente.
- Un producto con existencia 0 se pide primero: es una venta perdida.

## Prioridad de los pedidos
1. Productos con existencia 0.
2. Productos con existencia menor a la mitad del mínimo.
3. Productos que están apenas por debajo del mínimo.

## Proveedores y tiempos de entrega
| Categoría | Proveedor habitual | Tiempo de entrega aproximado |
|---|---|---|
| Gaseosas, jugos, aguas, maltas, energizantes | Distribuidor de bebidas de la zona | 2 días hábiles |
| Papelería y útiles (escritura, cuadernos, papel, archivo, útiles) | Distribuidora Escolar | 5 días hábiles |

## Revisión
El inventario bajo el mínimo se revisa **todos los días** (alerta diaria) y el plan de compra se arma **una vez por semana**. Los pedidos los autoriza el administrador de la tienda.
