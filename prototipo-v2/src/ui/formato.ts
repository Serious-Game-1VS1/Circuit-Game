const nf = (d: number) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: false });

/** Número con coma decimal. */
export const num = (x: number, d = 1) => nf(d).format(x);

export const volt = (v: number) => `${num(v, 1)} V`;

export const amp = (i: number) => {
  const ma = i * 1000;
  return `${num(ma, ma !== 0 && ma < 1 ? 2 : 1)} mA`;
};

const nfOhm = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2, useGrouping: false });
/** Ω, kΩ o MΩ; los valores bajos pueden tener hasta 2 decimales (p. ej. 4,7 Ω). */
export const ohm = (r: number) =>
  r >= 1e6 ? `${nfOhm.format(r / 1e6)} MΩ` : r >= 1000 ? `${nfOhm.format(Math.round(r / 10) / 100)} kΩ` : `${nfOhm.format(r)} Ω`;

export const watt = (p: number) => `${num(p, 3)} W`;
