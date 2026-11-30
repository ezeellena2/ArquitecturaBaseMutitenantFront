"""Propuesta · las tarjetas del chat del asistente cuando arma algo con la IA (decisión 291: TC1-B, TC2-B y TC3-A, con la pieza de
etiqueta y valor de TC5-A). Escribe dos copias de los tableros de la E25 con « · para aprobar» al final del `<title>`:

- `Asistente-Org-25-T1920` (copia de `Asistente-Org-25`) y `M-Asistente-Org-25-T1920` (copia de `M-Asistente-Org-25`).

Cada tarjeta de propuesta se redibuja con la forma de ArquitecturaBase, en la paleta del lienzo:
- la banda lleva el tipo y el nombre, y a la derecha sus botones;
- abajo de la banda, los datos van en la pieza `.ev` de borde a borde (`.ev.bab`; en el teléfono, también `.ev.tel`);
- las preguntas de un formulario van en una tabla (N.º, Pregunta, Tipo, Opciones, Obligatoria y, en un ajuste, Cambio; con la foto
  de un remito, también lo leído en la foto); un bloque numera sus preguntas 5.1, 5.2…;
- la muestra de un catálogo o de una importación nombra cada columna: arriba, el dato del catálogo, y en un renglón gris del
  encabezado, la columna de la planilla («A · CUIT»);
- la tarjeta cierra con un pie del tono de la banda («Primeras 3 de 86 filas», «Las 6 preguntas»), que reemplaza a «y 83 filas más»;
- una propuesta que ya no está disponible lleva el estado en la banda y el motivo en la pieza.
En el teléfono, la tabla y la muestra se desplazan adentro de la tarjeta. Las tarjetas de una línea sin datos («Reemplazada»,
«Borrador creado», «Catálogo creado») quedan como están.

En el Tweak «estado», los estados que muestran una tarjeta redibujada van primero, en su orden de siempre, y el primero es el de
por defecto; los demás siguen detrás, sin tocar. Siempre parte de los tableros de siempre: se puede volver a correr."""
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from estados_util import marcar, ordenar_opciones, rango_bloque, rep  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")
LIENZO = pathlib.Path(__file__).resolve().parent.parent
TABLEROS = {"Asistente-Org-25": "Asistente-Org-25-T1920", "M-Asistente-Org-25": "M-Asistente-Org-25-T1920"}
MARCA = 'data-t1920="tarjetas"'
# Estados que tienen la tarjeta pero no la muestran: en el teléfono, la hoja de «Ver cómo queda» tapa el chat entero.
NO_SE_VE = {"M-Asistente-Org-25": {"Ver cómo queda"}}

# ------------------------------------------------------------------------------------------------------------------ la pieza
# La pieza de etiqueta y valor (TC5-A), con la clase y los valores del pedido común.
CSS_EV = """.ev{display:grid;grid-template-columns:minmax(min-content,1fr) 2fr;border:1px solid var(--borde2);border-radius:3px;overflow:hidden;background:#fff;margin:0}
.ev>dt,.ev>dd{margin:0;padding:7px 10px;border-top:1px solid var(--borde);font-size:10.7px;line-height:1.4;min-width:0}
.ev>dt{background:oklch(0.97 0.014 95);color:var(--t2);border-right:1px solid var(--borde)}
.ev>dd{color:var(--t1);overflow-wrap:anywhere}
.ev>dt:first-of-type,.ev>dt:first-of-type+dd{border-top:0}
.ev.bab{border:0;border-radius:0}
.ev.tel{grid-template-columns:minmax(min-content,2fr) 3fr}
.ev.tel>dt,.ev.tel>dd{font-size:13px;padding:6px 8px}
"""

# La tarjeta: la banda con el tipo y el nombre, la pieza y la tabla de borde a borde, y el pie del tono de la banda.
CSS_COMUN = """.d25-card.tc { overflow: hidden; }
.d25-card.tc .cab { padding-left: %(borde)s; padding-right: %(borde)s; }
.d25-card.tc .cab .tt { display: inline-flex; align-items: baseline; flex-wrap: wrap; column-gap: %(gap)s; min-width: 0; margin-right: auto; }
.d25-card.tc .cab .tt b { margin-right: 0; }
.d25-card.tc .cab .tn { min-width: 0; overflow-wrap: anywhere; }
.d25-card.tc > .ev { margin: 0; }
.d25-card.tc .ev dd .err { display: block; margin-top: 2px; color: var(--peligro); }
.d25-card.tc .tc-tab { border-top: 1px solid var(--borde2); }
.d25-card.tc > .cab + .tc-tab { border-top: 0; }
.d25-card.tc .tc-t { border-collapse: collapse; font-size: %(letra)s; line-height: 1.4; }
.d25-card.tc .tc-t th, .d25-card.tc .tc-t td { box-sizing: border-box; height: %(fila)s; padding: %(pad)s; text-align: left; vertical-align: middle; font-weight: 400; color: var(--t1); border-top: 1px solid var(--borde); }
.d25-card.tc .tc-t tr > * + * { border-left: 1px solid var(--borde); }
.d25-card.tc .tc-t tr > :first-child { padding-left: %(borde)s; }
.d25-card.tc .tc-t tr > :last-child { padding-right: %(borde)s; }
.d25-card.tc .tc-t thead th { background: oklch(0.945 0.027 95); color: var(--t2); font-weight: 600; border-top: 0; }
.d25-card.tc .tc-t thead tr > * + * { border-left-color: oklch(0.89 0.031 95); }
.d25-card.tc .tc-t thead tr:last-child th { border-bottom: 1px solid oklch(0.89 0.031 95); }
.d25-card.tc .tc-t thead tr.or th { height: auto; padding-top: %(or_pad)s; padding-bottom: %(or_pad)s; background: #fff; font-weight: 400; color: var(--t2); border-top: 1px solid oklch(0.89 0.031 95 / 0.45); }
.d25-card.tc .tc-t thead tr.or > * + * { border-left-color: var(--borde); }
.d25-card.tc .tc-t tbody tr:first-child td { border-top: 0; }
.d25-card.tc .tc-t tbody tr:nth-child(even) td { background: oklch(0.968 0.015 95); }
.d25-card.tc .tc-t .n { width: 1%%; white-space: nowrap; text-align: right; }
.d25-card.tc .tc-t .c { width: 1%%; white-space: nowrap; }
.d25-card.tc .tc-t .v { color: var(--t3); }
.d25-card.tc .tc-t td.nueva { color: var(--marca-tx); }
.d25-card.tc .tc-pie { padding: %(pie_pad)s %(borde)s; border-top: 1px solid var(--borde); background: oklch(0.975 0.006 95); color: var(--t2); }
"""
# El texto de la banda, de la primera y la última columna y del pie se alinea con el de la pieza (10 en la compu y 8 en el teléfono).
# En la compu, la tabla entra en la tarjeta y una pregunta larga corta el renglón (TC3-A).
CSS_COMPU = (CSS_COMUN % dict(borde="10px", gap="5.8px", letra="10.7px", fila="29.6px", pad="4.3px 7.2px", or_pad="2.9px",
                              pie_pad="5px")
             + ".d25-card.tc .tc-t { width: 100%; }\n")
# En el teléfono, la banda pone el tipo y el nombre arriba y los botones abajo, y la tabla se desplaza adentro de la tarjeta.
CSS_TEL = (CSS_COMUN % dict(borde="8px", gap="8px", letra="12.5px", fila="36px", pad="0 10px", or_pad="4px", pie_pad="7px")
           + """.d25-card.tc .cab { flex-wrap: wrap; row-gap: 6px; }
.d25-card.tc .cab:not(.una) .tt { flex-basis: 100%; }
.d25-card.tc .tc-tab { overflow-x: auto; overscroll-behavior-x: contain; }
.d25-card.tc .tc-t { min-width: 100%; white-space: nowrap; }
.d25-card.tc .tc-t thead tr.or th { font-size: 11.5px; }
""")

# ------------------------------------------------------------------------------------------------------------------ los datos
# Las preguntas del formulario de los remitos: (N.º, Pregunta, Tipo, Opciones, Obligatoria, Leído en la foto).
PREGUNTAS = [
    ("1", "Número de remito", "Texto corto", "", "Sí", "0001-00000412"),
    ("2", "Fecha de entrega", "Fecha", "", "Sí", "03/11/2026"),
    ("3", "Proveedor", "Texto corto", "", "Sí", "Corralón El Puente S.R.L."),
    ("4", "Zona de entrega", "Elegir de un catálogo", "Zonas", "Sí", "Zona Oeste"),
    ("5", "Productos", "Bloque", "De 1 a 10 ítems", "Sí", ""),
    ("5.1", "Producto", "Texto corto", "", "Sí", ""),
    ("5.2", "Cantidad", "Número", "", "Sí", ""),
    ("5.3", "Unidad", "Elegir una", "Unidades, Cajas, Kilos", "No", ""),
    ("6", "Foto del remito", "Foto", "Hasta 1 foto", "Sí", "remito-0412.jpg"),
]
AGREGADA = ("7", "Recibió", "Texto corto", "", "Sí", "")
# Lo que la tarjeta de siempre decía de cada pregunta, para frenar si el tablero cambió.
VIEJAS = ["1. Número de remito", "2. Fecha de entrega", "3. Proveedor", "4. Zona de entrega", "5. Productos", "Producto", "Cantidad",
          "Unidad", "6. Foto del remito"]

CATALOGO = dict(descripcion="Proveedores de materiales para las obras, con su CUIT.", tipo="Texto",
                columnas=["Código", "Texto", "Rubro", "Zona"], origen=["A · CUIT", "B · Razón social", "C · Rubro", "D · Zona"])
IMPORTACION = dict(descripcion="A quiénes se les compra.", tipo="Texto",
                   columnas=["Código", "Texto", "Detalle"], origen=["A · Código", "B · Proveedor", "C · Detalle"])


# ------------------------------------------------------------------------------------------------------------------ ayudas
def leer(nombre):
    """El tablero de siempre como estaba antes de la v191, que ya tiene lo aprobado."""
    from estados_util import leer_de_commit
    return leer_de_commit(nombre, "ec8b305c")


def fin_div(t, i):
    """El fin del `<div>` que abre en `i`."""
    prof = 0
    for k in re.finditer(r"<div\b|</div>", t[i:]):
        prof += 1 if k.group(0) == "<div" else -1
        if prof == 0:
            return i + k.end()
    raise AssertionError("div sin cerrar")


def uno(patron, texto, grupo=0):
    m = re.search(patron, texto, re.S)
    assert m, patron[:80]
    return m.group(grupo)


def banda(tipo, nombre, resto, una=False):
    return (f'<div class="cab{" una" if una else ""}"><span class="tt"><b>{tipo}</b><span class="tn">{nombre}</span></span>'
            f'{resto}</div>')


def pieza(pares, tel):
    return f'<dl class="ev bab{" tel" if tel else ""}">' + "".join(f"<dt>{a}</dt><dd>{b}</dd>" for a, b in pares) + "</dl>"


def celda(valor, clase=""):
    if not valor:
        return '<td class="v">—</td>' if clase != "nueva" else "<td></td>"
    return f'<td class="{clase}">{valor}</td>' if clase else f"<td>{valor}</td>"


def tabla(rotulo, cabeza, filas, clases, origen=None):
    """Una tabla de borde a borde: `cabeza` y `origen` son los renglones del encabezado; `clases`, la de cada columna."""
    th = "".join(f'<th class="{c}">{h}</th>' if c else f"<th>{h}</th>" for h, c in zip(cabeza, clases))
    head = f"<tr>{th}</tr>"
    if origen:
        head += '<tr class="or">' + "".join(f'<th class="{c}">{h}</th>' if c else f"<th>{h}</th>" for h, c in zip(origen, clases)) + "</tr>"
    body = "".join("<tr>" + "".join(celda(v, c) for v, c in zip(f, clases)) + "</tr>" for f in filas)
    return (f'<div class="tc-tab" role="region" aria-label="{rotulo}" tabindex="0"><table class="tc-t"><thead>{head}</thead>'
            f"<tbody>{body}</tbody></table></div>")


def pie(texto):
    return f'<div class="tc-pie">{texto}</div>'


# ------------------------------------------------------------------------------------------------------------------ tarjetas
def tarjeta_formulario(vieja, resto, tel):
    for q in VIEJAS:
        assert f"<span>{q}</span>" in vieja or f"<span>{q}<" in vieja, q
    prefijo, cuantas = re.search(r'<span class="s">([A-Z0-9]+) · (\d+) preguntas', vieja).groups()
    lee = "· Lee documentos" in vieja
    agregada = "7. Recibió" in vieja
    error = re.search(r'<span class="err2" role="alert">(.*?)</span>', vieja)
    assert int(cuantas) == (7 if agregada else 6), cuantas
    valor = prefijo + (f'<span class="err" role="alert">{error.group(1)}</span>' if error else "")
    datos = [("Prefijo", valor)] + ([("Lee documentos", "Sí")] if lee else [])
    preguntas = PREGUNTAS + ([AGREGADA] if agregada else [])
    cabeza = ["N.º", "Pregunta", "Tipo", "Opciones"] + (["Leído en la foto"] if lee else []) + ["Obligatoria"]
    clases = ["n", "", "", ""] + ([""] if lee else []) + ["c"]
    filas = []
    for n, preg, tipo, opc, oblig, leido in preguntas:
        filas.append([n, preg, tipo, opc] + ([leido] if lee else []) + [oblig])
    if agregada:
        cabeza.append("Cambio")
        clases.append("nueva")
        for f, p in zip(filas, preguntas):
            f.append("Nueva" if p is AGREGADA else "")
    nombre = uno(r'<span class="nm">(.*?)</span>', vieja, 1)
    cuerpo = pieza(datos, tel) + tabla("Preguntas", cabeza, filas, clases) + pie(f"Las {cuantas} preguntas")
    return f'<div class="d25-card tc">{banda("Formulario", nombre, resto)}{cuerpo}</div>'


def muestra(vieja):
    """Las filas de la muestra de siempre y cuántas trae la planilla."""
    mues = uno(r'<div class="mues[^"]*">(.*?)<div class="mas">y (\d+) filas más</div>', vieja, 0)
    filas = [re.findall(r"<span>(.*?)</span>", f) for f in re.findall(r'<div class="f">(.*?)</div>', mues)]
    mas = int(re.search(r"y (\d+) filas más", mues).group(1))
    return filas, len(filas) + mas


def tarjeta_planilla(datos, tipo, nombre, resto, vieja, tel):
    filas, total = muestra(vieja)
    assert all(len(f) == len(datos["columnas"]) for f in filas), filas
    assert f"{total} filas" in vieja, total
    clases = [""] * len(datos["columnas"])
    cuerpo = (pieza([("Descripción", datos["descripcion"]), ("Tipo de valor", datos["tipo"])], tel)
              + tabla("Filas de muestra", datos["columnas"], filas, clases, datos["origen"])
              + pie(f"Primeras {len(filas)} de {total} filas"))
    return f'<div class="d25-card tc">{banda(tipo, nombre, resto)}{cuerpo}</div>'


def tarjeta_nueva(vieja, tel):
    cab = uno(r'^<div class="d25-card"><div class="cab">(.*?)</div>', vieja, 1)
    tipo = uno(r"^<b>(.*?)</b>", cab, 1)
    resto = cab[len(f"<b>{tipo}</b>"):]
    if tipo == "Formulario":
        return tarjeta_formulario(vieja, resto, tel)
    if tipo == "Catálogo":
        nombre = uno(r'<span class="nm">(.*?)</span>', vieja, 1)
        assert nombre == "Proveedores de obra" and "Texto · 2 campos · 86 filas" in vieja, nombre
        return tarjeta_planilla(CATALOGO, "Catálogo", nombre, resto, vieja, tel)
    assert tipo == "Importar en «Proveedores»" and "Escritas a mano · Texto · 86 filas" in vieja, tipo
    return tarjeta_planilla(IMPORTACION, "Importación", "Proveedores", resto, vieja, tel)


def tarjeta_no_disponible(vieja, tel):
    """Una de una línea con el motivo corrido: el estado va en la banda y el motivo, en la pieza."""
    m = re.fullmatch(r'<div class="d25-card pleg"><b>(.*?)</b>(?:<span>(.*?)</span>)?<span class="etq">Ya no disponible</span>'
                     r'<span class="mot">(.*?)</span></div>', vieja)
    assert m, vieja[:120]
    tipo, nombre, motivo = m.groups()
    if nombre is None:
        assert tipo == "Importar en «Proveedores»", tipo
        tipo, nombre = "Importación", "Proveedores"
    estado = '<span class="etq">Ya no disponible</span>'
    return f'<div class="d25-card tc">{banda(tipo, nombre, estado, una=True)}{pieza([("Motivo", motivo)], tel)}</div>'


def redibujar(t, tel):
    """Cambia cada tarjeta de propuesta del cuerpo; devuelve el tablero y cuántas cambió."""
    cab, cuerpo = t.split("</helmet>", 1)
    salida, pos, n = [], 0, 0
    for m in re.finditer(r'<div class="d25-card(?: pleg)?">', cuerpo):
        if m.start() < pos:
            continue
        j = fin_div(cuerpo, m.start())
        vieja = cuerpo[m.start():j]
        if 'class="d25-card pleg"' in m.group(0):
            if 'class="mot"' not in vieja:
                continue
            nueva = tarjeta_no_disponible(vieja, tel)
        else:
            nueva = tarjeta_nueva(vieja, tel)
        salida.append(cuerpo[pos:m.start()] + nueva)
        pos, n = j, n + 1
    salida.append(cuerpo[pos:])
    return cab + "</helmet>" + "".join(salida), n


def estados(t):
    """Los nombres de los estados, en el orden de `k`: `sN` es el que está en la posición N."""
    return json.loads(uno(r"const k = (\[.*?\])\.indexOf\(e\);", t, 1))


def cambiados(t):
    """Los estados que muestran una tarjeta redibujada, en el orden del Tweak."""
    k = estados(t)
    vistos, pos = set(), 0
    for m in re.finditer(r'<sc-if value="\{\{s(\d+)\}\}"', t):
        if m.start() < pos:
            continue
        i, j = rango_bloque(t[m.start():], f"s{m.group(1)}")
        if 'class="d25-card tc"' in t[m.start() + i:m.start() + j]:
            vistos.add(k[int(m.group(1))])
        pos = m.start() + j
    opciones = json.loads("[" + uno(r'"estado":\{"editor":"enum","options":\[([^\]]*)\]', t, 1) + "]")
    return [o for o in opciones if o in vistos], opciones


def primero(t, orden, default):
    """Los estados en `orden`, `default` por defecto y su bloque como el que se ve al editar."""
    t = ordenar_opciones(t, orden)
    t = re.sub(r'("estado":\{"editor":"enum","options":\[[^\]]*\],"default":)"[^"]*"',
               lambda m: m.group(1) + json.dumps(default, ensure_ascii=False), t, count=1)
    t = re.sub(r'this\.props\.estado \?\? "[^"]*"', lambda _: f"this.props.estado ?? {json.dumps(default, ensure_ascii=False)}", t)
    var = f"s{estados(t).index(default)}"
    t = re.sub(r'(<sc-if value="\{\{(s\d+)\}\}" hint-placeholder-val="\{\{)(si|no)(\}\}">)',
               lambda m: m.group(1) + ("si" if m.group(2) == var else "no") + m.group(4), t)
    return t


def para_aprobar(t):
    titulo = uno(r"<title>(.*?)</title>", t, 1)
    assert "para aprobar" not in titulo, titulo
    return rep(t, f"<title>{titulo}</title>", f"<title>{titulo} · para aprobar</title>")


def copiar(base):
    tel = base.startswith("M-")
    t = leer(base)
    assert MARCA not in t, base
    t, n = redibujar(t, tel)
    orden_nuevo, opciones = cambiados(t)
    orden_nuevo = [o for o in orden_nuevo if o not in NO_SE_VE.get(base, set())]
    assert orden_nuevo, base
    t = primero(t, orden_nuevo + [o for o in opciones if o not in orden_nuevo], orden_nuevo[0])
    t = para_aprobar(t)
    css = "/* T1920 · las tarjetas del chat del asistente (decisión 291: TC1-B, TC2-B, TC3-A y la pieza de TC5-A) */\n"
    t = marcar(t, MARCA, css + CSS_EV + (CSS_TEL if tel else CSS_COMPU))
    assert t.count("<sc-if") == t.count("</sc-if>"), base
    assert "filas más" not in t.split("</helmet>", 1)[1] and 'class="mot"' not in t.split("</helmet>", 1)[1], base
    nombre = TABLEROS[base]
    (LIENZO / f"{nombre}.dc.html").write_text(t, encoding="utf-8")
    print("ok", nombre, n, "tarjetas;", len(orden_nuevo), "estados primero:", ", ".join(orden_nuevo))


if __name__ == "__main__":
    for b in TABLEROS:
        copiar(b)
