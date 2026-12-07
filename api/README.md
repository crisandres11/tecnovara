# API de La Opinión I

Esta API está diseñada para ejecutarse como una función serverless de Vercel.

## Variables privadas de entorno

Configurar en Vercel (Production, Preview y Development según corresponda):

- `FIREBASE_DATABASE_URL`: URL de Firebase Realtime Database.
- `FIREBASE_SERVICE_ACCOUNT_JSON`: JSON completo de una cuenta de servicio de Firebase con permisos necesarios para la base de datos.

No guardar credenciales, claves privadas ni archivos de cuenta de servicio en GitHub o en el código del navegador.

## Rutas

- `GET /api/opiniones`: devuelve únicamente registros de `opiniones/publicadas`, con un máximo de 100.
- `POST /api/opiniones`: valida y guarda un registro en `opiniones/pendientes`.

## Protección de envíos

Cada POST exige un token Firebase App Check válido en la cabecera `X-Firebase-AppCheck`. La web debe inicializar Firebase App Check y enviar ese token antes de habilitar el formulario.

El control de origen/CORS no sustituye la autenticación ni App Check. App Check tampoco reemplaza un límite de frecuencia persistente; antes de abrir los envíos al público debe añadirse y probarse una estrategia de limitación de abuso.

## Esquema de datos

Los envíos pendientes contienen `curso`, `alias`, `comentario`, `estrellas` y `fecha_envio`. La API no publica automáticamente ni acepta una fecha de publicación desde el navegador. La fecha pública se asigna al aprobar manualmente el registro.

## Estado

Esta API es una primera implementación de backend. No habilitar el formulario ni anunciar recepción de opiniones hasta configurar las variables privadas, App Check, reglas de Firebase y pruebas de integración.
