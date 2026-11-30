"""KAN-49 y KAN-51 en el lienzo (v192, 2026-11-30): los estados del asistente que pidieron los dos tickets.

- **KAN-49, el tope del mes de todas las personas** (el espacio Personal), en dólares:
  - el campo en la configuración del asistente de Plataforma, al lado del tope por organización
    (`Plat-Asistente-Config` y su teléfono);
  - su barra en la fila «Personas» del uso, como la de las organizaciones (`Plat-Asistente-Uso`; el teléfono no muestra
    el tope de nadie, y queda igual);
  - el estado «Tope del mes» del asistente personal (`Asistente-Personal-Base2` y su teléfono), con la franja de abajo,
    sin montos en dólares ni «organización».
- **KAN-51, una conversación guardada con datos de una cuenta eliminada:** el estado «Guardada con una cuenta eliminada»
  en los tres asistentes (`Asistente-Org-Base2`, `-Personal-Base2`, `-Plat-Base2` y sus teléfonos). La conversación pasa a
  «Guardadas», lleva el aviso fijo arriba del hilo y no tiene la caja de abajo: se lee y se exporta desde su ⋮, pero no
  se escribe. En Personal y en Plataforma, la primera respuesta suma la columna con el nombre de una persona, para que
  el hilo tenga datos de alguien.

Cada tablero lleva el bloque `data-v192="kan49-kan51"`, que lo frena si ya corrió. Con `--rehacer` parte de los tableros
como estaban en `BASE`, aunque ya tengan la marca.
"""
import json
import re
import sys
from pathlib import Path

from estados_util import marcar, rango_bloque, rep

LIENZO = Path(__file__).resolve().parent.parent
BASE = "fb1bc9fc"
REHACER = "--rehacer" in sys.argv
MARCA = 'data-v192="kan49-kan51"'

TOPE_DIA = "Usaste tus 50 consultas de hoy. Vuelven el 24/11/2026, a las 00:00, hora de tu perfil."
TOPE_MES = "El asistente llegó al cupo de uso de este mes. Vuelve a estar disponible el 01/12/2026."
GUARDADA = "Guardada con una cuenta eliminada"
AVISO = ("Contiene datos de una cuenta eliminada. Podés leerla y exportarla, pero no seguir escribiendo en esta "
         "conversación.")
ICONO_INFO = ('<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '
              'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle>'
              '<path d="M12 11v5"></path><path d="M12 7.6v.4"></path></svg>')
CARTEL = (f'<div class="k51-cab"><div class="as-col"><div class="as-franja k51-aviso" role="note">{ICONO_INFO}'
          f'<span>{AVISO}</span></div></div></div>')

# El aviso es informativo: blanco, con el filo y el ícono del tipo «información» (los avisos según el tipo, v15x).
CSS_COMPU = """.k51-cab { flex-shrink: 0; padding: 14.4px/*20px*/ 23px/*32px*/ 0; }
:root .as-franja.k51-aviso { --t15-tipo: var(--t2); }
"""
CSS_TEL = """.k51-cab { flex-shrink: 0; padding: 10px 12px 4px; background: #fff; }
.k51-cab .as-franja { font-size: 14.5px; }
:root .as-franja.k51-aviso { --t15-tipo: var(--t2); }
"""


# ---------------------------------------------------------------------------------------------------------------- ayudas
def leer(nombre):
    """El tablero con los renglones en `\\n` (unos están en CRLF y otros en LF: `escribir` deja cada uno como estaba)."""
    if REHACER:
        from estados_util import leer_de_commit
        return leer_de_commit(nombre, BASE)
    return (LIENZO / f"{nombre}.dc.html").read_bytes().decode("utf-8").replace("\r\n", "\n")


def escribir(nombre, t):
    """Escribe el tablero. Los `sc-if` que abre y cierra el cambio tienen que quedar parejos (`Plat-Asistente-Uso` ya
    traía un `</sc-if>` de más, que no se toca)."""
    ruta = LIENZO / f"{nombre}.dc.html"
    antes = ruta.read_bytes().decode("utf-8")
    saldo = lambda x: x.count("<sc-if") - x.count("</sc-if>")
    assert saldo(t) == saldo(antes), nombre
    crlf = b"\r\n" in ruta.read_bytes()
    ruta.write_bytes((t.replace("\n", "\r\n") if crlf else t).encode("utf-8"))


def sumar_estados(t, nuevos):
    """Suma `nuevos` al final del Tweak «estado» y a su `renderVals` (`const k = [...].indexOf(...)`, `eN: k === N`)."""
    m = re.search(r'"estado":\{"editor":"enum","options":\[([^\]]*)\]', t)
    assert m
    antes = json.loads("[" + m.group(1) + "]")
    despues = antes + nuevos
    lista = lambda xs, sep: sep.join(json.dumps(x, ensure_ascii=False) for x in xs)
    t = t[:m.start(1)] + lista(despues, ",") + t[m.end(1):]
    t = rep(t, f"const k = [{lista(antes, ', ')}]", f"const k = [{lista(despues, ', ')}]")
    r = re.search(r"return \{ si: true, no: false, e0: k === 0(?:, e\d+: k === \d+)* \};", t)
    assert r
    claves = ", ".join(f"e{n}: k === {n}" for n in range(len(despues)))
    t = t[:r.start()] + "return { si: true, no: false, " + claves + " };" + t[r.end():]
    return t, [f"e{n}" for n in range(len(antes), len(despues))]


def clonar(t, var, cambiar):
    """Clona el estado `e0` como `var`, le aplica `cambiar` y lo deja después del último estado."""
    i, j = rango_bloque(t, "e0")
    bloque = re.sub(r'^<sc-if value="\{\{e0\}\}" hint-placeholder-val="\{\{(si|no)\}\}">',
                    '<sc-if value="{{' + var + '}}" hint-placeholder-val="{{no}}">', t[i:j], count=1)
    assert bloque.startswith('<sc-if value="{{' + var + '}}"'), var
    ultimo = max(int(n) for n in re.findall(r'<sc-if value="\{\{e(\d+)\}\}"', t))
    fin = rango_bloque(t, f"e{ultimo}")[1]
    return t[:fin] + cambiar(bloque) + t[fin:]


def tope_mes(b):
    return rep(b, TOPE_DIA, TOPE_MES)


def a_guardadas(b):
    """La conversación abierta pasa de «Recientes» a «Guardadas», arriba, y sigue abierta."""
    assert b.count('<div class="as-it on">') == 1
    m = re.search(r'<div class="as-it on">.*?</span></div>', b)
    b = b[:m.start()] + b[m.end():]
    return rep(b, '<div class="as-gr">Guardadas</div>', '<div class="as-gr">Guardadas</div>' + m.group(0))


def guardada_compu(columna=lambda b: b):
    def cambiar(b):
        b = a_guardadas(b)
        assert b.count('<div class="as-pie">') == 1
        i = b.index('<div class="as-pie">')
        j = b.index("</section>", i)
        assert "as-franja" in b[i:j] and j - i < 3000, j - i
        b = b[:i] + b[j:]
        b = rep(b, '<section class="as-chat" aria-label="Asistente"><div class="as-hilo">',
                '<section class="as-chat" aria-label="Asistente">' + CARTEL + '<div class="as-hilo">')
        return columna(b)
    return cambiar


def guardada_tel(columna=lambda b: b):
    def cambiar(b):
        assert b.count('<div class="as-tpie">') == 1
        i = b.index('<div class="as-tpie">')
        j = b.index('<nav class="ap-nav"', i)
        assert "as-franja" in b[i:j] and j - i < 3000, j - i
        b = b[:i] + b[j:]
        b = rep(b, '<div class="as-tcuerpo">', CARTEL + '<div class="as-tcuerpo">')
        return columna(b)
    return cambiar


def con_quien_invito(b):
    """Personal: la primera respuesta dice quién te invitó a cada organización."""
    return rep(b, '<thead><tr><th>Organización</th><th>Estado</th></tr></thead><tbody><tr><td>Grupo Delta</td>'
                  '<td>Activa</td></tr><tr><td>Beta S.R.L.</td><td>Suspendida</td></tr>',
               '<thead><tr><th>Organización</th><th>Estado</th><th>Te invitó</th></tr></thead><tbody><tr>'
               '<td>Grupo Delta</td><td>Activa</td><td>Martín Gómez</td></tr><tr><td>Beta S.R.L.</td>'
               '<td>Suspendida</td><td>Sofía Herrera</td></tr>')


def con_quien_la_registro(b):
    """Plataforma: la primera respuesta dice quién registró cada organización."""
    return rep(b, '<thead><tr><th>Organización</th><th>Se registró</th></tr></thead><tbody><tr><td>Gamma S.A.</td>'
                  '<td>27/09/2026</td></tr><tr><td>Épsilon S.R.L.</td><td>26/09/2026</td></tr>',
               '<thead><tr><th>Organización</th><th>Quién la registró</th><th>Se registró</th></tr></thead><tbody>'
               '<tr><td>Gamma S.A.</td><td>Andrés Vidal</td><td>27/09/2026</td></tr><tr><td>Épsilon S.R.L.</td>'
               '<td>Carla Ruiz</td><td>26/09/2026</td></tr>')


def asistente(t, estados, tel):
    """Suma `estados` [(nombre, cambiar)] a un tablero del asistente, clonados de su primer estado."""
    t, vars_ = sumar_estados(t, [n for n, _ in estados])
    for var, (_, cambiar) in zip(vars_, estados):
        t = clonar(t, var, cambiar)
    return marcar(t, MARCA, CSS_TEL if tel else CSS_COMPU)


# ------------------------------------------------------------------------------------------------------------ tableros
CAMPO_ORG = ('<div class="w-cmp"><span class="rt">Tope del mes por organización</span><div class="ct as-din">'
             '<span class="as-pre">USD</span><span>100</span></div></div>')
CAMPO_PERSONAS = ('<div class="w-cmp"><span class="rt">Tope del mes de todas las personas</span><div class="ct as-din">'
                  '<span class="as-pre">USD</span><span>50</span></div></div>')


def config_compu(t):
    """Los dos topes en dólares, uno al lado del otro, en el renglón de abajo de las consultas por día."""
    t = rep(t, '<input class="ct" type="number" aria-label="Consultas por persona por día" value="50"></div>' + CAMPO_ORG,
            '<input class="ct" type="number" aria-label="Consultas por persona por día" value="50"></div>'
            '<span aria-hidden="true"></span>' + CAMPO_ORG + CAMPO_PERSONAS)
    return marcar(t, MARCA)


def config_tel(t):
    org = ('<div class="ap-cmp"><span class="rt"><span>Tope del mes por organización</span></span><div class="ct as-din">'
           '<span class="as-pre">USD</span><span>100</span></div></div>')
    personas = org.replace("Tope del mes por organización", "Tope del mes de todas las personas").replace(
        "<span>100</span>", "<span>50</span>")
    return marcar(rep(t, org, org + personas), MARCA)


def uso_compu(t):
    """La fila «Personas» muestra su tope con la barra, como las organizaciones (US$ 8,30 de US$ 50,00)."""
    t = rep(t, '<span class="as-num">US$ 8,30</span><span class="as-gris">—</span>',
            '<span class="as-num">US$ 8,30</span><span class="as-mini"><span class="as-barra"><span class="p17"></span>'
            '</span><span>de US$ 50,00</span></span>')
    return marcar(t, MARCA, ".as-barra .p17 { width: 17%; }\n")


TABLEROS = {
    "Plat-Asistente-Config": config_compu,
    "M-Plat-Asistente-Config": config_tel,
    "Plat-Asistente-Uso": uso_compu,
    "Asistente-Personal-Base2": lambda t: asistente(
        t, [("Tope del mes", tope_mes), (GUARDADA, guardada_compu(con_quien_invito))], tel=False),
    "M-Asistente-Personal-Base2": lambda t: asistente(
        t, [("Tope del mes", tope_mes), (GUARDADA, guardada_tel(con_quien_invito))], tel=True),
    "Asistente-Org-Base2": lambda t: asistente(t, [(GUARDADA, guardada_compu())], tel=False),
    "M-Asistente-Org-Base2": lambda t: asistente(t, [(GUARDADA, guardada_tel())], tel=True),
    "Asistente-Plat-Base2": lambda t: asistente(t, [(GUARDADA, guardada_compu(con_quien_la_registro))], tel=False),
    "M-Asistente-Plat-Base2": lambda t: asistente(t, [(GUARDADA, guardada_tel(con_quien_la_registro))], tel=True),
}


def main():
    for nombre, cambiar in TABLEROS.items():
        t = leer(nombre)
        if MARCA in t:
            print("ya estaba:", nombre)
            continue
        escribir(nombre, cambiar(t))
        print("listo:", nombre)


if __name__ == "__main__":
    main()
