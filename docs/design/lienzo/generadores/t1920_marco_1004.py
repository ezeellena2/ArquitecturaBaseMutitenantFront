"""Para aprobar · el marco de las decisiones 290 y 292 (2026-11-29, tanda 1 de los traspasos 19 y 20): escribe tres copias de los
tableros de siempre con el sufijo `-T1920`, los estados nuevos o redibujados primero en el Tweak y « · para aprobar» al final del
`<title>`. Los tableros de siempre no se tocan; registrar, publicar y commitear queda para quien arma la tanda.

- `Error-Org-T1920` y `M-Error-Org-T1920` (copias de `Error-Org` y `M-Error-Org`, Tweak «caso»; decisión 290): sin el permiso de
  una pantalla, la pantalla se ve dentro de la app, con su dirección, su marco y su título (el de su entrada del menú, o el de su
  sección si el título es un dato, con su «volver» si es hija), y adentro el vacío estándar con «No tenés permiso.» y «Volver al
  inicio» con borde; en Inicio, sin botón. La 404 va en el mismo marco: «No encontramos esta página» en la banda y «Volver al
  inicio» al centro. Un 403 al guardar vuelve a leer: con permiso de lectura queda la forma de solo lectura de siempre (copiada
  de `Configuracion` y `M-Configuracion`), sin él, el vacío. Un panel o un diálogo contesta en su lugar con el vacío embebido,
  sin botón (la vista rápida de `FRM-Respuesta` en la compu y la hoja «Roles en Delta S.A.» de `M-Usuario` en el teléfono).
  El vacío de la compu copia el de «Criterio · Tablas y listas» («Cuando no hay filas»: la caja blanca con borde, el texto en
  negrita y el botón chico); el del teléfono, `.ap-vacio` de los listados del teléfono (`M-FRM-Respuestas`). «No se pudo abrir»
  sigue detrás en el teléfono, sin tocar.
- `Criterio-Menus-T1920` (copia de `Criterio-Menus`, sin Tweak; decisión 292): en «Menú lateral», los tres casos lado a lado
  (abierto sin panel, abierto con el panel de Administración y contraído) con «⋘» en el renglón de Inicio y «⋙» debajo de su
  ícono, la flecha del panel en el borde del panel, las viñetas y la fila de «Medidas» que hablaban de la flecha redonda.

El marco de los tableros de siempre (la flecha redonda en el borde del menú, `.ab-sidebar__toggle` y `flechita_blanca.py`) no
cambia acá: las copias de pantallas lo conservan tal cual, hasta que se apruebe la 292.

Las reglas de CSS de las pantallas que el tablero no tenía se copian, renglón por renglón, de los tableros de donde sale cada
pantalla, con la escala de la compu ya puesta. Siempre parte de los tableros de siempre: se puede volver a correr."""
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from estados_util import rango_bloque, rep  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")
LIENZO = pathlib.Path(__file__).resolve().parent.parent
SUFIJO = "-T1920"
MARCA = 'data-t1920="marco"'

NO_TENES = "No tenés permiso."
NO_ENCONTRAMOS = "No encontramos esta página"


# ---------------------------------------------------------------------------------------------------------------- ayudas
def leer(nombre):
    """El tablero de siempre como estaba antes de la v191, que ya tiene lo aprobado."""
    from estados_util import leer_de_commit
    return leer_de_commit(nombre, "ec8b305c")


def cabeza(t):
    return t.split("</helmet>", 1)[0]


def cuerpo(t):
    """Lo que se dibuja: de `</helmet>` a `</x-dc>`."""
    c = t.split("</helmet>", 1)[1]
    return c[:c.index("</x-dc>")]


def renglones(t):
    """Las reglas de CSS de una línea de la cabecera, en su orden."""
    salida = []
    for linea in cabeza(t).splitlines():
        r = linea.strip()
        if r.endswith("}") and "{" in r and not r.startswith(("<", "/*")):
            salida.append(r)
    return salida


def faltan(t, nombre, prefijos=None):
    """Las reglas de una línea de `nombre` que `t` no tiene (todas, o solo las que empiezan con `prefijos`), en su orden."""
    tiene = set(renglones(t))
    salida, vistas = [], set()
    for r in renglones(leer(nombre)):
        if r in tiene or r in vistas:
            continue
        if prefijos and not r.startswith(tuple(prefijos)):
            continue
        vistas.add(r)
        salida.append(r)
    if prefijos:
        for p in prefijos:
            assert any(r.startswith(p) for r in salida) or any(r.startswith(p) for r in tiene), (nombre, p)
    return salida


def con_css(t, bloques):
    """Suma a la cabeza un `<style>` con las reglas que faltan, de cada tablero de origen (sin repetir las que ya sumó otro), y
    las propias."""
    css, vistas = "", set()
    for origen, reglas in bloques:
        reglas = [r for r in reglas if r not in vistas]
        vistas.update(reglas)
        if reglas:
            css += f"/* De {origen} */\n" + "\n".join(reglas) + "\n"
    assert t.count("</helmet>") == 1
    return t.replace("</helmet>", f"<style {MARCA}>\n{css}</style>\n</helmet>")


def resolver(html, vals):
    """Deja fijo un pedazo de otro tablero: cada `<sc-if>` cuyo valor está en `vals` queda (True) o se va (False), y cada
    `{{clave}}` de texto se reemplaza. Exige que no quede ninguno sin resolver."""
    while True:
        m = next((x for x in re.finditer(r'<sc-if value="\{\{(\w+)\}\}"[^>]*>', html)
                  if isinstance(vals.get(x.group(1)), bool)), None)
        if not m:
            break
        i, j = rango_bloque(html, m.group(1))
        assert i == m.start(), m.group(1)
        bloque = html[i:j]
        html = html[:i] + (bloque[bloque.index(">") + 1:-len("</sc-if>")] if vals[m.group(1)] else "") + html[j:]
    for k, v in vals.items():
        if isinstance(v, str):
            html = html.replace("{{" + k + "}}", v)
    quedan = set(re.findall(r"\{\{(\w+)\}\}", html))
    assert not quedan, quedan
    return html


def rango_div(html, i):
    """(inicio, fin) del `<div>` que empieza en `i`, contando los de adentro."""
    assert html.startswith("<div", i), html[i:i + 40]
    prof = 0
    for k in re.finditer(r"<div\b|</div>", html[i:]):
        prof += 1 if k.group(0) == "<div" else -1
        if prof == 0:
            return i, i + k.end()
    raise AssertionError("div sin cerrar")


def div_de(html, apertura):
    """(inicio, fin) del único `<div>` que abre con `apertura`."""
    assert html.count(apertura) == 1, (apertura, html.count(apertura))
    return rango_div(html, html.index(apertura))


def sc(var, html, si=False):
    return f'<sc-if value="{{{{{var}}}}}" hint-placeholder-val="{{{{{"si" if si else "no"}}}}}">{html}</sc-if>'


def con_tweak(t, prop, opciones, ancho, alto):
    props = json.dumps({prop: {"editor": "enum", "options": opciones, "default": opciones[0], "section": "Estado"},
                        "$preview": {"width": ancho, "height": alto}}, ensure_ascii=False, separators=(",", ":"))
    return re.sub(r"data-props='[^']*'", lambda _: f"data-props='{props}'", t, count=1)


def para_aprobar(t):
    m = re.search(r"<title>(.*?)</title>", t)
    return rep(t, m.group(0), f"<title>{m.group(1)} · para aprobar</title>")


def escribir(nombre, t):
    assert t.count("<sc-if") == t.count("</sc-if>"), nombre
    (LIENZO / f"{nombre}{SUFIJO}.dc.html").write_text(t, encoding="utf-8")
    print("ok", nombre + SUFIJO, len(t))


CHEV_IZQ = ('<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
            'stroke-linejoin="round" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>')


# ---------------------------------------------------------------------------------------------------------------- la compu
CASOS = ["Sin permiso (403)", "Sin permiso: una pantalla hija", "Sin permiso en Inicio", "No encontrada (404)",
         "Al guardar sin permiso: queda en solo lectura", "Al guardar sin permiso: sin permiso de lectura",
         "Sin permiso en un panel o un diálogo"]

CSS_COMPU = """/* El vacío de «Criterio · Tablas y listas» («Cuando no hay filas»), solo, en el lugar de la pantalla (290). */
.t19-vacio { min-height: 176px; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 7.2px/*10px*/; padding: 11.5px/*16px*/; background: #fff; border: 1px solid var(--borde); border-radius: 3px/*12px*/; text-align: center; font-size: 11.5px/*14px*/; color: var(--t2); }
.t19-vacio strong { color: var(--t1); font-weight: 600; }
.t19-vacio a, .t19-salida a { text-decoration: none; }
.t19-salida { display: flex; justify-content: center; padding: 14.4px/*20px*/ 0; }
"""


def migas(*items):
    """La ruta de la barra: (texto, enlace) y el último, el actual, con enlace None."""
    partes = []
    for k, (tx, href) in enumerate(items):
        if k:
            partes.append('<li class="ab-breadcrumbs__separator" aria-hidden="true">/</li>')
        if href:
            partes.append(f'<li class="ab-breadcrumbs__item"><a class="ab-breadcrumbs__link" href="{href}">{tx}</a></li>')
        else:
            partes.append(f'<li class="ab-breadcrumbs__item ab-breadcrumbs__item--current" aria-current="page">{tx}</li>')
    return '<ol class="ab-breadcrumbs__list">' + "".join(partes) + "</ol>"


def banda(titulo, volver=None):
    """La banda de la página de `Inicio-Miembro` y `Empresa`: solo el título, con «volver» si es hija."""
    atras = f'<a class="atras" href="{volver[0]}" aria-label="Volver a {volver[1]}">{CHEV_IZQ}</a>' if volver else ""
    return (f'<div class="banda-pag"><div class="izq">{atras}<div style="min-width: 0;"><div class="tit"><h1>{titulo}</h1></div>'
            '</div></div></div>')


def vacio(boton=""):
    return f'<div class="t19-vacio" role="status"><strong>{NO_TENES}</strong>{boton}</div>'


def pantalla_ab(raiz, ruta, contenido, inicio_activo=False):
    """El marco de `Error-Org` (Valentina, miembro de Delta Norte) con otra ruta y otro contenido en `<main>`."""
    r = re.sub(r'<ol class="ab-breadcrumbs__list">.*?</ol>', lambda _: ruta, raiz, count=1, flags=re.S)
    i, j = r.index('<main class="ab-app-shell__main">'), r.index("</main>") + len("</main>")
    r = r[:i] + f'<main class="ab-app-shell__main">{contenido}</main>' + r[j:]
    if inicio_activo:
        r = rep(r, '<li><a class="ab-sidebar__link" href="Inicio-Miembro.dc.html">',
                '<li><a class="ab-sidebar__link ab-sidebar__link--active" href="Inicio-Miembro.dc.html" aria-current="page">')
    return r


def configuracion(sin_lectura):
    """`Configuracion` en «Solo lectura» (dominio verificado), fijo; sin permiso de lectura, el vacío en lugar de las cajas."""
    vals = {"si": True, "no": False, "puede": False, "solo": True, "ro": "ro", "nombre": "Grupo Delta", "sinDominio": False,
            "pendiente": False, "verificado": True, "aviso": False}
    html = resolver(cuerpo(leer("Configuracion")).strip(), vals)
    if sin_lectura:
        i, j = div_de(html, '<div class="w-body">')
        html = html[:i] + '<div class="w-body">' + vacio('<a class="cb cb-sec ch" href="Inicio-Org.dc.html">Volver al inicio</a>') + "</div>" + html[j:]
    return html


def vista_rapida():
    """La vista rápida de `FRM-Respuesta` sobre la planilla, con la fila tocada marcada, que contesta «No tenés permiso.» en
    el lugar del panel de «No encontramos esa respuesta», sin botón y con su ✕."""
    original = cuerpo(leer("FRM-Respuesta")).strip()
    panel = None
    pos = 0
    while re.search(r'<sc-if value="\{\{s5\}\}"', original[pos:]):
        i, j = rango_bloque(original[pos:], "s5")
        bloque = original[pos + i:pos + j]
        if '<aside class="d2"' in bloque:
            panel = bloque[bloque.index(">") + 1:-len("</sc-if>")]
        pos += j
    assert panel, "sin el panel de s5"
    panel = rep(panel, re.search(r'<div class="d2-msj">.*?</div>', panel, re.S).group(0), f'<div class="d2-msj"><b>{NO_TENES}</b></div>')
    vals = {"si": True, "no": False, **{f"s{k}": k == 0 for k in range(8)},
            "miga": "Inicio / Gestión de formularios / Formularios / Visita a cliente"}
    html = resolver(original, vals)
    assert html.count('<aside class="d2"') == 1
    i = html.index('<aside class="d2"')
    j = html.index("</aside>", i) + len("</aside>")
    return html[:i] + panel + html[j:]


def compu():
    t = leer("Error-Org")
    c = cuerpo(t)
    i = c.index('<div class="ab-root ab-app-shell"')
    raiz = c[i:].rstrip()
    inicio = '<a class="b b-sec b-sm" href="Inicio-Miembro.dc.html">Volver al inicio</a>'
    pantallas = [
        # 1. Una pantalla del menú: Auditoría.
        pantalla_ab(raiz, migas(("Inicio", "Inicio-Miembro.dc.html"), ("Auditoría", None)),
                    banda("Auditoría") + f'<div class="pagina">{vacio(inicio)}</div>'),
        # 2. Una pantalla hija: el detalle de un rol, con el título de su sección y su «volver».
        pantalla_ab(raiz, migas(("Inicio", "Inicio-Miembro.dc.html"), ("Gestión de usuarios", "Usuarios.dc.html"),
                                ("Roles y permisos", None)),
                    banda("Roles y permisos", ("Roles.dc.html", "Roles y permisos")) + f'<div class="pagina">{vacio(inicio)}</div>'),
        # 3. Inicio: el vacío sin botón, porque ya está ahí.
        pantalla_ab(raiz, migas(("Inicio", None)), banda("Inicio") + f'<div class="pagina">{vacio()}</div>', inicio_activo=True),
        # 4. La 404, en el mismo marco: no hay pantalla que nombrar, así que la banda dice que no está.
        pantalla_ab(raiz, migas(("Inicio", "Inicio-Miembro.dc.html")),
                    banda(NO_ENCONTRAMOS) + '<div class="pagina"><div class="t19-salida"><a class="b b-pri" '
                    'href="Inicio-Miembro.dc.html">Volver al inicio</a></div></div>'),
        # 5. Un 403 al guardar: vuelve a leer y queda en solo lectura, sin aviso (la forma de siempre de `Configuracion`).
        configuracion(False),
        # 6. Un 403 al guardar y al volver a leer: el vacío en el lugar de la pantalla.
        configuracion(True),
        # 7. Un panel: la vista rápida de una respuesta.
        vista_rapida(),
    ]
    nuevo = "\n" + "\n".join(sc(f"e{k}", p, si=k == 0) for k, p in enumerate(pantallas)) + "\n"
    cab, resto = t.split("</helmet>", 1)
    resto = resto[resto.index("</x-dc>"):]
    t = cab + "</helmet>" + nuevo + resto

    t = rep(t, re.search(r"\nconst CASOS = \{.*?\n\};\n", t, re.S).group(0),
            "\n// Un recurso de otra organización o de una empresa ajena responde 404, nunca 403: no dice si existe (E9, 290).\n")
    viejo = re.search(r"  renderVals\(\) \{\n.*?\n  \}\n\}\n</script>", t, re.S).group(0)
    lineas = "".join(f'      e{k}: e === "{n}",\n' for k, n in enumerate(CASOS))
    t = rep(t, viejo, "  renderVals() {\n    const e = this.props.caso ?? \"Sin permiso (403)\";\n\n    return {\n"
            f"      ...this.comunes(),\n{lineas}    }};\n  }}\n}}\n</script>")
    t = con_tweak(t, "caso", CASOS, 1440, 900)
    t = con_css(t, [("Inicio-Miembro (la banda)", faltan(t, "Inicio-Miembro")),
                    ("Configuracion (el marco con panel y la forma de solo lectura)", faltan(t, "Configuracion")),
                    ("FRM-Respuesta (la planilla y la vista rápida)", faltan(t, "FRM-Respuesta")),
                    ("t1920 (el vacío)", CSS_COMPU.strip().splitlines())])
    escribir("Error-Org", para_aprobar(t))


# ---------------------------------------------------------------------------------------------------------------- el teléfono
CASOS_TEL = ["Sin permiso (403)", "Sin permiso: una pantalla hija", "Sin permiso en Inicio", "No encontrada (404)",
             "Al guardar sin permiso: queda en solo lectura", "Al guardar sin permiso: sin permiso de lectura",
             "Sin permiso en un panel o un diálogo", "No se pudo abrir"]
VARS_TEL = {"Sin permiso (403)": "e0", "No encontrada (404)": "e1", "No se pudo abrir": "e2",
            "Sin permiso: una pantalla hija": "e3", "Sin permiso en Inicio": "e4",
            "Al guardar sin permiso: queda en solo lectura": "e5", "Al guardar sin permiso: sin permiso de lectura": "e6",
            "Sin permiso en un panel o un diálogo": "e7"}
CSS_TEL = """.ap-vacio a.cb { text-decoration: none; }
.ap-hoja .hb .ap-vacio { padding: 28px 0 12px; }
"""


def tel_vacio(boton=""):
    return f'<div class="ap-cuerpo"><div class="ap-vacio">{NO_TENES}{boton}</div></div>'


def adentro_ap(html):
    """Lo de adentro del `<div class="ap">` de un teléfono, sin la rayita de abajo."""
    html = html.strip()
    assert html.startswith('<div class="ap">') and html.endswith('<span class="ap-raya"></span></div>'), html[-80:]
    return html[len('<div class="ap">'):-len('<span class="ap-raya"></span></div>')]


def pantalla_tel(html):
    return f'<div class="ap" style="position: absolute; inset: 0;">{html}</div>'


def telefono():
    t = leer("M-Error-Org")
    i0, j0 = rango_bloque(t, "e0")
    e0 = t[i0:j0]
    centro = re.search(r'<div class="f-centro">.*?</div>', e0, re.S).group(0)
    volver = '<a class="cb cb-sec" href="M-Inicio-Org.dc.html">Volver al inicio</a>'
    nuevo0 = rep(e0, centro, tel_vacio(volver))
    t = t[:i0] + nuevo0 + t[j0:]

    i1, j1 = rango_bloque(t, "e1")
    e1 = t[i1:j1]
    e1 = rep(e1, '<div class="tit"><h1>Auditoría</h1><span class="sub">Administración</span></div>',
             f'<div class="tit"><h1>{NO_ENCONTRAMOS}</h1></div>')
    e1 = rep(e1, re.search(r'<div class="f-centro">.*?</div>', e1, re.S).group(0),
             '<div class="ap-cuerpo"><div class="ap-vacio"><a class="cb cb-pri" href="M-Inicio-Org.dc.html">Volver al inicio</a></div></div>')
    t = t[:i1] + e1 + t[j1:]

    # 2. Hija: el detalle de un rol, con el título y el camino de su sección y el ‹ a la lista.
    hija = nuevo0[nuevo0.index(">") + 1:-len("</sc-if>")]
    hija = rep(hija, '<a class="ap-ib" aria-label="Volver" href="M-Inicio-Org.dc.html">',
               '<a class="ap-ib" aria-label="Volver" href="M-Roles.dc.html">')
    hija = rep(hija, "<h1>Auditoría</h1>", "<h1>Roles y permisos</h1>")

    # 3. Inicio: la cabecera de siempre y el vacío sin botón en la hoja blanca.
    ini = resolver(adentro_ap(cuerpo(leer("M-Inicio-Miembro"))), {"si": True, "no": False, "administra": False,
                                                                   "rolEmpresa": "Solo lectura"})
    a, b = div_de(ini, '<div class="c-hoja">')
    ini = ini[:a] + f'<div class="c-hoja"><div class="ap-vacio">{NO_TENES}</div></div>' + ini[b:]

    # 4 y 5. Configuración: la forma de solo lectura de siempre; sin lectura, el vacío.
    conf = cuerpo(leer("M-Configuracion"))
    a, b = rango_bloque(conf, "eSolo")
    solo = conf[a:b]
    solo = solo[solo.index(">") + 1:-len("</sc-if>")]
    a, b = div_de(solo, '<div class="ap-cuerpo" style="padding: 4px 20px 0; gap: 14px;">')
    sin_lectura = solo[:a] + tel_vacio(volver) + solo[b:]

    # 6. Una hoja: «Roles en Delta S.A.» de Editar usuario contesta en su lugar, sin botones, y se cierra con su ✕.
    usu = resolver(adentro_ap(cuerpo(leer("M-Usuario"))),
                   {"si": True, "no": False, "noTel": True, "porTel": False, "conErr": False, "eMenuBarra": False, "e1": False,
                    "e2": False, "e3": True, "nombre": "Tomás Acosta", "correo": "tomas.acosta@delta.ejemplo.com",
                    "rolEmpresa": "Solo lectura", "claseGuardar": "apag"})
    a, b = div_de(usu, '<div class="ap-hoja" role="dialog" aria-label="Roles en Delta S.A.">')
    hoja = usu[a:b]
    k = hoja.index('<div class="hb">')
    hoja = hoja[:k] + f'<div class="hb" style="padding-bottom: 34px;"><div class="ap-vacio">{NO_TENES}</div></div></div>'
    usu = usu[:a] + hoja + usu[b:]

    nuevos = [("e3", hija), ("e4", pantalla_tel(ini)), ("e5", pantalla_tel(solo)), ("e6", pantalla_tel(sin_lectura)),
              ("e7", pantalla_tel(usu))]
    ancla = '<sc-if value="{{e2}}"'
    t = rep(t, ancla, "".join(sc(v, h) for v, h in nuevos) + ancla)
    linea = '      e2: e === "No se pudo abrir",\n'
    t = rep(t, linea, linea + "".join(f'      {v}: e === "{n}",\n' for n, v in VARS_TEL.items() if v not in ("e0", "e1", "e2")))
    t = con_tweak(t, "caso", CASOS_TEL, 390, 844)
    t = con_css(t, [("M-FRM-Respuestas (el vacío del teléfono)", faltan(t, "M-FRM-Respuestas", [".ap-vacio"])),
                    ("M-Inicio-Miembro (la cabecera de Inicio)", faltan(t, "M-Inicio-Miembro")),
                    ("M-Configuracion (la forma de solo lectura)", faltan(t, "M-Configuracion")),
                    ("M-Usuario (la hoja)", faltan(t, "M-Usuario")),
                    ("t1920", CSS_TEL.strip().splitlines())])
    escribir("M-Error-Org", para_aprobar(t))


# ---------------------------------------------------------------------------------------------------------------- Criterio · Menús
def chevrones(derecha):
    d = "m2 6 6 6-6 6M9 6l6 6-6 6M16 6l6 6-6 6" if derecha else "m8 6-6 6 6 6M15 6l-6 6 6 6M22 6l-6 6 6 6"
    return (f'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
            f'stroke-linejoin="round" aria-hidden="true"><path d="{d}"/></svg>')


CSS_MENUS = """/* La 292: «⋘» en el renglón de Inicio, contra el borde derecho del menú; contraído, «⋙» debajo de su ícono. */
.t19-lats { display: grid; grid-template-columns: 330px 560px minmax(0, 1fr); gap: 11.5px/*16px*/; align-items: start; }
.t19-lats .lat { height: 360px; }
.t19-lats .lat .sb, .t19-lats .lat .panel { position: relative; }
.t19-mc { position: absolute; right: 2px; top: 50%; transform: translateY(-50%); width: 20.7px/*28px*/; height: 20.7px/*28px*/; padding: 0; border: 0; border-radius: 3px/*8px*/; background: transparent; color: var(--t2); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; font-weight: 400; }
.t19-mc.h { background: oklch(0.865 0.04 95 / 0.6); color: var(--t1); }
.t19-mc .tip { top: calc(100% + 5px); right: 0; }
.t19-lats .sb.chico .t19-env { position: relative; display: flex; justify-content: center; width: 100%; }
.t19-lats .sb.chico .t19-mc { position: static; transform: none; width: 23.7px/*32px*/; height: 23.7px/*32px*/; }
.t19-lats .sb.chico .t19-env .tip { left: calc(50% + 17px); top: 50%; transform: translateY(-50%); }
.t19-pan { position: absolute; right: -10.4px/*14px*/; top: 47.4px/*64px*/; z-index: 2; width: 20.7px/*28px*/; height: 20.7px/*28px*/; padding: 0; box-sizing: border-box; border-radius: 3px/*999px*/; border: 1px solid oklch(0.865 0.04 95); background: #fff; color: var(--t2); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
.t19-lats .tip { font-weight: 400; z-index: 3; }
"""

ICO_INICIO = ('<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" '
              'stroke-linejoin="round" aria-hidden="true"><path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>')
FLECHA_PANEL = ('<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
                'stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>')

VIÑETAS_NUEVAS = [
    '<li data-t1920><strong>Se contrae con «⋘»:</strong> tres chevrones en el renglón de Inicio, contra el borde derecho del menú, '
    'con el nombre «Contraer el menú» en su tooltip y para el lector de pantalla. Contraído, «⋙» va debajo del ícono de Inicio, con '
    '«Expandir el menú». Se ven con o sin un panel abierto, como Administración o WhatsApp, y son la única forma de achicarlo: sin '
    'flecha en el borde del menú ni ☰ arriba (292).</li>',
    '<li data-t1920><strong>La flecha del borde del panel cierra solo el panel;</strong> el menú queda como estaba. Con el menú '
    'contraído, el panel abierto se sigue viendo entero al lado.</li>',
]


def menus():
    t = leer("Criterio-Menus")
    c = t.split("</helmet>", 1)[1]
    ini = c.index("<h2>Menú lateral</h2>")
    a, b = rango_div(c, c.index('<div class="lat">', ini))
    lat = c[a:b]

    sb_i, sb_j = rango_div(lat, lat.index('<div class="sb">'))
    sb = lat[sb_i:sb_j]
    pn_i, pn_j = rango_div(lat, lat.index('<div class="panel">'))
    panel = lat[pn_i:pn_j]
    ch_i, ch_j = rango_div(lat, lat.index('<div class="sb chico"'))
    chico = lat[ch_i:ch_j]
    reglas = re.search(r'<ul class="reglas2"[^>]*>(.*?)</ul>', lat, re.S).group(1)

    inicio_on = f'<span class="ln on">{ICO_INICIO} Inicio</span>'
    assert sb.count(inicio_on) == 1
    admin_on = '<span class="ln on" style="box-shadow: none; background: #fff;">'
    assert sb.count(admin_on) == 1

    def boton(con_tip):
        tip = '<span class="tip" role="tooltip">Contraer el menú</span>' if con_tip else ""
        h = " h" if con_tip else ""
        return (f'<button type="button" class="t19-mc{h}" aria-label="Contraer el menú" title="Contraer el menú">'
                f'{chevrones(False)}{tip}</button>')

    # Abierto, sin panel: Inicio es la pantalla y Administración está cerrada.
    sb_a = sb.replace(inicio_on, f'<span class="ln on">{ICO_INICIO} Inicio{boton(True)}</span>')
    sb_a = sb_a.replace(admin_on, '<span class="ln">')
    # Abierto, con el panel de Administración: la pantalla es Usuarios, en el panel.
    sb_b = sb.replace(inicio_on, f'<span class="ln">{ICO_INICIO} Inicio{boton(False)}</span>')
    panel_b = panel[:-len("</div>")] + (f'<button type="button" class="t19-pan" aria-label="Cerrar Administración" '
                                        f'title="Cerrar Administración">{FLECHA_PANEL}</button></div>')
    # Contraído: «⋙» debajo del ícono de Inicio, con su tooltip.
    chico = re.sub(r'<span class="tip"[^>]*>Inicio</span>', "", chico)
    icono_on = re.search(r'<span class="ln on" style="width: 32px; padding: 0; justify-content: center;">.*?</span>', chico, re.S).group(0)
    chico = rep(chico, icono_on, icono_on + '<span class="t19-env"><button type="button" class="t19-mc h" aria-label="Expandir el menú" '
                f'title="Expandir el menú">{chevrones(True)}</button><span class="tip" role="tooltip">Expandir el menú</span></span>')

    def caso(rotulo, html):
        return f'<div class="caso3"><span class="rotc">{rotulo}</span><div class="lat">{html}<div class="resto"></div></div></div>'

    viñetas = re.findall(r"<li>.*?</li>", reglas, re.S)
    assert len(viñetas) == 7 and "Contraído" in viñetas[4], viñetas
    viñetas = viñetas[:4] + VIÑETAS_NUEVAS + viñetas[4:6] + [
        viñetas[6].replace("(Marco y pantallas).</li>", "(Marco y pantallas). Con la 292 no cambia.</li>")]
    assert "Con la 292" in viñetas[-1]
    nuevo = ('<div class="t19-lats">' + caso("Abierto, sin panel", sb_a) + caso("Abierto, con el panel de Administración", sb_b + panel_b)
             + caso("Contraído", chico) + "</div>\n    "
             + '<ul class="reglas2" style="margin-top: 14.4px/*20px*/;">\n      ' + "\n      ".join(viñetas) + "\n    </ul>")
    c = c[:a] + nuevo + c[b:]

    viejo = ('<strong>Botón para contraer el menú</strong><span>21 px, redondo</span><span>Blanco, con borde arena y sin sombra, '
             'sobre el borde del menú lateral. Es la única forma de achicarlo: sin ☰ arriba.</span></div>')
    fila = re.search(r'\n      <div class="fil" style="[^"]*">' + re.escape(viejo), c).group(0)
    estilo = re.search(r'<div class="fil" style="[^"]*">', fila).group(0)
    c = rep(c, fila, f'\n      {estilo}<strong>Contraer y expandir el menú</strong><span>21 px · chevrones de 14</span><span>Sin borde '
            'ni fondo, en el renglón de Inicio contra el borde derecho del menú; contraído, debajo del ícono de Inicio (292).</span></div>'
            f'\n      {estilo}<strong>Flecha del panel</strong><span>21 px</span><span>Blanca, con borde arena y sin sombra, sobre el '
            'borde del panel: cierra solo el panel.</span></div>')

    t = t.split("</helmet>", 1)[0] + "</helmet>" + c
    t = con_css(t, [("t1920 (la 292)", CSS_MENUS.strip().splitlines())])
    alto = int(sys.argv[sys.argv.index("--alto-menus") + 1]) if "--alto-menus" in sys.argv else 3491
    t = re.sub(r"data-props='\{\"\$preview\":\{\"width\":1440,\"height\":\d+\}\}'",
               lambda _: "data-props='{\"$preview\":{\"width\":1440,\"height\":%d}}'" % alto, t, count=1)
    escribir("Criterio-Menus", para_aprobar(t))


if __name__ == "__main__":
    compu()
    telefono()
    menus()
