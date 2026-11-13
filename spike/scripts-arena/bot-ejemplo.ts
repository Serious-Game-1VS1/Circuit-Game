/**
 * Jugador automático de ejemplo/prueba de la arena: ensayo y error con el CLI (como un estudiante sin pistas).
 * Uso:  npx tsx scripts-arena/bot-ejemplo.ts --jugador A [--arena carpeta] [--invertir]
 * Habla con el daemon del jugador por HTTP, igual que `arena.ts`. Solo lee el texto de `estado`.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const i = (n: string) => process.argv.indexOf(`--${n}`);
const id = process.argv[i("jugador") + 1]!;
const dir = i("arena") >= 0 ? process.argv[i("arena") + 1]! : readFileSync(join(import.meta.dirname, "partidas", "ultima.txt"), "utf8").trim();
const invertir = i("invertir") >= 0;
const { puerto } = JSON.parse(readFileSync(join(dir, `jugador-${id}.json`), "utf8")) as { puerto: number };
const cmd = async (c: string) => { const t = await (await fetch(`http://127.0.0.1:${puerto}`, { method: "POST", body: c })).text(); console.log(`[${id}] > ${c}\n${t}`); return t; };
const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

await cmd("listo");
let e = await cmd("estado");
while (!e.includes("fase: jugando") && !e.includes("FIN")) { await dormir(1000); e = await cmd("estado"); }
while (!e.includes("FIN DE LA PARTIDA") && !e.includes("ANULADA")) {
  const zonas = [...e.matchAll(/Zona (\d+) · .*SIN REPARAR[\s\S]*?Gaveta[^:]*: (.*)/g)];
  if (zonas.length === 0) { e = await cmd(e.includes("despachar") ? "despachar" : "esperar 2").then(() => cmd("estado")); continue; }
  const [, z, gav] = zonas[0]!;
  let opts = gav!.trim().split(/\s{2,}/);
  if (invertir) opts = opts.reverse();
  const cadena = /Cadena desde el \+: (.*?)\s{2}\(/.exec(e)?.[1];
  if (cadena) opts = opts.flatMap((o) => cadena.split(" → ").map((_, k) => `${k + 1}:${o}`)); // ensayo y error en cada hueco
  for (const o of opts) {
    let r = await cmd(`probar ${z} ${o}`);
    while (r.includes("RECHAZADO") && r.includes("espera")) { await dormir(Number(/espera ([\d.]+) s/.exec(r)![1]) * 1000 + 100); r = await cmd(`probar ${z} ${o}`); }
    if (r.includes("CORRECTO")) break;
  }
  e = await cmd("estado");
}
console.log(`[${id}] terminó`);
