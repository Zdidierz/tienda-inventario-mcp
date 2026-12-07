# Política de ajustes de inventario

> Documento de ejemplo del proyecto (reglas ficticias para el caso de estudio). Versión 1.0.

## Para qué sirve un ajuste
Un ajuste corrige la diferencia entre lo que dice el sistema y lo que realmente hay en el estante (conteo físico), o corrige un movimiento mal registrado. **Un ajuste no borra nada**: queda como un movimiento nuevo de tipo "ajuste", con su fecha, su motivo y su responsable.

## Regla principal
Ningún movimiento se borra ni se modifica. Si se registró una entrada o una salida por error, no se elimina: se hace un ajuste que deja la existencia en el valor correcto y se explica el motivo.

## Datos obligatorios de un ajuste
- Código del producto.
- La diferencia en unidades: positiva si faltaba mercancía en el sistema, negativa si sobraba. Una diferencia de cero no es un ajuste.
- **Motivo**, siempre. Un ajuste sin motivo se rechaza.
- Responsable de quien lo hace.

## Cuándo se hace un ajuste
- Después de un conteo físico con diferencias.
- Cuando se detecta un error de digitación en una entrada o una salida.
- Por pérdida, robo o daño comprobado que no se registró como salida.

## Aprobación
Los ajustes mayores a 10 unidades deben ser aprobados por el administrador de la tienda antes de registrarse. Los menores pueden hacerlos el encargado del inventario.

## Cambios que hace el asistente de IA
El asistente solo registra cambios cuando el usuario los pide de forma explícita y siempre pide confirmación antes de ejecutarlos.
