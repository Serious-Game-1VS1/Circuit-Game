/**
 * Ajuste «Reloj de la compuerta» (botón RELOJ de APRENDER; solo vale en la práctica de APRENDER, ver relojDeAprender): capa HTML con tres opciones excluyentes (radios nativos:
 * flechas y foco del navegador). Guarda al elegir; Escape o VOLVER cierran. Estilos por CSSOM, como testPantalla.ts (CSP).
 */
import { elegirReloj, modoReloj, OPCIONES_RELOJ } from "./accesibilidad";
import { CSS } from "./paleta";
import { aislar } from "./retos/dibujo";

export function abrirAjusteReloj(): void {
  if (document.getElementById("ajuste-reloj")) return;
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, css = "", texto = "") => { const e = document.createElement(tag); e.style.cssText = css; e.textContent = texto; return e; };
  const capa = el("div", `position:fixed;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.6);color:${CSS.marfil};font:16px/1.4 system-ui,sans-serif`);
  capa.id = "ajuste-reloj";
  const caja = el("div", `width:100%;max-width:360px;box-sizing:border-box;padding:16px;background:${CSS.noche};border:2px solid #4a4d68;border-radius:10px`);
  caja.setAttribute("role", "dialog"); caja.setAttribute("aria-modal", "true"); caja.setAttribute("aria-labelledby", "ajuste-reloj-t"); caja.setAttribute("aria-describedby", "ajuste-reloj-d");
  const titulo = el("h2", `font-size:20px;margin:0 0 8px;color:${CSS.ambar}`, "Reloj de la compuerta"); titulo.id = "ajuste-reloj-t";
  const ayuda = el("p", "margin:0 0 12px", "Solo cambia cuánto tiempo tienes para armar el circuito en la compuerta de Novato, al practicar desde APRENDER. En JUGAR siempre es el normal: 11 s en ESCLUSA, 14 s en ALARMA y 20 s en CABINA."); ayuda.id = "ajuste-reloj-d";
  const grupo = el("div"); grupo.setAttribute("role", "radiogroup"); grupo.setAttribute("aria-labelledby", "ajuste-reloj-t");
  const actual = modoReloj();
  const radios = OPCIONES_RELOJ.map(([m, texto]) => {
    const l = el("label", "display:flex;gap:12px;align-items:center;min-height:48px;padding:4px 10px;margin:0 0 6px;border:1px solid #4a4d68;border-radius:8px;cursor:pointer");
    const r = el("input", `width:22px;height:22px;margin:0;flex:none;accent-color:${CSS.ambar}`); r.type = "radio"; r.name = "ajuste-reloj"; r.value = m; r.checked = m === actual;
    r.setAttribute("aria-label", texto); // el nombre es el texto visible, no el valor interno («normal», «mas», «sin»)
    r.addEventListener("change", () => elegirReloj(r.value));
    l.append(r, el("span", "", texto)); grupo.append(l);
    return r;
  });
  const volver = el("button", `display:block;width:100%;min-height:48px;margin:10px 0 0;border:0;border-radius:8px;font:inherit;font-weight:700;cursor:pointer;background:${CSS.salvia};color:${CSS.noche}`, "VOLVER");
  volver.type = "button";
  const previo = document.activeElement as HTMLElement | null; // si venía del lienzo de Phaser o de <body>, no hay foco que devolver
  const cerrar = () => {
    capa.remove(); document.removeEventListener("keydown", teclas, true);
    if (previo && previo !== document.body && previo.tagName !== "CANVAS" && previo.isConnected) previo.focus();
  };
  volver.addEventListener("click", cerrar);
  capa.addEventListener("click", (e) => { if (e.target === capa) cerrar(); });
  // en captura: Phaser no recibe las teclas mientras el panel está abierto; Tab da la vuelta dentro (radios = una parada, VOLVER otra)
  function teclas(e: KeyboardEvent) {
    e.stopPropagation();
    if (e.key === "Escape") { e.preventDefault(); cerrar(); }
    else if (e.key === "Tab") { e.preventDefault(); (document.activeElement === volver ? radios.find((r) => r.checked) ?? radios[0]! : volver).focus(); }
  }
  document.addEventListener("keydown", teclas, true);
  caja.append(titulo, ayuda, grupo, volver);
  capa.append(caja);
  aislar(capa);
  document.body.append(capa);
  (radios.find((r) => r.checked) ?? radios[0]!).focus();
}
