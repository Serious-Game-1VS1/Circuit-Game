# Capturas v4 para Figma (CircuitSync, juego actual)

PNG en `png/` (lienzo del juego: 360x640 en menus, 360x800 en el Taller). Orden = numero del nombre.

| Marco / archivo | Que muestra |
|---|---|
| 01_intro_v1 | Intro, vineta 1: pod averiado a la deriva |
| 02_intro_logo | Intro, ultima vineta: logo CIRCUITSYNC y Chispa |
| 03_menu_hangar | Menu principal: bahia, placa de perfil, Jugar duelo / Aprender / Logros |
| 04_aprender | Panel Aprender (Mecanicas, Nivel 1/2, Practicar) |
| 05_mecanicas | Las 10 tarjetas de mecanicas (nivel 2 con candado) |
| 06_jugar_duelo_salas | Panel Jugar duelo con la lista de salas abiertas (3 salas simuladas) |
| 07_jugar_solo | Mismo panel, seccion Jugar solo contra bot con dificultad Dificil elegida |
| 08_tutorial_resistencia_hueco_rojo | Tutorial Resistencia, paso 1: hueco rojo y Chispa |
| 09_multimetro_verde_check | Practica: pieza correcta (470 ohm), luz Verde y boton CHECK |
| 10_taller_placa_protoboard | Tutorial Placa, paso Prueba: protoboard con 2 luces y 4 cables |
| 11_combinar | Tutorial Combinar, paso 1 |
| 12_divisor | Tutorial Divisor, paso 1 |
| 13_protegido | Tutorial Protegido, paso 1 |
| 14_puerta | Puerta (pregunta cronometrada) abierta con ?puertas=1 en practica nivel 1 |
| 15_carrera_final | Carrera final: dos naves hacia la meta |
| 16_podio | Podio con puntos, tiempos y «Que repasar» |
| 17_recompensas | Panel Recompensas: +580 XP, rango, insignias |
| 18_logros | Panel Logros: insignias, habilidades, naves |

Notas: los campos HTML (alias, codigo) no salen en las capturas del canvas. Las salas de 06, el podio y la carrera usan datos simulados (alias Ricardo vs Bot).

## Importar a mano en Figma
El conector de Figma NO pudo crear la pagina «v4 – Juego actual»: el archivo A (gt4P9j5IGhm8BAfJYUvcap) esta en plan Starter y ya tiene 3 paginas (limite del plan), asi que no se anadio nada.
1. Libera una pagina (o pasa a Professional) o usa un archivo nuevo; crea la pagina «v4 – Juego actual».
2. Arrastra todos los PNG de `png/` a esa pagina a la vez (Figma los coloca ordenados por nombre).
3. Renombra cada capa al nombre del archivo sin `.png` si hace falta (la tabla de arriba) y agrupalos en filas de 6.
