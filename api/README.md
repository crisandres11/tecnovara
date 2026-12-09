# API de La Opinión I

Esta API se ejecuta como una función serverless de Vercel.

## Variables privadas de entorno

Configurar en Vercel (Production, Preview y Development según corresponda):

- `FIREBASE_DATABASE_URL`: URL de Firebase Realtime Database.
- `FIREBASE_SERVICE_ACCOUNT_JSON`: JSON completo de una cuenta de servicio de Firebase con permisos necesarios para la base de datos.
- `OPINION_RATE_LIMIT_SECRET`: secreto aleatorio de al menos 32 caracteres, usado como clave HMAC para crear identificadores no reversibles de conexión. No reutilizar contraseñas ni credenciales de Firebase.

No guardar credenciales, claves privadas ni archivos de cuenta de servicio en GitHub o en el código del navegador.

## Rutas

- `GET /api/opiniones`: devuelve únicamente registros de `opiniones/publicadas`, con un máximo de 100.
- `POST /api/opiniones`: valida y guarda un registro en `opiniones/pendientes`.

## Protección de envíos

- No requiere Firebase App Check ni reCAPTCHA.
- Valida el origen, tipo de contenido, tamaño, curso, alias, comentario y puntuación en el servidor.
- Incluye un campo trampa (`website`) para descartar bots sencillos.
- Limita a 3 envíos por conexión cada 60 minutos. El límite se aplica mediante una transacción de Realtime Database para manejar envíos simultáneos.
- La IP original no se guarda. Se usa un HMAC con `OPINION_RATE_LIMIT_SECRET` como identificador de límite; ese identificador permanece en `opiniones_control/limites` y se actualiza cuando vuelve a enviar esa conexión.

Estas medidas reducen el spam básico, pero no son una defensa infalible: redes compartidas pueden compartir el límite y bots más sofisticados pueden evitar un campo trampa. El control de origen/CORS no sustituye la autenticación.

## Esquema de datos

Los envíos pendientes contienen `curso`, `alias`, `comentario`, `estrellas` y `fecha_envio`. La API no publica automáticamente ni acepta una fecha de publicación desde el navegador. La fecha pública se asigna al aprobar manualmente el registro.

El control de frecuencia se almacena por separado en `opiniones_control/limites`. El Admin SDK lo escribe en el servidor; no es necesario permitir acceso desde el navegador.

## Estado

El formulario envía opiniones a la cola de pendientes. No publicar registros automáticamente. Antes de anunciar la recepción, probar un envío real, verificar que aparezca solo en `opiniones/pendientes`, y confirmar que `GET /api/opiniones` siga devolviendo exclusivamente `opiniones/publicadas`.
