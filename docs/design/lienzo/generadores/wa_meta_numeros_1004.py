"""Propuesta · Estados de WhatsApp que manda Meta (KAN-42, KAN-52 y KAN-109), la parte de Números y del alta: escribe cuatro copias
de los tableros de siempre con los estados nuevos primero en el Tweak «estado» (el primero nuevo, por defecto) y « · para aprobar» al
final del `<title>`. Los tableros de siempre no se tocan; los registra en el lienzo aparte `wa_meta_registrar_1004.py`.

- `WA-Admin-Meta` y `M-WA-Admin-Meta` (copias de `WA-Admin` y `M-WA-Admin`): «1. Reconectar» (el número «Para reconectar» con su
  (i), el ⋮ con «Reconectar» primero, «Reconectando…», reconectado y el error por elegir otro número en la ventana de Meta) y
  «3. Calidad y restricciones» (la columna «Calidad», la baja con su (i) y «Restringido por Meta» con su (i)). El diálogo del (i)
  se clona de `WA-Admin-Pago` y `M-WA-Admin-Pago`; el menú, de «Menú del número»; el aviso de abajo, de «Comprobar · ya tiene».
  En el teléfono, cada número es la tarjeta de la base 2 (263, «Números de WhatsApp» de `M-Filas-Base2`), con «Estado» en su
  renglón entero («Restringido por Meta» no entra en media tarjeta) y «Calidad» primera debajo. Los números de teléfono de los
  textos no se parten entre dos renglones (`.b2-nw`).
- `WA-Alta-Elegir-Meta` y `M-WA-Alta-Elegir-Meta` (copias de `WA-Alta` y `M-WA-Alta`): «4. Elegí qué número conectar», con la
  cuenta de Meta en la grilla de lectura (`e11-dg` de `WA-Contactos-Importar`) y la pieza para elegir de `Criterio-Elegir` (262,
  las piezas de `base2_comun.py`; en el teléfono, a pantalla completa), y el error 133005, clonado de «Error de Meta». No se llaman
  `WA-Alta-Meta` porque ese nombre ya es el de la ventana de Meta del lienzo principal.

Las reglas de CSS de las piezas que el tablero no tenía se copian de los tableros aprobados que las usan, con la escala de la compu
ya puesta. Siempre parte de los tableros de siempre: se puede volver a correr."""
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import base2_comun as b2  # noqa: E402
from estados_util import clonar, marcar, rango_bloque, rep  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")
LIENZO = pathlib.Path(__file__).resolve().parent.parent
SALIDA = {"WA-Admin": "WA-Admin-Meta", "M-WA-Admin": "M-WA-Admin-Meta",
          "WA-Alta": "WA-Alta-Elegir-Meta", "M-WA-Alta": "M-WA-Alta-Elegir-Meta"}
MARCA = 'data-wa-meta="numeros"'
CIERRE_SCRIPT = "    };\n  }\n}\n</script>"

N1, N2 = "011 15-5555-0100", "0351 15-555-0200"
OTRO, VENTAS = "011 15-5555-0300", "011 15-5555-0400"
HASTA = "05/12/2026"


# ---------------------------------------------------------------------------------------------------------------- ayudas
def leer(nombre):
    # Los tableros de siempre antes de recibir estos estados (v190 los pasó a esos mismos tableros).
    from estados_util import leer_de_commit
    return leer_de_commit(nombre, "1ae92c36")


def cuerpo(t):
    return t.split("</helmet>", 1)[1]


def bloques(t, var):
    """Todos los bloques `<sc-if value="{{var}}">…</sc-if>` de `t`, en orden: [(inicio, fin)]."""
    salida, pos = [], 0
    while re.search(r'<sc-if value="\{\{' + re.escape(var) + r'\}\}"', t[pos:]):
        i, j = rango_bloque(t[pos:], var)
        salida.append((pos + i, pos + j))
        pos += j
    return salida


def interior(bloque):
    """Lo de adentro de un bloque sc-if."""
    return bloque[bloque.index(">") + 1:-len("</sc-if>")]


def uno(patron, texto, grupo=0):
    ms = list(re.finditer(patron, texto, re.S))
    assert ms, patron[:80]
    return ms[0].group(grupo)


def sc(var, html, si=False):
    return f'<sc-if value="{{{{{var}}}}}" hint-placeholder-val="{{{{{"si" if si else "no"}}}}}">{html}</sc-if>'


def sumar(t, var, nombre, partes):
    """Suma el estado `var` («nombre»): cada parte (ancla, html) va en un bloque antes de su ancla, que aparece una sola vez."""
    for ancla, html in partes:
        t = rep(t, ancla, sc(var, html) + ancla)
    t = rep(t, CIERRE_SCRIPT, f'      {var}: e === "{nombre}",\n' + CIERRE_SCRIPT)
    return t


def primero(t, nuevos, var_nuevo, var_viejo):
    """Deja los estados nuevos primero en el Tweak, el primero nuevo por defecto y su bloque como el que se ve al editar."""
    m = re.search(r'"estado":\{"editor":"enum","options":\[([^\]]*)\],"default":"([^"]*)"', t)
    viejas = json.loads("[" + m.group(1) + "]")
    orden = nuevos + [o for o in viejas if o not in nuevos]
    nuevas = ",".join(json.dumps(o, ensure_ascii=False) for o in orden)
    t = t[:m.start(1)] + nuevas + '],"default":' + json.dumps(nuevos[0], ensure_ascii=False) + t[m.end(2) + 1:]
    t = re.sub(r'this\.props\.estado \?\? "[^"]*"', lambda _: f'this.props.estado ?? {json.dumps(nuevos[0], ensure_ascii=False)}', t)
    viejo = '<sc-if value="{{' + var_viejo + '}}" hint-placeholder-val="{{si}}">'
    assert viejo in t, var_viejo
    t = t.replace(viejo, viejo.replace("{{si}}", "{{no}}"))
    nuevo = '<sc-if value="{{' + var_nuevo + '}}" hint-placeholder-val="{{no}}">'
    assert nuevo in t, var_nuevo
    return t.replace(nuevo, nuevo.replace("{{no}}", "{{si}}"))


def para_aprobar(t):
    titulo = uno(r"<title>(.*?)</title>", t, 1)
    return rep(t, f"<title>{titulo}</title>", f"<title>{titulo} · para aprobar</title>")


def reglas(nombre, prefijos):
    """Las reglas de una línea de la cabecera de un tablero aprobado que empiezan con alguno de los prefijos, en su orden."""
    cab = leer(nombre).split("</helmet>", 1)[0]
    vistas, salida = set(), []
    for linea in cab.splitlines():
        r = linea.strip()
        if r.endswith("}") and any(r.startswith(p) for p in prefijos) and r not in vistas:
            vistas.add(r)
            salida.append(r)
    for p in prefijos:
        assert any(r.startswith(p) for r in salida), (nombre, p)
    return "\n".join(salida) + "\n"


def escribir(base, t):
    nombre = SALIDA[base]
    assert t.count("<sc-if") == t.count("</sc-if>"), nombre
    (LIENZO / f"{nombre}.dc.html").write_text(t, encoding="utf-8")
    print("ok", nombre, len(t))


def nw(texto):
    """Un número de teléfono nunca se parte entre dos renglones."""
    for n in (N1, N2, OTRO, VENTAS):
        texto = texto.replace(n, f'<span class="b2-nw">{n}</span>')
    return texto


def pasos_html(pasos, clase):
    """Los pasos numerados; un paso con un número va en su propio span, porque el renglón es flex."""
    def paso(p):
        return f"<span>{nw(p)}</span>" if nw(p) != p else p
    return f'<ol class="{clase}">' + "".join(f'<li><span class="n">{k}</span>{paso(p)}</li>' for k, p in enumerate(pasos, 1)) + "</ol>"


# ---------------------------------------------------------------------------------------------------------------- textos
RECONECTAR = dict(titulo=f"{N2} necesita reconectarse", motivo="Meta dejó de aceptar el permiso de este número",
                  detalle="Los mensajes siguen llegando, pero no se puede responder ni mandar difusiones.",
                  pasos=["Tocá «Reconectar»", "En la ventana de Meta, entrá con la cuenta que administra este número",
                         "Aceptá los permisos: el número sigue con su bot y sus chats"])
OTRO_NUMERO = dict(titulo="No se pudo reconectar", motivo="Elegiste otro número en la ventana de Meta",
                   detalle=f"Elegiste {OTRO} y este es {N2}.",
                   pasos=["Tocá «Reconectar» otra vez", f"En la ventana de Meta, elegí {N2}"])
CALIDAD_BAJA = dict(titulo=f"La calidad de {N2} es baja",
                    motivo="Muchas personas bloquearon o reportaron sus mensajes en los últimos 7 días",
                    detalle="Si sigue así, Meta puede restringir el número.",
                    pasos=["Mandá difusiones solo a quienes aceptan promociones", "Mandá menos difusiones por unos días"])
RESTRINGIDO = dict(titulo=f"Meta restringió {N2}", motivo=f"No puede mandar plantillas ni difusiones hasta el {HASTA}",
                   detalle="Las difusiones de este número quedan pausadas. Se puede responder a quien escribe.",
                   pasos=["Entrá a tu WhatsApp Manager de Meta para ver el motivo", "Si no estás de acuerdo, pedí una revisión desde ahí",
                          "Cuando termine, reanudá las difusiones pausadas"])
DOS_PASOS = dict(motivo=f"{OTRO} tiene la verificación en dos pasos", detalle="Código 133005",
                 pasos=["En tu WhatsApp Manager de Meta, desactivá la verificación en dos pasos de ese número",
                        "Volvé a tocar «Conectar número»"])

# Los estados nuevos de Números, en el orden del Tweak: (nombre, la fila 0351, la calidad de cada fila, lo que se abre encima).
ADMIN = [
    ("Para reconectar", "reconectar", ("alta", "alta"), None),
    ("Para reconectar · qué significa", "reconectar", ("alta", "alta"), ("dialogo", RECONECTAR, "reconectar")),
    ("Para reconectar · menú", "reconectar", ("alta", "alta"), ("menu",)),
    ("Reconectando…", "reconectar", ("alta", "alta"), ("dialogo", RECONECTAR, "reconectando")),
    ("Reconectado", "conectado", ("alta", "alta"), ("aviso", f"{N2} está conectado de nuevo")),
    ("Reconectar · otro número", "reconectar", ("alta", "alta"), ("dialogo", OTRO_NUMERO, "entendido")),
    ("Calidad media y baja", "conectado", ("media", "baja"), None),
    ("Calidad baja · qué significa", "conectado", ("media", "baja"), ("dialogo", CALIDAD_BAJA, "entendido")),
    ("Restringido por Meta", "restringido", ("alta", "baja"), None),
    ("Restringido por Meta · qué significa", "restringido", ("alta", "baja"), ("dialogo", RESTRINGIDO, "meta")),
]
SUBTITULO = {"reconectar": "2 números · 1 para reconectar", "conectado": "2 números", "restringido": "2 números · 1 restringido"}

ALTA = ["Elegí qué número conectar", "Elegí qué número · elegido", "Elegí qué número · uno ya conectado", "Verificación en dos pasos"]
OPCIONES = [(OTRO, "Delta Norte", None), (VENTAS, "Delta Ventas", None), (N1, "Grupo Delta", "Ya está conectado")]


# ---------------------------------------------------------------------------------------------------------------- estilos
CSS_COLUMNA = """/* KAN-52 · Números suma «Calidad» entre «Estado» y «Este mes». */
.w-th.n.wm-cal, .w-tr.n.wm-cal { grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr) minmax(0, 1.1fr) 176px 96px 146px 48px; }
"""
# Lo apagado con su motivo en el pie de un diálogo de WhatsApp: las reglas de `.velo .dlg-f .acc-apagado` con sus clases.
CSS_APAGADO_COMPU = """.w-dlg .df .acc-apagado { position: relative; display: inline-flex; }
.w-dlg .df .acc-apagado .acc-tip { left: auto; right: 0; }
.w-dlg .df .acc-apagado .acc-tip::after { left: auto; right: 13px/*18px*/; }
.w-dlg:has(.b2-pkl), .w-dlg:has(.acc-tip) { overflow: visible; }
.w-dlg:has(.b2-pkl) .dc, .w-dlg:has(.acc-tip) .dc { border-radius: 3px/*12px*/ 3px/*12px*/ 0 0; }
"""
# En el teléfono, el botón apagado de una hoja ocupa su mitad, como en `.ap-fijo`, y su motivo se abre hacia la izquierda.
CSS_APAGADO_TEL = """.ap-hoja .hp .acc-apagado { flex: 1; }
.ap-hoja .hp .acc-apagado .acc-tip { left: auto; right: 0; }
.ap-hoja .hp .acc-apagado .acc-tip::after { left: auto; right: 24px; }
"""


def css_compu_elegir():
    return ("/* La pieza para elegir (262) y lo apagado con su motivo (211), de Criterio-Elegir. */\n"
            + reglas("Criterio-Elegir", [".acc-tip", ".b2-nw", ".b2-pkc", ".b2-env", ".b2-pkl", ".b2-op"])
            + "/* La grilla de lectura de un diálogo, de WA-Contactos-Importar. */\n" + reglas("WA-Contactos-Importar", [".e11-dg"])
            + CSS_APAGADO_COMPU)


def css_tel_elegir():
    return ("/* La pieza para elegir (262), a pantalla completa, y lo apagado con su motivo (211), de M-Configuracion-Base2. */\n"
            + reglas("M-Configuracion-Base2", [".acc-tip", ".b2-tip-abajo", ".acc-pk", ".b2-pkc"]) + reglas("M-Filas-Base2", [".b2-nw"])
            + "/* La grilla de lectura de una hoja, de M-WA-Contactos-Importar, y el asterisco, de M-WA-Admin. */\n"
            + reglas("M-WA-Contactos-Importar", [".e11-dg"]) + reglas("M-WA-Admin", [".ap-cmp .rq"])
            + reglas("M-FRM-Documentos", [".ap-hoja .acc-apagado"]) + CSS_APAGADO_TEL)


def css_tel_admin():
    return ("/* La fila del teléfono como tarjeta (263), de M-Filas-Base2, y el aro de un botón que trabaja (115), de M-Cuenta-Base2. */\n"
            + reglas("M-Filas-Base2", [".b2-est", ".b2-nw", ".b2-tj", ".b2-ordtel"])
            + reglas("M-Cuenta-Base2", [".acc-aro", "@keyframes acc-girar"]))


# ---------------------------------------------------------------------------------------------------------------- Números, compu
def wa_admin():
    t = leer("WA-Admin")
    c = cuerpo(t)
    pagina0 = c[slice(*bloques(c, "e0")[0])]
    menu1 = c[slice(*bloques(c, "e1")[1])]
    aviso9 = c[slice(*bloques(c, "e9")[1])]
    pago = cuerpo(leer("WA-Admin-Pago"))
    dlg = uno(r'<div class="w-oscuro">.*?<div class="df">.*?</div></div></div>', pago)
    svg_i = uno(r'<a class="o-i" href="WA-Admin-Pago\.dc\.html" aria-label="Qué significa">(<svg.*?</svg>)</a>', pagina0, 1)
    item_comprobar = uno(r'<span class="it" role="menuitem">(?:(?!</span>).)*? Comprobar medio de pago</span>', menu1)
    svg_refresco = uno(r"(<svg.*</svg>)", item_comprobar, 1)
    ib_i = f'<button type="button" class="o-i" aria-label="Qué significa">{svg_i}</button>'
    fila2_vieja = uno(r'<span><span class="w-est mal">Falta medio de pago</span><a class="o-i".*?</a></span>', pagina0)

    estados = {"reconectar": f'<span class="w-est mal">Para reconectar</span>{ib_i}',
               "conectado": '<span class="w-est ">Conectado</span>',
               "restringido": f'<span class="w-est mal">Restringido por Meta</span>{ib_i}'}
    calidades = {"alta": '<span class="w-est ">Alta</span>', "media": '<span class="w-est pend">Media</span>',
                 "baja": f'<span class="w-est mal">Baja</span>{ib_i}'}

    def pagina(fila2, cal, menu):
        p = interior(pagina0)
        p = rep(p, '<p class="res">2 números · 1 sin medio de pago</p>', f'<p class="res">{SUBTITULO[fila2]}</p>')
        p = rep(p, '<div class="w-th n">', '<div class="w-th n wm-cal">')
        p = rep(p, "<span>Estado</span><span>Este mes</span>", "<span>Estado</span><span>Calidad</span><span>Este mes</span>")
        p = rep(p, '<div class="w-tr n">', '<div class="w-tr n wm-cal">', 2)
        p = rep(p, '<span><span class="w-est ">Conectado</span></span><span>640 de 1.000 gratis</span>',
                f'<span><span class="w-est ">Conectado</span></span><span>{calidades[cal[0]]}</span><span>640 de 1.000 gratis</span>')
        p = rep(p, fila2_vieja + "<span>310 de 1.000 gratis</span>",
                f"<span>{estados[fila2]}</span><span>{calidades[cal[1]]}</span><span>310 de 1.000 gratis</span>")
        if menu:
            p = rep(p, f'<button type="button" class="ib" aria-label="Acciones de {N2}">',
                    f'<button type="button" class="ib on" aria-label="Acciones de {N2}">')
        return p

    def dialogo(d, botones):
        h = re.sub(r'aria-label="[^"]*"><div class="dc"><span>[^<]*</span>',
                   lambda _: f'aria-label="{d["titulo"]}"><div class="dc"><span>{d["titulo"]}</span>', dlg, count=1)
        h = re.sub(r"<b>[^<]*</b><span>[^<]*</span>", lambda _: f'<b>{d["motivo"]}</b><span>{nw(d["detalle"])}</span>', h, count=1)
        h = re.sub(r'<ol class="o-pasos">.*?</ol>', lambda _: pasos_html(d["pasos"], "o-pasos"), h, count=1, flags=re.S)
        return re.sub(r'<div class="df">.*?</div>', lambda _: f'<div class="df">{botones}</div>', h, count=1, flags=re.S)

    botones = {"reconectar": '<button type="button" class="cb cb-pri">Reconectar</button>',
               "reconectando": '<button type="button" class="cb cb-pri" disabled><span class="ta-girar" aria-hidden="true"></span> Reconectando…</button>',
               "entendido": '<button type="button" class="cb cb-pri">Entendido</button>',
               "meta": '<button type="button" class="cb cb-pri">Ir a Meta</button>'}

    def encima(capa):
        if capa is None:
            return ""
        if capa[0] == "dialogo":
            return dialogo(capa[1], botones[capa[2]])
        if capa[0] == "menu":
            # «Reconectar» primero; «Comprobar medio de pago» se va, porque este número no tiene ese problema.
            m = rep(interior(menu1), item_comprobar, "")
            return m.replace('<span class="it" role="menuitem">',
                             f'<span class="it" role="menuitem">{svg_refresco} Reconectar</span><span class="it" role="menuitem">', 1)
        return re.sub(r"<span>[^<]*</span></div>$", lambda _: f"<span>{capa[1]}</span></div>", interior(aviso9), count=1)

    # La página de cada estado va antes del cierre de `.w-co`; lo que se abre encima, al final.
    ancla_pagina = '</div><sc-if value="{{e0}}" hint-placeholder-val="{{si}}"></sc-if>'
    ancla_capa = "</div>\n</x-dc>"
    for k, (nombre, fila2, cal, capa) in enumerate(ADMIN, 1):
        partes = [(ancla_pagina, pagina(fila2, cal, capa == ("menu",)))]
        if capa:
            partes.append((ancla_capa, encima(capa)))
        t = sumar(t, f"wm{k}", nombre, partes)
    t = primero(t, [n for n, *_ in ADMIN], "wm1", "e0")
    t = marcar(t, MARCA, CSS_COLUMNA + "/* Un número de teléfono entero, de Criterio-Elegir. */\n" + reglas("Criterio-Elegir", [".b2-nw"]))
    escribir("WA-Admin", para_aprobar(t))


# ---------------------------------------------------------------------------------------------------------------- Números, teléfono
def m_wa_admin():
    t = leer("M-WA-Admin")
    c = cuerpo(t)
    menu1 = interior(c[slice(*bloques(c, "e1")[0])])
    hoja_menu = menu1[menu1.index('<div class="ap-velo">'):]
    aviso9 = interior(c[slice(*bloques(c, "e9")[0])])
    snack = aviso9[aviso9.index('<div class="ta-snack"'):]
    # La pantalla de «Números de WhatsApp» de M-Filas-Base2: su estado es `e<k>`, con k su lugar en la lista de `renderVals`.
    tf = leer("M-Filas-Base2")
    lugares = json.loads(uno(r"const k = (\[[^\]]*\])\.indexOf", tf, 1))
    filas = cuerpo(tf)
    pantalla = interior(filas[slice(*bloques(filas, f"e{lugares.index('Números de WhatsApp')}")[0])])
    pantalla = pantalla[len('<div class="ap">'):pantalla.rindex('<span class="ap-raya"></span></div>')]
    assert "0351 15-555-0200" in pantalla and pantalla.startswith('<div class="ap-est">')
    pago = cuerpo(leer("M-WA-Admin-Pago"))
    hoja_pago = uno(r'<div class="ap-velo"></div><div class="ap-hoja" role="dialog".*?<div class="hp">.*?</div></div>', pago)
    svg_i = uno(r'<button type="button" class="ap-i" aria-label="Qué significa">(<svg.*?</svg>)</button>', pago, 1)
    ap_i = f'<span class="ap-i" role="button" tabindex="0" aria-label="Qué significa">{svg_i}</span>'

    tarjeta_vieja = {N: uno(r'<div class="b2-tj"><a class="b2-tj-a" href="#"><span class="cu"><span class="nm">' + re.escape(N)
                            + r'</span>.*?</button></div>', pantalla) for N in (N1, N2)}
    keb = {N: uno(r'(<button type="button" class="keb".*?</button>)</div>$', tarjeta_vieja[N], 1) for N in (N1, N2)}

    def dato(k, v, todo=False):
        return f'<span class="c{" todo" if todo else ""}"><span class="k">{k}</span><span class="v">{v}</span></span>'

    def punto(clase, texto, info=False):
        return f'<span class="b2-nw"><span class="b2-est {clase}">{texto}</span>{ap_i if info else ""}</span>'

    estados = {"reconectar": punto("mal", "Para reconectar", True), "conectado": punto("ok", "Conectado"),
               "restringido": punto("mal", "Restringido por Meta", True)}
    calidades = {"alta": punto("ok", "Alta"), "media": punto("aten", "Media"), "baja": punto("mal", "Baja", True)}

    def tarjeta(numero, estado, calidad, atiende, nombre, mes):
        return (f'<div class="b2-tj"><a class="b2-tj-a" href="#"><span class="cu"><span class="nm">{numero}</span><span class="dl">'
                + dato("Estado", estado, True) + dato("Calidad", calidad) + dato("Atiende a", atiende) + dato("Nombre verificado", nombre)
                + dato("Este mes", mes) + f"</span></span></a>{keb[numero]}</div>")

    def lista(fila2, cal):
        p = rep(pantalla, tarjeta_vieja[N1], tarjeta(N1, estados["conectado"], calidades[cal[0]], "Toda la organización",
                                                     "Grupo Delta", "640 de 1.000 gratis"))
        return rep(p, tarjeta_vieja[N2], tarjeta(N2, estados[fila2], calidades[cal[1]], "Delta Sur S.R.L.", "Delta Sur",
                                                 "310 de 1.000 gratis"))

    def hoja_aviso(d, botones):
        h = re.sub(r'aria-label="[^"]*"><span class="asa"></span><div class="hc"><h2>[^<]*</h2>',
                   lambda _: f'aria-label="{d["titulo"]}"><span class="asa"></span><div class="hc"><h2>{d["titulo"]}</h2>', hoja_pago, count=1)
        h = re.sub(r"<b>[^<]*</b><span>[^<]*</span>", lambda _: f'<b>{d["motivo"]}</b><span>{nw(d["detalle"])}</span>', h, count=1)
        h = re.sub(r'<ol class="ap-pasos">.*?</ol>', lambda _: pasos_html(d["pasos"], "ap-pasos"), h, count=1, flags=re.S)
        return re.sub(r'<div class="hp">.*?</div>', lambda _: f'<div class="hp">{botones}</div>', h, count=1, flags=re.S)

    botones = {"reconectar": '<button type="button" class="cb cb-pri">Reconectar</button>',
               "reconectando": '<button type="button" class="cb cb-pri" disabled><span class="acc-aro" aria-hidden="true"></span>Reconectando…</button>',
               "entendido": '<button type="button" class="cb cb-pri">Entendido</button>',
               "meta": '<button type="button" class="cb cb-pri">Ir a Meta</button>'}

    def encima(capa):
        if capa is None:
            return ""
        if capa[0] == "dialogo":
            return hoja_aviso(capa[1], botones[capa[2]])
        if capa[0] == "menu":
            return re.sub(r'<div class="ap-acciones">.*?</div>', lambda _: (
                '<div class="ap-acciones"><span role="menuitem">Reconectar</span><span role="menuitem">Cambiar a quién atiende</span>'
                '<span class="sep" role="separator"></span><span class="pel" role="menuitem">Desconectar</span></div>'),
                hoja_menu, count=1, flags=re.S)
        return re.sub(r'<span class="tx">[^<]*</span>', lambda _: f'<span class="tx">{capa[1]}</span>', snack, count=1)

    ancla = '<span class="ap-raya"></span></div>\n</x-dc>'
    for k, (nombre, fila2, cal, capa) in enumerate(ADMIN, 1):
        t = sumar(t, f"wm{k}", nombre, [(ancla, lista(fila2, cal) + encima(capa))])
    t = primero(t, [n for n, *_ in ADMIN], "wm1", "e0")
    t = marcar(t, MARCA, css_tel_admin())
    escribir("M-WA-Admin", para_aprobar(t))


# ---------------------------------------------------------------------------------------------------------------- el alta, compu
def conectar_compu(estado):
    if estado == "elegido":
        return '<button type="button" class="cb cb-pri">Conectar</button>'
    tip = b2.tip("Elegí un número") if estado == "nada" else ""
    return f'<span class="acc-apagado"><button type="button" class="cb cb-pri" disabled>Conectar</button>{tip}</span>'


def wa_alta():
    t = leer("WA-Alta")
    c = cuerpo(t)
    dlg0 = interior(c[slice(*bloques(c, "e0")[0])])
    assert dlg0.startswith('<div class="w-oscuro"><div class="w-dlg chico" role="dialog" aria-label="Conectar número">')

    def dialogo(estado):
        ops = [b2.op(n, d, apagada=mot, tip_abierto=estado == "uno") for n, d, mot in OPCIONES]
        if estado == "elegido":
            campo = b2.campo(f'{OTRO} <span class="g">· Delta Norte</span>', aria="Número")
        else:
            campo = b2.campo("Sin número", vacio=True, abierto=estado == "uno", aria="Número",
                             extra=b2.lista(ops) if estado == "uno" else "")
        h = rep(dlg0, 'aria-label="Conectar número"><div class="dc"><span>Conectar número</span>',
                'aria-label="Elegí qué número conectar"><div class="dc"><span>Elegí qué número conectar</span>')
        h = re.sub(r'<div class="db una">.*?</div><div class="df">', lambda _: (
            '<div class="db una"><div class="e11-dg"><span>Cuenta de Meta</span><span>Grupo Delta</span></div>'
            f'<div class="w-cmp"><span class="rt">Número <span style="color: var(--peligro);">*</span></span>{campo}</div></div>'
            '<div class="df">'), h, count=1, flags=re.S)
        return rep(h, '<button type="button" class="cb cb-pri">Seguir en Meta</button>', conectar_compu(estado))

    ancla = "</div>\n</x-dc>"
    for k, estado in enumerate(["nada", "elegido", "uno"], 1):
        t = sumar(t, f"wm{k}", ALTA[k - 1], [(ancla, dialogo(estado))])
    t = clonar(t, "e4", "wm4", ALTA[3], [
        ("<b>Meta informó un error</b><span>Código 524126</span>", f'<b>{DOS_PASOS["motivo"]}</b><span>{DOS_PASOS["detalle"]}</span>'),
        ('<ol class="o-pasos"><li><span class="n">1</span>Volvé a tocar «Conectar número»</li><li><span class="n">2</span>'
         "Si vuelve a pasar, escribí a soporte@ejemplo.com</li></ol>", pasos_html(DOS_PASOS["pasos"], "o-pasos"))])
    t = primero(t, ALTA, "wm1", "e0")
    t = marcar(t, MARCA, css_compu_elegir())
    escribir("WA-Alta", para_aprobar(t))


# ---------------------------------------------------------------------------------------------------------------- el alta, teléfono
def m_wa_alta():
    t = leer("M-WA-Alta")
    c = cuerpo(t)
    hoja0 = interior(c[slice(*bloques(c, "e0")[0])])
    assert hoja0.startswith('<div class="ap-velo"></div><div class="ap-hoja" role="dialog" aria-label="Conectar número">')

    def conectar(estado):
        if estado == "elegido":
            return '<button type="button" class="cb cb-pri">Conectar</button>'
        tip = b2.tip("Elegí un número") if estado == "nada" else ""
        return f'<span class="acc-apagado"><button type="button" class="cb cb-pri" aria-disabled="true">Conectar</button>{tip}</span>'

    def hoja(estado):
        if estado == "elegido":
            campo = b2.campo(f'{OTRO} <span class="g">· Delta Norte</span>', aria="Número")
        else:
            campo = b2.campo("Sin número", vacio=True, abierto=estado == "uno", aria="Número")
        h = rep(hoja0, 'aria-label="Conectar número"><span class="asa"></span><div class="hc"><h2>Conectar número</h2>',
                'aria-label="Elegí qué número conectar"><span class="asa"></span><div class="hc"><h2>Elegí qué número conectar</h2>')
        h = re.sub(r'<div class="hb">.*?</div><div class="hp">', lambda _: (
            '<div class="hb"><div class="e11-dg"><div><span>Cuenta de Meta</span><span>Grupo Delta</span></div></div>'
            f'<div class="ap-cmp"><span class="rt"><span>Número <span class="rq">*</span></span></span>{campo}</div></div>'
            '<div class="hp">'), h, count=1, flags=re.S)
        h = rep(h, '<button type="button" class="cb cb-pri">Seguir en Meta</button>', conectar(estado))
        if estado == "uno":
            # En el teléfono, el motivo de la apagada se abre debajo, para que no tape el nombre de la de arriba.
            h += rep(b2.pk_tel("Número", [(n, d, False, mot) for n, d, mot in OPCIONES], tip_en=N1),
                     '<span class="acc-tip" role="tooltip">', '<span class="acc-tip b2-tip-abajo" role="tooltip">')
        return h

    ancla = '<span class="ap-raya"></span></div>\n</x-dc>'
    for k, estado in enumerate(["nada", "elegido", "uno"], 1):
        t = sumar(t, f"wm{k}", ALTA[k - 1], [(ancla, hoja(estado))])
    t = clonar(t, "e5", "wm4", ALTA[3], [
        ("<b>Meta informó un error</b><span>Código 524126</span>", f'<b>{DOS_PASOS["motivo"]}</b><span>{DOS_PASOS["detalle"]}</span>'),
        ('<ol class="ap-pasos"><li><span class="n">1</span>Volvé a tocar «Conectar número»</li><li><span class="n">2</span>'
         "Si vuelve a pasar, escribí a soporte@ejemplo.com</li></ol>", pasos_html(DOS_PASOS["pasos"], "ap-pasos"))])
    t = primero(t, ALTA, "wm1", "e0")
    t = marcar(t, MARCA, css_tel_elegir())
    escribir("M-WA-Alta", para_aprobar(t))


def main():
    wa_admin()
    m_wa_admin()
    wa_alta()
    m_wa_alta()


if __name__ == "__main__":
    main()
