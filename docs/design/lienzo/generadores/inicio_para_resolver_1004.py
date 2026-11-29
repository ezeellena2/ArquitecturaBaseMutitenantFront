"""El total de «Para resolver» del Inicio, en la compu y en el teléfono (2026-11-29, después de la v190): cada grupo dice
cuántos pendientes tiene y el total es su suma (v120). El grupo «Por aprobar» decía 4 con una sola fila, así que «Con
pendientes» sumaba 8 y decía 5, y «Más de 10 en un área» sumaba 21 y decía 18. Pasa a 1, como su fila, y con eso los
totales de siempre son ciertos; «Con los avisos de WhatsApp de Meta» pasa de 10 a 7. Corre después de
`wa_meta_aprobados_1004.py` y se puede volver a correr."""
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
LIENZO = Path(__file__).resolve().parent.parent

CAMBIOS = {
    "Inicio-Org": [
        ('<b>Por aprobar</b><span class="pr-a">Gestión de formularios</span><span class="cnt">4</span>',
         '<b>Por aprobar</b><span class="pr-a">Gestión de formularios</span><span class="cnt">1</span>', 3),
        ('<sc-if value="{{conMeta}}" hint-placeholder-val="{{no}}"><div class="tarjeta t52 pr"><div class="t-cab"><h2>Para resolver <span class="cnt">10</span>',
         '<sc-if value="{{conMeta}}" hint-placeholder-val="{{no}}"><div class="tarjeta t52 pr"><div class="t-cab"><h2>Para resolver <span class="cnt">7</span>', 1),
    ],
    "M-Inicio-Org": [
        ('<b>Por aprobar</b>· Formularios<span class="n">4</span>', '<b>Por aprobar</b>· Formularios<span class="n">1</span>', 3),
        ('cantPend: e === "Con los avisos de WhatsApp de Meta" ? "10" :', 'cantPend: e === "Con los avisos de WhatsApp de Meta" ? "7" :', 1),
    ],
}


def main():
    for tablero, cambios in CAMBIOS.items():
        ruta = LIENZO / f"{tablero}.dc.html"
        t = ruta.read_text(encoding="utf-8")
        for viejo, nuevo, veces in cambios:
            if t.count(nuevo) == veces and viejo not in t:
                continue
            assert t.count(viejo) == veces, (tablero, viejo[:80], t.count(viejo))
            t = t.replace(viejo, nuevo)
        ruta.write_text(t, encoding="utf-8")
        print(tablero, "al día")


if __name__ == "__main__":
    main()
