"""v191 en el resto del lienzo · zona `FRM-Catalogo*` (2026-11-29; decisiones 291 y 306). Lleva la pieza de etiqueta y valor `.ev`
(291, TC5-A), tal como quedó en `FRM-Catalogo`, `M-FRM-Catalogo` y `M-FRM-Catalogo-Campos`, a los demás tableros vivos de los
catálogos. Cambia los tableros en su lugar, con un bloque `<style data-v191="frm_catalogos">` que los frena si ya lo tienen, así que
se puede volver a correr. No toca `canvas.json`: ningún tablero crece.

Qué cambia:
- **El resumen gris de «El catálogo»** («Escritas a mano · Texto», «De los contactos de WhatsApp», «De los miembros») pasa a la
  pieza, con «De dónde salen» y, si lo hay, «Tipo de valor»: en la compu, de borde a borde debajo de la banda de la caja (`.bab`);
  en el teléfono, sola, debajo de «El catálogo».
- **Las tarjetas `.dl` del teléfono**, en la pieza: las de una lista suelta (`M-FRM-Catalogos`), sola debajo del nombre, como
  `M-Filas-Base2`; las de un grupo (`.ap-grupo`), de borde a borde dentro de la tarjeta, como `M-FRM-Catalogo-Campos`; las de ordenar
  (`.q-tj`), de borde a borde, como `M-FRM-Catalogo`, con el error de la fila debajo.
- **«Revisión» de Importar:** el archivo, la hoja, las filas leídas y las que no cambian (`DetailGrid` en el front), en la pieza, de
  borde a borde en su zona.
- **«Lo que cambia» de la propuesta en el teléfono:** los renglones «Se suma / Cambia / Se quita» con el valor en gris debajo, en la
  pieza. En la compu queda la tabla de una fila, que es la misma de `Rol-Propuesta` y `Usuario-Propuesta`.
- **Los renglones «Rótulo  valor» que se leen:** el campo en solo lectura de los diálogos de campos (`.md-f` con `.lee`), de borde a
  borde debajo de «Campo 1 de 2»; y «Otras opciones» de los catálogos de contactos y de miembros en el teléfono (`.ap-dato`), sola.

Uso: `python v191_frm_catalogos_1004.py [--tableros A,B]`."""
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from estados_util import rep  # noqa: E402
from t1920_pieza_1004 import CSS_EV, CSS_EV_M, cierre, ev, hijos  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")
LIENZO = pathlib.Path(__file__).resolve().parent.parent
MARCA = 'data-v191="frm_catalogos"'
# Los tableros que ya tienen lo aprobado (v191) no son de esta zona.
YA_ESTAN = {"FRM-Catalogo", "M-FRM-Catalogo", "M-FRM-Catalogo-Campos"}


def zona():
    """Los tableros vivos cuyo nombre, sin el `M-`, empieza con `FRM-Catalogo`, salvo los que ya están."""
    boards = json.loads((LIENZO / "canvas.json").read_text(encoding="utf-8"))["boards"]
    nombres = (n[: -len(".dc.html")] for n in boards)
    return sorted(n for n in nombres if re.sub(r"^M-", "", n).startswith("FRM-Catalogo") and n not in YA_ESTAN)


# ---------------------------------------------------------------------------------------------------------------- ayudas
def dentro_de(t, i, clase):
    """Si la posición `i` cae adentro de un `<div>` con la clase `clase` (cuenta los `<div>` abiertos hasta ahí)."""
    pila = []
    for m in re.finditer(r'<div\b([^>]*)>|</div>', t[:i]):
        if m.group(0) == "</div>":
            pila.pop()
        else:
            c = re.search(r'class="([^"]*)"', m.group(1))
            pila.append(c.group(1).split() if c else [])
    return any(clase in cs for cs in pila)


def resumen(texto):
    """«Escritas a mano · Texto» → [(«De dónde salen», «Escritas a mano»), («Tipo de valor», «Texto»)]."""
    partes = texto.split(" · ")
    assert 1 <= len(partes) <= 2, texto
    return [("De dónde salen", partes[0])] + ([("Tipo de valor", partes[1])] if len(partes) == 2 else [])


def resumen_compu(t):
    """«El catálogo» en la compu: el resumen gris, en la pieza de borde a borde debajo de la banda."""
    total = t.count('<p class="k-de">')
    t, n = re.subn(r'<div class="k-g1"><p class="k-de">([^<]*)</p>',
                   lambda m: ev(resumen(m.group(1)), "bab") + '<div class="k-g1">', t)
    assert n == total, (n, total)
    return t, n


def resumen_tel(t):
    """«El catálogo» en el teléfono: el resumen gris, en la pieza sola debajo del título del grupo."""
    total = t.count('<p class="t-de">')
    t, n = re.subn(r'<div class="f-campos"><p class="t-de">([^<]*)</p>',
                   lambda m: '<div class="f-campos">' + ev(resumen(m.group(1)), "tel"), t)
    assert n == total, (n, total)
    return t, n


def tarjetas(t):
    """Los datos de cada tarjeta del teléfono (`.dl`, con cada `.c` de su `.k` y su `.v`), en la pieza: de borde a borde si la
    tarjeta está en un grupo (`.ap-grupo`), sola si es de una lista suelta."""
    n = 0
    while '<span class="dl">' in t:
        i = t.index('<span class="dl">')
        j = cierre(t, i)
        pares = []
        for _, c in hijos(t[i + len('<span class="dl">'):j - len("</span>")]):
            (ak, k), (av, v) = hijos(c)
            assert ak == '<span class="k">' and av.startswith('<span class="v'), (ak, av)
            pares.append((k, v, re.search(r'class="v ?([^"]*)"', av).group(1)))
        clases = "ev bab tel" if dentro_de(t, i, "ap-grupo") else "ev tel"
        dl = f'<dl class="{clases}">' + "".join(
            f"<dt>{k}</dt><dd{f' class={chr(34)}{x}{chr(34)}' if x else ''}>{v}</dd>" for k, v, x in pares) + "</dl>"
        t = t[:i] + dl + t[j:]
        n += 1
    return t, n


def con_css(t, css, telefono):
    """La pieza y dónde va, en un bloque propio antes de `</helmet>`, último para que mande."""
    assert MARCA not in t
    todo = CSS_EV + (CSS_EV_M if telefono else "") + css
    return rep(t, "</helmet>", f"<style {MARCA}>\n/* 291 · TC5-A: la pieza de etiqueta y valor (v191_frm_catalogos_1004.py). */\n{todo}</style>\n</helmet>")


# Dónde va la pieza (lo único que se suma alrededor; la pieza es la de `CSS_EV`).
CSS_CAJA = ".w-caja > .ev.bab { border-bottom: 1px solid var(--borde); }\n"
CSS_IMPORTAR = (".imp-z > .ev.bab { margin: 0 -14.4px; border-bottom: 1px solid var(--borde); }\n"
                ".imp-z > .ev.bab:first-child { margin-top: -8.6px; }\n"
                ".imp-z > .imp-franja + .ev.bab { border-top: 1px solid var(--borde); }\n")
CSS_TEL = (".f-campos > .ev { margin-bottom: 2px; }\n"
           # Lo que la tarjeta decía del valor (`.b2-tj .v …`) sigue en su celda.
           ".ev > dd.mono { font-family: ui-monospace, Consolas, monospace; }\n"
           ".ev > dd .mal { color: oklch(0.5 0.19 25); }\n"
           ".ev > dd .ap-i { vertical-align: middle; }\n"
           # Una tarjeta de una lista suelta: la pieza va sola, debajo del nombre (M-Filas-Base2).
           ".b2-tj .cu > .ev { margin: 8px -36px 0 0; }\n"
           # Una tarjeta de un grupo: de borde a borde (M-FRM-Catalogo-Campos); con el número, desde el borde de la tarjeta.
           ".ap-grupo .b2-tj .cu > .ev { margin: 8px -52px -12px -16px; border-top: 1px solid var(--borde); }\n"
           ".ap-grupo .b2-tj .num + .cu > .ev { margin-left: -56px; }\n"
           # Ordenar (M-FRM-Catalogo): de borde a borde; si la fila tiene un error, va debajo de la pieza.
           ".q-tj > .ev { grid-row: 2; grid-column: 1 / -1; margin: 8px -6px -10px -14px; border-top: 1px solid var(--borde); }\n"
           ".q-tj > .ev:not(:last-child) { margin-bottom: 0; }\n"
           ".q-tj > .ev + .er, .q-tj > .ev + .q-err { margin-top: 8px; }\n"
           ".q-tj.baja > .ev > dd, .q-tj.borrar > .ev > dd { color: var(--t3); }\n"
           # En lugar de un grupo («Lo que cambia», «Otras opciones»): sola, con el margen del grupo que reemplaza.
           ".ev.ap-ev { flex-shrink: 0; margin: 0 16px; }\n")
CSS_LECTURA = (".md-op > .ev.bab { border-bottom: 1px solid var(--borde); }\n"
               ".ev > dd.mono { font-family: ui-monospace, Consolas, monospace; }\n")


def lo_que_cambia(t):
    """«Lo que cambia» de la propuesta en el teléfono: los renglones con el valor en gris debajo, en la pieza."""
    def uno(m):
        pares = []
        for _, it in hijos(m.group(1), "div"):
            (_, tx), = hijos(it)
            k = re.fullmatch(r"<b>([^<]*)</b>(.*)", tx, re.S)
            (_, v), = hijos(k.group(2))
            pares.append((k.group(1), v))
        return '<div class="ap-gtit">Lo que cambia</div>' + ev(pares, "tel ap-ev")
    total = t.count('<div class="ap-gtit">Lo que cambia</div>')
    t, n = re.subn(r'<div class="ap-gtit">Lo que cambia</div><div class="ap-grupo">((?:<div class="ap-it ">.*?</span></span></div>)+)</div>',
                   uno, t)
    assert n == total, (n, total)
    return t, n


def datos_tel(t):
    """Un grupo del teléfono hecho solo de renglones «Rótulo  valor» que se leen (`.ap-dato`), en la pieza."""
    total = t.count('<div class="ap-dato')
    hechos = 0

    def uno(m):
        nonlocal hechos
        pares = re.findall(r'<div class="ap-dato"><span class="k">([^<]*)</span><span class="v">([^<]*)</span></div>', m.group(1))
        hechos += len(pares)
        return ev(pares, "tel ap-ev")
    t, n = re.subn(r'<div class="ap-grupo">((?:<div class="ap-dato"><span class="k">[^<]*</span><span class="v">[^<]*</span></div>)+)</div>', uno, t)
    assert hechos == total, (hechos, total)
    return t, n


def lectura_compu(t):
    """El campo en solo lectura (los renglones `.md-f` con su valor en `.lee`), en la pieza de borde a borde debajo de su banda."""
    total = t.count('<span class="lee')
    fila = r'<div class="md-f(?: junto)?"><span class="rt">([^<]*)</span><span class="ctl"><span class="lee( mono)?">([^<]*)</span></span></div>'

    def uno(m):
        pares = re.findall(fila, m.group(0))
        dl = f'<dl class="ev bab">' + "".join(f"<dt>{k}</dt><dd{' class=' + chr(34) + 'mono' + chr(34) if x else ''}>{v}</dd>"
                                             for k, x, v in pares) + "</dl>"
        return dl
    t, n = re.subn(r"(?:" + fila + r")+", uno, t)
    assert t.count('<span class="lee') == 0, total
    return t, n


def importar(t):
    """«Revisión» de Importar: los datos del archivo (`.g-det`), en la pieza; también su forma en gris mientras revisa, para que
    no salte (160)."""
    def uno(m):
        celdas = re.findall(r'<span class="k">(.*?)</span><span>(.*?)</span>', m.group(2))
        assert len(celdas) == 4, m.group(0)[:200]
        dl = ev(celdas, "bab")
        return dl.replace("<dl ", "<dl" + (m.group(1) or "") + " ", 1)
    total = t.count('<div class="g-det"')
    t, n = re.subn(r'<div class="g-det"( aria-hidden="true")?>((?:<span class="k">(?:[^<]|<i [^>]*></i>)*</span>'
                   r'<span>(?:[^<]|<i [^>]*></i>)*</span>)+)</div>', uno, t)
    assert n == total, (n, total)
    return t, n


# ---------------------------------------------------------------------------------------------------------------- todo
def uno(nombre):
    ruta = LIENZO / f"{nombre}.dc.html"
    t = ruta.read_text(encoding="utf-8")
    if MARCA in t:
        print("ya está", nombre)
        return
    cab, cuerpo = t.split("</helmet>", 1)
    telefono = nombre.startswith("M-")
    hechos = {}
    if telefono:
        cuerpo, hechos["resumen"] = resumen_tel(cuerpo)
        cuerpo, hechos["tarjetas"] = tarjetas(cuerpo)
        cuerpo, hechos["lo que cambia"] = lo_que_cambia(cuerpo)
        cuerpo, hechos["datos"] = datos_tel(cuerpo)
        css = CSS_TEL
    else:
        cuerpo, hechos["resumen"] = resumen_compu(cuerpo)
        cuerpo, hechos["revisión"] = importar(cuerpo)
        cuerpo, hechos["solo lectura"] = lectura_compu(cuerpo)
        css = CSS_CAJA + (CSS_IMPORTAR if hechos["revisión"] else "") + (CSS_LECTURA if hechos["solo lectura"] else "")
    hechos = {k: v for k, v in hechos.items() if v}
    if not hechos:
        print("sin cambios", nombre)
        return
    t = con_css(cab + "</helmet>" + cuerpo, css, telefono)
    assert t.count("<sc-if") == t.count("</sc-if>"), nombre
    ruta.write_text(t, encoding="utf-8")
    print("ok", nombre, hechos)


if __name__ == "__main__":
    pedidos = zona()
    if "--tableros" in sys.argv:
        pedidos = sys.argv[sys.argv.index("--tableros") + 1].split(",")
    for p in pedidos:
        uno(p)
