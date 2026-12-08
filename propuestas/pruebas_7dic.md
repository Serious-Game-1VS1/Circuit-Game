# Pruebas del juego (7-dic-2026)

Tres subagentes, solo en local, con el navegador integrado (sin teléfono ni tacto real). No se distinguió qué fallos son nuevos del rediseño y cuáles venían de antes.

## Pods (práctica)

1. Pod 5 Fácil: deja solo 180 Ω y PROBAR. La pila pasa a 9 V pero sigue «13,9 mA» e «I = (4,5 − 2) ÷ 180» (serían 39 mA). Igual a 12 V con «17,9 mA».
2. Pod 1 Fácil: pide pintar 270 Ω y acepta 220 Ω.
3. Pod 4 Normal: el LED al revés se dibuja igual; solo cambian los +/−, y los dos juegos de +/− no tienen rótulo.
4. Pod 1 Normal: la 2.ª pista nombra un capacitor que no existe.
5. Pod 2: CONT mide con la pila conectada, sin aviso.
6. Si el pod cambia a mitad de un arrastre, queda una pieza flotando (reproducido solo con eventos simulados).
7. Estética: «QUEMADO» tapa el LED (pod 4); a 360x640 las casillas del pod 5 se tocan, el LED pisa la resistencia (pod 3) y un cable cruza «5 V» (pod 4 Experto). Texto raro: «Sana puede marcar 0 V».

Corregidos el 7-dic: 1, 2, 3 y 4 (el 2 toca `spike/`: falta actualizar el árbitro publicado). El resto sigue pendiente.

## Partidas (1v1 local y bot)

1. Recargar a mitad devuelve al menú, sin reconexión.
2. Perder contra bot DURO muestra «Qué repasar: Nada: todo salió a la primera».
3. Si el rival abandona, «Volver a jugar» lleva al menú.
4. Sala: una frase sale cortada por ambos lados.
5. Podio: «Esperando al rival…» se encima con «Rival: NO».
6. Código inexistente: el error tapa parte de VOLVER.
7. ENTRAR con código vacío pasa a elegir nave; el error sale después.

La prueba usó revancha activada (en producción está apagada).

Corregidos el 7-dic en `cliente/`: los siete de esta lista y el solape del podio a 360x640 (353 pruebas; sin cambios en el árbitro). En 360x640 «Qué repasar» se recorta con «…».

## Menús y Ruta

1. Podio a 360x640: «Qué repasar» se escribe encima de OTRA VEZ y MENÚ.
2. El globo de Chispa tapa el borde de APRENDER y LOGROS.
3. Cosméticos: corrector en el campo alias; fila 13 pegada en Mi informe.

El cambio de vista móvil no bloqueó el desplazamiento. Riesgo sin comprobar: `user-select: none` en los campos de texto en un iPhone.

## Auditoría de electrónica (solo lectura, 20 000 semillas)

Las cifras de las 13 lecciones de la Ruta, la polaridad y la solución de cada pod salieron bien. Errores:

1. Pod 5 niveles 1 y 2: ningún trío cumple la condición del sorteo (`spike/src/engine/ejercicios/freno.ts:49`), así que siempre sale el respaldo [180, 330, 220].
2. Pod 4 acepta 5-30 mA y su pista dice 10-20 (`spike/src/engine/ejercicios/armar.ts:46`; usar `zonaLuz` de `comun.ts`).
3. La pantalla cambia de estado en 8 y 22 mA (`fisica.ts:19`) y el juez en 10 y 20 (`comun.ts:13`).
4. Pod 2 mide continuidad con la pila puesta; la Ruta enseña que hay que quitarla.

Sin revisar: el juez de `placa3`, la tabla del pintor, partidas antiguas y panel docente.

Corregidos el 7-dic los cuatro (cliente 354 pruebas, spike 430 y 1 omitida). Publicar árbitro y cliente juntos. Sin probar en pantalla: olas del pod 5 y nivel Experto.

## No probado

Ganar un duelo completando 5 pods, Photon, táctil real, final del test de aprendizaje, Normal y Experto a 375x812.
