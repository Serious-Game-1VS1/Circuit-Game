import { describe, expect, it, vi } from "vitest";
import { cerrarAlTocarFuera, confirmarConEnter } from "../src/teclado";

describe("teclado en pantalla", () => {
  it("Enter cierra el teclado y confirma, en ese orden", () => {
    const orden: string[] = [];
    const e = { key: "Enter", preventDefault: vi.fn() }, campo = { blur: () => orden.push("blur") };
    expect(confirmarConEnter(e, campo, () => orden.push("confirma"))).toBe(true);
    expect(orden).toEqual(["blur", "confirma"]);
    expect(e.preventDefault).toHaveBeenCalled();
  });
  it("«Listo» de Android con key Unidentified y keyCode 13 también vale", () => {
    const blur = vi.fn();
    expect(confirmarConEnter({ key: "Unidentified", keyCode: 13, preventDefault() {} }, { blur })).toBe(true);
    expect(blur).toHaveBeenCalled();
  });
  it("otra tecla no cierra ni confirma", () => {
    const blur = vi.fn(), fn = vi.fn();
    expect(confirmarConEnter({ key: "a", keyCode: 229, preventDefault() {} }, { blur }, fn)).toBe(false);
    expect(blur).not.toHaveBeenCalled();
    expect(fn).not.toHaveBeenCalled();
  });
  it("tocar fuera desenfoca el campo; tocar el propio campo u otro elemento sin campo activo, no", () => {
    const campo = { tagName: "INPUT", blur: vi.fn() }, boton = { tagName: "BUTTON", blur: vi.fn() };
    let toca: (e: { target: unknown }) => void = () => {};
    const doc = { activeElement: campo as { tagName: string; blur(): void } | null, addEventListener: (_t: string, fn: typeof toca, captura: boolean) => { expect(captura).toBe(true); toca = fn; } };
    cerrarAlTocarFuera(doc);
    toca({ target: campo });
    expect(campo.blur).not.toHaveBeenCalled();
    toca({ target: {} });
    expect(campo.blur).toHaveBeenCalledTimes(1);
    doc.activeElement = boton;
    toca({ target: {} });
    expect(boton.blur).not.toHaveBeenCalled();
  });
});
