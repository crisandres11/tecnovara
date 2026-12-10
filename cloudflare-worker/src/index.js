export default {
  async scheduled(controller, env) {
    if (!env.TECNOVARA_CRON_SECRET) {
      throw new Error("Falta configurar el secreto TECNOVARA_CRON_SECRET.");
    }

    const response = await fetch("https://tecnovara.vercel.app/api/notificaciones-enviar", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + env.TECNOVARA_CRON_SECRET,
        "Accept": "application/json"
      }
    });

    const responseText = await response.text();
    if (!response.ok) {
      console.error("[TECNOVARA scheduler] Vercel respondió", response.status);
      throw new Error("La API de recordatorios respondió HTTP " + response.status);
    }

    let result = {};
    try { result = JSON.parse(responseText); } catch {}
    console.log("[TECNOVARA scheduler]", JSON.stringify({
      cron: controller.cron,
      status: response.status,
      total: result.total,
      enviadas: result.enviadas,
      omitidas: result.omitidas,
      errores: result.errores
    }));
  }
};
