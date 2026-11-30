"""Para aprobar · la pieza de etiqueta y valor (decisión 291, TC5-A; v191, 2026-11-29). Escribe copias `-T1920` de los tableros de
siempre: los lee del disco, los cambia y escribe la copia, con « · para aprobar» al final del `<title>` y, en el Tweak, los estados
donde se ve la pieza primero (el primero, por defecto). Los tableros de siempre no se tocan; registrar, publicar y commitear queda
para quien conduce. Se puede volver a correr.

La pieza es la del pedido común (`CSS_EV`), con el marcado `<dl class="ev">` y pares `<dt>`/`<dd>`: sola lleva borde y esquinas; como
cuerpo de una tarjeta, de una zona con banda o de una celda va de borde a borde (`.ev.bab`); en el teléfono, `.ev.tel`. Lo único que
se suma alrededor es dónde va cada una (la línea que la separa de lo que tiene arriba o abajo, el margen de borde a borde), nunca
otra forma de la pieza. En los teléfonos `M-*`, que no llevan la escala de la compu, la letra es 13 (los 10,7 de la compu antes de
la escala) y el margen de cada celda, el de `.ev.tel`.

- `Criterio-Tablas-T1920`: la sección «Datos de etiqueta y valor» con la pieza en sus casos y sus viñetas; «Lecturas» la usa en los
  datos de un registro y «Prohibido» suma el resumen gris y el recuadro adentro de otro.
- `Config-Plat-Base2-T1920` y `M-Config-Plat-Base2-T1920`: la vista previa del correo («De» y «Asunto»).
- `Invitacion-T1920` y `M-Invitacion-T1920`: Empresa, Roles y Vence.
- `FRM-Catalogo-T1920`, `M-FRM-Catalogo-T1920` y `M-FRM-Catalogo-Campos-T1920`: «El catálogo» (antes «Escritas a mano · Texto»),
  los datos de cada opción y el tipo de cada campo en el teléfono.
- `WA-Difusion-Resultados-Base2-T1920` y `M-WA-Difusion-Resultados-Base2-T1920`: los contadores y las tarjetas de los destinatarios.
- `M-Filas-Base2-T1920`: las tarjetas de las listas del teléfono (`ListCard`).
- `FRM-Respuesta-19-T1920` y `M-FRM-Respuesta-19-T1920`: los ítems de un bloque y la actividad."""
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from estados_util import hoja, rango_bloque, rep  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")
LIENZO = pathlib.Path(__file__).resolve().parent.parent
MARCA = 'data-t1920="pieza"'

# La pieza, tal cual el pedido común (no se inventa otra).
CSS_EV = """.ev{display:grid;grid-template-columns:minmax(min-content,1fr) 2fr;border:1px solid var(--borde2);border-radius:3px;overflow:hidden;background:#fff}
.ev>dt,.ev>dd{margin:0;padding:7px 10px;border-top:1px solid var(--borde);font-size:10.7px;line-height:1.4;min-width:0}
.ev>dt{background:oklch(0.97 0.014 95);color:var(--t2);border-right:1px solid var(--borde)}
.ev>dd{color:var(--t1);overflow-wrap:anywhere}
.ev>dt:first-of-type,.ev>dt:first-of-type+dd{border-top:0}
.ev.bab{border:0;border-radius:0}
.ev.tel{grid-template-columns:minmax(min-content,2fr) 3fr}
.ev.tel>dt,.ev.tel>dd{padding:6px 8px}
"""
# El navegador le pone 1em arriba y abajo a un `<dl>`, y algunos tableros ya tienen una clase `.tel` (el campo del teléfono, con
# `gap: 10px`): la pieza no lleva margen ni espacio entre celdas.
CSS_EV += "dl.ev{margin:0;gap:0}\n"
# Los teléfonos `M-*` no llevan la escala de la compu: 13 es la letra de 10,7 antes de la escala.
CSS_EV_M = ".ev.tel>dt,.ev.tel>dd{font-size:13px}\n"


# ---------------------------------------------------------------------------------------------------------------- ayudas
def leer(nombre):
    """El tablero de siempre como estaba antes de la v191, que ya tiene lo aprobado."""
    from estados_util import leer_de_commit
    return leer_de_commit(nombre, "ec8b305c")


def escribir(nombre, t):
    assert t.count("<sc-if") == t.count("</sc-if>"), nombre
    assert MARCA in t, nombre
    (LIENZO / f"{nombre}-T1920.dc.html").write_text(t, encoding="utf-8")
    print("ok", f"{nombre}-T1920", len(t))


def ev(pares, clases=""):
    """La pieza: `pares` es [(dato, valor)]; `clases`, «bab», «tel» o «bab tel»."""
    c = "ev" + (" " + clases if clases else "")
    return f'<dl class="{c}">' + "".join(f"<dt>{k}</dt><dd>{v}</dd>" for k, v in pares) + "</dl>"


def con_css(t, css, telefono=False):
    """La pieza y lo que dice dónde va, en un bloque propio antes de `</helmet>`, último para que mande."""
    assert f"<style {MARCA}>" not in t
    todo = CSS_EV + (CSS_EV_M if telefono else "") + css
    return rep(t, "</helmet>", f"<style {MARCA}>\n/* 291 · TC5-A: la pieza de etiqueta y valor (t1920_pieza_1004.py). */\n{todo}</style>\n</helmet>")


def para_aprobar(t):
    titulo = re.search(r"<title>(.*?)</title>", t).group(1)
    return rep(t, f"<title>{titulo}</title>", f"<title>{titulo} · para aprobar</title>")


def opciones(t, prop="estado"):
    m = re.search(r'"' + re.escape(prop) + r'":\{"editor":"enum","options":\[([^\]]*)\]', t)
    assert m, prop
    return json.loads("[" + m.group(1) + "]")


def primero(t, primeros, prop="estado"):
    """Los estados de `primeros` van primero en el Tweak, en ese orden, y el primero queda por defecto; los demás siguen detrás,
    en su orden. Cambia el valor por defecto de `data-props` y el de `renderVals`."""
    viejas = opciones(t, prop)
    assert all(p in viejas for p in primeros), [p for p in primeros if p not in viejas]
    orden = primeros + [o for o in viejas if o not in primeros]
    m = re.search(r'("' + re.escape(prop) + r'":\{"editor":"enum","options":\[)[^\]]*(\],"default":)"([^"]*)"', t)
    viejo_def = m.group(3)
    nuevas = ",".join(json.dumps(o, ensure_ascii=False) for o in orden)
    t = t[:m.start()] + m.group(1) + nuevas + m.group(2) + json.dumps(primeros[0], ensure_ascii=False) + t[m.end():]
    if viejo_def != primeros[0]:
        pat = r"(this\.props\." + re.escape(prop) + r" \?\? )(['\"])" + re.escape(viejo_def) + r"\2"
        assert re.search(pat, t), (prop, viejo_def)
        t = re.sub(pat, lambda x: x.group(1) + x.group(2) + primeros[0] + x.group(2), t)
    return t


def hint(t, var_si, vars_no):
    """El bloque que se ve al editar el tablero: `var_si` con «si» y `vars_no` con «no»."""
    for v in vars_no:
        t = t.replace('<sc-if value="{{' + v + '}}" hint-placeholder-val="{{si}}">', '<sc-if value="{{' + v + '}}" hint-placeholder-val="{{no}}">')
    a = '<sc-if value="{{' + var_si + '}}" hint-placeholder-val="{{no}}">'
    return t.replace(a, a.replace("{{no}}", "{{si}}"))


def alto(t, nuevo):
    """El alto del tablero en `data-props`."""
    return re.sub(r'("\$preview":\{"width":\d+,"height":)\d+', lambda m: m.group(1) + str(nuevo), t, count=1)


# ---------------------------------------------------------------------------------------------------------------- Criterio
CSS_CRITERIO = """
/* Los casos de la sección «Datos de etiqueta y valor». */
.t19-ev { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)) 418px; gap: 11.5px; align-items: start; }
.t19-ev .r311-caja { height: 100%; box-sizing: border-box; }
.t19-ev .tel-c { grid-column: 4; grid-row: 1 / span 2; }
.t19-ev .ancho2 { grid-column: span 2; }
.t19-zona { border: 1px solid var(--borde); border-radius: 3px; overflow: hidden; background: #fff; }
.t19-zona > .cab { display: flex; align-items: center; min-height: 29.6px; padding: 0 8.6px; background: oklch(0.945 0.027 95); border-bottom: 1px solid oklch(0.89 0.031 95); font-size: 10.7px; font-weight: 600; color: var(--t1); }
.t19-tb { width: 100%; border: 1px solid var(--borde); border-radius: 3px; border-collapse: separate; border-spacing: 0; overflow: hidden; background: #fff; font-size: 10.7px; }
.t19-tb th, .t19-tb td { padding: 6.5px 8.6px; line-height: 1.4; text-align: left; vertical-align: top; }
.t19-tb th { min-height: 29.6px; background: oklch(0.945 0.027 95); border-bottom: 1px solid oklch(0.89 0.031 95); font-weight: 600; color: var(--t2); }
.t19-tb td { border-bottom: 1px solid var(--borde); color: var(--t1); }
.t19-tb tr:last-child td { border-bottom: 0; }
.t19-tb th + th { box-shadow: inset 1px 0 0 oklch(0.89 0.031 95); }
.t19-tb td + td { box-shadow: inset 1px 0 0 oklch(0.915 0.013 95 / 0.8); }
.t19-tb td.pz { padding: 0; }
.t19-tb .cod { white-space: nowrap; }
.t19-chat { display: flex; flex-direction: column; align-items: flex-start; gap: 5.8px; padding: 10.1px; border-radius: 3px; background: oklch(0.955 0.014 95); }
.t19-chat .yo { align-self: flex-end; max-width: 80%; padding: 5.8px 8.6px; border-radius: 3px; background: oklch(0.93 0.05 140); font-size: 10.7px; }
.t19-msj { max-width: 85%; border: 1px solid var(--borde); border-radius: 3px; overflow: hidden; background: #fff; font-size: 10.7px; }
.t19-msj > .tx { padding: 5.8px 8.6px; }
.t19-msj > .ev { border-top: 1px solid var(--borde); }
.t19-msj > .hora { display: block; padding: 0 8.6px 4.3px; text-align: right; font-size: 10.5px; color: var(--t3); }
.t19-angosto { width: 270px; max-width: 100%; }
.r311-caja .ev .sub2 { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 2.9px 8.6px; margin-top: 4.3px; padding: 2px 0 2px 7.2px; border-left: 2px solid var(--borde2); font-size: 10.5px; }
.r311-caja .ev .sub2 .g { color: var(--t3); }

/* El teléfono, a su medida (390): no lleva la escala de la compu. */
.t19-tel { width: 390px; border: 1px solid var(--borde2); border-radius: 3px; overflow: hidden; background: var(--fondo); color: var(--t1); font-size: 15px; line-height: 1.4; }
.t19-tel .bar { display: flex; align-items: center; gap: 4px; min-height: 56px; padding: 0 8px 0 4px; border-bottom: 1px solid var(--borde); background: #fff; }
.t19-tel .bar .vol { display: inline-flex; width: 44px; height: 44px; align-items: center; justify-content: center; color: var(--t1); }
.t19-tel .bar b { display: block; font-size: 18px; line-height: 1.2; }
.t19-tel .bar small { display: block; font-size: 13px; color: var(--t3); }
.t19-tel .cuerpo { display: flex; flex-direction: column; gap: 8px; padding: 0 16px 20px; }
.t19-tel .gtit { margin: 18px 4px 0; font-size: 13.5px; font-weight: 600; color: var(--t2); }
.t19-tel .t19-zona { border-radius: 3px; }
.t19-tel .t19-zona > .cab { min-height: 44px; padding: 0 14px; font-size: 15px; }
.t19-tel .ev.tel>dt, .t19-tel .ev.tel>dd { font-size: 13px; }
"""

VOLVER = ('<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
          'stroke-linejoin="round" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>')


def criterio():
    t = leer("Criterio-Tablas")
    # «Lecturas»: los datos de un registro, en la pieza (sola, con su borde).
    i = t.index('<div class="r311-dg">')
    j = t.index('<span class="rot" style="margin-top: 4.3px/*6px*/;">Lo elegido de otra página, primero</span>')
    viejo = t[i:j]
    assert viejo.count('<div class="f">') == 4, viejo
    sub = ('<span>Aceros Rosario</span><span class="sub2"><span class="g">CUIT</span><span>30-70988123-4</span>'
           '<span class="g">Plazo de pago</span><span>30 días</span></span>')
    nuevo = ev([("Cliente", "Ferretería Rosales"), ("Fecha de la visita", "26/09/2026"), ("Proveedor", sub),
                ("Observaciones", "Pide visita el martes.")]) + "\n        "
    t = t[:i] + nuevo + t[j:]
    t = rep(t, "<li><strong>Los datos de un registro, en dos columnas:</strong> el dato sobre arena clara y el valor a su derecha. ",
            "<li><strong>Los datos de un registro, en la pieza de etiqueta y valor</strong> (291, abajo). ")

    tel = (
        '<div class="t19-tel" aria-label="La pieza en el teléfono">'
        f'<div class="bar"><span class="vol">{VOLVER}</span><span><b>VIS-000126</b><small>Visita a cliente</small></span></div>'
        '<div class="cuerpo"><span class="gtit">Respuesta</span>'
        + ev([("Cliente", "Ferretería Rosales"), ("Fecha de la visita", "26/09/2026"), ("Zona", "Norte"),
              ("Observaciones", "Cerramos el pedido de octubre; la entrega queda para el lunes 9, después de las 14.")], "tel")
        + '<div class="t19-zona" style="margin-top: 10px;"><div class="cab">Proveedor</div>'
        + ev([("Razón social", "Distribuidora del Litoral Norte S.A."), ("CUIT", '<span class="cod" style="white-space: nowrap;">30-70988123-4</span>'),
              ("Constancia de inscripción", "Presentada el 12/09/2026")], "bab tel")
        + "</div></div></div>"
    )
    celda = ev([("Producto", "Caño de 1/2 pulgada"), ("Cantidad", "10"), ("Importe", "$ 42.000,00")], "bab")
    celda2 = ev([("Producto", "Codo de 90°"), ("Cantidad", "40"), ("Importe", "$ 34.000,00")], "bab")
    seccion = f"""
  <section {MARCA}>
    <h2>Datos de etiqueta y valor</h2>
    <div class="t19-ev">
      <div class="r311-caja">
        <span class="rot">Sola · con borde y esquinas</span>
        {ev([("Cliente", "Ferretería Rosales"), ("Fecha de la visita", "26/09/2026"), ("Zona", "Norte"), ("Observaciones", "Pide visita el martes.")])}
      </div>
      <div class="r311-caja">
        <span class="rot">El cuerpo de una zona con banda · de borde a borde</span>
        <div class="t19-zona"><div class="cab">Proveedor</div>{ev([("Razón social", "Aceros Rosario S.A."), ("CUIT", '<span class="cod" style="white-space: nowrap;">30-70988123-4</span>'), ("Plazo de pago", "30 días")], "bab")}</div>
      </div>
      <div class="r311-caja">
        <span class="rot">Dentro de un mensaje · pide el ancho de sus datos</span>
        <div class="t19-chat">
          <span class="yo">Mandame la visita de hoy</span>
          <div class="t19-msj"><div class="tx">Visita VIS-000126</div>{ev([("Cliente", "Ferretería Rosales"), ("Zona", "Norte"), ("Fecha", "26/09/2026")], "bab")}<span class="hora">10:12</span></div>
        </div>
      </div>
      <div class="r311-caja tel-c">
        <span class="rot">En el teléfono · el dato en dos quintos</span>
        {tel}
      </div>
      <div class="r311-caja ancho2">
        <span class="rot">En una celda de una tabla · de borde a borde</span>
        <table class="t19-tb">
          <thead><tr><th style="width: 92px;">N°</th><th style="width: 118px;">Recibida</th><th>Proveedor</th><th style="width: 46%;">Productos</th></tr></thead>
          <tbody>
            <tr><td class="cod">REC-000041</td><td>02/11/2026, 10:12</td><td>Aceros Rosario</td><td class="pz">{celda}</td></tr>
            <tr><td class="cod">REC-000040</td><td>01/11/2026, 16:40</td><td>Agroinsumos del Litoral S.A.</td><td class="pz">{celda2}</td></tr>
          </tbody>
        </table>
      </div>
      <div class="r311-caja">
        <span class="rot">Un dato largo · corta el valor, nunca la palabra del dato</span>
        <div class="t19-angosto">{ev([("Razón social", "Distribuidora del Litoral Norte S.A."), ("Domicilio de entrega", "Ruta Nacional 168, km 3,5, depósito 4, Santa Fe"), ("Constancia de inscripción", "constancia-arca-30709881234.pdf")])}</div>
      </div>
    </div>
    <ul class="reglas2" style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4.3px 28.8px; margin-top: 10.1px;">
      <li><strong>Una tabla de dos columnas</strong> (291): el dato en gris, del tamaño del valor, en la columna teñida, y el valor en el color del texto, con una línea entre renglones y otra entre las columnas.</li>
      <li><strong>Sola, lleva borde y esquinas</strong> de 3.</li>
      <li><strong>El cuerpo de una tarjeta, de una zona con banda o de una celda va de borde a borde:</strong> el borde lo pone lo que la rodea. Nunca un recuadro adentro de otro.</li>
      <li><strong>La columna del dato mide un tercio</strong> y nunca menos que su palabra más larga: el valor corta el renglón y la palabra del dato no se parte.</li>
      <li><strong>Dentro de algo que se ajusta a su contenido,</strong> como un mensaje, la pieza pide el ancho que necesitan sus datos.</li>
      <li><strong>En el teléfono, el dato ocupa dos quintos</strong> y cada celda achica su margen.</li>
      <li><strong>Reemplaza</strong> a los renglones «Rótulo / valor» sueltos, a «Rótulo: valor» corrido y al resumen gris que junta datos («Escritas a mano · Texto · 86 filas»).</li>
    </ul>
  </section>
"""
    ancla = '  <section data-reglas="7-11">\n    <h2>El texto largo, entero</h2>'
    t = rep(t, ancla, seccion.lstrip("\n") + "\n" + ancla)
    t = rep(t, "      <li>Un rótulo chico pegado a una frase, o «Rótulo: valor» corrido en un renglón.</li>\n",
            "      <li>Un rótulo chico pegado a una frase, o «Rótulo: valor» corrido en un renglón.</li>\n"
            f"      <li {MARCA}>Un resumen gris que junta datos («Escritas a mano · Texto · 86 filas»): cada dato va en la pieza (291).</li>\n"
            f"      <li {MARCA}>La pieza con su borde dentro de una tarjeta, una zona con banda o una celda: ahí va de borde a borde (291).</li>\n")
    t = con_css(t, CSS_CRITERIO)
    t = rep(t, ".crit { width: 1440px; min-height: 4420px;", ".crit { width: 1440px; min-height: 5180px;")
    t = alto(t, 5180)
    t = para_aprobar(t)
    escribir("Criterio-Tablas", t)


# ---------------------------------------------------------------------------------------------------------------- más ayudas
def cierre(s, i, tag="span"):
    """Dónde termina el elemento `tag` que abre en `i`, contando los de adentro del mismo tipo."""
    prof = 0
    for m in re.finditer(r"<" + tag + r"\b|</" + tag + ">", s[i:]):
        prof += 1 if m.group(0) != f"</{tag}>" else -1
        if prof == 0:
            return i + m.end()
    raise AssertionError("sin cerrar: " + s[i:i + 80])


def hijos(s, tag="span"):
    """Los elementos `tag` de primer nivel de `s`: [(etiqueta de apertura, lo de adentro)]."""
    salida, i = [], 0
    while True:
        m = re.compile(r"<" + tag + r"\b[^>]*>").search(s, i)
        if not m:
            return salida
        j = cierre(s, m.start(), tag)
        salida.append((m.group(0), s[m.end():j - len(f"</{tag}>")]))
        i = j


def tarjetas(t, clases):
    """Los datos de cada tarjeta del teléfono (`.b2-tj .dl`, la base 2, 263), en la pieza: cada `.c` con su `.k` y su `.v`."""
    n = 0
    while '<span class="dl">' in t:
        i = t.index('<span class="dl">')
        j = cierre(t, i)
        pares = []
        for _, c in hijos(t[i + len('<span class="dl">'):j - len("</span>")]):
            (ak, k), (av, v) = hijos(c)
            assert ak == '<span class="k">' and av.startswith('<span class="v'), (ak, av)
            extra = re.search(r'class="v ?([^"]*)"', av).group(1)
            pares.append((k, v, extra))
        dl = f'<dl class="ev {clases}">' + "".join(
            f"<dt>{k}</dt><dd{f' class={chr(34)}{x}{chr(34)}' if x else ''}>{v}</dd>" for k, v, x in pares) + "</dl>"
        t = t[:i] + dl + t[j:]
        n += 1
    return t, n


def dl_sueltos(t, clases):
    """Los `<dl>` sueltos de una respuesta (`<div><dt>…</dt><dd>…</dd></div>`), en la pieza."""
    def uno(m):
        cuerpo = re.sub(r'<div><dt>(.*?)</dt><dd(?: class="")?( class="[^"]+")?>(.*?)</dd></div>',
                        lambda x: f"<dt>{x.group(1)}</dt><dd{x.group(2) or ''}>{x.group(3)}</dd>", m.group(1))
        assert "<div>" not in cuerpo, cuerpo[:200]
        return f'<dl class="ev {clases}">{cuerpo}</dl>'
    t, n = re.subn(r"<dl>(.*?)</dl>", uno, t, flags=re.S)
    return t, n


def sin_reglas(t, selectores):
    """Saca de la cabecera las reglas de una línea que empiezan con alguno de `selectores`: eran de los `<dl>` que ahora son la pieza."""
    cab, cuerpo = t.split("</helmet>", 1)
    lineas, sacadas = [], 0
    for linea in cab.split("\n"):
        r = linea.strip()
        if any(r.startswith(s + " {") or r.startswith(s + "{") for s in selectores):
            sacadas += 1
            continue
        lineas.append(linea)
    assert sacadas, selectores
    return "\n".join(lineas) + "</helmet>" + cuerpo


def clonar_k(t, var_base, var_nuevo, nombre, cambios):
    """Clona el estado `var_base` como `var_nuevo` en un tablero que elige con `const k = [...]` (y `var: k === N`)."""
    i, j = rango_bloque(t, var_base)
    nuevo = re.sub(r'^<sc-if value="\{\{' + re.escape(var_base) + r'\}\}" hint-placeholder-val="\{\{(si|no)\}\}">',
                   '<sc-if value="{{' + var_nuevo + '}}" hint-placeholder-val="{{no}}">', t[i:j], count=1)
    for viejo, bueno in cambios:
        assert nuevo.count(viejo) == 1, (var_nuevo, viejo[:100], nuevo.count(viejo))
        nuevo = nuevo.replace(viejo, bueno)
    t = t[:j] + nuevo + t[j:]
    m = re.search(r"const k = (\[[^\]]*\])", t)
    lista = json.loads(m.group(1))
    t = t[:m.start(1)] + json.dumps(lista + [nombre], ensure_ascii=False).replace('","', '", "') + t[m.end(1):]
    base = re.search(r"\b" + re.escape(var_base) + r": k === (\d+),", t)
    t = t[:base.end()] + f" {var_nuevo}: k === {len(lista)}," + t[base.end():]
    o = opciones(t)
    m = re.search(r'"estado":\{"editor":"enum","options":\[([^\]]*)\]', t)
    return t[:m.start(1)] + ",".join(json.dumps(x, ensure_ascii=False) for x in o + [nombre]) + t[m.end(1):]


# ---------------------------------------------------------------------------------------------------------------- el correo
def correo():
    t = leer("Config-Plat-Base2")
    t, n = re.subn(r'<div class="h"><span>De</span><b>(.*?)</b><span>Asunto</span><b>(.*?)</b></div>',
                   lambda m: ev([("De", m.group(1)), ("Asunto", m.group(2))], "bab"), t)
    assert n == 9, n
    t = con_css(t, ".b2-correo { overflow: hidden; }\n.b2-correo > .ev { border-bottom: 1px solid var(--borde); }\n")
    t = para_aprobar(t)
    escribir("Config-Plat-Base2", t)

    # El teléfono no dibujaba la vista previa: «Así llega» la abre en una hoja.
    t = leer("M-Config-Plat-Base2")
    vista = ('<div class="b2-correo" aria-label="Así llega el correo de un código">'
             + ev([("De", "ArquitecturaBase &lt;no-responder@arquitecturabase.ejemplo.com&gt;"),
                   ("Asunto", "483920 es tu código de acceso a ArquitecturaBase")], "bab tel")
             + '<div class="c"><div class="logo">ArquitecturaBase</div><b>Tu código de acceso</b>'
             '<p style="margin: 6px 0 0;">Usá este código para ingresar a ArquitecturaBase:</p><div class="cod">483920</div>'
             '<div class="nota">Vence en 10 minutos. Si no lo pediste, ignorá este correo: nadie puede entrar a tu cuenta sin el código.</div>'
             "</div></div>")
    t = clonar_k(t, "e0", "e5", "Así llega: el correo",
                 [('<span class="ap-raya"></span>', hoja("Así llega", vista, "") + '<span class="ap-raya"></span>')])
    t = con_css(t, ".b2-correo { overflow: hidden; }\n.b2-correo > .ev { border-bottom: 1px solid var(--borde); }\n"
                   ".ap-hoja .hb > .b2-correo .c { margin: 14px 12px; padding: 16px 18px; }\n", telefono=True)
    t = primero(t, ["Así llega: el correo"])
    t = hint(t, "e5", ["e0"])
    t = para_aprobar(t)
    escribir("M-Config-Plat-Base2", t)


# ---------------------------------------------------------------------------------------------------------------- la invitación
INV_CAMBIAN = ["Sin cuenta", "Sin cuenta: aceptando", "Sin cuenta: error al aceptar", "Con cuenta y sin sesión", "Por teléfono",
               "Por teléfono: sin código", "Con la sesión de la misma persona", "Con la sesión de otra persona"]


def invitacion():
    for nombre, clases in (("Invitacion", ""), ("M-Invitacion", "tel")):
        t = leer(nombre)
        # El resumen gris de quien invita («Dueño · 30/09/2026, 09:00») se parte: el rol queda debajo del nombre y la fecha va en la pieza.
        t = rep(t, '<span class="n2">Dueño · 30/09/2026, 09:00</span>', '<span class="n2">Dueño</span>')
        i = t.index('<div class="datos-inv">')
        j = t.index("</div>", i) + len("</div>")
        t = t[:i] + ev([("Empresa", "{{empresa}}"), ("Roles", "{{roles}}"), ("Enviada", "30/09/2026, 09:00"),
                        ("Vence", "07/10/2026, 09:00")], clases) + t[j:]
        t = con_css(t, "", telefono=nombre.startswith("M-"))
        t = primero(t, INV_CAMBIAN)
        t = para_aprobar(t)
        escribir(nombre, t)


# ---------------------------------------------------------------------------------------------------------------- el catálogo
def catalogo():
    t = leer("FRM-Catalogo")
    t, n = re.subn(r'<div class="k-g1"><p class="k-de">Escritas a mano · (Texto|Decimal)</p>',
                   lambda m: ev([("De dónde salen", "Escritas a mano"), ("Tipo de valor", m.group(1))], "bab") + '<div class="k-g1">', t)
    assert n == 32, n
    t = con_css(t, ".w-caja > .ev.bab { border-bottom: 1px solid var(--borde); }\n")
    t = primero(t, CAT_CAMBIAN)
    t = para_aprobar(t)
    escribir("FRM-Catalogo", t)

    t = leer("M-FRM-Catalogo")
    t, n = re.subn(r'<p class="t-de">Escritas a mano · Texto</p>',
                   ev([("De dónde salen", "Escritas a mano"), ("Tipo de valor", "Texto")], "tel"), t)
    assert n == 12, n
    t, n = tarjetas(t, "bab tel")
    assert n, n
    t = con_css(t, ".f-campos > .ev { margin-bottom: 2px; }\n"
                   ".q-tj > .ev { grid-row: 2; grid-column: 1 / -1; margin: 8px -6px -10px -14px; border-top: 1px solid var(--borde); }\n"
                   ".q-tj > .ev > dd.mono { font-family: ui-monospace, Consolas, monospace; }\n"
                   ".q-tj.baja > .ev > dd, .q-tj.borrar > .ev > dd { color: var(--t3); }\n", telefono=True)
    t = primero(t, M_CAT_CAMBIAN)
    t = para_aprobar(t)
    escribir("M-FRM-Catalogo", t)

    t = leer("M-FRM-Catalogo-Campos")
    t, n = tarjetas(t, "bab tel")
    assert n == 2, n
    t = con_css(t, ".ap-grupo .b2-tj .cu > .ev { margin: 8px -52px -12px -56px; border-top: 1px solid var(--borde); }\n", telefono=True)
    t = para_aprobar(t)
    escribir("M-FRM-Catalogo-Campos", t)


# ---------------------------------------------------------------------------------------------------------------- la difusión
def difusion():
    t = leer("WA-Difusion-Resultados-Base2")

    def contadores(m):
        pares = re.findall(r'<div class="w-it"><span class="dato"><b>([^<]*)</b><span>([^<]*)</span></span></div>', m.group(1))
        assert len(pares) == 6, pares
        return ev([(k, v) for v, k in pares], "bab")
    t, n = re.subn(r'<div class="o-g5">((?:<div class="w-it">.*?</div>)+)</div>', contadores, t)
    assert n == 2, n
    t = para_aprobar(con_css(t, ""))
    escribir("WA-Difusion-Resultados-Base2", t)

    t = leer("M-WA-Difusion-Resultados-Base2")
    m = re.search(r'<div class="ap-chips e11-res" role="list" aria-label="Resultados">(.*?)</div>', t)
    pares = re.findall(r'<span role="listitem"><b>([^<]*)</b><i>([^<]*)</i></span>', m.group(1))
    assert len(pares) == 7, pares
    t = t[:m.start()] + '<div class="t19-res">' + ev([(k, v) for v, k in pares], "tel") + "</div>" + t[m.end():]
    t, n = tarjetas(t, "tel")
    assert n, n
    t = con_css(t, ".t19-res { flex-shrink: 0; padding: 4px 16px 12px; }\n" + CSS_TARJETA, telefono=True)
    t = para_aprobar(t)
    escribir("M-WA-Difusion-Resultados-Base2", t)


# Una tarjeta de una lista del teléfono no tiene marco: la pieza va sola, debajo del nombre, y toma el ancho del ⋮.
CSS_TARJETA = ".b2-tj .cu > .ev { margin: 8px -36px 0 0; }\n"


def filas():
    t = leer("M-Filas-Base2")
    t, n = tarjetas(t, "tel")
    assert n > 50, n
    t = con_css(t, CSS_TARJETA, telefono=True)
    t = primero(t, FILAS_CAMBIAN)
    t = para_aprobar(t)
    escribir("M-Filas-Base2", t)


# ---------------------------------------------------------------------------------------------------------------- la respuesta
REGLAS_RESPUESTA = [".rf-it dl", ".rf-it dl > div", ".rf-it dt", ".rf-it dd", ".ra-b dl", ".ra-b dl > div", ".ra-b dt", ".ra-b dd",
                    ".ap .rf-it dl", ".ap .ra-b dl"]


def respuesta():
    for nombre, tel in (("FRM-Respuesta-19", False), ("M-FRM-Respuesta-19", True)):
        t = leer(nombre)
        t = sin_reglas(t, REGLAS_RESPUESTA)
        t, n = dl_sueltos(t, "bab tel" if tel else "bab")
        assert n, n
        if tel:
            css = (".rf-it { overflow: hidden; }\n"
                   ".ra-b > .ev { margin: 10px -12px -12px; border-top: 1px solid var(--borde); border-radius: 0 0 11px 11px; }\n"
                   ".ap .ra-b > .ev { margin: 10px -14px -14px; }\n")
        else:
            css = (".rf-it { overflow: hidden; }\n"
                   ".ra-b > .ev { margin: 5.8px -8.6px -8.6px; border-top: 1px solid var(--borde); border-radius: 0 0 2px 2px; }\n")
        t = con_css(t, css, telefono=tel)
        t = primero(t, RESP_CAMBIAN[nombre])
        if tel:
            t = hint(t, "s3", ["s0"])  # «Actividad» se ve al editar
        t = para_aprobar(t)
        escribir(nombre, t)


# Los estados donde se ve la pieza, primero (los medí con la pieza puesta: `donde.mjs` del scratchpad).
CAT_CAMBIAN = ["Sin cambios", "Con cambios", "Código repetido", "Texto repetido", "Texto de más de 30", "Una opción nueva",
               "Borrar una opción", "Se borra al guardar", "Restaurar una opción", "Reactivar una opción", "Movimientos pendientes",
               "Orden pendiente", "Más acciones", "Acciones del catálogo", "Varias elegidas", "Vista previa abierta",
               "Vista previa con varias", "Guardando", "Guardado", "No se guardó", "Otra persona guardó", "Dar de baja el catálogo",
               "De baja", "De baja: acciones", "Sin opciones", "1.097 opciones", "10.000 opciones", "Con tipo de valor",
               "Valor de otro tipo", "Agregar una opción con valor", "Falta el valor", "Solo lectura"]
M_CAT_CAMBIAN = ["Sin cambios", "Con cambios", "Borrar una opción", "Se borra al guardar", "Restaurar una opción", "Reactivar una opción",
                 "Más acciones", "Así lo ve quien lo recibe", "Dar de baja el catálogo", "Guardado", "Sin opciones", "Solo lectura"]
FILAS_CAMBIAN = ["Roles", "Empresas", "Organizaciones", "Recuperaciones", "Auditoría de la organización", "Auditoría de Plataforma",
                 "Contactos", "Difusiones", "Equipos", "Plantillas", "Documentos legales", "Números de WhatsApp"]
RESP_CAMBIAN = {"FRM-Respuesta-19": ["Respuesta", "Un cálculo sin respuesta", "La fórmula del total", "Actividad"],
                "M-FRM-Respuesta-19": ["Actividad", "La fórmula del total", "Un cálculo sin respuesta", "Respuesta"]}

# ---------------------------------------------------------------------------------------------------------------- todo
TABLEROS = {"criterio": criterio, "correo": correo, "invitacion": invitacion, "catalogo": catalogo, "difusion": difusion,
            "filas": filas, "respuesta": respuesta}

if __name__ == "__main__":
    pedidos = sys.argv[1:] or list(TABLEROS)
    for p in pedidos:
        TABLEROS[p]()
