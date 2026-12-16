/** Teclado en pantalla (móvil): Enter/«Listo» y tocar fuera del campo lo cierran, como en cualquier app. */

/** Enter confirma: cierra el teclado (blur) y luego hace `fn`. keyCode 13: algunos teclados Android mandan key "Unidentified". */
export function confirmarConEnter(e: { key: string; keyCode?: number; preventDefault(): void }, campo: { blur(): void }, fn?: () => void) {
  if (e.key !== "Enter" && e.keyCode !== 13) return false;
  e.preventDefault(); campo.blur(); fn?.();
  return true;
}

type Doc = { activeElement: { tagName: string; blur?(): void } | null; addEventListener(tipo: "pointerdown", fn: (e: { target: unknown }) => void, captura: boolean): void };
/** Phaser frena el touchstart del lienzo (preventDefault): sin esto tocar fuera nunca desenfoca el campo ni cierra el teclado. */
export function cerrarAlTocarFuera(doc: Doc = document as unknown as Doc) {
  doc.addEventListener("pointerdown", (e) => {
    const a = doc.activeElement;
    if (a && a !== e.target && /^(INPUT|TEXTAREA)$/.test(a.tagName)) a.blur?.();
  }, true);
}
