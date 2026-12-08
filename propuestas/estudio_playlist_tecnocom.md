# Estudio de la playlist Tecnocom (videos 1-19, sin el 16) y propuesta para el juego

Fecha: 7-dic-2026. Fuente: transcripciones automáticas y capturas sueltas. El video 3 no tiene transcripción.
Los videos son clases de electrónica: aportan contenido y gestos, no diseño de juego ni medidas de pantalla.

## Qué aporta cada video

| Video | Tema | Gesto que sale de ahí | Uso |
|---|---|---|---|
| 1 | Circuito, abierto, corto, serie y paralelo | Unir cables; un puente directo quema la pila | Núcleo |
| 2 | CC/CA, multímetro | Girar perilla, poner puntas, abrir el circuito para medir corriente | Núcleo |
| 3 | Protoboard (solo visual) | Al enchufar se ven las filas unidas | Núcleo |
| 4 | Resistencias, capacitor, relé | Pasar un cable de "cargar" a "descargar" | Núcleo / extra |
| 5 | Diodo y LED | Girar el LED; resistencia: tenue, bien, quemado | Núcleo |
| 6 | Transistor BJT | Buscar la base con las puntas | Extra |
| 7 | FET, SCR, integrados | SCR: queda encendido al soltar el botón | Extra |
| 8 | Soldadura | Mantener y soltar a tiempo | Fuera (no es protoboard) |
| 9 | Fuente: puente, filtro, regulador | Poner piezas en cadena y ver cambiar la onda | Extra, muy bueno |
| 10 | Otras fuentes | Girar la batería con y sin diodo de protección | Extra |
| 11-13 | Amplificadores | Poco aprovechable | Fuera |
| 14 | CA o CC | Girar la pila: cambia el sentido | Núcleo |
| 15 | Multímetro digital | Puntas al revés dan signo menos; escala corta muestra "1" | Núcleo |
| 17 | Libros para aprender | Ninguno | Fuera |
| 18 | Medir resistencias y condensadores | Girar la perilla de escala hasta que la cifra se lea; puntas en las patas | Núcleo (condensador: extra) |
| 19 | Medir diodos, LED y transistores | Probar los dos sentidos y separar buenos de quemados | Núcleo (transistor: extra; hFE: fuera) |

El video 16 no se revisó.

Reglas para el juego: medir resistencia con la pieza suelta y sin alimentación; descargar el condensador antes de medirlo; no usar como "correcto" el condensador 104 que marca 71 nF (video 18).

Errores de los videos que no hay que copiar: 7 V / 470 Ω son unos 15 mA (no 21); el estaño 60/40 funde hacia 183-190 °C (no 80-90).

## Orden de enseñanza

1. Cerrar el circuito (abierto y corto).
2. Filas de la protoboard.
3. Polaridad del LED.
4. Resistencia y brillo, luego colores.
5. Multímetro: voltaje, resistencia con la pieza suelta, corriente abriendo el circuito.
6. Serie y paralelo.
7. Capacitor y potenciómetro.

## Enseñar jugando, con poco texto

- Una cosa nueva por nivel: probarla, usarla, y luego un giro.
- La consecuencia es la explicación: brillo, humo, chispa, corriente que se mueve o se frena (de + a −), lectura del multímetro. Sin fusible: la partida no lo tiene y está pendiente quitarlo de la Ruta.
- Primer gesto mostrado con una mano fantasma, no con un párrafo.
- Máximo unas 8 palabras visibles por paso. Fórmulas y "en la vida real" detrás de un botón.
- La pista dice qué está mal (resaltando la pieza), no la respuesta.
- La tabla de colores se mantiene donde haya resistencias.

## Proporción de pantalla (móvil 375x812)

| Zona | Hoy (medido) | Propuesto |
|---|---|---|
| HUD | 104 px | 56 px |
| Nave y globo | 150 px | 64 px |
| Protoboard / reto | placa de 100-120 px | 520 px |
| Bandeja de piezas (siempre abierta) | cajones cerrados | 130 px |

- Todo lo táctil de 48 px o más (mínimo 44).
- Mostrar solo las filas que usa el nivel, con paso de agujero de 32 px o más y la pieza levantada por encima del dedo.
- Un solo gesto en todo el juego: arrastrar (tocar pieza y luego destino como alternativa).
- Escritorio: misma placa escalada al alto, bandeja al lado.

## Revisión (7-dic)

Correcciones:
- Modo diodo: la caída del LED cambia con el color y muchos multímetros no encienden el azul ni el blanco (marcan "1/OL"). No darlos por quemados.
- Condensador: descargarlo a través de una resistencia, no con un puente.
- SCR: queda encendido solo en CC y por encima de su corriente de mantenimiento.
- Signo menos al invertir las puntas: en voltaje y corriente, no en ohmios.
- Resistencia: se puede medir en la placa sin alimentación si no hay caminos en paralelo (así lo hace la lección 6).
- Los 520 px de reto no valen para pantallas bajas: debe seguir el alto disponible, sin scroll.
- "Solo arrastrar" admite tocar para girar (LED, perilla).

Ya existe en el juego (no duplicar): en la Ruta, casi todo el orden de enseñanza, diodo de protección, voltímetro con signo, "OL" y continuidad; el capacitor está en el pod 1.
No se encontró (búsqueda parcial): mano animada, modo diodo, escalas manuales, medir condensador, potenciómetro como pieza.

## Estado

El rediseño de pantalla y de gestos propuesto arriba se probó en los cinco pods y el 7-dic se descartó: se mantiene el diseño anterior (nave con globo de pistas, gabinetes, pixel-art y una mecánica distinta por pod). No aplicar las secciones de proporción de pantalla ni de gesto único.
