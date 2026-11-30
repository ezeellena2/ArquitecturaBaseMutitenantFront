"""Barrido de la v191 en el menú lateral (2026-11-29; decisiones 292 y 306, MC3-D de ArquitecturaBase): lleva «⋘» y «⋙» de
`Criterio-Menus` (sección «Menú lateral») a todos los tableros vivos de compu que dibujan el menú lateral: los de `canvas.json` y
los del lienzo aparte de «Módulos y suscripciones» (`canvas-modulos.json`).

- **Menú abierto:** «⋘» en el renglón de Inicio, contra el borde derecho del menú, con «Contraer el menú» en `aria-label` y en el
  tooltip (`title`), con el marcado de «Abierto, con el panel de Administración» de `Criterio-Menus` (`.t19-mc`, sin `.h`: en
  reposo) y su CSS tal cual, con los colores del menú del tablero: `--lado-t2`, y al pasar el mouse `--lado-t1` sobre
  `--lado-borde` al 60 % (el `oklch(0.865 0.04 95 / 0.6)` de `Criterio-Menus`, que se ve también sobre Inicio activo).
- **Con un panel abierto** (Administración, WhatsApp, Gestión de formularios u otro), igual: el renglón de Inicio también lleva «⋘».
- **Se va la flecha redonda del borde del menú** («Contraer navegación»): `.ab-sidebar__toggle` en la forma `ab-sidebar` y
  `.w-plegar` del menú en la forma `w-sb`. Su CSS queda sin uso y no se toca.
- **La flecha del panel sigue** (`.adm-cerrar` y el `.w-plegar` «Cerrar …» del borde del panel): cierra solo el panel.
- **Contraído, «⋙» debajo del ícono de Inicio:** ningún tablero vivo dibuja el menú contraído (salvo `Criterio-Menus`, que ya lo
  tiene); si aparece uno, el barrido lo frena con un error.
- **Los teléfonos (`M-*`) no cambian.**

Una función por forma de menú, que cambia cada menú del tablero en su lugar (un tablero con varios estados dibujados tiene varios):
- `menu_ab`: `<aside class="ab-sidebar">` (la base, con `ab-sidebar__link`). El botón va en el `<li>` de Inicio, al lado del enlace.
- `menu_w`: `<aside class="w-sb">` (las piezas `w-*` de WhatsApp, también la base 2). El enlace de Inicio y el botón van en un
  `<div class="v191-ini">`, y la línea que separa Inicio de la opción de abajo se copia del tablero para ese envoltorio.
- `menu_esquema`: el esquema del marco de `Criterio-Marco` (`.app .sb`), con el botón dentro del renglón, como en `Criterio-Menus`.

Lo que suma CSS va en un bloque `<style data-v191="chevrones">`, que lo frena si ya corrió: se puede volver a correr.
Con `--lista` solo lista los tableros y su forma; con `--tableros A,B` corre solo esos; con `--probar`, no escribe."""
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from estados_util import rep  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")
LIENZO = pathlib.Path(__file__).resolve().parent.parent
MARCA = 'data-v191="chevrones"'

# ---------------------------------------------------------------------------------------------------------------- las piezas
# Los chevrones de `Criterio-Menus` (t1920_marco_1004.chevrones), tal cual.
CHEV_CONTRAER = "m8 6-6 6 6 6M15 6l-6 6 6 6M22 6l-6 6 6 6"
CHEV_EXPANDIR = "m2 6 6 6-6 6M9 6l6 6-6 6M16 6l6 6-6 6"


def chevrones(d):
    return (f'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
            f'stroke-linejoin="round" aria-hidden="true"><path d="{d}"/></svg>')


BOTON = (f'<button type="button" class="t19-mc" aria-label="Contraer el menú" title="Contraer el menú">{chevrones(CHEV_CONTRAER)}'
         '</button>')

# El CSS de `.t19-mc` de `Criterio-Menus`, con los colores del menú del tablero.
CSS_COMUN = """/* La 292 (decisión 306): «⋘» en el renglón de Inicio, contra el borde derecho del menú; reemplaza a la flecha redonda del borde. */
.t19-mc { position: absolute; right: 2px; top: 50%; transform: translateY(-50%); z-index: 1; width: 20.7px/*28px*/; height: 20.7px/*28px*/; padding: 0; border: 0; border-radius: 3px/*8px*/; background: transparent; color: var(--lado-t2, var(--t2)); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; font-weight: 400; }
.t19-mc:hover { background: color-mix(in oklab, var(--lado-borde, oklch(0.865 0.04 95)) 60%, transparent); color: var(--lado-t1, var(--t1)); }
"""
CSS_AB = """.ab-sidebar__list > li.v191-ini { position: relative; }
"""
CSS_W = """.w-nav > .v191-ini { position: relative; }
"""
CSS_ESQUEMA = """.app .sb > .ln.v191-ini { position: relative; }
"""

# ---------------------------------------------------------------------------------------------------------------- ayudas
RE_AB = re.compile(r'<aside class="ab-sidebar[" ][^>]*>.*?</aside>', re.S)
RE_W = re.compile(r'<aside class="w-sb[" ][^>]*>.*?</aside>', re.S)
RE_TOGGLE = re.compile(r'\n?[ \t]*<button[^>]*\bab-sidebar__toggle\b[^>]*>.*?</button>', re.S)
RE_PLEGAR_MENU = re.compile(r'<button type="button" class="w-plegar" aria-label="Contraer navegación">.*?</button>', re.S)
RE_INICIO_AB = re.compile(r'<li><a class="ab-sidebar__link[^"]*"[^>]*>(?:(?!</a>).)*?<span class="ab-sidebar__link-label">Inicio</span></a>'
                          r'</li>', re.S)
RE_INICIO_W = re.compile(r'<a class="w-ln[^"]*"[^>]*>(?:(?!</a>).)*?</svg> Inicio</a>', re.S)
INICIO_ESQUEMA = '<span class="ln on">Inicio</span>'
# Cualquier forma de la flecha del borde o del menú contraído que el barrido no conozca lo frena.
RE_FLECHA = re.compile(r'aria-label="(?:Contraer|Expandir) navegación"')
RE_CONTRAIDO = re.compile(r'ab-sidebar--collapsed|class="w-sb[^"]*\bchico\b|class="sb chico"')


def leer(nombre):
    """El tablero con los renglones en `\\n` (unos están en CRLF y otros en LF: `escribir` deja cada uno como estaba)."""
    return (LIENZO / f"{nombre}.dc.html").read_bytes().decode("utf-8").replace("\r\n", "\n")


def escribir(nombre, t):
    ruta = LIENZO / f"{nombre}.dc.html"
    crlf = b"\r\n" in ruta.read_bytes()
    ruta.write_bytes((t.replace("\n", "\r\n") if crlf else t).encode("utf-8"))


def cuerpo(t):
    return t.split("</helmet>", 1)[1] if "</helmet>" in t else t


def en_cada(t, patron, cambio):
    """Aplica `cambio` a cada menú que encuentra `patron` en el cuerpo del tablero; devuelve el tablero y cuántos cambió."""
    cabeza, sep, resto = t.partition("</helmet>")
    n = 0

    def uno(m):
        nonlocal n
        n += 1
        return cambio(m.group(0))
    resto = patron.sub(uno, resto)
    return cabeza + sep + resto, n


# ---------------------------------------------------------------------------------------------------------------- una función por forma
def menu_ab(t):
    """`<aside class="ab-sidebar">`: se va `.ab-sidebar__toggle`; «⋘» va en el `<li>` de Inicio, al lado del enlace."""
    def cambio(aside):
        assert len(RE_TOGGLE.findall(aside)) == 1, "flecha del borde"
        aside = RE_TOGGLE.sub("", aside)
        inicio = RE_INICIO_AB.findall(aside)
        assert len(inicio) == 1, "renglón de Inicio"
        nuevo = '<li class="v191-ini">' + inicio[0][len("<li>"):-len("</li>")] + BOTON + "</li>"
        return rep(aside, inicio[0], nuevo)
    t, n = en_cada(t, RE_AB, cambio)
    return t, n, CSS_AB


def menu_w(t):
    """`<aside class="w-sb">`: se va el `.w-plegar` del menú (con un panel abierto no está: el del panel sigue); el enlace de Inicio
    y «⋘» van en un envoltorio, y la línea de abajo de Inicio, que pedía un `.w-ln` antes, se copia del tablero para él."""
    def cambio(aside):
        assert len(RE_PLEGAR_MENU.findall(aside)) <= 1, "flecha del borde"
        aside = RE_PLEGAR_MENU.sub("", aside)
        assert "w-plegar" not in aside, "otra flecha en el menú"
        inicio = RE_INICIO_W.findall(aside)
        assert len(inicio) == 1, "renglón de Inicio"
        assert re.search(r'<nav class="w-nav"[^>]*>' + re.escape(inicio[0]), aside), "Inicio primero"
        return rep(aside, inicio[0], f'<div class="v191-ini">{inicio[0]}{BOTON}</div>')
    t, n = en_cada(t, RE_W, cambio)
    linea = re.search(r'\n\.w-nav > \.w-ln \+ \.w-ln::before, [^{\n]*\{\n?([^}]*)\}', t)
    assert linea, "la línea entre opciones del menú"
    css = CSS_W + ".w-nav > .v191-ini + .w-ln::before {\n" + linea.group(1).rstrip() + " }\n"
    return t, n, css


def menu_esquema(t):
    """El esquema del marco (`.app .sb` de `Criterio-Marco`): «⋘» dentro del renglón de Inicio, como en `Criterio-Menus`."""
    c = cuerpo(t)
    assert c.count('<div class="app"') == 1 and c.count(INICIO_ESQUEMA) == 1, "esquema del marco"
    t = rep(t, INICIO_ESQUEMA, f'<span class="ln on v191-ini">Inicio{BOTON}</span>')
    return t, 1, CSS_ESQUEMA


# ---------------------------------------------------------------------------------------------------------------- la lista
def vivos():
    """Los tableros de compu de los dos índices, con su ancho."""
    tableros = {}
    for indice in ("canvas.json", "canvas-modulos.json"):
        for archivo, b in json.loads((LIENZO / indice).read_text(encoding="utf-8"))["boards"].items():
            if b["w"] >= 1000 and not archivo.startswith("M-"):
                tableros[archivo[:-len(".dc.html")]] = indice
    return tableros


def formas(t):
    """Las formas de menú que dibuja el tablero (vacío si no dibuja el menú lateral)."""
    c = cuerpo(t)
    if "t19-mc" in c and "v191-ini" not in c:
        return ["criterio"]
    salida = []
    if RE_AB.search(c):
        salida.append("ab")
    if RE_W.search(c):
        salida.append("w")
    if '<div class="app"' in c and INICIO_ESQUEMA in c:
        salida.append("esquema")
    return salida


FUNCIONES = {"ab": menu_ab, "w": menu_w, "esquema": menu_esquema}


def lista():
    salida = {}
    for nombre in sorted(vivos()):
        t = leer(nombre)
        f = formas(t)
        c = cuerpo(t)
        sin_forma = c
        for patron in (RE_AB, RE_W):
            sin_forma = patron.sub("", sin_forma)
        # Una flecha del borde o un renglón de Inicio fuera de las formas conocidas frena el barrido.
        assert not RE_FLECHA.search(sin_forma), (nombre, "flecha del borde fuera de las formas")
        assert not RE_INICIO_W.search(sin_forma) and not RE_INICIO_AB.search(sin_forma), (nombre, "Inicio fuera de las formas")
        if f and f != ["criterio"]:
            assert not RE_CONTRAIDO.search(c), (nombre, "menú contraído: va «⋙» debajo del ícono de Inicio")
        salida[nombre] = f
    return salida


def procesar(nombre, f):
    t = leer(nombre)
    if MARCA in t:
        print("ya estaba", nombre)
        return None
    nuevo, css, cuantos = t, CSS_COMUN, {}
    for forma in f:
        nuevo, n, extra = FUNCIONES[forma](nuevo)
        assert n, (nombre, forma)
        cuantos[forma] = n
        css += extra
    assert nuevo != t, nombre
    assert not RE_FLECHA.search(cuerpo(nuevo)), (nombre, "quedó una flecha del borde")
    nuevo = rep(nuevo, "</helmet>", f"<style {MARCA}>\n/* v191 · chevrones del menú (v191_chevrones_1004.py). */\n{css}</style>\n</helmet>")
    if "--probar" in sys.argv:
        print("probado", nombre, cuantos)
        return cuantos
    escribir(nombre, nuevo)
    print("ok", nombre, cuantos)
    return cuantos


if __name__ == "__main__":
    todos = lista()
    con_menu = {n: f for n, f in todos.items() if f and f != ["criterio"]}
    if "--lista" in sys.argv:
        for n, f in todos.items():
            if f:
                print(f"{n:45s} {'+'.join(f)}")
        print(len(con_menu), "tableros con el menú lateral para cambiar;",
              sum(1 for f in todos.values() if f == ["criterio"]), "ya con los chevrones")
        sys.exit(0)
    pedidos = list(con_menu)
    if "--tableros" in sys.argv:
        pedidos = sys.argv[sys.argv.index("--tableros") + 1].split(",")
        assert all(p in con_menu for p in pedidos), [p for p in pedidos if p not in con_menu]
    fallas, totales = [], {}
    for p in pedidos:
        try:
            r = procesar(p, con_menu[p])
            for forma in (r or {}):
                totales[forma] = totales.get(forma, 0) + 1
        except AssertionError as e:
            fallas.append(p)
            print("FALLA", p, repr(e)[:400])
    print("tableros por forma:", totales)
    assert not fallas, fallas
