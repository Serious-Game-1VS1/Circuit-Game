/* global process, console, fetch, AbortSignal */
// Prueba de humo del envío a Supabase: manda UNA partida ficticia (demo: true) a la RPC registrar_partida.
// Uso (PowerShell):  $env:DOCENTE_API_URL="https://<PROJECT_REF>.supabase.co/rest/v1/rpc/registrar_partida"; $env:DOCENTE_API_APIKEY="<PUBLISHABLE_KEY>"; node docente-supabase/probar.mjs
// Uso (bash):        DOCENTE_API_URL=... DOCENTE_API_APIKEY=... node docente-supabase/probar.mjs
// Solo imprime el código HTTP y un resumen del cuerpo de la respuesta: nunca la URL ni las claves.
const url = process.env.DOCENTE_API_URL?.trim();
const apikey = process.env.DOCENTE_API_APIKEY?.trim();
const token = process.env.DOCENTE_API_TOKEN?.trim();
if (!url || !apikey) {
  console.error("Faltan DOCENTE_API_URL o DOCENTE_API_APIKEY en el entorno.");
  process.exit(2);
}

const ahora = new Date();
const id = `${ahora.toISOString().replace(/[-:]/g, "").slice(0, 15)}-PRUEBA`; // mismo formato que los ids del árbitro
const payload = {
  schema: "circuitsync.partida", version: 1, modo: "agregado",
  partida: {
    id, sala: "PRUEBA", sesion: null, nivel: 1, demo: true, inicio: ahora.toISOString(), fin: ahora.toISOString(),
    fase: "fin", ganador: "A", motivo: "prueba",
    jugadores: [
      { estacion: "A", despachados: 1, quemadas: 0, repasar: [], podMs: [9000] },
      { estacion: "B", despachados: 0, quemadas: 1, repasar: [{ zona: "radar", circuito: "led", fallos: 1, quemadas: 1 }], podMs: [] },
    ],
  },
};

try {
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(process.env.DOCENTE_API_FORMATO === "supabase-p" ? {
      p: { partida: { id, sala: "PRUEBA", sesion_codigo: null, nivel: "1", demo: true, inicio: ahora.toISOString(), fin: ahora.toISOString(), fase: "fin", ganador: "A", motivo: "prueba" },
        jugadores: [{ estacion: "A", alias: "PRUEBA-A", despachados: 1, quemadas: 0, pod_ms: [9000], abandono: false }, { estacion: "B", alias: "PRUEBA-B", despachados: 0, quemadas: 1, pod_ms: [], abandono: false }] } }
      : { payload }),
    signal: AbortSignal.timeout(10_000),
  });
  const texto = (await r.text()).replaceAll(apikey, "<APIKEY>");
  console.log(`HTTP ${r.status} · partida ${id}`);
  console.log(`respuesta: ${texto.slice(0, 300)}`);
  process.exitCode = r.ok ? 0 : 1;
} catch (e) {
  console.error(`sin respuesta: ${e?.name === "TimeoutError" ? "tiempo límite" : e?.cause?.code ?? e?.name}`); // sin el mensaje: puede llevar la URL
  process.exitCode = 1;
}
