"""Decisión 291 (2026-11-29; TC2-B y TC4-A, con la pieza de etiqueta y valor de TC5-A): las tarjetas del chat del asistente de
la web y del chat de la E23, para aprobar. Escribe seis copias «-T1920» de los tableros de siempre, que no se tocan, con
« · para aprobar» al final del `<title>` y los estados redibujados primero en su Tweak:

- `Asistente-Org-Acciones-T1920` y `M-Asistente-Org-Acciones-T1920` (Tweak `estado`): cada propuesta y cada resultado es una
  tarjeta: la banda lleva el tipo y el nombre, y a la derecha sus botones (en el teléfono, debajo); abajo, los datos en la pieza
  de borde a borde, y un pie del tono de la banda que dice el estado (Reemplazada, Ya no disponible con su motivo, lo hecho o
  Sin confirmar) o queda liso. Se van el resumen suelto, la tarjeta plegada y la etiqueta con borde. Los 19 estados cambian.
- `Asistente-Org-T1920` y `M-Asistente-Org-T1920` (Tweak `asistente`; `pendientes` no se toca): las fuentes de una respuesta
  van en la misma tarjeta (TC4-A): «Fuente verificada» y el área consultada en la banda, con «Abrir fuente» (el enlace de la
  respuesta a la pantalla del área, `AssistantLink`); varias filas con los mismos datos, en una tabla de borde a borde, y
  «Consultado …» en el pie. «✓ Consultó Empresas y Usuarios» queda solo mientras la respuesta no termina, y se van las viñetas
  y el enlace suelto. Estado nuevo «Respuesta: resultado parcial»: «Resultado parcial» en la banda y el pie con las filas.
- `WA-Asistente-Probar-T1920` y `M-WA-Asistente-T1920` (Tweak `estado`): cada paso de «Lo que haría» es una tarjeta: el paso
  en la banda, el mensaje, «Caso», «Usó» y «Por qué» en la pieza y el pie liso (o lo que falta sin «Ver respuestas»); lo
  prellenado de un formulario, en la pieza, dentro del mensaje.

La pieza `.ev` es la del pedido común, con sus valores y sus dos ajustes (sin margen; en el teléfono, letra de 13). Siempre parte de los tableros de siempre: se puede volver a correr."""
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from estados_util import rango_bloque, rep  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")
LIENZO = pathlib.Path(__file__).resolve().parent.parent
SUF = "-T1920"
MARCA = 'data-t1920="tarjetas"'

# ------------------------------------------------------------------------------------------------------------- piezas
CSS_EV = """.ev{display:grid;grid-template-columns:minmax(min-content,1fr) 2fr;border:1px solid var(--borde2);border-radius:3px;overflow:hidden;background:#fff}
.ev>dt,.ev>dd{margin:0;padding:7px 10px;border-top:1px solid var(--borde);font-size:10.7px;line-height:1.4;min-width:0}
.ev>dt{background:oklch(0.97 0.014 95);color:var(--t2);border-right:1px solid var(--borde)}
.ev>dd{color:var(--t1);overflow-wrap:anywhere}
.ev>dt:first-of-type,.ev>dt:first-of-type+dd{border-top:0}
.ev.bab{border:0;border-radius:0}
.ev.tel{grid-template-columns:minmax(min-content,2fr) 3fr}
.ev.tel>dt,.ev.tel>dd{padding:6px 8px}
"""
# Los dos ajustes del pedido común a la pieza: el `<dl>` sin el margen del navegador y, en el teléfono, que no lleva la escala
# de la compu, la letra del texto de los tableros `M-`.
CSS_EV_TEL = ".ev.tel>dt,.ev.tel>dd{font-size:13px;padding:6px 8px}\n"
CSS_EV_MARGEN = ".ev{margin:0}\n"

BANDA = "oklch(0.975 0.006 95)"
ARENA = "oklch(0.945 0.027 95)"

# La tarjeta del chat en la compu (escala de ArquitecturaBase: letra de 10,7, filas y banda de 30, botón chico de 24).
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
# La misma tarjeta en el teléfono: letra de 14, botones de 44 debajo del título.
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


def leer(nombre):
    """El tablero de siempre como estaba antes de la v191, que ya tiene lo aprobado."""
    from estados_util import leer_de_commit
    return leer_de_commit(nombre, "ec8b305c")


def escribir(base, t):
    assert t.count("<sc-if") == t.count("</sc-if>"), base
    (LIENZO / f"{base}{SUF}.dc.html").write_text(t, encoding="utf-8")
    print("ok", base + SUF, len(t))


def estilo(t, tel):
    css = CSS_EV + CSS_EV_MARGEN + (CSS_EV_TEL if tel else "") + (CSS_TC_TEL if tel else CSS_TC)
    return rep(t, "</helmet>", f"<style {MARCA}>\n{css}</style>\n</helmet>")


def para_aprobar(t):
    titulo = re.search(r"<title>(.*?)</title>", t).group(1)
    return rep(t, f"<title>{titulo}</title>", f"<title>{titulo} · para aprobar</title>")


def tweak(t, prop, orden, defecto):
    """Deja las opciones del Tweak `prop` en `orden` (las mismas más las nuevas) y `defecto` por defecto."""
    m = re.search(r'"' + re.escape(prop) + r'":\{"editor":"enum","options":\[([^\]]*)\],"default":"([^"]*)"', t)
    assert m, prop
    viejas = json.loads("[" + m.group(1) + "]")
    assert set(viejas) <= set(orden) and len(orden) == len(set(orden)), (set(viejas) - set(orden))
    nuevas = ",".join(json.dumps(o, ensure_ascii=False) for o in orden)
    return t[:m.start(1)] + nuevas + '],"default":' + json.dumps(defecto, ensure_ascii=False) + t[m.end(2) + 1:]


def fin_div(t, i):
    """El final del `<div>` que empieza en `i`, contando los de adentro."""
    prof = 0
    for k in re.finditer(r"<div\b|</div>", t[i:]):
        prof += 1 if k.group(0) == "<div" else -1
        if prof == 0:
            return i + k.end()
    raise AssertionError("div sin cerrar")


def ev(pares, tel, bab=True):
    clases = "ev" + (" bab" if bab else "") + (" tel" if tel else "")
    return f'<dl class="{clases}">' + "".join(f"<dt>{k}</dt><dd>{v}</dd>" for k, v in pares) + "</dl>"


def boton(texto, href, tipo=""):
    return f'<a class="tc-btn{" " + tipo if tipo else ""}" href="{href}">{texto}</a>'


def tarjeta(tipo, nombre="", botones="", cuerpo="", pie="", etiqueta=None):
    nom = f'<span class="nom">{nombre}</span>' if nombre else ""
    bot = f'<span class="tc-bot">{botones}</span>' if botones else ""
    rot = etiqueta or (f"{tipo}: {nombre}" if nombre else tipo)
    return (f'<div class="tc" role="group" aria-label="{rot}"><div class="tc-b"><span class="tc-t"><b>{tipo}</b>{nom}</span>{bot}</div>'
            f'{cuerpo}<div class="tc-pie">{pie}</div></div>')


def estado(texto, clase="", motivo=""):
    c = f"tc-est {clase}".strip()
    m = f'<span class="tc-sep">·</span><span>{motivo}</span>' if motivo else ""
    return f'<span class="{c}">{texto}</span>{m}'


def tabla(columnas, filas, tel):
    cab = "".join(f"<th>{c}</th>" for c in columnas)
    cuerpo = "".join("<tr>" + "".join(f"<td>{v}</td>" for v in f) + "</tr>" for f in filas)
    t = f'<table class="tc-tab"><thead><tr>{cab}</tr></thead><tbody>{cuerpo}</tbody></table>'
    return f'<div class="tc-tabw">{t}</div>'


def bloques(cu, var):
    """Todos los bloques `<sc-if value="{{var}}">` del cuerpo, en orden: [(inicio, fin)]."""
    salida, pos = [], 0
    while re.search(r'<sc-if value="\{\{' + re.escape(var) + r'\}\}"', cu[pos:]):
        i, j = rango_bloque(cu[pos:], var)
        salida.append((pos + i, pos + j))
        pos += j
    return salida


# ------------------------------------------------------------------------------------------------------- 1. acciones
INV = [("Roles de la organización", "Ventas"), ("Empresa", "Delta S.A."), ("Roles en la empresa", "Solo lectura")]
ROLES_TOMAS = [("Se suma en la organización", "Ventas"), ("Se quita en la organización", "Recursos humanos")]
ROL_NUEVO = [("Descripción", "Coordina a las personas de cada equipo."), ("Vale en", "Toda la organización"),
             ("Permisos", "Administrar usuarios, Ver empresas")]
ROL_VENTAS = [("Se suma", "Ver usuarios"), ("Se quita", "Ver empresas")]
# Por estado, una entrada por tarjeta, en orden. Una propuesta nombra el dato que pasa a la banda; un resultado trae sus datos
# (los de su propuesta, salvo lo que ya no se puede leer: la persona que ya no está o se dio de baja, el rol dado de baja o una
# propuesta de otra versión).
ACC = {
    0: [dict(nombre="Correo")], 1: [dict(nombre="Correo")], 2: [dict(nombre="Persona")], 3: [dict(nombre="Persona")],
    4: [dict(nombre="Nombre")], 5: [dict(nombre="Rol")], 6: [dict(nombre="Rol")],
    7: [dict(datos=[("Roles de la organización", "Ventas")]), dict(nombre="Correo")],
    8: [dict(datos=ROLES_TOMAS)], 9: [dict(datos=[])], 10: [dict(datos=[("Se suma en la organización", "Recursos humanos")])],
    11: [dict(datos=[])], 12: [dict(datos=INV)], 13: [dict(datos=ROLES_TOMAS)], 14: [dict(datos=[])],
    15: [dict(datos=ROL_NUEVO)], 16: [dict(datos=ROL_VENTAS)], 17: [dict(datos=[])], 18: [dict(datos=INV)],
}
CLASE_ESTADO = {"Reemplazada": "", "Ya no disponible": "", "Sin confirmar": "amb"}


def pares_datos(card):
    m = re.search(r'<div class="acc-datos">(.*?)</div>', card, re.S)
    pares = []
    for trozo in m.group(1).split('<span class="k">')[1:]:
        k, resto = trozo.split("</span>", 1)
        assert resto.startswith('<span class="v">') and resto.endswith("</span>"), resto[:60]
        pares.append((k, resto[len('<span class="v">'):-len("</span>")]))
    return pares


def tarjeta_accion(viejo, spec, tel):
    tipo = re.search(r"<b>([^<]+)</b>", viejo).group(1)
    if viejo.startswith('<div class="acc-card"'):
        a = re.search(r'<a class="cb (cb-pri|acc-pel)" href="([^"]+)">([^<]+)</a>', viejo)
        clase = "pri" if a.group(1) == "cb-pri" else "pel"
        pares = pares_datos(viejo)
        nombre = dict(pares)[spec["nombre"]]
        pares = [(k, v) for k, v in pares if k != spec["nombre"]]
        cuerpo = ev(pares, tel) if pares else ""
        return tarjeta(tipo, nombre, boton(a.group(3), a.group(2), clase), cuerpo, "")
    nombre = re.search(r"</b><span>([^<]+)</span>", viejo)
    etq = re.search(r'<span class="etq">([^<]+)</span>', viejo).group(1)
    mot = re.search(r'<span class="acc-mot">([^<]+)</span>', viejo)
    lnk = re.search(r'<a class="lnk" href="([^"]+)">([^<]+)</a>', viejo)
    cuerpo = ev(spec["datos"], tel) if spec["datos"] else ""
    pie = estado(etq, CLASE_ESTADO.get(etq, "ok"), mot.group(1) if mot else "")
    return tarjeta(tipo, nombre.group(1) if nombre else "", boton(lnk.group(2), lnk.group(1)) if lnk else "", cuerpo, pie)


def acciones(base, tel):
    t = leer(base)
    cab, cu = t.split("</helmet>", 1)
    for k in range(19):
        hechos = 0
        for i, j in reversed(bloques(cu, f"e{k}")):
            b = cu[i:j]
            if "acc-card" not in b and "acc-pleg" not in b:
                continue
            specs, salida, pos = ACC[k], [], 0
            for m in re.finditer(r'<div class="acc-(?:card|pleg)"', b):
                f = fin_div(b, m.start())
                salida += [b[pos:m.start()], tarjeta_accion(b[m.start():f], specs[len(salida) // 2], tel)]
                pos = f
            assert len(salida) // 2 == len(specs), (base, k)
            cu = cu[:i] + "".join(salida) + b[pos:] + cu[j:]
            hechos += 1
        assert hechos == 1, (base, k, hechos)
    assert "acc-card" not in cu and "acc-pleg" not in cu, base
    escribir(base, para_aprobar(estilo(cab + "</helmet>" + cu, tel)))


# --------------------------------------------------------------------------------------------- 2. fuentes de una respuesta
CONSULTA_1 = "Consultado 02/10/2026, 10:42"
CONSULTA_2 = "Consultado 02/10/2026, 10:46"
# La respuesta («En Delta Norte») va antes del correo, así en el teléfono se ve sin desplazar la tabla.
PLANILLA = [("Tomás Acosta", "Sí", "tomas.acosta@delta.ejemplo.com"), ("Diego Ríos", "Sí", "diego.rios@delta.ejemplo.com"),
            ("Sofía Herrera", "Sí", "sofia.herrera@delta.ejemplo.com"), ("Pablo Méndez", "Sí", "pablo.mendez@delta.ejemplo.com"),
            ("Julieta Paz", "No", "julieta.paz@delta.ejemplo.com"), ("Ramiro Ledesma", "No", "ramiro.ledesma@delta.ejemplo.com")]
INGRESOS = [("Tomás Acosta", "02/10/2026, 09:58"), ("Lucía Fernández", "02/10/2026, 09:41"), ("Diego Ríos", "01/10/2026, 18:12"),
            ("Martín Paz", "01/10/2026, 16:05"), ("Sofía Herrera", "01/10/2026, 11:30")]
PARCIAL = "Respuesta: resultado parcial"


def fuentes(base, tel):
    t = leer(base)
    usuarios = "M-Usuarios.dc.html" if tel and (LIENZO / "M-Usuarios.dc.html").exists() else "Usuarios.dc.html"
    abrir = boton("Abrir fuente", usuarios)

    # La consulta fija: el texto y la fuente, con las dos invitaciones en una tabla.
    viejo = re.search(r'<div class="as-md"><p>Hay <b>2 invitaciones vencidas</b>:</p><ul>.*?</ul><a class="as-ir"[^>]*>Ver en Usuarios'
                      r'.*?</a></div>', t, re.S).group(0)
    nuevo = ('<div class="as-md"><p>Hay <b>2 invitaciones vencidas</b>.</p></div>'
             + tarjeta("Fuente verificada", "Usuarios", abrir,
                       tabla(["Correo", "Venció"], [("carla.bianchi@delta.ejemplo.com", "25/09/2026"),
                                                    ("martin.gomez@delta.ejemplo.com", "30/09/2026")], tel), CONSULTA_1))
    t = rep(t, viejo, nuevo)

    # «✓ Consultó Empresas y Usuarios» solo mientras la respuesta no termina: terminada, lo dice la fuente.
    t = rep(t, '<sc-if value="{{asConsultado}}" hint-placeholder-val="{{si}}"><span class="as-tool ok">',
            '<sc-if value="{{tcTraza}}" hint-placeholder-val="{{no}}"><span class="as-tool ok">')

    # La respuesta sobre la planilla: cada persona revisada contra Usuarios, en una tabla.
    viejo = re.search(r'<div class="as-md"><p>En la planilla hay 6 personas\. <b>4 ya son usuarios de Delta Norte</b>; faltan estas 2:</p>'
                      r'<ul>.*?</ul><a class="as-ir"[^>]*>Invitarlas desde Usuarios.*?</a></div>', t, re.S).group(0)
    nuevo = ('<div class="as-md"><p>En la planilla hay 6 personas: <b>4 ya son usuarios de Delta Norte</b> y faltan 2.</p></div>'
             + tarjeta("Fuente verificada", "Empresas y Usuarios", abrir,
                       tabla(["Nombre", "En Delta Norte", "Correo"], PLANILLA, tel), CONSULTA_2))
    t = rep(t, viejo, nuevo)

    # «Respuesta: resultado parcial»: otra pregunta, cuya lectura llegó a su tope.
    i = t.index('<div class="as-yo"><span class="as-adj chico">')
    j = t.index('<div class="as-el">', i)
    f = fin_div(t, j)
    av = re.search(r'<span class="as-av">.*?</span>', t[j:f], re.S).group(0)
    acts = t[j:f][t[j:f].rindex('<div class="as-acts">'):]
    acts = acts[:fin_div(acts, 0)]
    parcial = ('<div class="as-yo"><span class="as-burb">¿Quiénes entraron esta semana?</span></div>'
               f'<div class="as-el">{av}<div class="as-cont"><div class="as-md"><p>Esta semana entraron <b>20 personas o más</b>; '
               'estas son las últimas.</p></div>'
               + tarjeta("Resultado parcial", "Usuarios", abrir, tabla(["Nombre", "Último ingreso"], INGRESOS, tel),
                         f"Primeras 5 de 20 filas<span class=\"tc-sep\">·</span><span class=\"tc-nw\">{CONSULTA_2}</span>")
               + f"{acts}</div></div>")
    t = (t[:i] + '<sc-if value="{{tcNoParcial}}" hint-placeholder-val="{{si}}">' + t[i:f] + "</sc-if>"
         + '<sc-if value="{{tcParcial}}" hint-placeholder-val="{{no}}">' + parcial + "</sc-if>" + t[f:])

    # La lógica: el parcial se dibuja como «Respuesta», con su intercambio; la traza, hasta que la respuesta termina.
    for vieja in ["const e = this.state.asE ?? (this.props.asistente ?? 'Bienvenida');"]:
        assert t.count(vieja) == 2, base
        t = t.replace(vieja, "const e = ((x) => x === '" + PARCIAL + "' ? 'Respuesta' : x)"
                             "(this.state.asE ?? (this.props.asistente ?? 'Respuesta'));")
    t = rep(t, "    const a = { ...this.renderValsBase(), ...this.asistente() };\n    return { ...a, ...this.tanda4(a) };",
            "    const a = { ...this.renderValsBase(), ...this.asistente() };\n    const r = { ...a, ...this.tanda4(a) };\n"
            "    const parcial = (this.state.asE ?? (this.props.asistente ?? 'Respuesta')) === '" + PARCIAL + "';\n"
            "    return { ...r, tcTraza: r.asConsultado && !r.asListo, tcParcial: parcial, tcNoParcial: !parcial };")

    # El Tweak: «Respuesta» y el parcial primero, después los que muestran la conversación y al final los que no cambian.
    m = re.search(r'"asistente":\{"editor":"enum","options":\[([^\]]*)\]', t)
    viejas = json.loads("[" + m.group(1) + "]")
    conv = json.loads("[" + re.search(r"const conv = \[([^\]]*)\]", t).group(1) + "]")
    cambian = set(conv) | {"Se cortó", "Subir sin cupo", "Una subida a la vez"}
    orden = (["Respuesta", PARCIAL] + [o for o in viejas if o in cambian and o != "Respuesta"]
             + [o for o in viejas if o not in cambian])
    t = tweak(t, "asistente", orden, "Respuesta")
    escribir(base, para_aprobar(estilo(t, tel)))
    return [o for o in orden if o in cambian or o == PARCIAL]


# -------------------------------------------------------------------------------------------------------- 3. la E23
PR_AC = re.compile(r'<div class="pr-ac"><span class="n">(\d+)</span><div class="tx"><b>([^<]+)</b>(<div class="pr-burb">.*?</div>)'
                   r'<span class="pr-g">((?:<span class="k">[^<]*</span><span>[^<]*</span>)+)</span>'
                   r'(?:<span class="pr-sin">([^<]*)</span>)?</div></div>', re.S)
T23_AC = re.compile(r'<div class="t23-ac"><b>([^<]+)</b>(<div class="pr-burb">.*?</div>)'
                    r'<span class="pr-g">((?:<span class="k">[^<]*</span><span>[^<]*</span>)+)</span></div>', re.S)
PRE = re.compile(r'<span class="as-pre"><span class="t">Prellenado con</span><span class="g">'
                 r'((?:<span class="k">[^<]*</span><span class="v">[^<]*</span>)+)</span></span>')


def paso(titulo, burb, pares, tel, pie=""):
    burb = PRE.sub(lambda m: '<span class="as-pre"><span class="t">Prellenado con</span>'
                   + ev(re.findall(r'<span class="k">([^<]*)</span><span class="v">([^<]*)</span>', m.group(1)), tel, bab=False)
                   + "</span>", burb)
    pares = re.findall(r'<span class="k">([^<]*)</span><span>([^<]*)</span>', pares)
    return tarjeta(titulo, cuerpo=f'<div class="tc-msj">{burb}</div>' + ev(pares, tel), pie=pie)


def probar(base, tel):
    t = leer(base)
    cab, cu = t.split("</helmet>", 1)
    if tel:
        cu, n = T23_AC.subn(lambda m: paso(m.group(1), m.group(2), m.group(3), tel), cu)
        assert n == 2, n
        m = re.search(r'"estado":\{"editor":"enum","options":\[([^\]]*)\]', t)
        viejas = json.loads("[" + m.group(1) + "]")
        nuevos = ["Probar: lo que haría"]
        orden = nuevos + [o for o in viejas if o not in nuevos]
        k = json.loads("[" + re.search(r"const k = \[([^\]]*)\]", t).group(1) + "]")
        var_nueva, var_vieja = f"s{k.index(nuevos[0])}", f"s{k.index(viejas[0])}"
        cu = cu.replace('<sc-if value="{{' + var_vieja + '}}" hint-placeholder-val="{{si}}">',
                        '<sc-if value="{{' + var_vieja + '}}" hint-placeholder-val="{{no}}">')
        cu = cu.replace('<sc-if value="{{' + var_nueva + '}}" hint-placeholder-val="{{no}}">',
                        '<sc-if value="{{' + var_nueva + '}}" hint-placeholder-val="{{si}}">')
        cu = rep(cu, f'const e = this.props.estado ?? "{viejas[0]}";', f'const e = this.props.estado ?? "{nuevos[0]}";')
        t = tweak(estilo(cab + "</helmet>" + cu, tel), "estado", orden, nuevos[0])
    else:
        cu, n = PR_AC.subn(lambda m: paso(f"{m.group(1)}. {m.group(2)}", m.group(3), m.group(4), tel, m.group(5) or ""), cu)
        assert n == 10, n
        m = re.search(r'"estado":\{"editor":"enum","options":\[([^\]]*)\]', t)
        viejas = json.loads("[" + m.group(1) + "]")
        k = json.loads("[" + re.search(r"const k = \[([^\]]*)\]", t).group(1) + "]")
        cambian = []
        for nombre in k:
            if any("Lo que haría" in cu[i:j] for i, j in bloques(cu, f"s{k.index(nombre)}")):
                cambian.append(nombre)
        orden = [o for o in viejas if o in cambian] + [o for o in viejas if o not in cambian]
        t = tweak(estilo(cab + "</helmet>" + cu, tel), "estado", orden, orden[0])
        nuevos = [o for o in orden if o in cambian]
    escribir(base, para_aprobar(t))
    return nuevos


if __name__ == "__main__":
    acciones("Asistente-Org-Acciones", False)
    acciones("M-Asistente-Org-Acciones", True)
    print("cambian (compu):", fuentes("Asistente-Org", False))
    print("cambian (teléfono):", fuentes("M-Asistente-Org", True))
    print("cambian (compu):", probar("WA-Asistente-Probar", False))
    print("cambian (teléfono):", probar("M-WA-Asistente", True))
