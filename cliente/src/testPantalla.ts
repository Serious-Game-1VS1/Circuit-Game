/**
 * Pantalla del pre y post test: una capa HTML sobre el juego (texto del sistema, legible y accesible; la fuente pixel no sirve
 * para enunciados largos). Los estilos se ponen por CSSOM (la CSP no permite estilos en línea escritos en HTML).
 */
import { CSS } from "./paleta";
import { aislar } from "./retos/dibujo";
import {
  ABIERTA, CABECERA_CSV, CONSENTIMIENTO, PERCEPCION, PERFIL, PREGUNTAS, cargarRegistro, etapa, filaCSV, guardarRegistro, ultimoAliasTest,
  type Momento, type Registro, type Respuestas,
} from "./testAprendizaje";

const hoy = () => new Date().toLocaleDateString("sv-SE"); // AAAA-MM-DD en hora local, no UTC
const disco = () => { try { return localStorage; } catch { return null; } };

export function abrirTest(aliasInicial: string, partidasDe: (alias: string) => number): void {
  if (document.getElementById("test-aprendizaje")) return;
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, css = "", texto = "") => { const e = document.createElement(tag); e.style.cssText = css; e.textContent = texto; return e; };
  const capa = el("div", `position:fixed;inset:0;z-index:20;overflow:auto;background:${CSS.noche};color:${CSS.marfil};font:16px/1.45 system-ui,sans-serif`);
  capa.id = "test-aprendizaje";
  const hoja = el("div", "max-width:520px;margin:0 auto;padding:20px 16px 48px");
  capa.append(hoja);
  aislar(capa);
  document.body.append(capa);
  const cerrar = () => capa.remove();

  const boton = (texto: string, fn: () => void, primario = true) => {
    const b = el("button", `display:block;width:100%;min-height:48px;margin:12px 0 0;border:0;border-radius:8px;font:inherit;font-weight:700;cursor:pointer;background:${primario ? CSS.salvia : "#3a4260"};color:${primario ? CSS.noche : CSS.marfil}`, texto);
    b.type = "button"; b.addEventListener("click", fn);
    return b;
  };
  const titulo = (t: string) => el("h1", `font-size:22px;margin:0 0 12px;color:${CSS.ambar}`, t);
  const parrafo = (t: string) => el("p", "margin:0 0 12px", t);
  /** Pregunta de opción única; devuelve el índice marcado o null. */
  const grupo = (nombre: string, texto: string, opciones: readonly string[], enFila = false) => {
    const f = el("fieldset", "border:1px solid #4a4d68;border-radius:8px;margin:0 0 14px;padding:8px 12px 12px");
    f.append(el("legend", "float:left;width:100%;font-weight:700;padding:0;margin:0 0 4px", texto), el("div", "clear:both")); // sin flotar, el borde cruzaba los enunciados largos
    const marcas = opciones.map((o, i) => {
      const l = el("label", `display:${enFila ? "inline-flex" : "flex"};gap:10px;align-items:flex-start;min-height:36px;padding:6px ${enFila ? "14px" : "0"} 0 0;cursor:pointer`);
      const r = el("input", "margin-top:4px"); r.type = "radio"; r.name = nombre; r.value = String(i);
      l.append(r, el("span", "", o)); f.append(l);
      return r;
    });
    return { nodo: f, valor: () => { const k = marcas.findIndex((m) => m.checked); return k < 0 ? null : k; } };
  };
  const pintar = (...nodos: HTMLElement[]) => { hoja.replaceChildren(...nodos); capa.scrollTop = 0; };

  const prueba = (m: Momento, listo: (r: Respuestas) => void) => {
    const qs = PREGUNTAS[m].map((q, i) => grupo(`q${i}`, `${i + 1}. ${q.texto}`, q.opciones));
    const aviso = parrafo(""); aviso.style.color = CSS.coral;
    let avisado = false;
    pintar(titulo(m === "pre" ? "Antes de jugar" : "Después de jugar"), parrafo("Seis preguntas, una respuesta cada una. Si no sabes, elige la que creas o déjala en blanco."),
      ...qs.map((q) => q.nodo), aviso,
      boton("Terminar", () => {
        const r = qs.map((q) => q.valor());
        const vacias = r.filter((x) => x === null).length;
        if (vacias && !avisado) { avisado = true; aviso.textContent = `Quedan ${vacias} en blanco. Pulsa Terminar otra vez para dejarlas así.`; return; }
        listo(r);
      }), boton("Salir sin guardar", cerrar, false));
  };

  const copiar = (r: Registro) => {
    const area = el("textarea", "width:100%;box-sizing:border-box;min-height:90px;margin-top:12px;font:12px monospace"); area.readOnly = true; area.value = `${CABECERA_CSV}\n${filaCSV(r)}`;
    const b = boton("Copiar resultados", () => { area.select(); void navigator.clipboard?.writeText(area.value).then(() => (b.textContent = "Copiado"), () => (b.textContent = "Selecciona el texto y cópialo")); });
    return [b, area];
  };
  const fin = (r: Registro) => pintar(titulo("¡Gracias!"), parrafo(`Listo, ${r.alias}. Avisa a quien te acompaña para que guarde tus resultados.`), ...copiar(r), boton("Cerrar", cerrar, false));

  const segunPaso = (alias: string) => {
    const reg = cargarRegistro(alias, disco()), paso = etapa(reg, partidasDe(alias));
    if (paso === "hecho") return fin(reg!);
    const segunda = () => prueba("post", (post) => {
      const escalas = PERCEPCION.map((t, i) => grupo(`p${i}`, t, ["1", "2", "3", "4", "5"], true));
      const confuso = el("textarea", "width:100%;box-sizing:border-box;min-height:80px;font:inherit"); confuso.maxLength = 300; confuso.setAttribute("aria-label", ABIERTA);
      pintar(titulo("Tu opinión"), parrafo("1 = nada de acuerdo, 5 = totalmente de acuerdo."), ...escalas.map((x) => x.nodo), parrafo(ABIERTA), confuso,
        boton("Guardar", () => {
          const r: Registro = { ...reg!, post, fechaPost: hoy(), percepcion: escalas.map((x) => { const v = x.valor(); return v === null ? null : v + 1; }), confuso: confuso.value.trim() };
          guardarRegistro(r, disco()); fin(r);
        }));
    });
    if (paso === "post") return segunda();
    // Si salió de la partida a medias no cuenta como partida: quien acompaña puede abrir la segunda parte.
    if (paso === "jugar") return pintar(titulo("Ahora juega"), parrafo("Juega una partida (JUGAR o APRENDER) y vuelve aquí para la segunda parte."), boton("Volver al juego", cerrar), boton("Ya jugué: hacer la segunda parte", segunda, false));
    // Primera vez: consentimiento, perfil y pretest.
    const perfil = PERFIL.map((q, i) => grupo(`f${i}`, q.texto, q.opciones, true));
    const acepto = el("input"); acepto.type = "checkbox";
    const linea = el("label", "display:flex;gap:10px;align-items:center;min-height:44px;font-weight:700"); linea.append(acepto, el("span", "", "Acepto participar"));
    const aviso = parrafo(""); aviso.style.color = CSS.coral;
    pintar(titulo("Test de aprendizaje"), ...CONSENTIMIENTO.map(parrafo), parrafo("Las respuestas de este test se guardan solo en este navegador; no se envían al servidor."), linea, ...perfil.map((x) => x.nodo), aviso,
      boton("Empezar", () => {
        if (!acepto.checked) { aviso.textContent = "Marca «Acepto participar» para continuar."; return; }
        const datos = perfil.map((x, i) => { const v = x.valor(); return v === null ? "" : PERFIL[i]!.opciones[v]!; });
        prueba("pre", (pre) => {
          const guardado = guardarRegistro({ alias, perfil: datos, pre, fechaPre: hoy(), partidasPre: partidasDe(alias) }, disco());
          pintar(titulo("Primera parte lista"), parrafo(guardado ? "Ahora juega una partida (JUGAR o APRENDER) y vuelve a este botón para la segunda parte." : "Este navegador no deja guardar: avisa a quien te acompaña."), boton("Ir a jugar", cerrar));
        });
      }), boton("Ahora no", cerrar, false));
  };

  const campo = el("input", "width:100%;box-sizing:border-box;min-height:44px;font:inherit;padding:0 10px"); campo.maxLength = 12; campo.value = ultimoAliasTest(disco()) || aliasInicial; campo.setAttribute("aria-label", "Alias");
  const aviso = parrafo(""); aviso.style.color = CSS.coral;
  pintar(titulo("Test de aprendizaje"), parrafo("Escribe el alias o apodo con el que vas a jugar (sin clase, no uses tu nombre real). Con clase, usa el nombre corto de la lista de tu docente."), campo, aviso,
    boton("Continuar", () => { const a = campo.value.trim(); if (!a) { aviso.textContent = "Escribe un alias."; return; } segunPaso(a); }), boton("Volver", cerrar, false));
}
