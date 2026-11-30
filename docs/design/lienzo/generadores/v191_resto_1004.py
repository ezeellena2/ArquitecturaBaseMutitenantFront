"""Barrido de la v191 en el resto del lienzo (2026-11-29; decisiones 290, 291 y 306): lleva lo aprobado en los 24 tableros de la
v191 a los tableros vivos que no son de Formularios, WhatsApp ni el asistente (los que, sin el `M-`, no empiezan con `FRM-`, `WA-`,
`Plat-WA-`, `Asistente-` ni `Plat-Asistente-`), más los de «Módulos y suscripciones» de su lienzo aparte (`canvas-modulos.json`).

- **Sin permiso (290), como `Error-Org` y `M-Error-Org`:**
  - la pantalla conserva su título (el de su entrada del menú, o el de su sección si el título es un dato, con su «volver» si es
    hija) y adentro el vacío «No tenés permiso.» con «Volver al inicio» con borde, en `MOD-*`, `Plat-MOD-*`, `Plat-Org-Modulos`,
    `Config-Plat-Modulos` y el estado «Sin permiso» de `Config-Plat-Base2`, con sus teléfonos;
  - la 404, adentro del marco, en `Avisos` y `M-Avisos` (un módulo apagado);
  - un diálogo o una hoja contesta en su lugar, sin botón: «Nuevo precio» de `Plat-MOD-Precio` y la hoja de exportar de
    `M-MOD-Exportar`;
  - el marcado de `Campana-14` y `Campana-21`, que ningún estado muestra, y las dos filas de `Criterio-Decisiones`.
- **La pieza de etiqueta y valor (291, TC5-A), como `Criterio-Tablas`, `Invitacion` y `M-Filas-Base2`:** reemplaza a la grilla de
  `DetailGrid` (`.cambios`, `.b2-lec`, `.mod-dl`, `.mod-kv`, `.g-det`, `.z-d`, `.pl-datos`, `.mod-mail-dl`), a los renglones
  «Rótulo / valor» de las hojas y los grupos del teléfono (`.ap-det`; `.ap-it` de «Invitación» y de «Lo que cambia» en una
  propuesta) y a las tarjetas `.dl` de las listas del teléfono, también en `Criterio-Tablas-Base2`. Sola lleva borde; como cuerpo
  de una tarjeta, una zona con banda o una caja va de borde a borde (`.ev.bab`).
- **Las tarjetas del chat (291):** la propuesta de `Usuarios-Invitar-Propuesta` y su teléfono, copiada de `Asistente-Org-Acciones`.

Quedan como estaban: el «Así llega» de `Plat-FRM-Plantilla-Reglas` y el mínimo y el máximo de `M-Config-Plat-Modulos` (van con un
campo que se edita), el panel de revisión de `Campana-25` (ningún estado lo muestra) y el «Ir al inicio» de `Sesion` y `M-Sesion`
(la sesión cerrada por la baja, no la falta de permiso).

Cambia los tableros en su lugar, con un bloque `<style data-v191="resto">` que lo frena si ya corrió: se puede volver a correr.
Con `--tableros A,B` corre solo esos; con `--rehacer`, parte de los tableros como estaban en la v191 (`BASE`) aunque ya tengan la
marca; con `--probar`, no escribe."""
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from estados_util import rango_bloque, rep  # noqa: E402
import t1920_marco_1004 as MARCO  # noqa: E402
import t1920_pieza_1004 as PIEZA  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")
LIENZO = pathlib.Path(__file__).resolve().parent.parent
MARCA = 'data-v191="resto"'
NO_TENES = MARCO.NO_TENES
NO_ENCONTRAMOS = MARCO.NO_ENCONTRAMOS

# ---------------------------------------------------------------------------------------------------------------- el CSS
# La pieza, tal cual la de la v191 (`t1920_pieza_1004.py`); en el teléfono, la letra de 13.
CSS_EV = PIEZA.CSS_EV
CSS_EV_M = PIEZA.CSS_EV_M
# Una (i) abierta dentro de la pieza no se corta.
CSS_EV_TIP = 'dl.ev:has([role="tooltip"]){overflow:visible}\n'
# El vacío de la compu (`Error-Org`, de «Criterio · Tablas y listas»).
CSS_VACIO = MARCO.CSS_COMPU.split("\n", 1)[1]
# El vacío del teléfono (`M-Error-Org`, de `M-FRM-Respuestas`). Algunos teléfonos ya tienen otro `.ap-vacio` (con borde de
# puntos, para sus listas vacías): el de la 290 lleva además `.v191-sp`, para mandar sin tocar esos.
VACIO_TEL = "ap-vacio v191-sp"
CSS_VACIO_TEL = """.ap-vacio.v191-sp { display: flex; flex-direction: column; align-items: center; gap: 12px; margin: 0; padding: 48px 24px; border: 0; border-radius: 0; text-align: center; font-size: 16px; font-weight: 600; color: var(--t1); }
.ap-vacio.v191-sp .cb { height: 44px; padding: 0 20px; }
.ap-vacio.v191-sp a.cb { text-decoration: none; }
.ap-hoja .hb .ap-vacio.v191-sp { padding: 28px 0 12px; }
"""
# Un diálogo de la compu que contesta en su lugar: el mensaje al centro, como el panel de `Error-Org` (`.d2-msj`).
CSS_DLG_VACIO = """.v191-dlg-vacio { display: flex; align-items: center; justify-content: center; min-height: 115.2px/*160px*/; padding: 17.3px/*24px*/; text-align: center; }
.v191-dlg-vacio b { font-size: 12.3px/*15px*/; }
"""
# Una tarjeta de una lista del teléfono: la pieza debajo del nombre, hasta el ⋮ (`M-Filas-Base2`).
CSS_TARJETA = PIEZA.CSS_TARJETA


# ---------------------------------------------------------------------------------------------------------------- ayudas
# Con `--rehacer`, cada tablero parte de como estaba antes de este barrido (el commit de la v191), aunque ya tenga la marca.
BASE = "90ca55cb"
REHACER = "--rehacer" in sys.argv


def leer(nombre):
    """El tablero con los renglones en `\\n` (unos están en CRLF y otros en LF: `escribir` deja cada uno como estaba)."""
    if REHACER:
        from estados_util import leer_de_commit
        return leer_de_commit(nombre, BASE)
    return (LIENZO / f"{nombre}.dc.html").read_bytes().decode("utf-8").replace("\r\n", "\n")


def escribir(nombre, t):
    assert t.count("<sc-if") == t.count("</sc-if>"), nombre
    assert t.count("<dl") == t.count("</dl>"), nombre
    ruta = LIENZO / f"{nombre}.dc.html"
    crlf = b"\r\n" in ruta.read_bytes()
    ruta.write_bytes((t.replace("\n", "\r\n") if crlf else t).encode("utf-8"))


def cabeza(t):
    return t.split("</helmet>", 1)[0]


def tiene_regla(t, selector):
    return re.search(r"(^|\n)\s*" + re.escape(selector) + r"\s*\{", cabeza(t)) is not None


def css_pieza(t, telefono=False):
    """La pieza, si el tablero no la tiene ya (los de la v191 la traen)."""
    if ".ev{display:grid" in cabeza(t):
        return CSS_EV_TIP
    return CSS_EV + (CSS_EV_M if telefono else "") + CSS_EV_TIP


def css_vacio_tel(t):
    return CSS_VACIO_TEL


VOID = {"br", "img", "input", "hr", "wbr", "meta", "link", "source"}


def cierre(s, i, tag):
    """Dónde termina el elemento `tag` que abre en `i`, contando los de adentro del mismo tipo."""
    prof = 0
    for m in re.finditer(r"<" + re.escape(tag) + r"(?=[\s>/])|</" + re.escape(tag) + ">", s[i:]):
        prof += 1 if not m.group(0).startswith("</") else -1
        if prof == 0:
            return i + m.end()
    raise AssertionError("sin cerrar: " + s[i:i + 120])


def nodos(s):
    """Los nodos de primer nivel de `s`: [(tipo, html, etiqueta)], con tipo «el» o «tx»."""
    salida, i = [], 0
    while i < len(s):
        if s[i] == "<":
            m = re.compile(r"<([a-zA-Z][\w-]*)\b[^>]*?(/?)>").match(s, i)
            assert m, s[i:i + 120]
            tag = m.group(1)
            if tag.lower() in VOID or m.group(2) == "/":
                salida.append(("el", m.group(0), tag))
                i = m.end()
                continue
            j = cierre(s, i, tag)
            salida.append(("el", s[i:j], tag))
            i = j
        else:
            k = s.find("<", i)
            k = len(s) if k < 0 else k
            salida.append(("tx", s[i:k], None))
            i = k
    return salida


def es_k(nodo):
    return nodo[0] == "el" and nodo[2] == "span" and re.match(r'<span class="k">', nodo[1])


def lleva_k(nodo):
    return nodo[0] == "el" and nodo[2] in ("sc-if", "sc-for") and '<span class="k">' in nodo[1]


def adentro(html, tag):
    a = html.index(">") + 1
    return html[:a], html[a:-len(f"</{tag}>")]


def dd(valor):
    """El valor de un par: si es un solo `<span>` sin clase o con `v`, va suelto en el `<dd>` (con la clase que sobre)."""
    ns = [n for n in nodos(valor) if not (n[0] == "tx" and not n[1].strip())]
    if len(ns) == 1 and ns[0][0] == "el" and ns[0][2] == "span":
        ap, inner = adentro(ns[0][1], "span")
        m = re.fullmatch(r'<span(?: class="(v(?: [^"]*)?|)")?>', ap)
        if m:
            clase = (m.group(1) or "")[2:].strip() if (m.group(1) or "").startswith("v") else ""
            return (f' class="{clase}"' if clase else "") + ">" + inner
    return ">" + valor.strip()


def pares(inner):
    """`<span class="k">K</span>` y su valor, de seguido, en `<dt>`/`<dd>`; los `sc-if` y `sc-for` que envuelven pares quedan."""
    salida, k, valor = [], None, []

    def cerrar():
        if k is not None:
            salida.append(f"<dt>{k}</dt><dd{dd(''.join(valor))}</dd>")

    for n in nodos(inner):
        if es_k(n):
            cerrar()
            k = adentro(n[1], "span")[1]
            valor = []
        elif lleva_k(n):
            cerrar()
            k, valor = None, []
            ap, de_adentro = adentro(n[1], n[2])
            salida.append(ap + pares(de_adentro) + f"</{n[2]}>")
        elif k is not None:
            valor.append(n[1])
        else:
            assert n[0] == "tx" and not n[1].strip(), ("fuera de un par", n[1][:120])
    cerrar()
    return "".join(salida)


def a_ev(t, apertura, clases, tag="div", alrededor=None):
    """Cada `<tag …>` que abre con `apertura` (regex del tag entero) pasa a la pieza; `alrededor(t, i, j, dl)` puede tocar lo de
    afuera (devuelve el texto nuevo)."""
    n = 0
    while True:
        m = re.compile(apertura).search(t)
        if not m:
            return t, n
        j = cierre(t, m.start(), tag)
        inner = t[m.end():j - len(f"</{tag}>")]
        dl = f'<dl class="{("ev " + clases).strip()}">' + pares(inner) + "</dl>"
        assert "<dt>" in dl, inner[:200]
        t = alrededor(t, m.start(), j, dl) if alrededor else t[:m.start()] + dl + t[j:]
        n += 1


def rango_div(html, i):
    return i, cierre(html, i, "div")


def div_de(html, apertura):
    assert html.count(apertura) == 1, (apertura, html.count(apertura))
    return rango_div(html, html.index(apertura))


def bloques(t, var):
    """Los rangos de cada `<sc-if value="{{var}}">` del tablero."""
    salida, pos = [], 0
    while True:
        m = re.search(r'<sc-if value="\{\{' + re.escape(var) + r'\}\}"', t[pos:])
        if not m:
            return salida
        i, j = rango_bloque(t[pos:], var)
        salida.append((pos + i, pos + j))
        pos += j


def var_de(t, nombre):
    m = re.search(r"const k = (\[[^\]]*\])", t)
    if m and nombre in json.loads(m.group(1)):
        return "e%d" % json.loads(m.group(1)).index(nombre)
    m = re.search(r"(\w+): e === \"" + re.escape(nombre) + "\"", t)
    assert m, nombre
    return m.group(1)


# ---------------------------------------------------------------------------------------------------------------- sin permiso (290)
SIN_PERMISO_COMPU = re.compile(r'<div class="mod-centro[^"]*" role="alert"><span class="circ">.*?</span><h2>No tenés permiso para ver '
                               r'esta página\.</h2><a class="b b-sec" href="([^"]+)" style="text-decoration: none;">Ir al inicio</a></div>',
                               re.S)
SIN_PERMISO_TEL = re.compile(r'<div class="mod-tcentro" role="alert"><span class="circ">.*?</span><h2>No tenés permiso para ver esta '
                             r'página</h2><a class="cb cb-pri" href="([^"]+)">Ir al inicio</a></div>', re.S)


def vacio_compu(inicio, cb=False):
    boton = (f'<a class="cb cb-sec ch" href="{inicio}">Volver al inicio</a>' if cb
             else f'<a class="b b-sec b-sm" href="{inicio}">Volver al inicio</a>')
    return f'<div class="t19-vacio" role="status"><strong>{NO_TENES}</strong>{boton}</div>'


def sin_permiso_compu(t, titulo, volver=None):
    """La pantalla sin permiso dentro de su marco: la banda con su título y el vacío con «Volver al inicio» (`Error-Org`)."""
    def nuevo(m):
        return MARCO.banda(titulo, volver) + f'<div class="pagina">{vacio_compu(m.group(1))}</div>'
    t, n = SIN_PERMISO_COMPU.subn(nuevo, t)
    assert n == 1, n
    return t, CSS_VACIO


def sin_permiso_tel(t):
    """El vacío del teléfono, debajo de la barra de siempre (`M-Error-Org`)."""
    t, n = SIN_PERMISO_TEL.subn(lambda m: f'<div class="ap-cuerpo"><div class="{VACIO_TEL}">{NO_TENES}<a class="cb cb-sec" '
                                          f'href="{m.group(1)}">Volver al inicio</a></div></div>', t)
    assert n == 1, n
    return t, css_vacio_tel(t)


# ---------------------------------------------------------------------------------------------------------------- MOD-*
def mod_dl_compu(t):
    """`.mod-dl` en la pieza: en una zona con banda, de borde a borde (la zona pierde el margen); en un diálogo, sola."""
    def alrededor(t, i, j, dl):
        ap = t.rfind('<div class="cuerpo">', 0, i)
        if ap >= 0 and ap + len('<div class="cuerpo">') == i and t.startswith("</div>", j):
            return t[:ap] + '<div class="cuerpo sin">' + dl.replace('class="ev"', 'class="ev bab"', 1) + t[j:]
        return t[:i] + dl + t[j:]
    t, n = a_ev(t, r'<div class="mod-dl(?: dos)? ?">', "", alrededor=alrededor)
    assert n, n
    return t


def mod_kv_tel(t):
    """`.mod-kv` en la pieza: el cuerpo de una tarjeta, de borde a borde; en una hoja, sola."""
    def alrededor(t, i, j, dl):
        c = t.rfind('<div class="cab">', 0, i)
        sola_en_tarjeta = t[:i].endswith('<div class="mod-ttarj">') and t.startswith("</div>", j)
        clases = "ev bab tel" if (c >= 0 and cierre(t, c, "div") == i) or sola_en_tarjeta else "ev tel"
        return t[:i] + dl.replace('class="ev"', f'class="{clases}"', 1) + t[j:]
    t, n = a_ev(t, r'<div class="mod-kv">', "", alrededor=alrededor)
    assert n, n
    return t


CSS_MOD_CARD = """.mod-card > .ev.bab:last-child { border-radius: 0 0 11px 11px; overflow: visible; }
.mod-card > .ev.bab:last-child > dt:last-of-type { border-bottom-left-radius: 11px; }
.ap-hoja .hb > .ev.tel { margin-bottom: 12px; }
.mod-ttarj > .ev.bab:only-child { border-radius: 11px; }
"""
CSS_MOD_ZONA = """.mod-zona > .cuerpo.sin > .ev.bab:last-child { border-radius: 0 0 3px 3px; }
.dlg-b > .ev { grid-column: 1 / -1; }
"""

MOD_COMPU = {
    "MOD-Modulos": ("Módulos", None),
    "MOD-Suscribir": ("Módulos", ("MOD-Modulos.dc.html", "Módulos")),
    "Plat-MOD-Catalogo": ("Módulos", None),
    "Plat-MOD-Modulo": ("Módulos", ("Plat-MOD-Catalogo.dc.html", "Módulos")),
    "Plat-MOD-Pedidos": ("Pedidos de módulos", None),
    "Plat-MOD-Suscripciones": ("Suscripciones", None),
    "Plat-Org-Modulos": ("Organizaciones", ("Organizaciones.dc.html", "Organizaciones")),
    "Config-Plat-Modulos": ("Configuración", None),
}
MOD_PIEZA_COMPU = ["MOD-Suscribir", "MOD-Confirmar", "MOD-Exportar", "Plat-MOD-Modulo", "Plat-MOD-Precio", "Plat-MOD-Pedidos",
                   "Plat-MOD-Suscripciones", "Plat-Org-Modulos"]
MOD_TEL_SIN_PERMISO = ["M-MOD-Modulos", "M-MOD-Suscribir", "M-Plat-MOD-Catalogo", "M-Plat-MOD-Modulo", "M-Plat-MOD-Precio",
                       "M-Plat-MOD-Pedidos", "M-Plat-MOD-Suscripciones", "M-Plat-Org-Modulos", "M-Config-Plat-Modulos"]
MOD_PIEZA_TEL = ["M-MOD-Modulos", "M-MOD-Suscribir", "M-MOD-Pedir", "M-MOD-Confirmar", "M-MOD-Exportar", "M-Plat-MOD-Catalogo",
                 "M-Plat-MOD-Modulo", "M-Plat-MOD-Pedidos", "M-Plat-MOD-Suscripciones", "M-Plat-Org-Modulos"]


def mod_compu(nombre):
    def fn(t):
        css = ""
        if nombre in MOD_COMPU:
            t, c = sin_permiso_compu(t, *MOD_COMPU[nombre])
            css += c
        if nombre in MOD_PIEZA_COMPU:
            t = mod_dl_compu(t)
            css = css_pieza(t) + CSS_MOD_ZONA + css
        if nombre == "Plat-MOD-Precio":
            t = dialogo_precio(t)
            css += CSS_DLG_VACIO
        return t, css
    return fn


def dialogo_precio(t):
    """«Nuevo precio» sin permiso: el diálogo contesta en su lugar, sin botones y con su ✕."""
    var = var_de(t, "Sin permiso")
    dlg = [b for b in bloques(t, var) if 'aria-label="Nuevo precio de Formularios"' in t[b[0]:b[1]]]
    assert len(dlg) == 1, dlg
    i, j = dlg[0]
    blk = t[i:j]
    a = blk.index('<div class="dlg-b una">')
    _, b = rango_div(blk, a)
    assert blk.startswith('<div class="dlg-f">', b), blk[b:b + 60]
    _, c = rango_div(blk, b)
    blk = blk[:a] + f'<div class="v191-dlg-vacio" role="status"><b>{NO_TENES}</b></div>' + blk[c:]
    return t[:i] + blk + t[j:]


def mod_tel(nombre):
    def fn(t):
        css = ""
        if nombre in MOD_TEL_SIN_PERMISO:
            t, c = sin_permiso_tel(t)
            css += c
        if nombre in MOD_PIEZA_TEL:
            t = mod_kv_tel(t)
            css = css_pieza(t, telefono=True) + CSS_MOD_CARD + css
        if nombre == "M-MOD-Exportar":
            t, c = hoja_exportar(t)
            css += c
        return t, css
    return fn


def hoja_exportar(t):
    """La hoja de exportar sin permiso contesta en su lugar, sin botón (`M-Error-Org`, «Sin permiso en un panel o un diálogo»)."""
    var = var_de(t, "Sin permiso")
    (i, j), = bloques(t, var)
    blk = t[i:j]
    a = blk.index('<div class="hb">')
    _, b = rango_div(blk, a)
    assert "no tenés permiso" in blk[a:b], blk[a:b]
    assert blk.startswith('<div class="hp">', b)
    _, c = rango_div(blk, b)
    blk = blk[:a] + f'<div class="hb" style="padding-bottom: 34px;"><div class="{VACIO_TEL}">{NO_TENES}</div></div>' + blk[c:]
    return t[:i] + blk + t[j:], css_vacio_tel(t)


def mensajes_modulos(t):
    t, n = a_ev(t, r'<div class="mod-mail-dl">', "")
    assert n == 9, n
    return t, css_pieza(t) + ".pl-cont > .ev { margin: 10.1px/*14px*/ 0; }\n"


def config_plat_base2(t):
    """Solo el estado «Sin permiso» (el tablero es de la v191)."""
    var = var_de(t, "Sin permiso")
    (i, j), = bloques(t, var)
    blk = t[i:j]
    blk, css = sin_permiso_compu(blk, "Configuración")
    return t[:i] + blk + t[j:], css


# ---------------------------------------------------------------------------------------------------------------- Avisos y la campana
def avisos(t):
    """«Módulo apagado»: la 404 adentro del marco, con «No encontramos esta página» en la banda (`Error-Org`)."""
    viejo = re.search(r'<div class="o-404"><span class="circ">.*?</span><h1>No encontramos esta página</h1><a class="cb cb-pri" '
                      r'href="Inicio-Org.dc.html">Ir al inicio</a></div>', t, re.S).group(0)
    t = rep(t, viejo, f'<div class="w-bnd"><div class="iz"><div style="min-width: 0;"><h1>{NO_ENCONTRAMOS}</h1></div></div></div>'
                      '<div class="w-body"><div class="t19-salida"><a class="cb cb-pri" href="Inicio-Org.dc.html">Volver al inicio</a>'
                      '</div></div>')
    return t, CSS_VACIO


def m_avisos(t):
    """La 404 del teléfono: su título en la barra y «Volver al inicio» (`M-Error-Org`, «No encontrada (404)»)."""
    var = var_de(t, "Módulo apagado")
    (i, j), = bloques(t, var)
    blk = t[i:j]
    blk = rep(blk, '<div class="tit"><h1>WhatsApp</h1><span class="sub">Administración</span></div>',
              f'<div class="tit"><h1>{NO_ENCONTRAMOS}</h1></div>')
    centro = re.search(r'<div class="f-centro">.*?Ir al inicio</a></div>', blk, re.S).group(0)
    blk = rep(blk, centro, f'<div class="ap-cuerpo"><div class="{VACIO_TEL}"><a class="cb cb-pri" href="M-Inicio-Org.dc.html">Volver al '
                           'inicio</a></div></div>')
    return t[:i] + blk + t[j:], css_vacio_tel(t)


def campana(t):
    """El marcado de la lista de formularios sin permiso que trae la campana (ningún estado lo muestra) pasa a la forma de la 290."""
    viejo = re.search(r'<div class="pl-pagina"><span class="ic">.*?</span><b>No tenés permiso para ver esta página\.</b><a class="cb '
                      r'cb-sec" href="Inicio-Org.dc.html">Ir al inicio</a></div>', t, re.S).group(0)
    t = rep(t, viejo, vacio_compu("Inicio-Org.dc.html", cb=True))
    if "conBanda: v !== 'Sin permiso'" in t:
        t = rep(t, "conBanda: v !== 'Sin permiso'", "conBanda: true")
    return t, CSS_VACIO


DECISIONES = [
    ("<span><span class=\"op\">A</span>Solo el título («No tenés permiso para ver esta página» o «No encontramos esta página») y «Ir al "
     "inicio», sin la línea que explica.</span>",
     "<span><span class=\"op\">A</span>Dentro del marco, con el título de la pantalla: el vacío «No tenés permiso.» y «Volver al inicio» "
     "con borde; en Inicio, sin botón. La 404, con «No encontramos esta página» en la banda y «Volver al inicio». Un panel o un diálogo "
     "contesta en su lugar, sin botón (290).</span>"),
    ("<span>Dentro de la app, con ‹ y la barra de abajo de la persona; al centro, el mensaje e «Ir al inicio».</span>",
     "<span>Dentro de la app, con su título, ‹ y la barra de abajo: el vacío «No tenés permiso.» y «Volver al inicio» con borde; en "
     "Inicio, sin botón. La 404, con «No encontramos esta página» en la barra. Una hoja contesta en su lugar, sin botón (290).</span>"),
]


def decisiones(t):
    for viejo, nuevo in DECISIONES:
        t = rep(t, viejo, nuevo)
    return t, "/* Las filas de «Sin permiso o no encontrada» con la 290. */\n"


# ---------------------------------------------------------------------------------------------------------------- auditoría y recuperaciones
CSS_CAMBIOS = """.ev .antes { color: var(--t3); text-decoration: line-through; }
.dlg .dlg-t:has(> .ev) { padding: 11.5px/*16px*/ 14.4px/*20px*/ 14.4px/*20px*/; }
"""


def cambios(t):
    """El detalle de un cambio (`DetailGrid`, `.cambios`) en la pieza, sola en el cuerpo del diálogo."""
    t, n = a_ev(t, r'<div class="cambios">', "")
    assert n == 1, n
    return t, css_pieza(t) + CSS_CAMBIOS


def ap_det(t):
    """El detalle de la hoja del teléfono (renglones «Rótulo / valor») en la pieza."""
    m = re.search(r'<div style="display: flex; flex-direction: column;">(?=<div class="ap-det">)', t)
    i, j = rango_div(t, m.start())
    filas = re.findall(r'<div class="ap-det"><span>(.*?)</span><b>(.*?)</b></div>', t[m.end():j - len("</div>")])
    assert len(filas) >= 4 and "".join(f'<div class="ap-det"><span>{k}</span><b>{v}</b></div>' for k, v in filas) == t[m.end():j - 6]
    t = t[:i] + PIEZA.ev(filas, "tel") + t[j:]
    return t, css_pieza(t, telefono=True) + ".ev em.mail { display: block; font-style: normal; color: var(--t2); }\n"


# ---------------------------------------------------------------------------------------------------------------- la base 2
def b2_lec(t):
    """La caja «Invitación» de la compu: la pieza es su cuerpo, de borde a borde."""
    t, n = a_ev(t, r'<div class="b2-lec">', "bab")
    assert n, n
    return t, css_pieza(t) + ".b2-caja > .ev.bab { border-radius: 0 0 3px 3px; }\n"


def grupo_tel(titulo):
    """El grupo `titulo` del teléfono (la invitación, lo que cambia en una propuesta): sus renglones «Rótulo / valor» pasan a la
    pieza, como cuerpo del grupo."""
    return lambda t: invitacion_tel(t, titulo)


def invitacion_tel(t, titulo="Invitación"):
    """El grupo «Invitación» del teléfono: sus renglones «Rótulo / valor» pasan a la pieza, como cuerpo del grupo."""
    n = 0
    pos = 0
    while True:
        m = re.compile(r'<span class="ap-gtit"[^>]*>' + re.escape(titulo) + "<").search(t, pos)
        if not m:
            break
        k = m.start()
        g = t.index('<div class="ap-grupo', k)
        assert g - m.end() < 120, t[k:g][:200]
        i, j = rango_div(t, g)
        ap = t[g:t.index(">", g) + 1]
        filas = []
        for tipo, html, tag in nodos(t[g + len(ap):j - len("</div>")]):
            m = re.fullmatch(r'<div class="ap-it "><span class="tx"><b>(.*?)</b><span>(.*)</span></span></div>', html, re.S)
            assert m, html[:200]
            filas.append((m.group(1), m.group(2)))
        nuevo = ap + PIEZA.ev(filas, "bab tel") + "</div>"
        t = t[:g] + nuevo + t[j:]
        pos = g + len(nuevo)
        n += 1
    assert n, n
    return t, css_pieza(t, telefono=True) + (".ap-grupo > .ev.bab { border-radius: 14px; overflow: visible; }\n"
                                             ".ap-grupo > .ev.bab > dt:first-of-type { border-top-left-radius: 14px; }\n"
                                             ".ap-grupo > .ev.bab > dt:last-of-type { border-bottom-left-radius: 14px; }\n"
                                             # La (i) de «Entrega» queda en la columna del valor: su cartel abre hacia la izquierda.
                                             ".ap-grupo > .ev .b2-i .acc-tip { left: auto; right: -12px; max-width: 260px; }\n"
                                             ".ap-grupo > .ev .b2-i .acc-tip::after { left: auto; right: 14px; }\n")


def tarjetas_tel(t):
    """Las tarjetas `.dl` de una lista del teléfono, en la pieza (`M-Filas-Base2`)."""
    t, n = PIEZA.tarjetas(t, "tel")
    assert n, n
    return t, css_pieza(t, telefono=True) + CSS_TARJETA + ".b2-tj.t3b-solo .cu > .ev { margin-right: 0; }\n"


def criterio_tablas_base2(t):
    """«Lecturas» con la pieza en los datos de un registro y «En el teléfono» con las tarjetas de la pieza (`Criterio-Tablas`)."""
    i = t.index('<div class="r311-dg">')
    _, j = rango_div(t, i)
    filas = re.findall(r'<div class="f"><span class="k">(.*?)</span><span class="v"( style="color: var\(--t2\);")?>(.*?)</span></div>', t[i:j])
    assert len(filas) == 6, filas
    dl = '<dl class="ev">' + "".join(f"<dt>{k}</dt><dd{e}>{v}</dd>" for k, e, v in filas) + "</dl>"
    t = t[:i] + dl + t[j:]
    t = rep(t, "<li><strong>Los datos de un registro, en dos columnas:</strong> el dato sobre arena clara y el valor a su derecha. ",
            "<li><strong>Los datos de un registro, en la pieza de etiqueta y valor</strong> (291, la de «Criterio · Tablas y listas»). ")
    # Las tarjetas del teléfono: `<span class="dl"><span><span class="k">K</span>V</span>…</span>`.
    n = 0
    while '<span class="dl">' in t:
        a = t.index('<span class="dl">')
        b = cierre(t, a, "span")
        filas = []
        for tipo, html, tag in nodos(t[a + len('<span class="dl">'):b - len("</span>")]):
            ap, inner = adentro(html, "span")
            assert ap == "<span>" and inner.startswith('<span class="k">'), html[:100]
            k_fin = cierre(inner, 0, "span")
            filas.append((adentro(inner[:k_fin], "span")[1], inner[k_fin:]))
        t = t[:a] + PIEZA.ev(filas, "tel") + t[b:]
        n += 1
    assert n == 3, n
    t = rep(t, "lleva menos datos, o es una tarjeta con cada dato nombrado, de a dos. Un dato largo ocupa las dos columnas.</li>",
            "lleva menos datos, o es una tarjeta con sus datos en la pieza de etiqueta y valor (291).</li>")
    t = rep(t, "<span class=\"tel-rot\">Cada fila, una tarjeta con sus datos nombrados;", "<span class=\"tel-rot\">Cada fila, una tarjeta con sus datos en la pieza;")
    t = rep(t, "      <li>Un rótulo chico pegado a una frase, o «Rótulo: valor» corrido en un renglón.</li>\n",
            "      <li>Un rótulo chico pegado a una frase, o «Rótulo: valor» corrido en un renglón.</li>\n"
            f"      <li {MARCA}>Un resumen gris que junta datos («Escritas a mano · Texto · 86 filas»): cada dato va en la pieza (291).</li>\n"
            f"      <li {MARCA}>La pieza con su borde dentro de una tarjeta, una zona con banda o una celda: ahí va de borde a borde (291).</li>\n")
    return t, css_pieza(t) + (".tel-fig .tel-tj > .ev { margin: 8px -36px 0 0; }\n"
                              ".tel-fig .ev.tel>dt, .tel-fig .ev.tel>dd { font-size: 13px; }\n")


# ---------------------------------------------------------------------------------------------------------------- la propuesta del asistente
def propuesta(nombre_aprobado):
    """La tarjeta «Invitación de usuario» del chat, la de la v191 en `Asistente-Org-Acciones` («Invitación con «Revisá»»)."""
    def fn(t):
        ap = leer(nombre_aprobado)
        var = var_de(ap, "Invitación con «Revisá»")
        tarjeta = None
        for i, j in bloques(ap, var):
            blk = ap[i:j]
            if '<div class="tc" role="group"' in blk:
                a, b = div_de(blk, '<div class="tc" role="group" aria-label="Invitación de usuario: ana.lopez@delta.ejemplo.com">')
                tarjeta = blk[a:b]
        assert tarjeta and 'class="ev bab' in tarjeta
        a, b = div_de(t, '<div class="acc-card" role="group" aria-label="Invitación de usuario">')
        t = t[:a] + tarjeta + t[b:]
        css = re.search(r'<style data-t1920="tarjetas">\n(.*?)</style>', ap, re.S).group(1)
        return t, "/* Las tarjetas del chat (291), de " + nombre_aprobado + ". */\n" + css + CSS_EV_TIP
    return fn


# ---------------------------------------------------------------------------------------------------------------- Plataforma › Formularios
def plat_frm(t):
    """«Publicación» (`.g-det`) y «Qué se publica» (`.z-d`): la pieza es el cuerpo de su caja, de borde a borde."""
    t, n1 = re.subn(r'<div class="pb-in"><div class="g-det">((?:<span class="k">[^<]*</span><span>(?:[^<]|<span class="gris">[^<]*</span>)*'
                    r'</span>)+)</div></div>', lambda m: '<dl class="ev bab">' + pares(m.group(1)) + "</dl>", t)
    t, n2 = re.subn(r'(?:<div class="z-d"><span class="k">[^<]*</span><span>[^<]*</span></div>)+',
                    lambda m: '<dl class="ev bab">' + "".join(
                        f"<dt>{k}</dt><dd>{v}</dd>" for k, v in re.findall(r'<span class="k">([^<]*)</span><span>([^<]*)</span>', m.group(0)))
                    + "</dl>", t)
    assert n1 + n2, (n1, n2)
    assert 'class="g-det"' not in t and 'class="z-d"' not in t, "quedó una grilla"
    return t, css_pieza(t) + ".z-cab + .ev.bab { border-top: 0; }\n"


# ---------------------------------------------------------------------------------------------------------------- el correo
def mensajes(t):
    t, n = a_ev(t, r'<div class="pl-datos">', "")
    assert n == 1, n
    return t, css_pieza(t) + ".pl-cont > .ev, .pl-cont sc-if > .ev { margin: 10.1px/*14px*/ 0; }\n"


# ---------------------------------------------------------------------------------------------------------------- todo
TABLEROS = {
    # Sin permiso y la pieza en Módulos y suscripciones.
    **{n: mod_compu(n) for n in list(MOD_COMPU) + MOD_PIEZA_COMPU},
    **{n: mod_tel(n) for n in MOD_TEL_SIN_PERMISO + MOD_PIEZA_TEL},
    "Mensajes-Modulos": mensajes_modulos,
    "Config-Plat-Base2": config_plat_base2,
    "Avisos": avisos,
    "M-Avisos": m_avisos,
    "Campana-14": campana,
    "Campana-21": campana,
    "Criterio-Decisiones": decisiones,
    # La pieza.
    "Auditoria-Org": cambios,
    "Auditoria-Plat": cambios,
    "Recuperaciones": cambios,
    "M-Auditoria-Org": ap_det,
    "M-Auditoria-Plat-Detalle": ap_det,
    "Usuario-Base2": b2_lec,
    "Cuenta-Plat-Base2": b2_lec,
    "M-Usuario-Base2": invitacion_tel,
    "M-Cuenta-Plat-Base2": invitacion_tel,
    **{n: tarjetas_tel for n in ["M-Usuarios-Base2", "M-Cuentas-Base2", "M-Empresa-Base2", "M-Auditoria-Plat-Base2", "M-Cuenta-21",
                                 "M-Plat-FRM-Biblioteca"]},
    "Criterio-Tablas-Base2": criterio_tablas_base2,
    "Usuarios-Invitar-Propuesta": propuesta("Asistente-Org-Acciones"),
    "M-Usuario-Propuesta": grupo_tel("Lo que cambia"),
    "M-Rol-Propuesta": grupo_tel("Lo que cambia"),
    "M-Usuarios-Invitar-Propuesta": propuesta("M-Asistente-Org-Acciones"),
    "Plat-FRM-Plantilla": plat_frm,
    "Plat-FRM-Retirar": plat_frm,
    "Plat-FRM-Publicar": plat_frm,
    "Mensajes": mensajes,
}


def procesar(nombre):
    t = leer(nombre)
    if MARCA in t and not REHACER:
        print("ya estaba", nombre)
        return
    nuevo, css = TABLEROS[nombre](t)
    assert nuevo != t, nombre
    nuevo = rep(nuevo, "</helmet>", f"<style {MARCA}>\n/* v191 · resto (v191_resto_1004.py). */\n{css}</style>\n</helmet>")
    if "--probar" in sys.argv:
        assert nuevo.count("<sc-if") == nuevo.count("</sc-if>") and nuevo.count("<dl") == nuevo.count("</dl>"), nombre
        print("probado", nombre, len(t), "→", len(nuevo))
        return
    escribir(nombre, nuevo)
    print("ok", nombre)


if __name__ == "__main__":
    pedidos = list(TABLEROS)
    if "--tableros" in sys.argv:
        pedidos = sys.argv[sys.argv.index("--tableros") + 1].split(",")
    fallas = []
    for p in pedidos:
        try:
            procesar(p)
        except AssertionError as e:
            fallas.append(p)
            print("FALLA", p, repr(e)[:400])
    assert not fallas, fallas
