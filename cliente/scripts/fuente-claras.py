#!/usr/bin/env python3
"""Genera public/fuentes/Claras.ttf: la B, el 2 y el 5 con forma clásica 5x7 (en Pixelify se leían G, 8 y S).

index.html la declara en la familia "Pixelify Sans" solo para esos 3 caracteres (unicode-range).
Mismos avances y métricas que Pixelify: no cambia ningún ancho. Requiere fontTools.
"""
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

CARPETA = Path(__file__).resolve().parent.parent / "public" / "fuentes"
# columnas y filas (de arriba abajo) de la rejilla de Pixelify, en unidades de 1000 por em
XS, YS = [60, 153, 241, 338, 428, 525], [631, 535, 445, 355, 265, 174, 83, -12]
GLIFOS = {
    "B": ["XXXX.", "X...X", "X...X", "XXXX.", "X...X", "X...X", "XXXX."],
    "2": [".XXX.", "X...X", "....X", "..XX.", ".X...", "X....", "XXXXX"],
    "5": ["XXXXX", "X....", "XXXX.", "....X", "....X", "X...X", ".XXX."],
}

base = TTFont(CARPETA / "PixelifySans.ttf")
cmap, hhea = base.getBestCmap(), base["hhea"]
glifos, avances = {".notdef": TTGlyphPen(None).glyph()}, {".notdef": (500, 0)}
for letra, filas in GLIFOS.items():
    lapiz = TTGlyphPen(None)
    for f, fila in enumerate(filas):
        for c, x in enumerate(fila):
            if x != "X":
                continue
            # cada píxel, con 1 unidad de solape hacia abajo para que no se vea la costura
            x0, x1, y0, y1 = XS[c], XS[c + 1], YS[f + 1] - 1, YS[f]
            lapiz.moveTo((x0, y0))
            for p in ((x0, y1), (x1, y1), (x1, y0)):
                lapiz.lineTo(p)
            lapiz.closePath()
    glifos[letra] = lapiz.glyph()
    avances[letra] = (base["hmtx"][cmap[ord(letra)]][0], XS[0])

fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(list(glifos))
fb.setupCharacterMap({ord(k): k for k in GLIFOS})
fb.setupGlyf(glifos)
fb.setupHorizontalMetrics(avances)
fb.setupHorizontalHeader(ascent=hhea.ascent, descent=hhea.descent)
fb.setupNameTable({"familyName": "CircuitSync Claras", "styleName": "Regular"})
fb.setupOS2(sTypoAscender=hhea.ascent, sTypoDescender=hhea.descent, usWinAscent=hhea.ascent, usWinDescent=-hhea.descent)
fb.setupPost()
fb.save(CARPETA / "Claras.ttf")
