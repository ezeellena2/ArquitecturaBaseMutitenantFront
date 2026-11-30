"""v191 en el resto del lienzo · zona `frm` (2026-11-29; decisiones 290, 291 y 306): los tableros vivos `FRM-*` y `M-FRM-*`, salvo
los de los catálogos (`FRM-Catalogo*`, de otra zona) y los que ya tienen lo aprobado (`FRM-Respuesta-19`, `M-FRM-Respuesta-19`).
Cambia los tableros en su lugar, con un bloque `<style data-v191="frm">` que los frena si ya lo tienen, así que se puede volver a
correr. No toca `canvas.json`: ningún tablero crece.

Qué cambia:
- **Sin permiso (290), como `Error-Org`:** la pantalla conserva su banda con el título (el de su entrada del menú, o el de su sección
  si el título es un dato, con su «volver» si es hija) y, en su cuerpo, el vacío «No tenés permiso.» con «Volver al inicio» con borde;
  en el teléfono, «No tenés permiso.» y «Volver al inicio» en `.ap-vacio`, debajo de la barra con el título de la sección. Antes era
  «No tenés permiso para ver esta página» centrado, con un ícono y sin banda, e «Ir al inicio».
- **La pieza de etiqueta y valor (291, TC5-A)**, con el CSS de `CSS_EV` tal cual:
  - los `<dl>` sueltos de una respuesta (los ítems de un bloque y la actividad), como en `FRM-Respuesta-19`;
  - las tarjetas `.dl` del teléfono: las de una lista suelta, solas debajo del nombre (`M-Filas-Base2`); las de un grupo y las de
    una pregunta (`.q-tj`), de borde a borde, como `M-FRM-Catalogo-Campos` y `M-FRM-Catalogo`;
  - los registros de la actividad de la E15 (`.e15-rec`), de borde a borde en su marco, en la compu y en el teléfono;
  - las tarjetas de la biblioteca (`.bt-dl`), de borde a borde abajo de la tarjeta;
  - los renglones sueltos o en una grilla propia: los datos de un diálogo (`.g-det`, `.ra-lec`), lo leído de un documento
    (`.m25-lec`, `.d25-ro` y, en el teléfono, `.t25-cmp` sin control), `.q-dg`, sola; «La plantilla» y «Cómo empezó» (`.b2-lec`),
    de borde a borde debajo de la banda de su caja; «Qué se publica» (`.z-d`), de borde a borde debajo de la banda de su zona, y en
    el teléfono su grupo de `.ap-dato`, sola; `.e14-dl`, de borde a borde en su celda de «Revisar los cambios».

Uso: `python v191_frm_1004.py [--tableros A,B] [--rehacer]` (`--rehacer` parte de `HEAD` los que ya tienen la marca)."""
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from estados_util import rango_bloque, rep  # noqa: E402
from t1920_marco_1004 import CSS_COMPU  # noqa: E402
from t1920_pieza_1004 import CSS_EV, CSS_EV_M, REGLAS_RESPUESTA, cierre, dl_sueltos, hijos, sin_reglas  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")
LIENZO = pathlib.Path(__file__).resolve().parent.parent
MARCA = 'data-v191="frm"'
# Los de los catálogos son de otra zona, y estos dos ya tienen lo aprobado (v191).
YA_ESTAN = {"FRM-Respuesta-19", "M-FRM-Respuesta-19"}

NO_TENES = "No tenés permiso."
VIEJO_COMPU = "No tenés permiso para ver esta página."


def zona():
    """Los tableros vivos cuyo nombre, sin el `M-`, empieza con `FRM-` pero no con `FRM-Catalogo`, salvo los que ya están."""
    boards = json.loads((LIENZO / "canvas.json").read_text(encoding="utf-8"))["boards"]
    nombres = (n[: -len(".dc.html")] for n in boards)
    return sorted(n for n in nombres if re.sub(r"^M-", "", n).startswith("FRM-")
                  and not re.sub(r"^M-", "", n).startswith("FRM-Catalogo") and n not in YA_ESTAN)


# ---------------------------------------------------------------------------------------------------------------- ayudas
def pila_divs(t, i):
    """Las clases de cada `<div>` abierto en la posición `i`, de afuera hacia adentro."""
    pila = []
    for m in re.finditer(r'<div\b([^>]*)>|</div>', t[:i]):
        if m.group(0) == "</div>":
            pila.pop()
        else:
            c = re.search(r'class="([^"]*)"', m.group(1))
            pila.append(c.group(1).split() if c else [])
    return pila


def rango_div(t, i):
    """(inicio, fin) del `<div>` que abre en `i`, contando los de adentro."""
    assert t.startswith("<div", i), t[i:i + 40]
    prof = 0
    for k in re.finditer(r"<div\b|</div>", t[i:]):
        prof += 1 if k.group(0) == "<div" else -1
        if prof == 0:
            return i, i + k.end()
    raise AssertionError("div sin cerrar")


# ---------------------------------------------------------------------------------------------------------------- sin permiso (290)
def vacio_compu():
    """El vacío de `Error-Org` en el cuerpo de una pantalla de la compu (la familia `w-`, como su caso de `Configuracion`)."""
    return (f'<div class="t19-vacio" role="status"><strong>{NO_TENES}</strong>'
            '<a class="cb cb-sec ch" href="Inicio-Org.dc.html">Volver al inicio</a></div>')


def sin_permiso_cuerpo(t):
    """El `.pl-pagina` viejo (ícono, «No tenés permiso para ver esta página.» e «Ir al inicio»), en el vacío de `Error-Org`."""
    assert t.count(VIEJO_COMPU) == 1, t.count(VIEJO_COMPU)
    k = t.index(VIEJO_COMPU)
    i = t.rfind('<div class="pl-pagina">', 0, k)
    a, b = rango_div(t, i)
    assert "Ir al inicio" in t[a:b]
    return t[:a] + vacio_compu() + t[b:]


def sin_permiso_listado(t, _nombre):
    """Formularios (y Copiar, que es la misma pantalla con su diálogo): la banda queda con «Formularios», sin el resumen ni
    «Nuevo formulario», y el vacío en el cuerpo."""
    t = sin_permiso_cuerpo(t)
    if "const D = {" in t:
        # Los de la 20 en adelante leen cada estado de una tabla.
        m = re.search(r'"Sin permiso":\{[^{}]*\}', t)
        assert m and m.group(0).count('"conBanda":false') == 1, m
        t = t[:m.start()] + m.group(0).replace('"conBanda":false', '"conBanda":true') + t[m.end():]
        assert '"resumen":""' in m.group(0) and '"conNuevo":false' in m.group(0)
    else:
        t = rep(t, "conBanda: v !== 'Sin permiso',", "conBanda: true,")
        t = rep(t, "resumen: v === 'Cargando' || v === 'No se pudo cargar' ? ''",
                "resumen: v === 'Cargando' || v === 'No se pudo cargar' || v === 'Sin permiso' ? ''")
    return t, CSS_COMPU


def sin_permiso_respuestas(t, _nombre):
    """Las respuestas de un formulario: el título es un dato, así que la banda dice el de su sección, «Formularios», con su
    «volver», y la ruta termina ahí (como «Una pantalla hija» de `Error-Org`)."""
    t = sin_permiso_cuerpo(t)
    vacio_banda = '<sc-if value="{{s13}}" hint-placeholder-val="{{no}}"></sc-if>'
    i, j = rango_bloque(t, "s0")
    s0 = t[i:j]
    vol = re.search(r'<a class="vol" href="FRM-Formularios.dc.html" aria-label="Volver a Formularios">.*?</a>', s0, re.S).group(0)
    banda = f'<div class="w-bnd"><div class="iz">{vol}<div><h1>Formularios</h1></div></div></div>'
    t = rep(t, vacio_banda, vacio_banda.replace("</sc-if>", banda + "</sc-if>"))
    m = re.search(r"miga: (\[[^\]]*\])\[k\]", t)
    migas = json.loads(m.group(1))
    k = json.loads(re.search(r"const k = (\[[^\]]*\])", t).group(1)).index("Sin permiso")
    assert migas[k] == "Inicio / Gestión de formularios / Formularios / Visita a cliente", migas[k]
    migas[k] = "Inicio / Gestión de formularios / Formularios"
    t = t[:m.start(1)] + json.dumps(migas, ensure_ascii=False).replace('","', '", "') + t[m.end(1):]
    return t, CSS_COMPU


def sin_permiso_tel(t, _nombre):
    """El teléfono ya tiene la barra y `.ap-vacio`: cambia el texto y el botón, y la barra dice la sección («Formularios»)."""
    viejo = ('<div class="tit"><h1>Respuestas</h1><span class="sub">Gestión de formularios</span></div></div><div class="ap-cuerpo">'
             '<div class="ap-vacio">No tenés permiso para ver esta página.<a class="cb cb-sec" href="M-Inicio-Org.dc.html">Ir al inicio</a>')
    nuevo = ('<div class="tit"><h1>Formularios</h1><span class="sub">Gestión de formularios</span></div></div><div class="ap-cuerpo">'
             f'<div class="ap-vacio">{NO_TENES}<a class="cb cb-sec" href="M-Inicio-Org.dc.html">Volver al inicio</a>')
    t = rep(t, viejo, nuevo)
    return t, ".ap-vacio a.cb { text-decoration: none; }\n"


# ---------------------------------------------------------------------------------------------------------------- la pieza (291)
CSS_RESPUESTA = {
    False: (".rf-it { overflow: hidden; }\n"
            ".ra-b > .ev { margin: 5.8px -8.6px -8.6px; border-top: 1px solid var(--borde); border-radius: 0 0 2px 2px; }\n"),
    True: (".rf-it { overflow: hidden; }\n"
           ".ra-b > .ev { margin: 10px -12px -12px; border-top: 1px solid var(--borde); border-radius: 0 0 11px 11px; }\n"
           ".ap .ra-b > .ev { margin: 10px -14px -14px; }\n"),
}


def respuesta(t, nombre):
    """Los `<dl>` sueltos de una respuesta (los ítems de un bloque y la actividad), en la pieza, como `FRM-Respuesta-19`."""
    tel = nombre.startswith("M-")
    t = sin_reglas(t, REGLAS_RESPUESTA)
    t, n = dl_sueltos(t, "bab tel" if tel else "bab")
    assert n, nombre
    return t, CSS_RESPUESTA[tel]


def dd(v, clase="", estilo=""):
    c = f' class="{clase}"' if clase else ""
    e = f' style="{estilo}"' if estilo else ""
    return f"<dd{c}{e}>{v}</dd>"


def pieza(pares, clases, attrs=""):
    """`pares` es [(dato, valor, clase del valor, estilo del valor)]."""
    return f'<dl class="{clases}"{attrs}>' + "".join(f"<dt>{k}</dt>" + dd(v, x, e) for k, v, x, e in pares) + "</dl>"


def valor(apertura, v):
    """(valor, clase extra, estilo) de un `<span class="v …" style="…">`."""
    clase = re.search(r'class="v ?([^"]*)"', apertura)
    estilo = re.search(r'style="([^"]*)"', apertura)
    return v, clase.group(1) if clase else "", estilo.group(1) if estilo else ""


def pares_de_c(adentro, nombre):
    """Los `.c` de una tarjeta, cada uno con su `.k` y su `.v`."""
    pares = []
    for _, c in hijos(adentro):
        (ak, k), (av, v) = hijos(c)
        assert ak == '<span class="k">' and av.startswith('<span class="v'), (nombre, ak, av)
        pares.append((k, *valor(av, v)))
    return pares


def pares_planos(adentro, nombre, dato="k"):
    """Los hijos alternados `<span class="k">dato</span><span …>valor</span>`; exige que no quede nada afuera."""
    hs = hijos(adentro)
    leido = "".join(a + c + "</span>" for a, c in hs)
    # Algún tablero tiene un `</span>` de más al final (los filtros de Exportar de la 19): se va con la pieza.
    assert len(hs) % 2 == 0 and adentro.startswith(leido) and set(adentro[len(leido):].split("</span>")) <= {""}, (nombre, adentro[:200])
    pares = []
    for (ak, k), (av, v) in zip(hs[0::2], hs[1::2]):
        assert ak == (f'<span class="{dato}">' if dato else "<span>"), (nombre, ak)
        pares.append((k, *valor(av, v)))
    return pares


def clases_tarjeta(t, i, tel):
    """La pieza de una tarjeta `.dl`: de borde a borde si está en un grupo, en una pregunta, en un registro o en una tarjeta de la
    biblioteca; si no, sola."""
    pila = pila_divs(t, i)
    dentro = {c for cs in pila for c in cs}
    marco = dentro & {"ap-grupo", "q-tj", "e15-rec"}
    return ("ev bab tel" if marco else "ev tel") if tel else "ev bab"


def tarjetas(t, nombre):
    """Los datos de cada tarjeta `.dl` o `.bt-dl` (cada `.c` con su `.k` y su `.v`), en la pieza."""
    tel = nombre.startswith("M-")
    n = 0
    for apertura in ('<span class="dl">', '<span class="bt-dl">'):
        while apertura in t:
            i = t.index(apertura)
            j = cierre(t, i)
            pares = pares_de_c(t[i + len(apertura):j - len("</span>")], nombre)
            t = t[:i] + pieza(pares, clases_tarjeta(t, i, tel)) + t[j:]
            n += 1
    assert n, nombre
    return t, (CSS_TARJETAS_TEL if tel else CSS_TARJETAS_COMPU) + reglas_de_adentro(t)


PLANOS = (("g-det", "div"), ("m25-lec", "div"), ("q-dg", "div"), ("ra-lec", "div"), ("d25-ro", "div"), ("b2-lec", "div"),
          ("e14-dl", "span"), ("t15-dg", "div"))


def planos(t, nombre):
    """Los renglones de etiqueta y valor que se dibujaban sueltos o en una grilla propia, en la pieza:
    - `.g-det` (los datos de un diálogo), `.m25-lec`, `.q-dg`, `.ra-lec` y `.d25-ro`, sola;
    - «La plantilla» (`.g-det` en su caja), `.b2-lec` y `.e14-dl` (en una celda), de borde a borde;
    - «Qué se publica» (`.z-d`, un renglón por dato), de borde a borde debajo de la banda de su zona;
    - en el teléfono, un grupo de `.ap-dato`, en la pieza sola."""
    tel = nombre.startswith("M-")
    n = 0
    for clase, tag in PLANOS:
        pat = re.compile(r'<' + tag + r' class="' + clase + r'"( aria-hidden="true")?>')
        while (m := pat.search(t)):
            i = m.start()
            j = rango_div(t, i)[1] if tag == "div" else cierre(t, i, "span")
            pares = pares_planos(t[m.end():j - len(f"</{tag}>")], nombre, "" if clase == "t15-dg" else "k")
            attrs = m.group(1) or ""
            # «La plantilla»: la envoltura con margen (`.pt-d` o un `style`) se va y la pieza queda de borde a borde en la caja.
            padre = t.rfind("<div", 0, i)
            envuelto = (clase == "g-det" and (t.startswith('<div class="pt-d">', padre) or t.startswith('<div style="padding:', padre))
                        and rango_div(t, padre)[1] == j + len("</div>"))
            bab = envuelto or clase in ("b2-lec", "e14-dl")
            clases = "ev" + (" bab" if bab else "") + (" tel" if tel else "")
            if envuelto:
                i, j = padre, j + len("</div>")
            t = t[:i] + pieza(pares, clases, attrs) + t[j:]
            n += 1
    # «Qué se publica»: los `.z-d` seguidos de una zona, juntos en una pieza.
    while '<div class="z-d">' in t:
        i = t.index('<div class="z-d">')
        j, pares = i, []
        while t.startswith('<div class="z-d">', j):
            a, b = rango_div(t, j)
            pares += pares_planos(t[a + len('<div class="z-d">'):b - len("</div>")], nombre)
            j = b
        t = t[:i] + pieza(pares, "ev bab") + t[j:]
        n += 1
    # El teléfono: los datos leídos de un documento confirmado (`.t25-cmp` con su rótulo y su valor, sin control), juntos.
    fila = re.compile(r'<div class="t25-cmp"><span class="rt">(?:(?!</?span\b)[^<]|<br>)*</span><span>(?:(?!</?div\b).)*?</span></div>', re.S)
    while (m := fila.search(t)):
        i, j, pares = m.start(), m.start(), []
        while (x := fila.match(t, j)) and rango_div(t, j)[1] == x.end():
            pares += pares_planos(x.group(0)[len('<div class="t25-cmp">'):-len("</div>")], nombre, "rt")
            j = x.end()
        assert pares, nombre
        t = t[:i] + pieza(pares, "ev tel") + t[j:]
        n += 1
    # El teléfono: los renglones de `.ap-dets` (el rótulo en gris arriba del valor), juntos.
    while '<div class="ap-dets">' in t:
        i, j = rango_div(t, t.index('<div class="ap-dets">'))
        filas = hijos(t[i + len('<div class="ap-dets">'):j - len("</div>")], "div")
        pares = []
        for a, f in filas:
            x = re.fullmatch(r"<span>((?:(?!</?span\b).)*)</span><b>((?:(?!</?b\b).)*)</b>", f, re.S)
            assert a == '<div class="ap-det">' and x, (nombre, a, f[:120])
            pares.append((x.group(1), x.group(2), "", ""))
        t = t[:i] + pieza(pares, "ev tel") + t[j:]
        n += 1
    # El teléfono: un grupo de `.ap-dato`.
    pat = re.compile(r'<div class="ap-grupo"( style="[^"]*")?( data-[\w-]+="[^"]*")?>(?=<div class="ap-dato">)')
    while (m := pat.search(t)):
        i, j = rango_div(t, m.start())
        filas = hijos(t[m.end():j - len("</div>")], "div")
        assert all(a == '<div class="ap-dato">' for a, _ in filas), (nombre, [a for a, _ in filas])
        pares = [p for _, f in filas for p in pares_planos(f, nombre)]
        t = t[:i] + pieza(pares, "ev tel", m.group(2) or "") + t[j:]
        n += 1
    assert '<div class="ap-dato">' not in t, nombre
    # Entre dos piezas, la línea que separaba los renglones ya no hace falta.
    t = t.replace('</dl><div class="sep2"></div><dl class="ev', '</dl><dl class="ev')
    assert n, nombre
    return t, (CSS_PLANOS_TEL if tel else CSS_PLANOS_COMPU) + reglas_de_adentro(t)


# Dónde va la pieza (lo único que se suma alrededor; la pieza es la de `CSS_EV`).
CSS_TARJETAS_TEL = (
    ".ev > dd.mono { font-family: ui-monospace, Consolas, monospace; }\n"
    # Una tarjeta de una lista suelta: sola, debajo del nombre, y toma el ancho del ⋮ (M-Filas-Base2).
    ".b2-tj .cu > .ev, .b2-tj > .ev { margin: 8px -36px 0 0; }\n"
    ".b2-tj.m25-tj > .ev, .b2-tj.t3b-lec > .ev, .b2-tj.bt-tj .cu > .ev, .b2-tj.bt-tj > .ev { margin-right: 0; }\n"
    ".b2-tj.t3b-lec > .ev:first-child { margin-top: 0; }\n"
    # Con «Cargar» arriba a la derecha (44 de alto), la pieza empieza debajo del botón.
    ".e2-tj.cg > .ev { margin-top: 20px; }\n"
    # Una tarjeta de un grupo: de borde a borde (M-FRM-Catalogo-Campos); con el número, desde el borde de la tarjeta.
    ".ap-grupo .b2-tj:not(.q-tj) .cu > .ev, .ap-grupo .b2-tj:not(.q-tj) > .ev { margin: 8px -52px -12px -16px; border-top: 1px solid var(--borde); }\n"
    ".ap-grupo .b2-tj .num + .cu > .ev { margin-left: -56px; }\n"
    ".ap-grupo .b2-tj.t3b-lec > .ev, .ap-grupo .b2-tj.m25-tj > .ev { margin-right: -16px; }\n"
    ".ap-grupo .b2-tj.t3b-lec > .ev:first-child { margin-top: -12px; border-top: 0; }\n"
    # Una pregunta (M-FRM-Catalogo): de borde a borde; si la fila tiene un error, va debajo de la pieza.
    ".q-tj > .ev { grid-row: 2; grid-column: 1 / -1; margin: 8px -6px -10px -14px; border-top: 1px solid var(--borde); }\n"
    ".q-tj > .ev:not(:last-child) { margin-bottom: 0; }\n"
    ".q-tj > .ev + .er, .q-tj > .ev + .q-err { margin-top: 8px; }\n"
    ".q-tj.baja > .ev > dd, .q-tj.borrar > .ev > dd { color: var(--t3); }\n"
    # Un registro de la actividad: de borde a borde en su marco, como un bloque de una respuesta.
    ".e15-rec > .ev { margin: 10px -14px -14px; border-top: 1px solid var(--borde); border-radius: 0 0 11px 11px; }\n"
    ".lg-tcol > .ev { margin-top: 4px; }\n"
    # La tarjeta entera es un enlace: la pieza deja pasar el toque, salvo sus (i) y sus enlaces.
    ".e15-tj .ev { position: relative; pointer-events: none; }\n"
    ".e15-tj .ev .b2-i, .e15-tj .ev a { pointer-events: auto; }\n"
)
CSS_TARJETAS_COMPU = (
    ".e15-rec > .ev { margin: 5.8px -8.6px -8.6px; border-top: 1px solid var(--borde); border-radius: 0 0 2px 2px; }\n"
    # Una tarjeta de la biblioteca: de borde a borde, abajo.
    ".bt-card > .ev { margin: 0 -11.5px -11.5px; border-top: 1px solid var(--borde); border-radius: 0 0 2px 2px; }\n"
)
CSS_PLANOS_COMPU = (
    ".w-caja > .ev.bab, .z-caja > .ev.bab, .b2-caja > .ev.bab { border-top: 1px solid var(--borde); }\n"
    ".w-caja > .f-cab + .ev.bab, .b2-caja > .b2-cab + .ev.bab { border-top: 0; }\n"
    ".t-cmp > .v1:has(> .ev), .t-cmp > .v2:has(> .ev) { padding: 0; }\n"
)
CSS_PLANOS_TEL = ".t-cmp > .v1:has(> .ev), .t-cmp > .v2:has(> .ev) { padding: 0; }\n"
# Lo que tenía un dato adentro, para pasar sus reglas a su `<dd>`: el contenedor de antes y lo que queda delante de la pieza.
# En una tarjeta, solo lo de adentro de su `.v`; en los renglones planos, todo lo de adentro.
ADENTRO = {"q-tj .v": ".q-tj ", "e2-tj .v": ".e2-tj ", "b2-tj .v": ".b2-tj ", "e15-tj .v": ".e15-tj ", "e15-rec .v": ".e15-rec ",
           "bt-card .bt-dl": ".bt-card ", "g-det": "", "z-d": "", "q-dg": "", "d25-ro": "", "ap-dato .v": ""}


def reglas_de_adentro(t):
    """Las reglas de una línea que daban forma a lo de adentro de un valor (`.e2-tj .v .mono`, `.g-det .acc`), para su `<dd>`.
    No pasan las del dato ni las del valor mismo (`.k`, `.v`, `.c`), que ahora son las de la pieza."""
    salida = []
    for linea in t.split("</helmet>", 1)[0].splitlines():
        m = re.match(r"^([^{}<>]+)\{(.*)\}$", linea.strip())
        if not m:
            continue
        nuevos = []
        for sel in (s.strip() for s in m.group(1).split(",")):
            for cont, antes in ADENTRO.items():
                x = re.match(r"^\." + re.escape(cont) + r"( [^>{]+)$", sel)
                if x and not re.match(r"^ \.(k|v|c|dl)\b", x.group(1)):
                    nuevos.append(f"{antes}.ev > dd{x.group(1)}")
        if nuevos:
            salida.append(", ".join(dict.fromkeys(nuevos)) + " {" + m.group(2) + "}")
    return "".join(s + "\n" for s in dict.fromkeys(salida))


# ---------------------------------------------------------------------------------------------------------------- qué toca a cada uno
RESPUESTAS_DL = ["FRM-Respuesta-20", "FRM-Respuesta-25", "FRM-Respuesta-Anular", "FRM-Respuesta-Aprobacion", "FRM-Respuesta-Cadena",
                 "FRM-Respuesta-Corregir", "FRM-Respuestas-21", "FRM-Respuestas-Propias", "FRM-Respuestas-Propias-21",
                 "M-FRM-Respuesta-20", "M-FRM-Respuesta-25", "M-FRM-Respuesta-Anular", "M-FRM-Respuesta-Aprobacion",
                 "M-FRM-Respuesta-Corregir", "M-FRM-Respuestas-Propias-21"]
SIN_PERMISO = {**{n: sin_permiso_listado for n in ["FRM-Copiar", "FRM-Formularios", "FRM-Formularios-15", "FRM-Formularios-17",
                                                   "FRM-Formularios-20", "FRM-Formularios-21", "FRM-Formularios-22",
                                                   "FRM-Formularios-25"]},
               "FRM-Respuestas": sin_permiso_respuestas, "M-FRM-Respuestas": sin_permiso_tel, "M-FRM-Respuestas-16": sin_permiso_tel}


def trabajos(nombre, t):
    """Lo que le toca a `nombre`, según lo que tiene."""
    salida = []
    if nombre in SIN_PERMISO:
        salida.append(("sin permiso", SIN_PERMISO[nombre]))
    if nombre in RESPUESTAS_DL:
        salida.append(("respuesta", respuesta))
    cuerpo = t.split("</helmet>", 1)[1]
    if '<span class="dl">' in cuerpo or '<span class="bt-dl">' in cuerpo:
        salida.append(("tarjetas", tarjetas))
    if re.search(r'<(div|span) class="(g-det|m25-lec|q-dg|ra-lec|d25-ro|b2-lec|e14-dl|z-d|ap-dato|ap-dets|t15-dg)"|<div class="t25-cmp"><span class="rt">[^<]*</span><span>', cuerpo):
        salida.append(("renglones", planos))
    return salida


def con_css(t, css, telefono, con_ev):
    """La pieza (si se usa) y dónde va, en un bloque propio antes de `</helmet>`, último para que mande."""
    assert MARCA not in t
    todo = (CSS_EV + (CSS_EV_M if telefono else "") if con_ev else "") + css
    return rep(t, "</helmet>", f"<style {MARCA}>\n/* 290 y 291 · v191 en el resto del lienzo (v191_frm_1004.py). */\n{todo}</style>\n</helmet>")


def uno(nombre, rehacer=False):
    ruta = LIENZO / f"{nombre}.dc.html"
    t = ruta.read_text(encoding="utf-8")
    if rehacer and MARCA in t:
        # Mientras se ajusta: parte del tablero tal como está en `HEAD`, si allá no tiene la marca.
        from estados_util import leer_de_commit
        base = leer_de_commit(nombre, "HEAD")
        assert MARCA not in base, nombre
        t = base
    if MARCA in t:
        print("ya está", nombre)
        return
    lista = trabajos(nombre, t)
    if not lista:
        return
    css, hechos = "", []
    for que, f in lista:
        t, c = f(t, nombre)
        css += "".join(r for r in c.splitlines(keepends=True) if r not in css)
        hechos.append(que)
    con_ev = any(q in ("respuesta", "tarjetas", "renglones") for q in hechos)
    t = con_css(t, css, nombre.startswith("M-"), con_ev)
    assert t.count("<sc-if") == t.count("</sc-if>"), nombre
    assert "No tenés permiso para ver esta página" not in t, nombre
    ruta.write_text(t, encoding="utf-8")
    print("ok", nombre, ", ".join(hechos))


if __name__ == "__main__":
    pedidos = zona()
    if "--tableros" in sys.argv:
        pedidos = sys.argv[sys.argv.index("--tableros") + 1].split(",")
    for p in pedidos:
        uno(p, rehacer="--rehacer" in sys.argv)
