"""Propuesta · Estados de WhatsApp que manda Meta (KAN-88 y KAN-52, 2026-11-29): la difusión pausada y la casilla de
«Importar contactos». Lee los tableros de siempre y escribe sus copias `-Meta`, con los estados nuevos primero en el Tweak
«estado» y el primero nuevo por defecto; los de siempre quedan detrás, para comparar. Se puede volver a correr: siempre parte
del tablero de siempre.

- `WA-Difusiones-Meta` (copia de `WA-Difusiones-Base2`, la tabla con un dato por columna): «Promo de fin de año» queda
  «● Pausada ⓘ» en el lugar de la programada; el ⓘ abre el aviso importante de «Falta medio de pago» (`WA-Admin-Pago`) en sus
  tres motivos; el ⋮ trae el menú y el diálogo de «Cancelar difusión» de `WA-Difusiones`, con «Reanudar» primero, apagado con
  su tooltip o habilitado; «Reanudada», con «● Enviando» y el aviso de abajo de `WA-Asistente`. Las columnas «Difusión» y
  «Plantilla» toman el ancho para leerse enteras. La Base2 no tenía estados: su tablero queda como «Tablero».
- `M-WA-Difusiones-Meta` (copia de `M-WA-Difusiones`): lo mismo en el teléfono; el ⓘ es la hoja de `M-WA-Admin-Pago`, el ⋮ es la
  hoja de «Acciones de la programada» y el aviso, la franja oscura de `M-WA-Contactos-Importar`.
- `WA-Contactos-Importar-Meta` y `M-WA-Contactos-Importar-Meta`: «Con «Sí» en el archivo» y «Con «Sí» · confirmado», clonados
  de «Archivo elegido», con la casilla de `WA-Telefonos` y `M-WA-Telefonos` debajo de «Etiqueta para todos».

No toca los tableros de siempre ni `canvas.json`."""
import json
import pathlib
import re
import sys

sys.stdout.reconfigure(encoding="utf-8")
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from estados_util import clonar, marcar, nombre_de, ordenar_opciones, rango_bloque, rep, sumar_opcion  # noqa: E402

PROJ = pathlib.Path(__file__).resolve().parent.parent
MARCA = 'data-wa-meta="difusiones"'
PARA_APROBAR = " · para aprobar"

NOMBRE = "Promo de fin de año"
NUMERO = "0351 15-555-0200"
TITULO_DLG = f"«{NOMBRE}» está pausada"
SEGUNDA = "Salieron 40 de 124. El resto espera a que la reanudes."
MOTIVOS = {  # estado: motivo destacado del aviso
    "Pausada · número para reconectar": f"{NUMERO} necesita reconectarse",
    "Pausada · sin medio de pago": f"{NUMERO} no tiene medio de pago en Meta",
    "Pausada · restringida por Meta": f"Meta restringió {NUMERO} hasta el 05/12/2026",
}
PASO_1 = "Pedile a quien administra WhatsApp que resuelva el número"
PASO_2_COMPU = "Después, en el ⋮ de la difusión, tocá «Reanudar»"
PASO_2_TEL = "Después, tocá la difusión y elegí «Reanudar»"  # en el teléfono la fila no tiene ⋮: abre su hoja de acciones
TIP_REANUDAR = f"{NUMERO} todavía necesita reconectarse."
AVISO_REANUDADA = f"«{NOMBRE}» sigue enviándose."
CANCELAR_TX = "No se va a mandar a los 84 contactos que faltan. Podés duplicarla para programarla de nuevo."
CASILLA_TX = "Las 31 personas con «Sí» aceptaron recibir promociones de Grupo Delta"


def leer(nombre):
    # Los tableros de siempre antes de recibir estos estados (v190 los pasó a esos mismos tableros).
    from estados_util import leer_de_commit
    return leer_de_commit(nombre, "1ae92c36")


def escribir(nombre, t):
    (PROJ / f"{nombre}.dc.html").write_text(t, encoding="utf-8", newline="")
    print("escrito", nombre)


def uno(patron, t, flags=0):
    """El único texto que cumple `patron` (lo exige)."""
    ms = re.findall(patron, t, flags)
    assert len(set(ms)) == 1, (patron[:80], len(ms))
    return ms[0]


def div_entero(t, inicio):
    """El elemento `<div …>` que empieza en `inicio`, hasta el `</div>` que lo cierra."""
    assert t.startswith("<div", inicio), t[inicio:inicio + 40]
    prof = 0
    for k in re.finditer(r"<div\b|</div>", t[inicio:]):
        prof += 1 if k.group(0) == "<div" else -1
        if prof == 0:
            return t[inicio:inicio + k.end()]
    raise AssertionError("div sin cerrar")


def regla(t, selector):
    """La regla CSS de `selector` tal cual está en el tablero (la primera, al principio de una línea)."""
    m = re.search(r"^" + re.escape(selector) + r" \{[^}]*\}", t, re.M)
    assert m, selector
    return m.group(0)


def bloques(t, var):
    """Los rangos de todos los bloques de `var` (un estado de la compu puede tener la pantalla y su diálogo aparte)."""
    rangos, desde = [], 0
    while True:
        m = re.search(r'<sc-if value="\{\{' + re.escape(var) + r'\}\}"', t[desde:])
        if not m:
            return rangos
        i, j = rango_bloque(t[desde + m.start():], var)
        rangos.append((desde + m.start() + i, desde + m.start() + j))
        desde = desde + m.start() + j


def clonar_bloques(t, var_base, var_nuevo, nombre_nuevo, cambios, prop="estado"):
    """Como `clonar`, pero clona cada bloque de `var_base`; cada cambio se aplica en el bloque que lo tiene."""
    usados = [0] * len(cambios)
    for i, j in reversed(bloques(t, var_base)):
        nuevo = re.sub(r'^<sc-if value="\{\{' + re.escape(var_base) + r'\}\}" hint-placeholder-val="\{\{(si|no)\}\}">',
                       '<sc-if value="{{' + var_nuevo + '}}" hint-placeholder-val="{{no}}">', t[i:j], count=1)
        for n, (viejo, bueno) in enumerate(cambios):
            if viejo in nuevo:
                assert nuevo.count(viejo) == 1, (viejo[:80], nuevo.count(viejo))
                nuevo = nuevo.replace(viejo, bueno)
                usados[n] += 1
        t = t[:j] + nuevo + t[j:]
    assert usados == [1] * len(cambios), usados
    base = nombre_de(t, var_base)
    t = sumar_opcion(t, base, nombre_nuevo, prop)
    linea = f'      {var_base}: e === "{base}",\n'
    return rep(t, linea, linea + f'      {var_nuevo}: e === "{nombre_nuevo}",\n')


def por_defecto(t, viejo_var, viejo, nuevo_var, nuevo):
    """El primero nuevo queda por defecto: en el Tweak, en `renderVals` y en el `hint-placeholder-val` de sus bloques."""
    t = rep(t, f'"default":{json.dumps(viejo, ensure_ascii=False)}', f'"default":{json.dumps(nuevo, ensure_ascii=False)}')
    t = rep(t, f"this.props.estado ?? {json.dumps(viejo, ensure_ascii=False)};", f"this.props.estado ?? {json.dumps(nuevo, ensure_ascii=False)};")
    n_viejo, n_nuevo = len(bloques(t, viejo_var)), len(bloques(t, nuevo_var))
    t = rep(t, '<sc-if value="{{%s}}" hint-placeholder-val="{{si}}">' % viejo_var,
            '<sc-if value="{{%s}}" hint-placeholder-val="{{no}}">' % viejo_var, n_viejo)
    return rep(t, '<sc-if value="{{%s}}" hint-placeholder-val="{{no}}">' % nuevo_var,
               '<sc-if value="{{%s}}" hint-placeholder-val="{{si}}">' % nuevo_var, n_nuevo)


def titulo(t, viejo):
    return rep(t, f"<title>{viejo}</title>", f"<title>{viejo}{PARA_APROBAR}</title>")


def opciones(t):
    m = re.search(r'"estado":\{"editor":"enum","options":\[([^\]]*)\]', t)
    return json.loads("[" + m.group(1) + "]")


def pasos(clase, *textos):
    return f'<ol class="{clase}">' + "".join(f'<li><span class="n">{n}</span>{x}</li>' for n, x in enumerate(textos, 1)) + "</ol>"


# ---------------------------------------------------------------- piezas de los tableros aprobados

PAGO = leer("WA-Admin-Pago")
O_I = uno(r'<button type="button" class="o-i" aria-label="Qué significa">.*?</button>', PAGO).replace('class="o-i"', 'class="o-i amb"')
DLG_PAGO = div_entero(PAGO, PAGO.index('<div class="w-oscuro">'))
CSS_PAGO = "\n".join(regla(PAGO, s) for s in (".o-i", ".w-dlg.chico", ".w-dlg .db.una"))

DIF = leer("WA-Difusiones")
MENU = div_entero(DIF, DIF.index('<div class="o-menu"'))
DLG_CANCELAR = div_entero(DIF, DIF.index('<div class="w-oscuro">'))
ICONO_REANUDAR = uno(r'<svg class="mi-ic"[^>]*><path d="M20 11a8 8 0 1 0-2\.3 5\.7"/><path d="M20 5v6h-6"/></svg>(?= Reactivar)',
                     leer("FRM-Listado"))  # el ícono de «Reactivar» en un ⋮

AVISO = uno(r'<div class="f-toast" role="status"><span class="ok">.*?</span><span>Guardamos el asistente\.</span>.*?</button></div>',
            leer("WA-Asistente"))
CSS_AVISO_OK = regla(leer("WA-Contactos-Importar"), ".f-toast .ok")

MPAGO = leer("M-WA-Admin-Pago")
AP_I = uno(r'<button type="button" class="ap-i" aria-label="Qué significa">.*?</button>', MPAGO).replace('class="ap-i"', 'class="ap-i amb"')
HOJA_PAGO = MPAGO[MPAGO.index('<div class="ap-velo"></div><div class="ap-hoja"'):MPAGO.index('<span class="ap-raya">')]

MIMP = leer("M-WA-Contactos-Importar")
FRANJA = uno(r'<div class="f-snack" role="status"><span class="ok">.*?</span><span class="tx">Importamos 48 contactos\.</span></div>', MIMP)
CSS_FRANJA_OK = regla(MIMP, ".f-snack .ok") + "\n" + regla(leer("M-WA-Alta"), ".ap:has(.f-snack) .ap-fab")  # el + sube sobre la franja
MASIS = leer("M-WA-Asistentes")
CSS_TIP_TEL = regla(MASIS, ".acc-tip") + "\n" + regla(MASIS, ".acc-tip::after")

TEL = leer("WA-Telefonos")
CASILLA = uno(r'<div class="w-cmp" style="grid-column: 1 / -1;"><label class="t10n-cons"><input type="checkbox"> '
              r'La persona aceptó recibir mensajes por WhatsApp</label></div>', TEL)
CSS_CASILLA = regla(TEL, ".t10n-cons") + "\n" + regla(TEL, ".t10n-cons input")
MTEL = leer("M-WA-Telefonos")
CASILLA_TEL = uno(r'<label class="ap-it t10n-cons-t"><input type="checkbox"><span class="tx"><b>La persona aceptó recibir mensajes '
                  r'por WhatsApp</b></span></label>', MTEL)
CSS_CASILLA_TEL = regla(MTEL, ".t10n-cons-t") + "\n" + regla(MTEL, ".t10n-cons-t input")


def dialogo_pausada(motivo):
    """El aviso importante del ⓘ: el de «Falta medio de pago», con el motivo de la pausa y un solo botón."""
    d = DLG_PAGO
    d = rep(d, 'aria-label="Falta medio de pago"', f'aria-label="{TITULO_DLG}"')
    d = rep(d, "<span>0351 15-555-0200 no tiene medio de pago</span>", f"<span>{TITULO_DLG}</span>")
    d = rep(d, "<b>Falta medio de pago en Meta</b>", f"<b>{motivo}</b>")
    d = rep(d, "<span>Responde hasta 1.000 mensajes por mes. Sin medio de pago no manda plantillas ni difusiones</span>", f"<span>{SEGUNDA}</span>")
    d = re.sub(r'<ol class="o-pasos">.*?</ol>', lambda _: pasos("o-pasos", PASO_1, PASO_2_COMPU), d, count=1, flags=re.S)
    return rep(d, '<button type="button" class="cb cb-sec">Comprobar</button><button type="button" class="cb cb-pri">Ir a Meta</button>',
               '<button type="button" class="cb cb-pri">Entendido</button>')


def hoja_pausada(motivo):
    h = HOJA_PAGO
    h = rep(h, "0351 15-555-0200 no tiene medio de pago", TITULO_DLG, 2)
    h = rep(h, "<b>Falta medio de pago en Meta</b>", f"<b>{motivo}</b>")
    h = rep(h, "<span>Responde hasta 1.000 mensajes por mes. Sin medio de pago no manda plantillas ni difusiones</span>", f"<span>{SEGUNDA}</span>")
    h = re.sub(r'<ol class="ap-pasos">.*?</ol>', lambda _: pasos("ap-pasos", PASO_1, PASO_2_TEL), h, count=1, flags=re.S)
    return rep(h, '<button type="button" class="cb cb-sec">Comprobar</button><button type="button" class="cb cb-pri">Ir a Meta</button>',
               '<button type="button" class="cb cb-pri">Entendido</button>')


# ---------------------------------------------------------------- WA-Difusiones-Meta (compu)

# La fila de la pausada es la primera de la tabla (ordena por fecha, la más reciente primero): el ⋮ abre 30,5 px más arriba que
# el de la segunda fila de `WA-Difusiones`.
MENU_ARRIBA = 'style="top: 219.6px/*297px*/; right: 24.5px/*34px*/;"'

CSS_COMPU = f"""/* Propuesta · Meta (KAN-88): «Difusión» y «Plantilla» con el ancho para leerse enteras; las demás, del ancho de su dato. */
.w-th.f, .w-tr.f {{ grid-template-columns: minmax(132px, 1.3fr) minmax(104px, 1fr) 96px 76px 112px 84px 64px 124px 40px !important; }}
/* El ⓘ de un estado, como el de «Falta medio de pago» (WA-Admin-Pago), del color de su estado: ámbar, como en WA-Chats-24h. */
{CSS_PAGO}
.o-i.amb {{ color: oklch(0.45 0.1 70); }}
/* El aviso de lo que salió bien (210), como en WA-Contactos-Importar. */
{CSS_AVISO_OK}
/* Lo apagado del ⋮ da su motivo en un tooltip sobre la opción (211). */
.o-menu:has(.acc-tip) {{ overflow: visible; }}
.o-menu .it.apag {{ position: relative; }}
"""


def fila_compu(t):
    i = t.index('<div class="w-tr f">')
    fila = div_entero(t, i)
    assert "Horario de fiestas" in fila, fila[:200]
    return fila


def fila_pausada_compu(estado):
    return ('<div class="w-tr f"><span class="dos"><a href="WA-Difusion-Resultados.dc.html" style="font-weight: 500; color: var(--t1);">'
            f'{NOMBRE}</a></span><span>Promo semanal</span><span>Minorista</span><span class="r">124</span><span>{estado}</span>'
            '<span class="r">40</span><span class="r">12</span><span>28/11/2026, 14:30</span>'
            '<span style="display: flex; justify-content: flex-end;"><button type="button" class="ib" aria-label="Acciones de '
            f'{NOMBRE}">{KEBAB}</button></span></div>')


def menu_pausada(reanudar_apagado):
    m = MENU
    m = rep(m, 'aria-label="Acciones de Horario de fiestas" style="top: 250.1px/*338px*/; right: 24.5px/*34px*/;"',
            f'aria-label="Acciones de {NOMBRE}" {MENU_ARRIBA}')
    if reanudar_apagado:
        op = (f'<span class="it apag" role="menuitem" aria-disabled="true">{ICONO_REANUDAR} Reanudar'
              f'<span class="acc-tip" role="tooltip">{TIP_REANUDAR}</span></span>')
    else:
        op = f'<span class="it" role="menuitem">{ICONO_REANUDAR} Reanudar</span>'
    return rep(m, '<span class="it" role="menuitem">', op + '<span class="it" role="menuitem">')


def dialogo_cancelar():
    d = DLG_CANCELAR
    d = rep(d, "¿Cancelar «Horario de fiestas»?", f"¿Cancelar «{NOMBRE}»?", 2)
    return rep(d, "No se va a mandar a los 48 contactos. Podés duplicarla para programarla de nuevo.", CANCELAR_TX)


def aviso(texto):
    return rep(AVISO, "<span>Guardamos el asistente.</span>", f"<span>{texto}</span>")


BASE2 = leer("WA-Difusiones-Base2")
KEBAB = uno(r'<button type="button" class="ib" aria-label="Acciones de Horario de fiestas">(.*?)</button>', BASE2)


def difusiones_compu():
    # El título es el de WA-Difusiones, el tablero de siempre de esta pantalla («un dato por columna» ya está aprobado).
    t = rep(BASE2, "<title>WhatsApp · Difusiones · un dato por columna</title>", f"<title>WhatsApp › Difusiones{PARA_APROBAR}</title>")
    # La Base2 tenía un solo estado sin bloque: su pantalla pasa a «Tablero», con el renderVals de `estados_util`.
    t = rep(t, '    const k = ["Tablero"].indexOf(this.props.estado ?? "Tablero");\n    return { si: true, no: false, e0: k === 0 };\n',
            '    const e = this.props.estado ?? "Tablero";\n\n    return {\n      si: true,\n      no: false,\n      e0: e === "Tablero",\n    };\n')
    i = t.index('<div class="w-bnd">')
    k = t.index("\n</x-dc>")
    assert t[k - 12:k] == "</div></div>", t[k - 40:k]  # cierran w-co y w-app; lo que se superpone va dentro de w-co (no tiene posición)
    t = t[:i] + '<sc-if value="{{e0}}" hint-placeholder-val="{{si}}">' + t[i:k - 12] + "</sc-if></div></div>" + t[k:]

    fila = fila_compu(t)
    pausada = fila_pausada_compu(f'<span class="w-est pend">Pausada</span>{O_I}')
    enviando = fila_pausada_compu('<span class="w-est prog">Enviando</span>')
    sub = '<p class="res">3 difusiones · 1 programada</p>'
    t = clonar(t, "e0", "p0", "Pausada", [(sub, '<p class="res">3 difusiones · 1 pausada</p>'), (fila, pausada)])
    nuevos = ["Pausada"]
    for n, (estado, motivo) in enumerate(MOTIVOS.items(), 1):
        t = clonar(t, "p0", f"p{n}", estado, [("</sc-if>", dialogo_pausada(motivo) + "</sc-if>")])
        nuevos.append(estado)
    extras = [("Menú de la pausada", menu_pausada(True)), ("Menú · número resuelto", menu_pausada(False)),
              ("Cancelar la pausada", dialogo_cancelar())]
    for n, (estado, encima) in enumerate(extras, len(nuevos)):
        t = clonar(t, "p0", f"p{n}", estado, [("</sc-if>", encima + "</sc-if>")])
        nuevos.append(estado)
    t = clonar(t, "e0", f"p{len(nuevos)}", "Reanudada",
               [(sub, '<p class="res">3 difusiones</p>'), (fila, enviando), ("</sc-if>", aviso(AVISO_REANUDADA) + "</sc-if>")])
    nuevos.append("Reanudada")
    t = ordenar_opciones(t, nuevos + ["Tablero"])
    t = por_defecto(t, "e0", "Tablero", "p0", "Pausada")
    escribir("WA-Difusiones-Meta", marcar(t, MARCA, CSS_COMPU))
    return nuevos


# ---------------------------------------------------------------- M-WA-Difusiones-Meta (teléfono)

CSS_TEL = f"""/* Propuesta · Meta (KAN-88): el ⓘ de un estado ámbar, como el de la ventana de 24 h (.ap-24 .ap-i). */
.ap-i.amb {{ color: oklch(0.45 0.1 70); }}
/* La franja de lo que salió bien (210), como en M-WA-Contactos-Importar. */
{CSS_FRANJA_OK}
/* Lo apagado de una hoja de acciones da su motivo en un tooltip que se abre al tocarlo (211), como en M-WA-Asistentes. */
{CSS_TIP_TEL}
.ap-op.apag {{ position: relative; }}
.ap-op .acc-tip {{ left: 0; }}
"""


def difusiones_tel():
    t = titulo(leer("M-WA-Difusiones"), "Difusiones · teléfono")
    i, j = rango_bloque(t, "e0")
    lista = t[i:j]
    horario = lista[lista.index('<a class="ap-fila" href="#"><div class="tx"><span class="l1">Horario de fiestas'):]
    horario = horario[:horario.index("</a>") + 4]
    primera = lista[lista.index('<a class="ap-fila" href="M-WA-Difusion-Resultados.dc.html">'):]
    primera = primera[:primera.index("</a>") + 4]
    assert "20 % en empanadas" in primera

    def fila(estado):  # un div, como las filas con ⓘ de M-WA-Admin-Pago: el ⓘ no va dentro de un enlace
        return ('<div class="ap-fila"><div class="tx">'
                f'<span class="l1">{NOMBRE}<span>28/11/2026, 14:30</span></span>'
                '<span class="l2">Promo semanal · Minorista · 124 contactos</span>'
                f'<span class="l3">{estado} · 40 entregados · 12 leídos</span></div></div>')

    # La pausada va primera (la más reciente) y deja afuera a la programada: «3 difusiones · 1 pausada».
    t = clonar(t, "e0", "p0", "Pausada", [(horario, ""), (primera, fila(f'<span class="w-est pend">Pausada</span>{AP_I}') + primera)])
    nuevos = ["Pausada"]
    for n, (estado, motivo) in enumerate(MOTIVOS.items(), 1):
        t = clonar(t, "p0", f"p{n}", estado, [("</sc-if>", hoja_pausada(motivo) + "</sc-if>")])
        nuevos.append(estado)

    i, j = rango_bloque(t, "e1")
    hoja_acc = t[i:j][t[i:j].index('<div class="ap-velo"></div>'):t[i:j].rindex("</sc-if>")]
    i, j = rango_bloque(t, "e2")
    hoja_canc = t[i:j][t[i:j].index('<div class="ap-velo"></div>'):t[i:j].rindex("</sc-if>")]

    def acciones(apagado):
        h = rep(hoja_acc, "Horario de fiestas", NOMBRE, 2)
        op = ('<div class="ap-op apag" role="menuitem" aria-disabled="true">Reanudar'
              f'<span class="acc-tip" role="tooltip">{TIP_REANUDAR}</span></div>') if apagado else '<div class="ap-op" role="menuitem">Reanudar</div>'
        return rep(h, '<div class="hb"><div class="ap-op" role="menuitem">Duplicar</div>',
                   f'<div class="hb">{op}<div class="ap-op" role="menuitem">Duplicar</div>')

    cancelar = rep(rep(hoja_canc, "¿Cancelar «Horario de fiestas»?", f"¿Cancelar «{NOMBRE}»?", 2),
                   "No se va a mandar a los 48 contactos. Podés duplicarla para programarla de nuevo.", CANCELAR_TX)
    extras = [("Acciones de la pausada", acciones(True)), ("Acciones · número resuelto", acciones(False)),
              ("Cancelar la pausada", cancelar)]
    for n, (estado, encima) in enumerate(extras, len(nuevos)):
        t = clonar(t, "p0", f"p{n}", estado, [("</sc-if>", encima + "</sc-if>")])
        nuevos.append(estado)
    franja = rep(FRANJA, '<span class="tx">Importamos 48 contactos.</span>', f'<span class="tx">{AVISO_REANUDADA}</span>')
    t = clonar(t, "p0", f"p{len(nuevos)}", "Reanudada",
               [(f'<span class="w-est pend">Pausada</span>{AP_I}', '<span class="w-est prog">Enviando</span>'),
                ("</sc-if>", franja + "</sc-if>")])
    nuevos.append("Reanudada")
    de_siempre = [o for o in opciones(t) if o not in nuevos]
    t = ordenar_opciones(t, nuevos + de_siempre)
    t = por_defecto(t, "e0", "Lista", "p0", "Pausada")
    escribir("M-WA-Difusiones-Meta", marcar(t, MARCA, CSS_TEL))
    return nuevos


# ---------------------------------------------------------------- Importar contactos (KAN-52)

NUEVOS_IMPORTAR = ["Con «Sí» en el archivo", "Con «Sí» · confirmado"]


def casilla(pieza, marcada):
    p = pieza.replace("La persona aceptó recibir mensajes por WhatsApp", CASILLA_TX)
    return p.replace('<input type="checkbox">', '<input type="checkbox" checked>') if marcada else p


def importar(nombre, viejo_titulo, ancla_re, pieza, css, clonador):
    t = titulo(leer(nombre), viejo_titulo)
    bl = [t[i:j] for i, j in bloques(t, "e0")]
    ancla = uno(ancla_re, "".join(bl), re.S)  # el campo «Etiqueta para todos» del diálogo de «Archivo elegido»
    for n, estado in enumerate(NUEVOS_IMPORTAR):
        t = clonador(t, "e0", f"c{n}", estado, [(ancla, ancla + casilla(pieza, n == 1))])
    de_siempre = [o for o in opciones(t) if o not in NUEVOS_IMPORTAR]
    t = ordenar_opciones(t, NUEVOS_IMPORTAR + de_siempre)
    t = por_defecto(t, "e0", "Archivo elegido", "c0", NUEVOS_IMPORTAR[0])
    escribir(f"{nombre}-Meta", marcar(t, MARCA, css))


def main():
    print("WA-Difusiones-Meta:", difusiones_compu())
    print("M-WA-Difusiones-Meta:", difusiones_tel())
    importar("WA-Contactos-Importar", "WhatsApp › Contactos · importar",
             r'<div class="w-cmp" style="grid-column: 1 / -1;"><span class="rt">Etiqueta para todos</span><div class="ct">Mayorista <svg.*?</svg></div></div>',
             CASILLA, "/* Propuesta · Meta (KAN-52): la casilla de un sí o no suelto (262), como en WA-Telefonos. */\n" + CSS_CASILLA + "\n",
             clonar_bloques)
    importar("M-WA-Contactos-Importar", "Importar contactos · teléfono",
             r'<div class="ap-cmp"><span class="rt"><span>Etiqueta para todos</span></span><div class="ct">Mayorista<svg.*?</svg></div></div>',
             CASILLA_TEL.replace('class="ap-it t10n-cons-t"', 'class="ap-it t10n-cons-t" style="padding-left: 0; padding-right: 0;"'),
             "/* Propuesta · Meta (KAN-52): la casilla de un sí o no suelto (262), como en M-WA-Telefonos. */\n" + CSS_CASILLA_TEL + "\n",
             clonar)
    print("Importar:", NUEVOS_IMPORTAR)


if __name__ == "__main__":
    main()
