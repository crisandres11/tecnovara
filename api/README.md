# API de Opiniones y valoraciones

Esta API se ejecuta como una función serverless de Vercel.

## Variables privadas de entorno

Configurar en Vercel (Production, Preview y Development según corresponda):

- `FIREBASE_DATABASE_URL`: URL de Firebase Realtime Database.
- `FIREBASE_SERVICE_ACCOUNT_JSON`: JSON completo de una cuenta de servicio de Firebase con permisos necesarios para la base de datos.
- `OPINION_RATE_LIMIT_SECRET`: secreto aleatorio de al menos 32 caracteres, usado como clave HMAC para crear identificadores no reversibles de conexión. No reutilizar contraseñas ni credenciales de Firebase.

No guardar credenciales, claves privadas ni archivos de cuenta de servicio en GitHub o en el código del navegador.

## Rutas

- `GET /api/opiniones`: devuelve comentarios publicados y resúmenes combinados de la ruta histórica `valoraciones/{curso}/{uid}` con los comentarios aprobados.
- `POST /api/opiniones`: recibe una puntuación de 1 a 5. Si el comentario está vacío, guarda la puntuación directamente en `valoraciones/{curso}/{uid}`; si hay comentario, lo guarda en `opiniones/pendientes`.
- `POST /api/opiniones-admin`: la moderación aprueba o rechaza comentarios. Al aprobar, sincroniza la puntuación del comentario con el registro histórico del mismo UID y curso.

## Unificación de datos

- Los votos históricos en `valoraciones/{curso}/{uid}` se conservan y forman parte del promedio.
- Cada visitante utiliza el identificador local `tecnovara-uid`, compartido entre los formularios del sitio.
- Al aprobar un comentario nuevo, su puntuación reemplaza la valoración anterior del mismo UID y curso.
- El cálculo combinado cuenta una sola puntuación por UID y curso para los comentarios nuevos con UID. Los comentarios aprobados antiguos que no tienen UID se mantienen como registros independientes, porque no es posible asociarlos con seguridad a un voto histórico.
- La API no expone los UID en las respuestas públicas.
- Los resúmenes incluyen total, promedio y distribución de estrellas por curso, además del resumen general.

## Protección de envíos

- No requiere Firebase App Check ni reCAPTCHA.
- Valida el origen, tipo de contenido, tamaño, curso, alias, comentario opcional, UID y puntuación en el servidor.
- Incluye un campo trampa (`website`) para descartar bots sencillos.
- Limita a 3 envíos por conexión cada 60 minutos. El límite se aplica mediante una transacción de Realtime Database para manejar envíos simultáneos.
- La IP original no se guarda. Se usa un HMAC con `OPINION_RATE_LIMIT_SECRET` como identificador de límite; ese identificador permanece en `opiniones_control/limites` y se actualiza cuando vuelve a enviar esa conexión.

Estas medidas reducen el spam básico, pero no son una defensa infalible: redes compartidas pueden compartir el límite y bots más sofisticados pueden evitar un campo trampa. El control de origen/CORS no sustituye la autenticación.

## Esquema de datos

Los comentarios enviados contienen `curso`, `alias`, `comentario`, `estrellas`, `uid` y `fecha_envio`. El comentario puede estar vacío cuando se trata de una valoración rápida. Los comentarios no se publican automáticamente ni aceptan una fecha de publicación desde el navegador. La fecha pública se asigna al aprobar manualmente el registro.

El control de frecuencia se almacena por separado en `opiniones_control/limites`. El Admin SDK lo escribe en el servidor; no es necesario permitir acceso desde el navegador.

## Pruebas antes de producción

1. Una puntuación sin comentario debe guardarse en `valoraciones/{curso}/{uid}` y aparecer en el promedio.
2. Una puntuación con comentario debe quedar pendiente y no aumentar el promedio hasta ser aprobada.
3. Al aprobarla, debe publicarse el comentario y reemplazarse la puntuación anterior del mismo UID y curso, sin duplicarla.
4. Al rechazarla, el comentario no debe publicarse.
5. Los votos históricos deben seguir apareciendo en los resúmenes.
6. `/salas/` y sus reglas no deben modificarse.
