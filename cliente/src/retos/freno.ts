/** Ejercicio «freno»: pintar tres resistencias y aguantar con ellas (meterlas o sacarlas) mientras la pila cambia de voltaje. */
import { mA, VERDE_MIN, zonaLuz, type EjercicioVisto } from "../../../spike/src/engine/ejercicios";
import { buscador, chispas, chispazo, creaTabla, dibujaResis, franjas, humo, luz, ohmios, pintaFranja, resistencia, valor, voltios, type Bandas, type Mesa, type Vista } from "./dibujo";

type Freno = Extract<EjercicioVisto, { tipo: "freno" }>;
const CX = [64, 164, 264];
const METAS = ["Mete o saca tus resistencias para que la luz siga en verde aunque la pila cambie.", "Más rápido, cinco cambios y voltajes más altos.", "Sin aviso del siguiente voltaje: mira la pila y reacciona."];

export function freno(raiz: HTMLElement, ej: Freno, mesa: Mesa): Vista {
  raiz.innerHTML = `<section id="pintar">
    <p class="caja meta">Pinta las tres resistencias del pedido: toca una franja y un color. Sabrás si quedaron bien cuando las uses.</p>
    <div class="pedido" id="pedido" aria-label="Resistencias del pedido"></div>
    <svg class="escena" id="resis" viewBox="0 0 328 106" aria-label="Resistencia para pintar"></svg>
    <div class="tabla" id="tabla" aria-label="Tabla de colores: cifra y multiplicador"></div>
    <button id="listas" disabled>¡A aguantar!</button>
  </section>
  <section id="atasco" hidden>
    <p class="caja meta" id="meta"></p>
    <svg class="escena" id="tubo" viewBox="0 0 328 244" aria-label="Tubo de cargas con tus tres resistencias, y una luz"></svg>
    <div class="zonas" id="zonas"><span data-z="poca">Poca</span><span data-z="justa">Justa</span><span data-z="mucha">Demasiada</span></div>
    <progress id="aguanta" max="${ej.olas.length * ej.dur}" value="0" aria-label="Avance de la ronda"></progress>
    <p role="status" id="dice"></p>
    <button id="juega">¡Empezar!</button>
  </section>`;
  const $ = buscador(raiz), fx = chispazo(), largo = ej.olas.length * ej.dur;
  const pt = { r: [0, 1, 2].map((): Bandas => [null, null, null]), q: 0, sel: 0 };
  const nueva = () => ({ dentro: [true, true, true], corre: false, t: 0, calor: 0, verde: 0, quemada: false, hecho: false });
  let j = nueva(), avance = 0, quemas = 0, resultado = "";
  const malas = () => ej.pedido.map((r, k) => valor(pt.r[k]!) !== r);
  const ver = (id: "pintar" | "atasco") => { $("pintar").hidden = id !== "pintar"; $("atasco").hidden = id !== "atasco"; };

  function pintaResis() {
    $("pedido").querySelectorAll("button").forEach((x, k) => {
      x.classList.toggle("sel", k === pt.q); x.setAttribute("aria-pressed", String(k === pt.q));
      x.innerHTML = `${ej.pedido[k]} Ω<svg viewBox="-40 -9 80 18" aria-hidden="true"><path d="M-40 0h80" stroke="#9a9a9a" stroke-width="3"/><rect x="-26" y="-9" width="52" height="18" rx="7" fill="url(#barro)"/>${resistencia(pt.r[k]!, 52, 18)}</svg>`;
    });
    $("resis").innerHTML = dibujaResis(pt.r[pt.q]!, pt.sel, `Pinta la de ${ej.pedido[pt.q]} Ω`);
    $("tabla").classList.toggle("mult", pt.sel === 2);
    $<HTMLButtonElement>("listas").disabled = pt.r.flat().includes(null);
  }
  franjas($<SVGElement>("resis"), (k) => { pt.sel = k; }, pintaResis);
  [0, 1, 2].forEach((k) => {
    const b = document.createElement("button"); b.type = "button";
    b.onclick = () => { pt.q = k; pt.sel = Math.max(0, pt.r[k]!.indexOf(null)); pintaResis(); };
    $("pedido").append(b);
  });
  creaTabla($("tabla"), (n) => {
    const completa = !pt.r[pt.q]!.includes(null);
    mesa.sonar("pieza");
    pt.sel = pintaFranja(pt.r[pt.q]!, pt.sel, n);
    // al terminar una resistencia, salta a la siguiente que falte
    const otra = [1, 2].map((k) => (pt.q + k) % 3).find((k) => pt.r[k]!.includes(null));
    if (!completa && !pt.r[pt.q]!.includes(null) && otra !== undefined) { pt.q = otra; pt.sel = pt.r[otra]!.indexOf(null); }
    pintaResis();
  });

  $("tubo").innerHTML = `
    <rect width="328" height="34" fill="#2a3152"/><text id="vol" x="12" y="23" font-size="18" fill="#ffcf5c"></text><text id="luego" x="316" y="22" text-anchor="end" font-size="13" fill="#a6aec9"></text>
    <text id="serie" x="164" y="56" text-anchor="middle" font-size="12" fill="#f2ecdd"></text>
    <rect y="68" width="328" height="88" fill="#27405c"/><path d="M0 68h328M0 156h328" stroke="#4d7196" stroke-width="4"/>
    <g id="flujo" pointer-events="none"></g><g id="tres" pointer-events="none"></g>
    ${CX.map((x, k) => `<rect x="${x - 47}" y="71" width="94" height="82" rx="6" fill="transparent" stroke="#6f93ba" stroke-opacity=".5" stroke-dasharray="3 4" data-k="${k}" tabindex="0" role="button"/>`).join("")}
    <g id="bombillo"></g>
    <text id="amp" x="316" y="204" text-anchor="end" font-size="20" fill="#6cc8ff"></text><text x="316" y="222" text-anchor="end" font-size="11" fill="#a6aec9">cargas por segundo</text>
    <text x="12" y="188" font-size="11" fill="#a6aec9">CALOR</text><rect x="12" y="196" width="84" height="12" rx="4" fill="#222a47"/><rect id="calor" x="12" y="196" width="0" height="12" rx="4" fill="#ff7a66"/>`;
  // dentro = en el camino; fuera = puenteada con un cable. Lo que mide de verdad solo se ve al terminar la ronda.
  function pintaTres() {
    const fin = j.quemada || j.hecho;
    $("tres").innerHTML = CX.map((x, k) => {
      const d = j.dentro[k], mide = pt.r[k]!.includes(null) ? 0 : valor(pt.r[k]!), mal = mide !== ej.pedido[k];
      const texto = fin ? `mide ${ohmios(mide)} ${mal ? "✗" : "✓"}` : `${ej.pedido[k]} Ω${d ? "" : " fuera"}`;
      return `${d ? `<path d="M${x - 44} 112h88" stroke="#b9bcc6" stroke-width="3"/>` : `<path d="M${x - 42} 126h84" stroke="#4fae7e" stroke-width="5" stroke-linecap="round"/>`}<g transform="translate(${x} ${d ? 112 : 92})" opacity="${d ? 1 : 0.45}"><rect x="-31" y="-14" width="62" height="28" rx="11" fill="url(#barro)" stroke="#6d5433"/>${resistencia(pt.r[k]!, 62, 28)}</g><text x="${x}" y="147" text-anchor="middle" font-size="11" fill="${fin ? (mal ? "#ff7a66" : "#6fd39a") : "#f2ecdd"}">${texto}</text>`;
    }).join("");
    const puestas = ej.pedido.filter((_, k) => j.dentro[k]);
    $("serie").textContent = puestas.length ? `En el camino: ${puestas.join(" + ")} Ω` : "En el camino: solo cable";
    $("tubo").querySelectorAll("[data-k]").forEach((x, k) => x.setAttribute("aria-label", `Resistencia de ${ej.pedido[k]} ohmios, ${j.dentro[k] ? "en el camino" : "fuera"}`));
  }
  const mete = (k: number) => { if (j.quemada || j.hecho) return; j.dentro[k] = !j.dentro[k]; mesa.sonar("pieza"); pintaTres(); };
  $<SVGElement>("tubo").onpointerdown = (ev) => { const k = (ev.target as SVGElement).dataset.k; if (k === undefined) return; ev.preventDefault(); mete(+k); };
  $<SVGElement>("tubo").onkeydown = (ev) => { const k = (ev.target as SVGElement).dataset.k; if (ev.key !== "Enter" || k === undefined) return; ev.preventDefault(); mete(+k); };

  $("listas").onclick = () => { j = nueva(); resultado = ""; ver("atasco"); $("meta").textContent = `${METAS[ej.nivel]!} «Justa» es verde (10 a 20 mA): mantenla al menos el ${VERDE_MIN} % del tiempo.`; pintaTres(); };
  $("juega").onclick = () => {
    const acabada = j.quemada || j.hecho;
    if (acabada && malas().includes(true)) { pt.q = malas().indexOf(true); pt.sel = 0; pintaResis(); return ver("pintar"); }
    if (mesa.espera() > 0) return;
    const dentro = j.t || j.quemada ? nueva().dentro : j.dentro; // lo que preparó antes de empezar se respeta
    j = Object.assign(nueva(), { dentro, corre: true }); resultado = ""; fx.apaga(); pintaTres();
  };
  const pct = () => Math.round((j.verde / largo) * 100);

  function paso(dt: number, ahora: number) {
    const ola = Math.min(ej.olas.length - 1, Math.floor(j.t / ej.dur)), v = ej.olas[ola]!, pintadas = !pt.r.flat().includes(null);
    const ohm = j.dentro.reduce((s, d, k) => s + (d && pintadas ? valor(pt.r[k]!) : 0), 0);
    const i = j.quemada || !(j.corre || j.hecho) ? 0 : mA(v, Math.max(ohm, 20)), z = zonaLuz(i);
    if (j.corre) {
      j.t += dt;
      if (z === "justa") j.verde += dt;
      j.calor = Math.max(0, j.calor + (z === "quema" ? dt : -dt));
      // Fácil: más margen para sacar o meter la resistencia cuando sube la pila
      if (j.calor > (ej.nivel === 0 ? 2.5 : 1.2)) { j.quemada = true; j.corre = false; fx.salta(164, 204); pintaTres(); mesa.probar("quemada"); quemas++; }
      else if (j.t >= largo) { j.corre = false; j.hecho = true; pintaTres(); mesa.probar(`ok:${pt.r.map(valor).join()}:${Math.min(100, pct())}`); }
    }
    const falta = Math.ceil(ej.dur - (j.t % ej.dur)), mal = pintadas && malas().includes(true), espera = mesa.espera();
    $("vol").textContent = `PILA: ${voltios(v)} V`;
    $("luego").textContent = !j.corre ? "" : !ej.aviso ? "Sin aviso" : ola === ej.olas.length - 1 ? `Última: ${falta} s` : `En ${falta} s: ${voltios(ej.olas[ola + 1]!)} V`;
    $("luego").setAttribute("fill", j.corre && falta <= 3 ? "#ffcf5c" : "#a6aec9");
    $("amp").textContent = `${i.toFixed(1).replace(".", ",")} mA`;
    $("calor").setAttribute("width", String(Math.min(84, (j.calor / 1.2) * 84)));
    $<HTMLProgressElement>("aguanta").value = j.t;
    raiz.querySelectorAll<HTMLElement>("#zonas span").forEach((x) => x.classList.toggle("on", i > 0 && x.dataset.z === (z === "quema" ? "mucha" : z)));
    const texto = resultado || (j.quemada ? (mal ? "¡Se quemó! Mira lo que mide de verdad cada resistencia." : "¡Se quemó! Muy poca resistencia para ese voltaje.") : j.hecho ? "Comprobando la ronda…" : !j.corre ? "Toca una resistencia para sacarla o meterla. Luego empieza." : z === "poca" ? "Poca luz: sobra resistencia." : z === "justa" ? "¡En verde! Atento al próximo cambio." : z === "mucha" ? "Se calienta: falta resistencia." : "¡¡Mete resistencia ya!!");
    if ($("dice").textContent !== texto) $("dice").textContent = texto;
    const juega = $<HTMLButtonElement>("juega"), acabada = j.quemada || j.hecho;
    juega.disabled = j.corre || (espera > 0 && !(acabada && mal));
    const rotulo = j.corre ? "¡Aguanta!" : acabada && mal ? "Volver a pintar" : espera > 0 ? `Espera ${espera} s` : j.quemada ? "Luz nueva y repetir" : j.hecho ? "Repetir la ronda" : quemas ? "Repetir" : "¡Empezar!";
    if (juega.textContent !== rotulo) juega.textContent = rotulo;
    avance += Math.min(i * 9, 420) * dt;
    $("flujo").innerHTML = Array.from({ length: 33 }, (_, k) => {
      const x = ((k * 328) / 33 + avance) % 328, dentro = CX.some((c, n) => j.dentro[n] && Math.abs(x - c) < 44);
      return `<circle cx="${x.toFixed(1)}" cy="${112 + ((k % 3) - 1) * (dentro ? 4 : 15)}" r="3.5" fill="#6cc8ff"/>`;
    }).join("");
    $("bombillo").innerHTML = luz(164, 206, j.quemada ? "quemada" : i >= 10 ? "encendida" : i > 0.5 ? "tenue" : "apagada") + (j.quemada ? humo(164, 206, ahora) : z === "mucha" ? chispas(164, 202, 4) : z === "quema" ? chispas(164, 202, 12) : "") + fx.estallido(ahora);
  }
  pintaResis(); pintaTres();

  return {
    cuadro(dt, ahora) { if (!$("atasco").hidden) paso(dt, ahora); },
    veredicto(v) {
      $("juega").hidden = v === "correcto"; // ganado: «Repetir la ronda» sobraba bajo el cartel
      if (v === "correcto") resultado = `¡Aguantaste! En verde el ${pct()} % del tiempo. En serie, las resistencias se suman.`;
      else if (v === "mal") resultado = "Aguantaste, pero una resistencia no mide lo pedido: vuelve a pintarla.";
      else if (v === "poco") resultado = `Solo estuvo en verde el ${pct()} % y hace falta el ${VERDE_MIN} %. Repite la ronda.`;
    },
    pista(n) {
      return n === 1 ? "Las dos primeras franjas son cifras; la tercera dice cuántos ceros se agregan. Abre la TABLA."
        : "En serie se suman. Verde: (voltios − 2) ÷ ohmios × 1000 entre 10 y 20 mA; cuando suben los voltios, mete más resistencia.";
    },
  };
}
