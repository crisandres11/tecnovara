# Conexión de TECNOVARA Dashboard con ChatGPT

## Estado de esta primera etapa

Esta API implementa el intercambio de un código de un solo uso por un permiso de lectura limitado al perfil que lo autorizó. No requiere Firebase Authentication: utiliza la clave de propietario ya existente en `tecnovara-profile-owner`, que nunca se envía a ChatGPT.

Rutas: `POST /api/chatgpt-dashboard` (API de vinculación/sincronización) y `POST /api/mcp` (servidor MCP Streamable HTTP para ChatGPT).

### Acciones

- `create-code`: llamada desde TECNOVARA. Requiere `username` y `ownerKey`; comprueba el hash de propietario en `perfiles_publicos/{username}`. Genera un código aleatorio de 16 caracteres hexadecimales, válido durante 5 minutos y de un solo uso. Limita la generación a una solicitud cada 30 segundos por perfil.
- `exchange`: llamada servidor a servidor desde el conector/plugin. Recibe un código aleatorio de 64 bits y devuelve un token aleatorio de 256 bits. Limita los intentos de canje a 12 por minuto y dirección de origen; solo guarda un hash de esa dirección para aplicar el límite. El código se reclama mediante una transacción atómica y no puede canjearse dos veces.
- `dashboard`: requiere `Authorization: Bearer <access_token>`. Devuelve únicamente estadísticas públicas del perfil y los datos de aprendizaje sincronizados para ese mismo perfil.
- `sync`: llamada desde TECNOVARA con la clave de propietario. Guarda cursos completados/en progreso, fecha de última actividad y fecha individual de finalización por curso.
- `revoke`: llamada desde TECNOVARA con la clave de propietario. Revoca todos los tokens del perfil.\n\n### Herramientas MCP\n\nEl servidor `/api/mcp` expone `connect_tecnovara` (canjea el código de un solo uso), `get_tecnovara_dashboard` (lee el perfil vinculado) y `disconnect_tecnovara` (revoca el token de esa sesión). Cada sesión MCP usa un identificador aleatorio; Firebase guarda solo el hash del identificador y el hash del token. Las sesiones caducan a los 30 días y el token de lectura a los 90 días.

### Almacenamiento Firebase

- `chatgpt_dashboard/codes/{sha256(code)}`
- `chatgpt_dashboard/tokens/{sha256(access_token)}`
- `chatgpt_dashboard/users/{username}/{sha256(access_token)}`
- `chatgpt_dashboard/data/{username}`
- `chatgpt_dashboard/code_rate/{username}`
- `chatgpt_dashboard/exchange_rate/{sha256(direccion_de_origen)}`

Los códigos y tokens en claro no se almacenan en Firebase. Los códigos tienen 64 bits de entropía y los intentos de canje se limitan para dificultar la adivinación. El token de acceso se muestra una sola vez al servicio de conexión y nunca se devuelve desde la API del navegador.

### Límites conocidos que deben resolverse en las siguientes etapas

1. La API no vincula todavía reportes anónimos a perfiles. No expone reportes a ChatGPT para evitar revelar reportes de otras personas.
2. Las fechas individuales se registran desde las páginas de finalización que cargan el sincronizador. Las finalizaciones antiguas no tienen fecha histórica recuperable; solo se podrán mostrar como completadas sin atribuirles una fecha.
3. La sincronización se ejecuta desde el panel de aprendizaje y desde las páginas de finalización integradas. Los datos enviados desde el navegador son autodeclarados y no constituyen certificaciones.
4. La interfaz de conexión y el servidor MCP ya están añadidos. Falta empaquetar/instalar el plugin privado y verificar la conexión desde ChatGPT.
5. El token expira a los 90 días. El usuario puede revocar todas las conexiones desde TECNOVARA.

### Pruebas necesarias antes de producción

- El propietario correcto puede generar un código y otro perfil no puede hacerlo.
- Un código expira a los 5 minutos y solo se canjea una vez, incluso ante dos canjes simultáneos.
- Un token solo lee los datos del perfil vinculado.
- Un token revocado o vencido no permite consultar el Dashboard.
- Un perfil no puede sincronizar ni revocar datos de otro perfil.
- Los valores no permitidos y los IDs de curso desconocidos se descartan. Los IDs permitidos deben coincidir con `data-course` en las páginas reales de finalización.
- Las rutas de opiniones, reportes, amistades y administración no se modifican.

### Seguridad

- No colocar `ownerKey`, `REPORTES_TOKEN`, credenciales de Firebase ni tokens administrativos en el plugin.
- El permiso del conector es de solo lectura (`dashboard:read`).
- CORS no sustituye la autenticación; las acciones del navegador verifican también la clave de propietario en el servidor.
- La interfaz final debe guardar el token en el almacenamiento seguro de credenciales del conector, no en localStorage ni en el código fuente.
