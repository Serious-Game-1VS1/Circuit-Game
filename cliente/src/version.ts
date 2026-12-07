/**
 * Versión del juego (el commit con el que se compiló). El menú la muestra y, si el sitio ya publicó otra, la página se
 * recarga sola: una pestaña abierta desde antes se quedaba con el juego viejo. En desarrollo es «local» y no hace nada.
 */
declare const __COMMIT__: string;
export const VERSION = typeof __COMMIT__ === "string" ? __COMMIT__ : "local";

type Memoria = Pick<Storage, "getItem" | "setItem">;
/** ¿Recargar? Si tras recargar sigue la versión vieja (caché del CDN), no vuelve a intentarlo hasta pasado un minuto. */
export function debeRecargar(actual: string, publicada: unknown, memoria: Memoria, ahora = Date.now()): boolean {
  if (actual === "local" || typeof publicada !== "string" || !publicada || publicada === actual) return false;
  try {
    const [cual, cuando] = (memoria.getItem("cs.recarga") ?? "").split("|");
    if (cual === publicada && ahora - Number(cuando) < 60_000) return false;
    memoria.setItem("cs.recarga", `${publicada}|${ahora}`);
  } catch { return false; } // sin memoria no hay forma de cortar un bucle
  return true;
}

/** Compara con /version.json y recarga solo si `enMenu` (nunca a mitad de una partida ni con un panel abierto). */
export async function actualizarSiHayNueva(enMenu: () => boolean): Promise<void> {
  if (VERSION === "local") return;
  try {
    const r = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) return;
    const { commit } = (await r.json()) as { commit?: unknown };
    if (enMenu() && debeRecargar(VERSION, commit, sessionStorage)) location.reload();
  } catch { /* sin red: se queda como está */ }
}
