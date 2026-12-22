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

## Reportes y recomendaciones anónimos

- `POST /api/reportes`: recibe reportes o recomendaciones anónimas y los guarda en `reportes/pendientes`.
- `GET /api/reportes-admin`: lista los últimos mensajes y requiere `Authorization: Bearer <OPINIONES_ADMIN_TOKEN>`.
- `POST /api/reportes-admin`: actualiza el estado a `pendiente`, `revision` o `resuelto` y requiere la misma clave privada.
- El formulario no solicita nombre ni correo. El servidor aplica un máximo de 3 envíos por conexión cada 60 minutos con HMAC de `OPINION_RATE_LIMIT_SECRET`; no almacena la IP original.
- La administración de reportes utiliza la variable privada `REPORTES_TOKEN`, independiente de `OPINIONES_ADMIN_TOKEN` del panel de opiniones. Debe configurarse en el entorno de ejecución de Vercel para Production (y Preview si corresponde). No se debe poner en el navegador ni en el repositorio.
- El límite de frecuencia se almacena en `reportes_control/limites` y los mensajes en `reportes/pendientes` mediante Firebase Admin SDK.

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

## Notificaciones diarias

- `GET /api/notificaciones-config`: entrega únicamente la clave pública VAPID.
- `POST /api/notificaciones`: registra, actualiza, consulta, informa actividad de cursos o elimina la suscripción del dispositivo. La autorización se realiza con un identificador aleatorio del dispositivo y un token secreto cuyo hash se guarda en Firebase.
- `POST /api/notificaciones-enviar`: ruta interna para el programador de Vercel. Exige `Authorization: Bearer <CRON_SECRET>`.
- Las suscripciones se guardan en `notificaciones/suscripciones/{id}` mediante Firebase Admin SDK. No se modifican las reglas de Firebase ni la ruta `/salas/`.
- Los cursos completados se registran desde sus páginas de finalización. Si el interruptor «Aunque haya hecho algún curso» está apagado, el recordatorio se omite en la fecha local de esa actividad.
- El horario se guarda con una zona horaria IANA del dispositivo. El selector usa intervalos de 15 minutos para ajustarse al programador de Vercel Hobby.
- El Service Worker recibe los mensajes Web Push y abre el catálogo de cursos al tocar la notificación.

Variables adicionales en Vercel (Production):

- `VAPID_PUBLIC_KEY`: clave pública Web Push; se puede exponer solo a través de la ruta de configuración.
- `VAPID_PRIVATE_KEY`: clave privada VAPID. Guardar como Secret y nunca incluirla en GitHub ni compartirla.
- `CRON_SECRET`: secreto aleatorio para autenticar el envío programado.
- `VAPID_SUBJECT`: opcional; identificador de contacto VAPID. Si se omite, se usa la URL pública de TECNOVARA.

Vercel Schedules ejecuta la ruta cada 15 minutos. En Hobby, la documentación indica un máximo de 5.000 ejecuciones mensuales y una ventana de entrega de 1 a 15 minutos; por eso el recordatorio puede llegar unos minutos después de la hora elegida. El uso mensual previsto para una ejecución cada 15 minutos es de aproximadamente 2.880 ejecuciones.

## Perfiles, amistades y verificación
- `GET /api/perfiles?action=search&q=usuario`: busca perfiles públicos por nombre de usuario.
- `GET /api/perfiles?action=profile&username=usuario`: consulta un perfil público.
- `POST /api/perfiles` con `action=register`: registra/actualiza nombre y estadísticas públicas de aprendizaje.
- Las estadísticas XP, cursos completados, semanas perfectas y racha se publican desde el navegador y son autodeclaradas; no deben considerarse certificaciones oficiales.
- La propiedad del perfil se protege con una clave aleatoria local guardada en el navegador y su hash en Firebase. Sin Authentication, la recuperación de esa clave no está disponible si se borra el almacenamiento del navegador.
- Las solicitudes y amistades se almacenan en `amistades/{usuario}`; las acciones de envío y respuesta validan la clave local del perfil.
- `GET/POST /api/verificacion-admin`: administración de insignias. Requiere `VERIFICACION_TOKEN` exactamente de 32 caracteres en Vercel. La clave nunca se entrega al navegador salvo en el formulario del panel, se transmite por HTTPS y se compara en tiempo constante.
- Panel: `/admin-verificacion/`. La administración permite otorgar o retirar la insignia `/assets/Inshig.png`.
- Configurar `VERIFICACION_TOKEN` como Environment Variable tipo Secret en Vercel para Production (y Preview si se utilizará allí), con exactamente 32 caracteres; luego hacer un nuevo deploy.

## Perfiles, amistades y verificación
- `GET /api/perfiles?action=search&q=usuario`: busca perfiles públicos por nombre de usuario.
- `GET /api/perfiles?action=profile&username=usuario`: consulta un perfil público.
- `POST /api/perfiles` con `action=register`: registra/actualiza nombre y estadísticas públicas de aprendizaje.
- Las estadísticas XP, cursos completados, semanas perfectas y racha se publican desde el navegador y son autodeclaradas; no deben considerarse certificaciones oficiales.
- La propiedad del perfil se protege con una clave aleatoria local guardada en el navegador y su hash en Firebase. Sin Authentication, la recuperación de esa clave no está disponible si se borra el almacenamiento del navegador.
- Las solicitudes y amistades se almacenan en `amistades/{usuario}`; las acciones de envío y respuesta validan la clave local del perfil.
- `GET/POST /api/verificacion-admin`: administración de insignias. Requiere `VERIFICACION_TOKEN` exactamente de 32 caracteres en Vercel.
- Panel: `/admin-verificacion/`. La administración permite otorgar o retirar la insignia `/assets/Inshig.png`.
- Configurar `VERIFICACION_TOKEN` como Environment Variable tipo Secret en Vercel para Production (y Preview si se utilizará allí), con exactamente 32 caracteres; luego hacer un nuevo deploy.


## Estudio entre amigos
- `GET /api/estudio?action=list&username=usuario&ownerKey=...`: lista salas donde el perfil participa o tiene invitación pendiente.
- `POST /api/estudio` con `action=create`: crea una sala e invita hasta 8 amistades aceptadas.
- `POST /api/estudio` con `action=accept`: acepta una invitación pendiente.
- `GET /api/estudio?action=room|messages`: consulta los datos y los últimos 80 mensajes de una sala, solo para integrantes aceptados.
- `POST /api/estudio` con `action=message`, `sync`, `leave`: envía mensajes, cambia el curso compartido (solo anfitrión) o sale/cierra la sala.
- Las salas y mensajes se guardan en `estudios/{id}` y `estudios_mensajes/{id}` mediante Firebase Admin SDK.
- Cada operación comprueba la propiedad del perfil; el servidor verifica la amistad aceptada al invitar y la pertenencia a la sala para leer o escribir.
- Los mensajes se limitan a 600 caracteres y 30 por minuto por usuario. El cliente actualiza el chat consultando la API cada 3,5 segundos; no usa WebSocket.
- La dirección del curso compartido debe ser una ruta relativa del propio sitio. La primera versión sincroniza el enlace del curso, no el desplazamiento ni el avance exacto de cada participante.
- Los reportes de usuarios se envían a `POST /api/reportes` con `tipo: usuario` y `usuario_reportado`. Se administran desde `/admin-reportes/` usando el mismo `REPORTES_TOKEN` existente.


## Reportes de usuarios y moderación
- `POST /api/reportes` acepta `tipo: usuario`, `usuario_reportado` y opcionalmente `room_id`; valida que la persona reportada pertenezca a la sala indicada.
- La respuesta de envío incluye `accessKey`, un código privado de 64 caracteres. `GET /api/reportes?accessKey=...` consulta el estado; `/consultar-reporte/` ofrece la interfaz para hacerlo.
- El panel `/admin-reportes/` usa `REPORTES_TOKEN` y permite suspender un perfil, levantar la suspensión y expulsar a un usuario de la sala asociada al reporte.
- Las suspensiones se guardan en `perfiles_publicos/{username}/moderation` y se aplican en las APIs sociales y de salas; los perfiles suspendidos no aparecen en el directorio.
- Los mensajes de la sala asociada se pueden consultar desde el panel mediante `GET /api/reportes-admin?action=messages&roomId=...` (hasta los últimos 200 mensajes). Solo responde tras validar `REPORTES_TOKEN`.
- Las acciones administrativas se registran en `moderation_history` con acción, usuario, sala, reporte y fecha.
