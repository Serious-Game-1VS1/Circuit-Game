/**
 * Interruptores del cliente (una línea cada uno). Solo afectan a los árbitros que corren en el navegador
 * (Práctica y Jugar solo); en el duelo en línea decide el árbitro de producción (CIRCUITSYNC_DIAGNOSTICO=1 en la VM).
 */
/** Mecánica «Diagnóstico» en Práctica y Jugar solo. false = los pods de siempre. Los tutoriales la apagan salvo el suyo. */
export const DIAGNOSTICO_CLIENTE = true;
