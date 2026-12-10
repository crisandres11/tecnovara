# Programador de recordatorios de TECNOVARA

Este Worker sustituye el Cron de Vercel. Se ejecuta una vez por minuto y llama a la ruta privada que ya procesa las suscripciones en Vercel:

`POST https://tecnovara.vercel.app/api/notificaciones-enviar`

## Configuración

1. Crea un Worker en Cloudflare llamado `tecnovara-recordatorios`.
2. Despliega este Worker usando `wrangler.toml`.
3. En Cloudflare, abre el Worker y entra en **Settings → Variables and Secrets**.
4. Añade `TECNOVARA_CRON_SECRET` como **Secret**. Su valor debe ser exactamente el mismo que el de `CRON_SECRET` en Vercel. No lo publiques ni lo compartas.
5. Confirma que el Cron Trigger `* * * * *` está activo. Si el secreto se añadió después del primer despliegue, vuelve a desplegar o crea una nueva versión para aplicar la configuración.

También puedes establecer el secreto con Wrangler desde la carpeta del proyecto:

`npx wrangler secret put TECNOVARA_CRON_SECRET --config cloudflare-worker/wrangler.toml`

## Comportamiento

- El Worker no guarda suscripciones ni preferencias.
- Firebase sigue siendo la base de datos.
- Vercel conserva la lógica de selección de usuarios, zona horaria, actividad y envío Web Push.
- El secreto se envía únicamente en la cabecera Authorization al endpoint privado.
- El Worker registra solo resultados agregados, nunca endpoints Push ni claves de suscripción.

## Frecuencia y precisión

El Cron Trigger usa `* * * * *` (cada minuto). Cloudflare ejecuta los Cron Triggers en UTC; la conversión a la hora local de cada persona sigue realizándose en la API de TECNOVARA mediante su zona horaria IANA.

La ejecución cada minuto permite aceptar horas como `23:48`, pero no garantiza entrega exacta al segundo: puede existir una pequeña demora de ejecución, red o del servicio Push.

En el plan Workers Free, Cloudflare publica 100.000 solicitudes diarias, 5 Cron Triggers por cuenta y 10 ms de CPU por ejecución programada. Este Worker realiza una sola solicitud saliente por minuto y deja el trabajo de Firebase/Web Push a Vercel.

Documentación: https://developers.cloudflare.com/workers/configuration/cron-triggers/
