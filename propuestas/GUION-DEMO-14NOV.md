# Guion de demo: defensa de avance, 14-nov-2026 (5 min)

Estado real al 11-nov: **cliente v16 y árbitro v16 desplegados**. Los cambios de hoy (11-nov) son un **prototipo local sin desplegar**; la medición a 2 s existe **solo en local** hasta redesplegar (⚠). Lo que se vea en `juego.circuitsyncjuego.com` es v16, no el prototipo. Si no se despliega, se enseña v16 tal cual.

## Plan A: todo en «Jugar solo» contra el bot (sin Photon ni árbitro de la VM)

El bot y el árbitro corren en el navegador; solo hace falta que el sitio estático cargue. Nivel FÁCIL o NORMAL, rival **Medio** (con Suave el rival no compite).

| Min | Pantalla y clic | Decir (1 línea) | Evitar |
|---|---|---|---|
| 0:00 | Intro (dejarla correr, ~13 s) | «Chispa presenta el taller: reparar naves es reparar circuitos.» | Tocar SALTAR |
| 0:20 | Menú → JUGAR → Jugar solo → Fácil + Medio | «Hoy: un jugador contra un bot; el duelo en línea usa el mismo juego.» | Abrir Multijugador |
| 0:40 | Primeros pasos, pod LED: soltar resistencia, medir, CHECK | «El multímetro manda: ámbar es "poca luz", verde es "bien".» | Hablar encima de los pasos de continuidad |
| 1:40 | Pod de fusible: fallar a propósito (3 A), esperar | «Equivocarse cuesta tiempo frente al rival.» | Fallar dos veces seguidas (8 s muertos) |
| 2:30 | Pod de cadena / pieza muerta: medir antes de cambiar | «Se mide antes de cambiar: el procedimiento de un técnico.» | Placa con muchos cables: no improvisar |
| 3:10 | Cartel «BOT reparó» y marcador TÚ/BOT | «Hay presión real: se compite.» | Salir a mitad con ¿SALIR? (botón SÍ pequeño) |
| 3:30 | Menú → Aprender (no recorrer los 14 botones) | «Cada mecánica tiene tutorial y práctica.» | Abrir más de 1 tutorial |
| 3:50 | **Diapositivas** `DIAPOSITIVAS-MECANICA-4-Y-TRIVIA.pptx` | «Feedback del tutor: hoy hay 2 verbos; el 3.º es Diagnóstico y luego la trivia.» | Prometer fechas sin margen |
| 4:40 | Volver al menú o al podio | «Cada intento queda en CSV para el docente.» | Decir que el panel docente existe |

## Plan B / C (solo si hay margen)

- **B: duelo en línea, 2 dispositivos**, solo si el árbitro está **redesplegado y verificado** con un duelo completo el 13-nov (⚠ depende de despliegue; con v16 desplegado ya funciona, pero el 2 s no). Crear sala con código en un dispositivo y entrar con el otro; mostrar solo 1 racha y 1 sabotaje.
- **C: si falla la red o Photon:** no reintentar en público. Decir «el duelo depende de red; Jugar solo funciona sin servidor», volver al Plan A y seguir el guion. Hotspot móvil como respaldo de internet; si el sitio no carga, mostrar el prototipo local en el PC.

## Lista previa (30 min antes)

- [ ] `https://juego.circuitsyncjuego.com/version.json` muestra v16 y `"protocolo":2`.
- [ ] Árbitro: `systemctl status arbitro` activo; `LIMITE_MIN=5` puesto y reiniciado, log «duración: 5 min» (solo afecta al duelo; Jugar solo no lo usa); sin `DEMO=1`. Revertir tras la demo.
- [ ] Sitio cargado una vez en cada dispositivo (caché caliente; evita el error del bitmapfont en la primera carga).
- [ ] Dispositivos: brillo al máximo, sin modo avión, no molestar, una sola pestaña, cargador conectado.
- [ ] Volumen alto; probar el botón de mute y la música.
- [ ] Alias de prueba `demo1` y `demo2`; **`localStorage` limpio** (si no, abrir con `?intro=1`); no reutilizar alias de otra sesión.
- [ ] Jugar un pod entero en Medio antes de entrar; medir cuánto tarda la medición (en v16 puede ser más lenta que los 2 s del local ⚠).
- [ ] Diapositivas abiertas en otra ventana y el prototipo local de respaldo.

## 5 respuestas de 1 línea

1. **¿Por qué solo 2 mecánicas?** Reconocemos el hallazgo: hoy se arrastra una pieza o se cablea; el multímetro era solo herramienta, y la 3.ª y 4.ª van en el plan.
2. **¿Dónde está la trivia / 4.ª mecánica?** Solo en diseño (Diagnóstico y trivia): nada implementado; primero Práctica y Jugar solo, el duelo después.
3. **¿Qué evidencia de aprendizaje hay?** Ninguna medida aún: hay registro por intento y la validación con estudiantes es en enero (pretest/postest).
4. **¿Cuándo el panel docente?** Planificado para diciembre, con el contrato ya escrito; hoy solo hay CSV y JSON en la VM.
5. **¿Cómo evitan la trampa?** En el duelo la solución y la semilla solo están en el árbitro; el cliente envía su montaje y recibe un veredicto.

---

## Apéndice: correcciones que necesita `cliente/DEMO-GUION.md` (no editado, es de cliente/)

- **Duración y estructura:** dice 10 a 12 min; la defensa es de **5 min**. Rehacer la línea de tiempo (la tabla de arriba la reemplaza).
- **Versión:** cita el commit `a8e9ec0`; ahora son **cliente v16 y árbitro v16**.
- **Desbloqueo de EXPERTO (sección 0.2):** el truco de `localStorage` (`nivelDesbloqueado: 3`) ya no hace falta: según el resumen del comité, **todos los niveles están abiertos**. Verificar en el cliente v16 antes de borrarlo.
- **«30 s» de reserva:** el asiento se guarda **5 min** (60 reintentos cada 5 s), no 30 s.
- **Medir:** el guion habla de un coste que crece 1, 1,25, 1,5 sin cifra base; en local son **2 s** (×1/×1,25/×1,5), en producción v16 puede ser otra cifra ⚠ (comprobar).
- **Bot:** «Jugar solo corre con 12 min»: confirmar que sigue siendo cierto; para la demo el límite de 5 min solo vale en el duelo.
- **Mecánicas:** el guion presenta Experto, colores y sabotaje como la historia; tras el feedback del tutor hay que decir «2 verbos hoy» y mostrar las diapositivas.
- **Arquitectura (1:30 a 2:30):** en 5 min no hay tiempo; quitar o reducir a una frase.
- **Panel docente:** sigue pendiente; no sugerir que existe. Quitar «Qué falta» como diapositiva aparte.
- **Duelo de 3 min con pieza muerta/sabotaje:** pasa a Plan B condicionado a árbitro verificado.
- **`cliente/INFORME-MODOS.md`** (mencionado en su sección 4) sigue desactualizado; `ENSAYO-DEMO.md` usa `--demo` (ocultaría el multímetro): no usarlo.
