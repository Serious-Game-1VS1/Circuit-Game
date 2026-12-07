# Cambios aplicados al anteproyecto CircuitSync

Entregable: `C:\Users\holaq\Downloads\Anteproyecto_CircuitSync_Formato_v1_revisado.docx` (copia con control de cambios, autor "Claude"). El original `Anteproyecto_CircuitSync_Formato_v1(1).docx` no se tocó (comparado byte a byte). Las imágenes se conservan (el .docx pesa 4,0 MB como antes).

## Cifras

- Revisiones rastreadas: 240 según Word (145 elementos de inserción y 167 de borrado en el XML, incluidas marcas de párrafo y filas).
- Comentarios de Word: 94, cada uno con el ID del hallazgo o de la decisión.
- Capítulos 7, 8 y 9 (y 7.1 a 7.5): intactos, verificado por comparación del XML. Sus entradas del índice tampoco se editaron.

## Verificación técnica

- Zip válido; Word (COM) abre el archivo sin error y exporta a PDF (80 páginas); se revisaron visualmente las páginas del Resumen, la sección 1.1 (FODA) y "Mecánicas de juego".
- `validate.py --original ... --author "Claude"`: sin errores en `document.xml`; no reporta texto cambiado fuera de `<w:ins>`/`<w:del>`. Sí reporta 1 error en cada uno de los cuatro archivos de comentarios (`comments*.xml`: atributo `r:id` sin resolver en el esquema, línea 1149 del XSD). Es un fallo de la herramienta, no del contenido: el mismo error aparece con un documento al que solo se le añade un comentario de prueba con `comment.py`. Word abre y muestra los 94 comentarios sin problema.
- No hay `soffice` ni `pdftoppm` en el equipo; el render se hizo con Word y PyMuPDF.

## Cambios por ID

Aplicado = con control de cambios; "C" = además lleva comentario.

**Grupo 1 (directo)**
- M-03, M-04, M-19, M-20, B-04, B-07, B-11, B-12, B-13, B-14, B-01 (solo "del" a "de"; D-12 comentado): aplicados.
- M-09: aplicado (comillas de cierre). M-10: no aplicado, porque en el XML `&lt;`, `&quot;` y `&amp;` son escapes válidos y Word muestra `<zona>`, comillas y `&` correctos; el hallazgo era un artefacto de la extracción.
- M-11 (fragmento de URL): aplicado. Siglas definidas en primer uso: UDLA, RDA, IoT, HU, CSV, SUS, CI/CD, QA, TI, WCAG (aplicado).
- M-06 (FODA duplicado): aplicado. Se borró la copia de 1.1 (leyenda, tabla y nota) y se añadió una frase que remite a la Tabla 20 (Anexo 1). C.
- M-05: parcial (solo comentario; no se reformula la fortaleza para no inventar contenido).
- M-08: aplicado, C. M-21: cita del sílabo añadida; marcador `[PENDIENTE DEL USUARIO...]` de 4.2.1 solo comentado, C.
- C-04: parcial. El índice de figuras y de tablas es de campos (TC) con texto fijo; no se editaron las entradas. Comentario en ambos títulos para actualizar con F9. C-05: aplicado (5.4 "Figura 19"; Anexo 1 "Figura 20" y se retira la mención a Unity; Anexo 3 "Figuras 21 a 24"). No hubo que renumerar rótulos, porque el cuerpo ya era coherente. C.
- M-12 (encabezados de 6.1): solo comentario. M-07 (cuestionario en Anexo 1): solo comentario.
- Referencias APA: parcial. Se restituyeron los guiones de títulos (B-14); no se añadieron cursivas ni datos.

**Grupo 2 (con comentario)**
- C-01: Resumen y Abstract redactados con palabras clave, marcados "borrador a aprobar por el autor". C.
- M-02 (1.1 y 6.3), M-15, M-16 (6.5 y Tabla 10), M-13, M-14, M-17, M-18: aplicados, C. M-16: Sauro (2011) no está en las referencias, así que no se usó; el 68 se quitó y quedó "valor de referencia que se fijará con la literatura".
- D-10: megabytes y tiempos de carga presentados como estimaciones del equipo (2.2.1, Tabla 16, 6.4); no se tocaron calificaciones ni totales de la matriz. A-04: solo comentario (la medición p95 ~100 ms necesita anexo de pruebas antes de citarla).
- S-6 (LOPDP "cumple/se adecuó") y S-7 (WCAG AA): reformulados a "se diseñó siguiendo" y "criterios seleccionados". C.
- C-03 / D-02: remisiones a los Anexos 4 a 9 y a las Tablas 24 a 26 reemplazadas por "se incluirá en la tesis" o eliminadas (1.1, 2.2.1, Tablas 4 y 8, 3.2, 4.1.2, 5.2, Tabla 18, Anexo 2). C. Los Anexos 1 a 3 no se tocaron. Quedan las entradas de índice a los Anexos y Tablas 22 a 27 (por F9).

**Grupo 3 (con "DECISIÓN D-xx: confirmar con el tutor antes de aceptar")**
- D-04 (interacción por arrastre y toque): Tabla 5, 4.1.2, Exclusiones. RNF-03 solo comentario (arrastre exige alternativa de un solo puntero).
- D-05 (Supabase, VM de Azure, Static Web Apps): Tabla 7, 2.2.1, Tabla 16 (solo justificación de la Alternativa 1; la matriz sigue válida en 4,40 y 4,30), 2.2.2, 4.1.2, 4.2.2, 5.4 y Tabla 18 (USD 48 y total 2.063 sin cambio). Las Figuras 4 y 19 no se editaron; comentario.
- D-06 (mecánicas): apartado nuevo "Mecánicas de juego" con las cuatro mecánicas y el fusible como variante; Tablas 4 y 6, niveles y limitaciones ajustados. Figuras 8 y 24 solo comentario. Lo que dice Diagnóstico debe confirmarse con el equipo.
- D-07 (cuenta atrás de 90 s; demo de 5 min con 50 s por pod; 12 min se conserva): Tabla 6 y 4.1.2.
- D-08 (poderes cada 2 pods limpios): Tabla 6, 2.2.1, 4.1.1, Casos de uso, MoSCoW, riesgos, 6.5 y Anexo 2 (criterios 4 y 5). Prioridad "Debe". Las horas de backlog (446/26) no se recalcularon.
- D-09: solo comentarios (4.1.2, 2.1.1, 5.1). D-12: solo comentario. D-03: aplicado en 4.1.5 (wireframes v3 históricos; diseño vigente es el prototipo v4), comentario en Anexo 3. D-11: solo comentarios (RF-01 y declaración del alcance).
- A-09, A-10 (comentario), A-11 (comentario), A-12 (tutor Chispa y tutorial opcional), B-09, B-10: aplicados según se indica.

## No aplicado y por qué

- C-02 / D-01 (capítulos 7 a 9): regla del autor, no se tocan.
- C-06: ver D-03 (parcial). Imágenes con fusible/interferencia: solo comentario.
- A-13, A-14: ver D-09 (solo comentario). A-05/A-06: aplicado vía D-06.
- M-12, B-02, B-03, B-05, B-06, M-07: formato o redacción larga; no aplicados (M-12 y M-07 con comentario).

## Pendiente de decisión del autor

1. Aprobar o rehacer Resumen y Abstract.
2. Confirmar con el tutor los cambios D-03 a D-08 (cada uno está comentado) y recalcular horas del backlog tras D-08.
3. Estado real del panel docente y reparto de roles (D-09); costos reales de Azure y Supabase (D-05).
4. Rehacer las Figuras 4, 8, 14, 19 y 24 y los wireframes.
5. Añadir Sauro (2011) a las referencias si se quiere restituir el valor 68; releer Albarracin-Acero et al. (2024) y Engelhardt y Beichner (2004).
6. Resolver `[PENDIENTE DEL USUARIO]` (RDA4); definir o mover a trabajo futuro el nivel 3.
7. Actualizar índices con F9 y decidir D-12 (fecha de entrega).
