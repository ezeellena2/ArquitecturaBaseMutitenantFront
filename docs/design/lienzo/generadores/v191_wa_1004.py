"""v191 en la zona de WhatsApp y del asistente: la pieza de etiqueta y valor y las tarjetas del chat (decisión 291, aprobada en la
306; 2026-11-29). Lleva lo aprobado en los 24 tableros de la v191 a los tableros vivos de `canvas.json` cuyo nombre, sin el «M-»,
empieza con «WA-», «Plat-WA-», «Asistente-» o «Plat-Asistente-», salvo los de la v191. No toca el menú lateral.

Cambia los tableros en su lugar y deja en cada uno un bloque `<style data-v191="wa">` con la pieza y lo que dice dónde va; un
tablero que ya lo tiene se saltea. `--rehacer` los vuelve a armar desde `90ca55cb` (el lienzo de la v191), `--tableros A,B` corre
solo esos y `--seco` dice qué cambiaría sin escribir. Se puede volver a correr.

Lo que cambia, con funciones que valen para todos los tableros donde aparece cada forma vieja:
- **Las fuentes de una respuesta** (TC4-A, como `Asistente-Org` en «Respuesta»): en `Asistente-Personal`, `Asistente-Plat`, sus
  `-Base2`, `Asistente-Org-Base2` y sus teléfonos, la respuesta pierde la lista y el enlace suelto: «Fuente verificada», el área y
  «Abrir fuente» en la banda, los datos en la pieza o, varias filas con los mismos datos, en una tabla, y «Consultado …» en el pie.
  «✓ Consultó …» queda solo mientras la respuesta no terminó (en los `-Base2`, que muestran la respuesta terminada, se va).
- **Las tarjetas del chat** (TC1-B a TC3-A, como «Lo que haría» de `WA-Asistente-Probar`): el formulario de un mensaje (del
  asistente o de una persona) es una tarjeta con «Formulario» y su nombre en la banda, la versión y el botón en la pieza de borde a
  borde («Formulario · versión 4 · botón …» era un resumen gris), lo prellenado en una tabla (Dato, Prellenado con) y el pie; la
  sugerencia del asistente, igual, con sus botones en la banda; el aviso de un mensaje automático («Acción del formulario», «Aviso
  de la app»), igual; «Por qué respondió esto» (y «Por qué lo propuso»), la misma tarjeta con la pieza y, si no se mandó, el
  estado y el motivo en el pie (los dos que quedaban tapados por donde se escribe se abren hacia arriba); en el teléfono, la pieza
  sola en su hoja. «Lo que haría» de Casos y Límites, como en Probar.
- **La pieza de etiqueta y valor** (TC5-A) en lugar de las grillas propias: la respuesta de un formulario en el chat (`r-gr`, de
  borde a borde en su tarjeta; un dato de la opción elegida va en su renglón, «Motivo · Código»), su hoja en el teléfono
  (`g-det`), los `DetailGrid` de los diálogos (`e11-dg`, `t15-dg`, `t15-det`, `t4-tdg`: alta de un número, nueva difusión,
  importar contactos, enviar un formulario y los modelos del asistente de Plataforma), «Costo estimado: …» corrido al mandar una
  plantilla, lo que se va a mandar junto a la vista previa de una difusión nueva (y la barra de abajo del teléfono), los
  resultados de una difusión y las tarjetas `.dl` de las listas del teléfono (`.b2-tj`, como `M-Filas-Base2`).

Quedan como están: el pie oscuro del visor de fotos (`tv-dat`), «Así llega» de una plantilla nueva (una vista previa dentro de un
formulario), los adjuntos (un PDF con su nombre) y las filas de las listas (`w-it`), que no son datos de etiqueta y valor."""
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from estados_util import leer_de_commit, rep  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")
LIENZO = pathlib.Path(__file__).resolve().parent.parent
MARCA = 'data-v191="wa"'
BASE = "90ca55cb"
V191 = set("""Asistente-Org Asistente-Org-25 Asistente-Org-Acciones Config-Plat-Base2 Criterio-Menus Criterio-Tablas Error-Org FRM-Catalogo
FRM-Respuesta-19 Invitacion M-Asistente-Org M-Asistente-Org-25 M-Asistente-Org-Acciones M-Config-Plat-Base2 M-Error-Org M-FRM-Catalogo
M-FRM-Catalogo-Campos M-FRM-Respuesta-19 M-Filas-Base2 M-Invitacion M-WA-Asistente M-WA-Difusion-Resultados-Base2 WA-Asistente-Probar
WA-Difusion-Resultados-Base2""".split())

# ------------------------------------------------------------------------------------------------------------------- piezas
# La pieza, tal cual `Invitacion` (compu) y `M-Invitacion` (teléfono), con los dos ajustes del pedido común.
CSS_EV = """.ev{display:grid;grid-template-columns:minmax(min-content,1fr) 2fr;border:1px solid var(--borde2);border-radius:3px;overflow:hidden;background:#fff}
.ev>dt,.ev>dd{margin:0;padding:7px 10px;border-top:1px solid var(--borde);font-size:10.7px;line-height:1.4;min-width:0}
.ev>dt{background:oklch(0.97 0.014 95);color:var(--t2);border-right:1px solid var(--borde)}
.ev>dd{color:var(--t1);overflow-wrap:anywhere}
.ev>dt:first-of-type,.ev>dt:first-of-type+dd{border-top:0}
.ev.bab{border:0;border-radius:0}
.ev.tel{grid-template-columns:minmax(min-content,2fr) 3fr}
.ev.tel>dt,.ev.tel>dd{padding:6px 8px}
dl.ev{margin:0;gap:0}
"""
CSS_EV_M = ".ev.tel>dt,.ev.tel>dd{font-size:13px;padding:6px 8px}\n"
# En una hoja o una columna del teléfono que se desplaza, la pieza no se achica (con `overflow: hidden` se cortaba).
CSS_EV_M_COLUMNA = "dl.ev{flex-shrink:0}\n"
# Lo que el valor ya traía: el vacío en gris y cursiva, y el error en rojo con su ícono.
CSS_EV_VALOR = """.ev .vac,.ev .g-vacio{font-style:italic;color:var(--t3)}
.ev>dd.e14-mal{display:flex;align-items:flex-start;gap:4.3px;color:var(--peligro)}
.ev>dd.e14-mal svg{flex:none;width:14px;height:14px;margin-top:1px}
.ev .mal{color:oklch(0.5 0.19 25)}
"""

# La tarjeta del chat, tal cual `Asistente-Org-Acciones` (compu) y `M-Asistente-Org-Acciones` (teléfono).
BANDA = "oklch(0.975 0.006 95)"
ARENA = "oklch(0.945 0.027 95)"
CSS_TC = f""".tc{{border:1px solid var(--borde2);border-radius:3px;background:#fff;overflow:hidden;font-size:10.7px;line-height:1.4;color:var(--t1)}}
.tc + .tc{{margin-top:5.8px}}
.tc-b{{display:flex;align-items:center;gap:5.8px 8.6px;min-height:30px;box-sizing:border-box;padding:3px 3px 3px 10px;background:{BANDA};border-bottom:1px solid var(--borde)}}
.tc-t{{display:flex;align-items:baseline;flex-wrap:wrap;gap:2px 8.6px;flex:1;min-width:0;padding:4px 7px 4px 0}}
.tc-t b{{font-weight:600}}
.tc-t .nom{{overflow-wrap:anywhere}}
.tc-bot{{display:flex;gap:5.8px;flex:none}}
.tc-btn{{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;height:24px;padding:0 8.6px;border:1px solid var(--borde2);border-radius:3px;background:#fff;color:var(--t1);font-size:10.7px;font-weight:600;line-height:1;text-decoration:none;white-space:nowrap}}
.tc-btn.pri{{background:var(--marca);border-color:var(--marca);color:#fff}}
.tc-btn.pel{{border-color:oklch(0.57 0.2 25 / 0.4);color:oklch(0.52 0.19 25)}}
.tc-msj{{display:flex;flex-direction:column;padding:8.6px 10px;border-bottom:1px solid var(--borde)}}
.tc-pie{{min-height:8.6px;box-sizing:border-box;padding:0 10px;background:{BANDA};border-top:1px solid var(--borde);color:var(--t2)}}
.tc-pie:not(:empty){{padding:7px 10px}}
.tc-b + .tc-pie, .tc-msj + .tc-pie{{border-top:0}}
.tc-est{{display:inline-flex;align-items:center;gap:5px;color:var(--t1)}}
.tc-est::before{{content:"";width:6px;height:6px;border-radius:50%;background:var(--t3);flex:none}}
.tc-est.ok::before{{background:oklch(0.55 0.13 155)}}
.tc-est.amb::before{{background:oklch(0.72 0.15 70)}}
.tc-sep{{margin:0 5px;color:var(--t3)}}
.tc-nw{{white-space:nowrap}}
.tc-tabw{{overflow-x:auto}}
.tc-tab{{width:100%;border-collapse:collapse;font-size:10.7px;line-height:1.4}}
.tc-tab th,.tc-tab td{{padding:7px 10px;text-align:left;vertical-align:top}}
.tc-tab th{{background:{ARENA};color:var(--t2);font-weight:600;white-space:nowrap}}
.tc-tab td{{border-top:1px solid var(--borde);color:var(--t1);overflow-wrap:anywhere}}
.tc-tab th + th,.tc-tab td + td{{border-left:1px solid var(--borde)}}
.tc-tab tbody tr:nth-child(even) td{{background:var(--s2)}}
"""
CSS_TC_TEL = f""".tc{{border:1px solid var(--borde2);border-radius:3px;background:#fff;overflow:hidden;font-size:14px;line-height:1.4;color:var(--t1)}}
.tc + .tc{{margin-top:8px}}
.tc-b{{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:10px 12px;background:{BANDA};border-bottom:1px solid var(--borde)}}
.tc-t{{display:flex;align-items:baseline;flex-wrap:wrap;gap:2px 10px;min-width:0}}
.tc-t b{{font-weight:600}}
.tc-t .nom{{overflow-wrap:anywhere}}
.tc-bot{{display:flex;gap:8px}}
.tc-btn{{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;height:44px;padding:0 16px;border:1px solid var(--borde2);border-radius:3px;background:#fff;color:var(--t1);font-size:15px;font-weight:600;line-height:1;text-decoration:none;white-space:nowrap}}
.tc-btn.pri{{background:var(--marca);border-color:var(--marca);color:#fff}}
.tc-btn.pel{{border-color:oklch(0.57 0.2 25 / 0.4);color:oklch(0.52 0.19 25)}}
.tc-msj{{display:flex;flex-direction:column;padding:10px 12px;border-bottom:1px solid var(--borde)}}
.tc-pie{{min-height:10px;box-sizing:border-box;padding:0 12px;background:{BANDA};border-top:1px solid var(--borde);color:var(--t2);font-size:13px}}
.tc-pie:not(:empty){{padding:8px 12px}}
.tc-b + .tc-pie, .tc-msj + .tc-pie{{border-top:0}}
.tc-est{{display:inline-flex;align-items:center;gap:6px;color:var(--t1)}}
.tc-est::before{{content:"";width:7px;height:7px;border-radius:50%;background:var(--t3);flex:none}}
.tc-est.ok::before{{background:oklch(0.55 0.13 155)}}
.tc-est.amb::before{{background:oklch(0.72 0.15 70)}}
.tc-sep{{margin:0 6px;color:var(--t3)}}
.tc-nw{{white-space:nowrap}}
.tc-tabw{{overflow-x:auto}}
.tc-tab{{min-width:100%;border-collapse:collapse;font-size:13px;line-height:1.4}}
.tc-tab th,.tc-tab td{{padding:8px 10px;text-align:left;vertical-align:top;white-space:nowrap}}
.tc-tab th{{background:{ARENA};color:var(--t2);font-weight:600}}
.tc-tab td{{border-top:1px solid var(--borde);color:var(--t1)}}
.tc-tab th + th,.tc-tab td + td{{border-left:1px solid var(--borde)}}
.tc-tab tbody tr:nth-child(even) td{{background:var(--s2)}}
"""
# Un botón de la banda que es `<button>` y no un enlace toma la letra de la página.
CSS_TC_BOTON = "button.tc-btn{font-family:inherit;cursor:pointer}\n"


# ------------------------------------------------------------------------------------------------------------------- ayudas
def cierre(s, i, tag):
    """Dónde termina el elemento `tag` que abre en `i`, contando los de adentro del mismo tipo."""
    prof = 0
    for m in re.finditer(r"<" + tag + r"\b|</" + tag + ">", s[i:]):
        prof += 1 if m.group(0) != f"</{tag}>" else -1
        if prof == 0:
            return i + m.end()
    raise AssertionError("sin cerrar: " + s[i:i + 80])


def hijos(s, tag="span"):
    """Los elementos `tag` de primer nivel de `s`: [(etiqueta de apertura, lo de adentro)]. Exige que no haya nada entre ellos."""
    salida, i = [], 0
    abre = re.compile(r"<" + tag + r"\b[^>]*>")
    while i < len(s):
        m = abre.match(s, i)
        assert m, ("suelto", tag, s[i:i + 120])
        j = cierre(s, m.start(), tag)
        salida.append((m.group(0), s[m.end():j - len(f"</{tag}>")]))
        i = j
    return salida


def clases(apertura):
    m = re.search(r'class="([^"]*)"', apertura)
    return m.group(1).split() if m else []


def ev(pares, cls=""):
    """La pieza. `pares` es [(dato, valor)] o [(dato, valor, clase del valor)]; `cls`, «bab», «tel» o «bab tel»."""
    c = "ev" + (" " + cls if cls else "")
    cuerpo = ""
    for p in pares:
        dd = f' class="{p[2]}"' if len(p) > 2 and p[2] else ""
        cuerpo += f"<dt>{p[0]}</dt><dd{dd}>{p[1]}</dd>"
    return f'<dl class="{c}">{cuerpo}</dl>'


def con_padre(pares):
    """Un dato que depende de otro (`sub`) va en su renglón como «Pregunta · Dato», nunca debajo (263)."""
    salida, padre = [], None
    for k, v, cv, sub in pares:
        if sub:
            assert padre, k
            salida.append((f"{padre} · {k}", v, cv))
        else:
            padre = k
            salida.append((k, v, cv))
    return salida


def boton(texto, href="", tipo="", boton_html=False):
    c = "tc-btn" + (" " + tipo if tipo else "")
    if boton_html:
        return f'<button type="button" class="{c}">{texto}</button>'
    return f'<a class="{c}" href="{href}">{texto}</a>'


def tarjeta(tipo, nombre="", botones="", cuerpo="", pie="", rol="group", etiqueta=None):
    nom = f'<span class="nom">{nombre}</span>' if nombre else ""
    bot = f'<span class="tc-bot">{botones}</span>' if botones else ""
    rot = etiqueta or (f"{tipo}: {nombre}" if nombre else tipo)
    return (f'<div class="tc" role="{rol}" aria-label="{rot}"><div class="tc-b"><span class="tc-t"><b>{tipo}</b>{nom}</span>{bot}</div>'
            f'{cuerpo}<div class="tc-pie">{pie}</div></div>')


def estado(texto, clase="", motivo=""):
    c = f"tc-est {clase}".strip()
    m = f'<span class="tc-sep">·</span><span>{motivo}</span>' if motivo else ""
    return f'<span class="{c}">{texto}</span>{m}'


def tabla(columnas, filas):
    cab = "".join(f"<th>{c}</th>" for c in columnas)
    cuerpo = "".join("<tr>" + "".join(f"<td>{v}</td>" for v in f) + "</tr>" for f in filas)
    return f'<div class="tc-tabw"><table class="tc-tab"><thead><tr>{cab}</tr></thead><tbody>{cuerpo}</tbody></table></div>'


def mayuscula(s):
    return s[:1].upper() + s[1:]


class Cambios:
    """Lo que cambió en un tablero: cuántas piezas de cada forma y el CSS que piden (en orden, sin repetir)."""

    def __init__(self, nombre):
        self.nombre, self.tel, self.n, self.css, self.tc = nombre, nombre.startswith("M-"), {}, [], False

    def suma(self, que, n, css=""):
        if n:
            self.n[que] = self.n.get(que, 0) + n
            if css and css not in self.css:
                self.css.append(css)


# ------------------------------------------------------------------------------------------------- 1. fuentes de una respuesta
CONSULTA_1 = "Consultado 02/10/2026, 10:42"
CONSULTA_2 = "Consultado 02/10/2026, 10:46"
# La flecha del enlace suelto (en los `-Base2`, copiados de la app, con `<path …></path>`).
FLECHA = r'<svg width="14" height="14" viewBox="0 0 24 24"[^>]*>(?:(?!</svg>).)*?</svg>'
PLANILLA = [("Tomás Acosta", "Sí", "tomas.acosta@delta.ejemplo.com"), ("Diego Ríos", "Sí", "diego.rios@delta.ejemplo.com"),
            ("Sofía Herrera", "Sí", "sofia.herrera@delta.ejemplo.com"), ("Pablo Méndez", "Sí", "pablo.mendez@delta.ejemplo.com"),
            ("Julieta Paz", "No", "julieta.paz@delta.ejemplo.com"), ("Ramiro Ledesma", "No", "ramiro.ledesma@delta.ejemplo.com")]


def fuente(texto, area, href, cuerpo, pie):
    """La respuesta con su fuente en la misma tarjeta (TC4-A): el texto arriba y la tarjeta debajo."""
    abrir = boton("Abrir fuente", href) if href else ""
    return f'<div class="as-md"><p>{texto}</p></div>' + tarjeta("Fuente verificada", area, abrir, cuerpo, pie)


def respuesta(t, patron, armar):
    """Cambia cada respuesta que encaja con `patron` (con el enlace suelto como grupo «href», si lo tiene)."""
    return re.subn(patron, armar, t, flags=re.S)


def traza(t, c):
    """«✓ Consultó …» solo mientras la respuesta no termina: terminada, lo dice la fuente (como `Asistente-Org`)."""
    if "{{asConsultado}}" in t:
        t = rep(t, '<sc-if value="{{asConsultado}}" hint-placeholder-val="{{si}}"><span class="as-tool ok">',
                '<sc-if value="{{tcTraza}}" hint-placeholder-val="{{no}}"><span class="as-tool ok">')
        t = rep(t, "    const a = { ...this.renderValsBase(), ...this.asistente() };\n    return { ...a, ...this.tanda4(a) };",
                "    const a = { ...this.renderValsBase(), ...this.asistente() };\n    const r = { ...a, ...this.tanda4(a) };\n"
                "    return { ...r, tcTraza: r.asConsultado && !r.asListo };")
        c.suma("traza", 1)
    else:
        # Un tablero sin lógica muestra la respuesta terminada: la traza se va.
        t, n = re.subn(r'<div class="as-tools"><span class="as-tool ok"><svg[^>]*>.*?</svg>Consultó [^<]*</span></div>', "", t, flags=re.S)
        c.suma("traza", n)
    return t


def fuentes_personal(t, c):
    t, n1 = respuesta(t, r'<div class="as-md"><p>Estás en <b>2 organizaciones</b>:</p><ul><li>Grupo Delta</li><li>Beta S\.R\.L\.</li></ul></div>',
                      lambda m: fuente("Estás en <b>2 organizaciones</b>.", "Tus organizaciones", "",
                                       tabla(["Organización", "Estado"], [("Grupo Delta", "Activa"), ("Beta S.R.L.", "Suspendida")]),
                                       CONSULTA_1))
    t, n2 = respuesta(t, r'<div class="as-md"><p>Beta S\.R\.L\. está <b>suspendida</b> desde el 25/09/2026\. Mientras siga así, nadie entra '
                         r'como empresa; tus datos se conservan\.</p><a class="as-ir" href="([^"]+)">Ver Beta S\.R\.L\. ' + FLECHA + "</a></div>",
                      lambda m: fuente("Beta S.R.L. está <b>suspendida</b> desde el 25/09/2026. Mientras siga así, nadie entra como empresa; "
                                       "tus datos se conservan.", "Tus organizaciones", m.group(1),
                                       ev([("Organización", "Beta S.R.L."), ("Estado", "Suspendida"), ("Desde", "25/09/2026")],
                                          "bab tel" if c.tel else "bab"), CONSULTA_2))
    t, n3 = respuesta(t, r'<div class="as-md"><p>Tenés mensajes con <b>3 empresas</b>:</p><ul><li>La Clementina</li><li>Grupo Delta</li>'
                         r'<li>Ferretería Rosales</li></ul><a class="as-ir" href="([^"]+)">Ver mis mensajes ' + FLECHA + "</a></div>",
                      lambda m: fuente("Tenés mensajes con <b>3 empresas</b>.", "Mis mensajes", m.group(1),
                                       tabla(["Empresa", "Último mensaje"], [("La Clementina", "27/09/2026, 10:42"),
                                                                             ("Grupo Delta", "26/09/2026, 12:20"),
                                                                             ("Ferretería Rosales", "22/09/2026, 17:45")]), CONSULTA_1))
    assert n1 == 1 and n2 == 1, (n1, n2)
    c.suma("fuentes", n1 + n2 + n3)
    c.tc = True
    return traza(t, c)


def fuentes_plat(t, c):
    t, n1 = respuesta(t, r'<div class="as-md"><p>Hay <b>2 organizaciones</b> que esperan aprobación:</p><ul><li>Gamma S\.A\. <span class="s">· se '
                         r'registró el 27/09/2026</span></li><li>Épsilon S\.R\.L\. <span class="s">· se registró el 26/09/2026</span></li></ul>'
                         r'<a class="as-ir" href="([^"]+)">Ver en Organizaciones ' + FLECHA + "</a></div>",
                      lambda m: fuente("Hay <b>2 organizaciones</b> que esperan aprobación.", "Organizaciones", m.group(1),
                                       tabla(["Organización", "Se registró"], [("Gamma S.A.", "27/09/2026"), ("Épsilon S.R.L.", "26/09/2026")]),
                                       CONSULTA_1))
    t, n2 = respuesta(t, r'<div class="as-md"><p>En octubre el asistente costó <b>US\$ 112,40</b>\. Las que más lo usan:</p><ul><li>Grupo Delta '
                         r'<span class="s">· US\$ 37,40</span></li><li>Sigma S\.A\. <span class="s">· US\$ 21,10</span></li><li>Personas '
                         r'<span class="s">· US\$ 8,30</span></li></ul><a class="as-ir" href="([^"]+)">Ver el uso ' + FLECHA + "</a></div>",
                      lambda m: fuente("En octubre el asistente costó <b>US$ 112,40</b>. Las que más lo usan:", "Uso del asistente",
                                       m.group(1), tabla(["Organización", "Costo"], [("Grupo Delta", "US$ 37,40"), ("Sigma S.A.", "US$ 21,10"),
                                                                                     ("Personas", "US$ 8,30")]), CONSULTA_2))
    assert n1 == 1 and n2 == 1, (n1, n2)
    c.suma("fuentes", n1 + n2)
    c.tc = True
    return traza(t, c)


def fuentes_org(t, c):
    """`Asistente-Org-Base2`: las dos respuestas de `Asistente-Org`, como quedaron en la v191."""
    t, n1 = respuesta(t, r'<div class="as-md"><p>Hay <b>2 invitaciones vencidas</b>:</p><ul><li>carla\.bianchi@delta\.ejemplo\.com <span class="s">'
                         r'· venció el 25/09/2026</span></li><li>martin\.gomez@delta\.ejemplo\.com <span class="s">· venció el 30/09/2026</span>'
                         r'</li></ul><a class="as-ir" href="([^"]+)">Ver en Usuarios ' + FLECHA + "</a></div>",
                      lambda m: fuente("Hay <b>2 invitaciones vencidas</b>.", "Usuarios", m.group(1),
                                       tabla(["Correo", "Venció"], [("carla.bianchi@delta.ejemplo.com", "25/09/2026"),
                                                                    ("martin.gomez@delta.ejemplo.com", "30/09/2026")]), CONSULTA_1))
    t, n2 = respuesta(t, r'<div class="as-md"><p>En la planilla hay 6 personas\. <b>4 ya son usuarios de Delta Norte</b>; faltan estas 2:</p>'
                         r'<ul>.*?</ul><a class="as-ir" href="([^"]+)">Invitarlas desde Usuarios ' + FLECHA + "</a></div>",
                      lambda m: fuente("En la planilla hay 6 personas: <b>4 ya son usuarios de Delta Norte</b> y faltan 2.",
                                       "Empresas y Usuarios", m.group(1), tabla(["Nombre", "En Delta Norte", "Correo"], PLANILLA), CONSULTA_2))
    assert n1 and n1 == n2, (n1, n2)
    c.suma("fuentes", n1 + n2)
    c.tc = True
    return traza(t, c)


FUENTES = {"Asistente-Personal": fuentes_personal, "Asistente-Personal-Base2": fuentes_personal, "Asistente-Plat": fuentes_plat,
           "Asistente-Plat-Base2": fuentes_plat, "Asistente-Org-Base2": fuentes_org}


# ------------------------------------------------------------------------------------------------------ 2. tarjetas del chat
def kv_g(g):
    """Los pares de una grilla `g` (`<span class="k">…</span><span( class="v")?>…</span>`)."""
    pares = []
    hs = hijos(g)
    assert len(hs) % 2 == 0, g[:200]
    for (ak, k), (av, v) in zip(hs[::2], hs[1::2]):
        assert "k" in clases(ak), ak
        pares.append((k, v))
    return pares


def resumen(small):
    """«Formulario · versión 4 · botón «Abrir formulario»», «Prellenado · con el comprobante» y «1 de 3 · Cobranza de …», en pares de la pieza."""
    pares = []
    partes = [p.strip() for p in small.split(" · ")]
    cabeza = partes.pop(0)
    if cabeza == "Prellenado":
        return [("Prellenado", mayuscula(" · ".join(partes)))]
    if re.fullmatch(r"\d+ de \d+", cabeza):
        # Uno de los formularios que manda de una planilla: cuál es y con qué fila va prellenado.
        return [("Envío", cabeza), ("Prellenado con", " · ".join(partes))]
    assert cabeza == "Formulario", small
    for p in partes:
        m = re.fullmatch(r"versión (\d+)", p)
        if m:
            pares.append(("Versión", m.group(1)))
            continue
        m = re.fullmatch(r"botón «([^»]+)»", p)
        assert m, p
        pares.append(("Botón", m.group(1)))
    return pares


def prellenado(pares):
    return tabla(["Dato", "Prellenado con"], pares)


def tarjeta_formulario(nombre, datos, pre, tel):
    cuerpo = (ev(datos, "bab tel" if tel else "bab") if datos else "") + (prellenado(pre) if pre else "")
    return tarjeta("Formulario", nombre, "", cuerpo, "")


# Un ícono, sin pasar de su `</svg>` (así una tarjeta que no encaja nunca se come la siguiente).
SVG = r'<svg(?:(?!</svg>).)*</svg>'
AS_CARD = re.compile(r'<span class="as-card(?: t3b-corta)?"><span>' + SVG + r'</span><span class="t"><b>([^<]+)</b>((?:<small>[^<]*</small>)*)'
                     r'(?:<span class="as-pre"><span class="t">Prellenado con</span><span class="g">((?:<span class="k">[^<]*</span>'
                     r'<span class="v">[^<]*</span>)+)</span></span>)?</span></span>', re.S)
C_CARD = re.compile(r'<span class="c-card"><span class="ic">' + SVG + r'</span><span class="t"><b>([^<]+)</b><span class="e14-cd">'
                    r'((?:<span class="k">[^<]*</span><span class="v">[^<]*</span>)+)</span></span></span>', re.S)
C_CARD_RESUMEN = re.compile(r'<span class="c-card"><span class="ic">' + SVG + r'</span><span class="t"><b>([^<]+)</b><small>(Formulario · [^<]+)</small>'
                            r'</span></span>', re.S)
AV_CARD = re.compile(r'<span class="av-card">(<span class="ic">' + SVG + r'</span>)?<span class="t"><b>(Acción del formulario|Aviso de la app)</b>'
                     r'<small>([^<·]+?) · ([^<]+)</small></span></span>', re.S)
SUG = re.compile(r'<div class="(as|t)-sug" role="status">(?:<span style="[^"]*">' + SVG + r'</span><span class="t">)?<b>El asistente sugiere '
                 r'mandarle ([^<]+)</b>(?:<span class="as-pre"><span class="t">Prellenado con</span><span class="g">((?:<span class="k">[^<]*</span>'
                 r'<span class="v">[^<]*</span>)+)</span></span>|<span>Prellenado con ([^:<]+): (\d+ de \d+) datos, (\d+) dudosos?\.</span>)'
                 r'(?:</span>)?<span class="acc"><button type="button" class="cb cb-sec">([^<]+)</button><button type="button" class="cb cb-pri">'
                 r'([^<]+)</button></span></div>', re.S)
POP = re.compile(r'<span class="as-pop" role="dialog" aria-label="([^"]+)"><b>' + SVG + r' ([^<]+)</b><span class="g">((?:<span class="k">[^<]*</span>'
                 r'<span>[^<]*</span>)+)</span>(?:<span class="t4a-mot">([^<]*)</span>)?</span>', re.S)
TPQ = re.compile(r'<div class="t-pq">((?:<div class="f"><span class="k">[^<]*</span><span>[^<]*</span></div>)+)(?:<p class="t4a-mot">([^<]*)</p>)?</div>')


# Los «Por qué respondió esto» abiertos que, más altos, quedarían tapados por donde se escribe: se abren hacia arriba.
ARRIBA = {"WA-Chats-Casos": ["Pregunta si atienden los sábados: está cargado."], "WA-Chats-Casos-24": ["Pregunta dónde está su pedido."]}


def no_se_mando(mot):
    """«No se mandó: pasaba el largo máximo.» corrido, en dos renglones de la pieza."""
    m = re.fullmatch(r"No se mandó: (.+?)\.?", mot)
    assert m, mot
    return [("Resultado", "No se mandó"), ("Motivo", mayuscula(m.group(1)))]


def chat(t, c):
    tel = c.tel
    cab, cu = t.split("</helmet>", 1)

    def as_card(m):
        datos = []
        for s in re.findall(r"<small>([^<]*)</small>", m.group(2)):
            datos += resumen(s)
        pre = re.findall(r'<span class="k">([^<]*)</span><span class="v">([^<]*)</span>', m.group(3) or "")
        return tarjeta_formulario(m.group(1), datos, pre, tel)
    cu, n = AS_CARD.subn(as_card, cu)
    c.suma("formulario del asistente", n)

    def c_card(m):
        return tarjeta_formulario(m.group(1), re.findall(r'<span class="k">([^<]*)</span><span class="v">([^<]*)</span>', m.group(2)), [], tel)
    cu, n2 = C_CARD.subn(c_card, cu)
    cu, n2b = C_CARD_RESUMEN.subn(lambda m: tarjeta_formulario(m.group(1), resumen(m.group(2)), [], tel), cu)
    n2 += n2b
    c.suma("formulario de un mensaje", n2)

    # El aviso de un mensaje automático: «Aviso automático · Visita a cliente» era un resumen gris; el adjunto (un PDF) queda.
    def aviso(m):
        if m.group(2) == "Acción del formulario":
            assert m.group(3) == "Aviso automático", m.group(3)
            datos = [("Tipo", m.group(3)), ("Formulario", m.group(4))]
        else:
            assert m.group(2) == "Aviso de la app" and m.group(3) == "Regla frenada", m.group(0)[:200]
            datos = [("Motivo", m.group(3)), ("Formulario", m.group(4))]
        return tarjeta(m.group(2), "", "", ev(datos, "bab tel" if tel else "bab"), "")
    cu, n2c = AV_CARD.subn(aviso, cu)
    n2 += n2c
    c.suma("aviso automático", n2c)

    def sug(m):
        nombre, no, si = m.group(2), m.group(7), m.group(8)
        if m.group(3):
            cuerpo = prellenado(re.findall(r'<span class="k">([^<]*)</span><span class="v">([^<]*)</span>', m.group(3)))
        else:
            dud = m.group(6)
            cuerpo = ev([("Prellenado con", mayuscula(m.group(4))), ("Datos leídos", m.group(5)),
                         ("Dudosos", dud)], "bab tel" if tel else "bab")
        bots = boton(no, boton_html=True) + boton(si, tipo="pri", boton_html=True)
        return tarjeta("Sugerencia del asistente", nombre, bots, cuerpo, "", rol="status").replace('<div class="tc" ', '<div class="tc tc-sug" ', 1)
    cu, n3 = SUG.subn(sug, cu)
    c.suma("sugerencia", n3)

    def pop(m):
        # Lo que no se mandó va en el pie, con su estado y su motivo, como una propuesta que ya no está disponible.
        pie = ""
        if m.group(4):
            (_, r), (_, mot) = no_se_mando(m.group(4))
            pie = estado(r, "amb", mot)
        assert m.group(1) == m.group(2), m.group(1)
        return (f'<span class="as-pop tcp" role="dialog" aria-label="{m.group(1)}"><div class="tc-b"><span class="tc-t"><b>{m.group(2)}</b></span></div>'
                + ev(kv_g(m.group(3)), "bab") + f'<div class="tc-pie">{pie}</div></span>')
    cu, n4 = POP.subn(pop, cu)
    c.suma("por qué", n4)
    # La tarjeta es más alta que la grilla de antes: abierta cerca de donde se escribe, se abre hacia arriba.
    for texto in ARRIBA.get(c.nombre, []):
        i = cu.index(texto)
        assert cu.count(texto) == 1 and cu.rfind('<span class="as-pop tcp"', 0, i) > cu.rfind('<div class="w-m', 0, i), texto
        j = cu.rfind('<div class="w-m sal asis">', 0, i)
        assert j >= 0, texto
        cu = cu[:j] + '<div class="w-m sal asis t3b-arriba">' + cu[j + len('<div class="w-m sal asis">'):]
        c.suma("", 1, ".t3b-arriba .as-pop{top:auto;bottom:calc(100% + 4.4px)}\n")

    def tpq(m):
        pares = re.findall(r'<div class="f"><span class="k">([^<]*)</span><span>([^<]*)</span></div>', m.group(1))
        pares += no_se_mando(m.group(2)) if m.group(2) else []
        return '<div class="t-pq">' + ev(pares, "tel") + "</div>"
    cu, n5 = TPQ.subn(tpq, cu)
    c.suma("por qué (hoja)", n5)

    for viejo in ('<span class="as-pre"><span class="t">Prellenado con</span><span class="g">', 'class="e14-cd"', 'class="as-pop"'):
        assert viejo not in cu, (viejo, cu[cu.index(viejo) - 300:cu.index(viejo) + 300])
    if n + n2 + n3 + n4:
        c.tc = True
    if n + n2:
        c.suma("", 1, (".ap-m .gl > .tc{margin-top:8px;min-width:240px}\n" if tel else
                       ".w-m .gl > .tc{margin-top:5.8px;min-width:280px}\n"))
    if n3:
        c.suma("", 1, ".tc.tc-sug{align-self:stretch;flex-shrink:0}\n" + CSS_TC_BOTON)
    if n4:
        c.suma("", 1, ".as-pop.tcp{padding:0;overflow:hidden;border-color:var(--borde2)}\n")
    if n5:
        c.suma("", 1, ".t-pq > .ev{align-self:stretch}\n")
    return cab + "</helmet>" + cu


# --------------------------------------------------------------------------------------------------------- 3. «Lo que haría»
PR_AC = re.compile(r'<div class="pr-ac"><span class="n">(\d+)</span><div class="tx"><b>([^<]+)</b>(<div class="pr-burb">.*?</div>)'
                   r'<span class="pr-g">((?:<span class="k">[^<]*</span><span>[^<]*</span>)+)</span>'
                   r'(?:<span class="pr-sin">([^<]*)</span>)?</div></div>', re.S)
PRE = re.compile(r'<span class="as-pre"><span class="t">Prellenado con</span><span class="g">'
                 r'((?:<span class="k">[^<]*</span><span class="v">[^<]*</span>)+)</span></span>')


def lo_que_haria(t, c):
    """Cada paso de «Lo que haría», como en `WA-Asistente-Probar` (t1920_tarjetas_acciones_1004.py)."""
    def paso(m):
        burb = PRE.sub(lambda x: '<span class="as-pre"><span class="t">Prellenado con</span>'
                       + ev(re.findall(r'<span class="k">([^<]*)</span><span class="v">([^<]*)</span>', x.group(1))) + "</span>", m.group(3))
        pares = re.findall(r'<span class="k">([^<]*)</span><span>([^<]*)</span>', m.group(4))
        return tarjeta(f"{m.group(1)}. {m.group(2)}", cuerpo=f'<div class="tc-msj">{burb}</div>' + ev(pares, "bab"), pie=m.group(5) or "")
    t, n = PR_AC.subn(paso, t)
    c.suma("lo que haría", n)
    if n:
        c.tc = True
    return t


# --------------------------------------------------------------------------------------------------- 4. grillas de etiqueta y valor
def bloques(cu, patron, tag="div"):
    """[(inicio, fin)] de cada elemento cuya apertura encaja con `patron`."""
    salida = []
    for m in re.finditer(patron, cu):
        if salida and m.start() < salida[-1][1]:
            continue
        salida.append((m.start(), cierre(cu, m.start(), tag)))
    return salida


def reemplazar(cu, patron, armar, tag="div"):
    partes, pos, n = [], 0, 0
    for i, j in bloques(cu, patron, tag):
        partes += [cu[pos:i], armar(cu[i:j])]
        pos, n = j, n + 1
    return "".join(partes) + cu[pos:], n


def adentro(bloque, tag="div"):
    return bloque[bloque.index(">") + 1:-len(f"</{tag}>")]


def par_de_spans(hs, sub_k=("r-sub", "g-sub")):
    """[(dato, valor, clase del valor, depende)] de spans alternados dato/valor; el dato puede ser un renglón que depende del de arriba."""
    assert len(hs) % 2 == 0, hs[:2]
    pares = []
    for (ak, k), (av, v) in zip(hs[::2], hs[1::2]):
        ck = clases(ak)
        cv = [x for x in clases(av) if x not in ("v", "e18-todo")]
        pares.append((k, v, " ".join(cv), any(s in ck for s in sub_k)))
    return pares


def grillas(t, c):
    tel = c.tel
    cab, cu = t.split("</helmet>", 1)

    # La respuesta de un formulario en el chat: de borde a borde en su tarjeta.
    cu, n = reemplazar(cu, r'<div class="r-gr">', lambda b: ev(con_padre(par_de_spans(hijos(adentro(b)))), "bab tel" if tel else "bab"))
    c.suma("respuesta en el chat", n, ".r-gl > .ev{border-top:1px solid var(--borde)}\n")
    if n and tel:
        # En el teléfono, un documento de la respuesta pone «Descargar» debajo de su nombre, que si no se encimaba.
        c.suma("", 1, ".ev .r-doc{flex-wrap:wrap}\n.ev .r-doc .t{min-width:110px}\n")
    # La respuesta en una hoja del teléfono: sola, con su borde.
    cu, n = reemplazar(cu, r'<div class="g-det">', lambda b: ev(con_padre(par_de_spans(hijos(adentro(b)))), "tel"))
    c.suma("respuesta en una hoja", n)

    # Los DetailGrid de los diálogos.
    def e11(b):
        hs = hijos(adentro(b), "div") if tel else hijos(adentro(b))
        if tel:
            pares = []
            for _, fila in hs:
                (_, k), (_, v) = hijos(fila)
                pares.append((k, v))
            return ev(pares, "tel")
        return ev([(k, v) for k, v, _, _ in par_de_spans(hs)])
    cu, n = reemplazar(cu, r'<div class="e11-dg">', e11)
    c.suma("e11-dg", n, ":is(.db,.dlg-b) > .ev{grid-column:1/-1}\n" if not tel else "")
    cu, n = reemplazar(cu, r'<div class="t15-dg(?: dos)?">', lambda b: ev([(k, v, cv) for k, v, cv, _ in par_de_spans(hijos(adentro(b)))]))
    c.suma("t15-dg", n, ":is(.db,.dlg-b) > .ev{grid-column:1/-1}\n")

    def filas_b(b, clase):
        pares = []
        for _, fila in hijos(adentro(b), "div"):
            m = re.fullmatch(r"<span>([^<]*)</span><b( class=\"[^\"]*\")?>(.*)</b>", fila, re.S)
            assert m, fila[:200]
            cv = re.search(r'"([^"]*)"', m.group(2)).group(1) if m.group(2) else ""
            pares.append((m.group(1), m.group(3), cv))
        return ev(pares, "tel")
    cu, n = reemplazar(cu, r'<div class="t15-det">', lambda b: filas_b(b, "ap-det"))
    c.suma("t15-det", n)
    cu, n = reemplazar(cu, r'<div class="t4-tdg">', lambda b: filas_b(b, "t4-tf"))
    c.suma("t4-tdg", n)
    # «Costo estimado: US$ 0,03» corrido, debajo de la vista previa de una plantilla.
    cu, n = re.subn(r'<span class="(?:o|ap)-costo">Costo estimado: ([^<]+)</span>', lambda m: ev([("Costo estimado", m.group(1))], "tel" if tel else ""), cu)
    c.suma("costo estimado", n, ":is(.db,.dlg-b) > .ev{grid-column:1/-1}\n" if not tel else "")
    for viejo in ('class="r-gr"', 'class="g-det"', 'class="e11-dg"', 'class="t15-dg', 'class="t15-det"', 'class="t4-tdg"'):
        assert viejo not in cu, viejo
    return cab + "</helmet>" + cu


# ------------------------------------------------------------------------------------------------- 5. tarjetas de una lista del teléfono
def tarjetas_dl(t, c):
    """Los datos de cada tarjeta `.b2-tj` (`<span class="dl">` con `.c`, `.k` y `.v`), en la pieza, como `M-Filas-Base2`."""
    if not c.tel:
        return t
    cab, cu = t.split("</helmet>", 1)

    def una(b):
        pares = []
        for _, celda in hijos(adentro(b, "span")):
            (ak, k), (av, v) = hijos(celda)
            assert ak == '<span class="k">' and av.startswith('<span class="v'), (ak, av)
            cv = " ".join(x for x in clases(av) if x != "v")
            pares.append((k, v, cv))
        return ev(pares, "tel")
    partes, pos, n = [], 0, 0
    for m in re.finditer(r'<span class="cu"><span class="nm">[^<]*</span>(<span class="dl">)', cu):
        i = m.start(1)
        j = cierre(cu, i, "span")
        partes += [cu[pos:i], una(cu[i:j])]
        pos, n = j, n + 1
    cu = "".join(partes) + cu[pos:]
    c.suma("tarjetas de una lista", n, ".b2-tj .cu > .ev { margin: 8px -36px 0 0; }\n")
    return cab + "</helmet>" + cu


# ---------------------------------------------------------------------------------------------- 6. los resultados de una difusión
def contadores(t, c):
    """Los contadores de una difusión, en la pieza, como `WA-Difusion-Resultados-Base2` y su teléfono."""
    if c.tel:
        m = re.search(r'<div class="ap-chips e11-res" role="list" aria-label="Resultados">(.*?)</div>', t)
        pares = re.findall(r'<span role="listitem"><b>([^<]*)</b><i>([^<]*)</i></span>', m.group(1))
        assert len(pares) == 6, pares
        t = t[:m.start()] + '<div class="t19-res">' + ev([(k, v) for v, k in pares], "tel") + "</div>" + t[m.end():]
        c.suma("contadores", 1, ".t19-res { flex-shrink: 0; padding: 4px 16px 12px; }\n")
        return t

    def uno(m):
        pares = re.findall(r'<div class="w-it"><span class="dato"><b>([^<]*)</b><span>([^<]*)</span></span></div>', m.group(1))
        assert len(pares) == 5, pares
        return ev([(k, v) for v, k in pares], "bab")
    t, n = re.subn(r'<div class="o-g5">((?:<div class="w-it">.*?</div>)+)</div>', uno, t)
    assert n, n
    c.suma("contadores", n)
    return t


CONTADORES = {"WA-Difusion-Resultados"}


def destinatarios(cuantos, quienes):
    """«48 contactos» con «Tienen la etiqueta «Mayorista» y aceptan promociones», como lo dice la confirmación del envío."""
    if quienes == "Aceptan promociones":
        return f"{cuantos} que aceptan promociones"
    m = re.fullmatch(r"Tienen la etiqueta (.+) y aceptan promociones", quienes)
    assert m, quienes
    return f"{cuantos} con la etiqueta {m.group(1)} que aceptan promociones"


def para_enviar(t, c):
    """Lo que se va a mandar, junto a la vista previa de una difusión nueva: el dato arriba y la leyenda debajo pasan a la pieza
    (con las palabras de la confirmación del envío); en el teléfono, la barra de abajo deja «48 contactos · US$ 2,97» corrido."""
    if c.tel:
        t, n = re.subn(r'<span class="costo"><b>(\d+ contactos) · ([^<]+)</b><span>Costo estimado</span></span>',
                       lambda m: ev([("Destinatarios", m.group(1)), ("Costo estimado", m.group(2))], "tel"), t)
        c.suma("para enviar", n, ".ap-fijo > .ev{flex:1;min-width:0}\n")
        return t
    t, n = re.subn(r'<div class="o-costo"><div class="it"><b>(\d+ contactos)</b><span>([^<]+)</span></div><div class="it"><b>([^<]+)</b>'
                   r'<span>Costo estimado, según los precios de Meta para Argentina</span></div></div>',
                   lambda m: ev([("Destinatarios", destinatarios(m.group(1), m.group(2))), ("Costo estimado", m.group(3))]), t)
    c.suma("para enviar", n)
    return t


PARA_ENVIAR = {"WA-Difusion-Nueva"}


# ----------------------------------------------------------------------------------------------------------------------- todo
def zona():
    canvas = json.loads((LIENZO / "canvas.json").read_text(encoding="utf-8"))
    salida = []
    for k in canvas["boards"]:
        n = k[:-len(".dc.html")]
        s = n[2:] if n.startswith("M-") else n
        if s.startswith(("WA-", "Plat-WA-", "Asistente-", "Plat-Asistente-")) and n not in V191:
            salida.append(n)
    return sorted(salida)


def transformar(nombre, t):
    tel = nombre.startswith("M-")
    base = nombre[2:] if tel else nombre
    c = Cambios(nombre)
    if base in FUENTES:
        t = FUENTES[base](t, c)
    if base in CONTADORES:
        t = contadores(t, c)
    if base in PARA_ENVIAR:
        t = para_enviar(t, c)
    t = lo_que_haria(t, c)
    t = chat(t, c)
    t = grillas(t, c)
    t = tarjetas_dl(t, c)
    return t, c


def estilo(t, c):
    css = CSS_EV + (CSS_EV_M + CSS_EV_M_COLUMNA if c.tel else "") + CSS_EV_VALOR
    if c.tc:
        css += CSS_TC_TEL if c.tel else CSS_TC
    css += "".join(c.css)
    comentario = "/* 291 · la pieza de etiqueta y valor y las tarjetas del chat (v191_wa_1004.py). */\n"
    assert t.count("</helmet>") == 1
    return t.replace("</helmet>", f"<style {MARCA}>\n{comentario}{css}</style>\n</helmet>")


def main():
    args = sys.argv[1:]
    rehacer, seco = "--rehacer" in args, "--seco" in args
    pedidos = None
    if "--tableros" in args:
        pedidos = args[args.index("--tableros") + 1].split(",")
    hechos = 0
    for nombre in zona():
        if pedidos and nombre not in pedidos:
            continue
        ruta = LIENZO / f"{nombre}.dc.html"
        actual = ruta.read_text(encoding="utf-8")
        if MARCA in actual and not rehacer:
            print("ya está", nombre)
            continue
        t = leer_de_commit(nombre, BASE) if rehacer else actual.replace("\r\n", "\n")
        assert MARCA not in t, nombre
        nuevo, c = transformar(nombre, t)
        if not c.n:
            continue
        nuevo = estilo(nuevo, c)
        assert nuevo.count("<sc-if") - nuevo.count("</sc-if>") == t.count("<sc-if") - t.count("</sc-if>"), nombre
        hechos += 1
        print(("seco " if seco else "ok ") + nombre.ljust(34), ", ".join(f"{k}: {v}" for k, v in c.n.items() if k))
        if not seco:
            ruta.write_text(nuevo, encoding="utf-8")
    print(hechos, "tableros")


if __name__ == "__main__":
    main()
