# Privacidad · declaración preliminar

App Gastos busca ayudar a organizar movimientos personales a partir de fuentes autorizadas. Este documento describe el diseño actual y sus objetivos. No constituye asesoramiento legal ni certificación de cumplimiento.

## Qué ocurre hoy

La demo usa datos sintéticos. No hay servicio web desplegado, registro de usuarios ni base de datos financiera. Si el titular ejecuta la CLI con una credencial, el programa envía a Mercado Pago el token de autorización y los parámetros necesarios para la consulta o generación solicitada. El proveedor puede conservar el reporte según sus propias condiciones.

La CLI procesa CSV y PDF en memoria, sin guardar filas en disco ni enviarlas a servicios de análisis. En el resumen mensual solo muestra entidad, moneda, período, cantidad de movimientos y resultado. El diagnóstico omite esos datos privados y conserva el estado o código de error. La salida local puede incluir IDs técnicos y recuentos. El sistema puede mostrar a otros procesos la ruta local pasada por argumento. La terminal, sus transcripciones y los archivos de entorno que cree el usuario pueden persistir. El asistente de PowerShell entrega el token al proceso hijo mediante su entorno. Al terminar, cerrá la sesión y eliminá cualquier copia local que hayas creado.

## Diseño previsto

Se prevé procesar fechas, importes, monedas, referencias, comercios, contrapartes y datos mínimos de cuentas y tarjetas. La lectura de correos y adjuntos requerirá consentimiento. El permiso de lectura del buzón puede superar el alcance del filtro de mensajes financieros. Esa diferencia deberá explicarse al conectar la cuenta.

Antes de habilitar persistencia se deberán definir plazos por tipo de dato, cifrar credenciales, aislar usuarios y limitar la retención de originales. Se prevé descartar cuerpos y adjuntos tras la extracción, permitir desconexión y borrado y documentar la expiración de respaldos. Estas funciones aún no están implementadas.
