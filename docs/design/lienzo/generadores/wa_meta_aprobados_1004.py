"""Pasa a los tableros de siempre los estados de WhatsApp que manda Meta (KAN-42, KAN-88, KAN-52 y KAN-109), que el
usuario aprobó el 2026-11-29 con lo que recomendó Diseño (decisión 289 de la hoja de ruta; v190).

Parte de las copias `-Meta` de la propuesta y de los tableros de siempre tal como estaban en `1ae92c36`, así que se
puede volver a correr. A cada tablero de siempre le deja la copia entera (sus estados de siempre y los nuevos), con su
título, su estado por defecto y sus estados de siempre primero, y los nuevos detrás, en el orden de la propuesta."""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from estados_util import leer_de_commit, ordenar_opciones  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")
LIENZO = Path(__file__).resolve().parent.parent
COMMIT = "1ae92c36"

# copia de la propuesta → tablero de siempre, y el Tweak de sus estados
PARES = [
    ("WA-Admin-Meta", "WA-Admin", "estado"),
    ("M-WA-Admin-Meta", "M-WA-Admin", "estado"),
    ("WA-Alta-Elegir-Meta", "WA-Alta", "estado"),
    ("M-WA-Alta-Elegir-Meta", "M-WA-Alta", "estado"),
    ("Plat-WA-Numero-Meta", "Plat-WA-Numero", "estado"),
    ("M-Plat-WA-Numero-Meta", "M-Plat-WA-Numero", "estado"),
    ("Inicio-Org-Meta", "Inicio-Org", "pendientes"),
    ("M-Inicio-Org-Meta", "M-Inicio-Org", "pendientes"),
    ("WA-Chats-Meta", "WA-Chats", "estado"),
    ("M-WA-Conversacion-Meta", "M-WA-Conversacion", "estado"),
    ("WA-Difusiones-Meta", "WA-Difusiones-Base2", "estado"),
    ("M-WA-Difusiones-Meta", "M-WA-Difusiones", "estado"),
    ("WA-Contactos-Importar-Meta", "WA-Contactos-Importar", "estado"),
    ("M-WA-Contactos-Importar-Meta", "M-WA-Contactos-Importar", "estado"),
]


def tweak(t, prop):
    """Las opciones y el valor por defecto del Tweak `prop`."""
    m = re.search(r'"' + re.escape(prop) + r'":\{"editor":"enum","options":\[([^\]]*)\],"default":("[^"]*")', t)
    assert m, prop
    return json.loads("[" + m.group(1) + "]"), json.loads(m.group(2))


def variables(t):
    """Nombre del estado → la variable de `renderVals` que lo activa (`e3: e === "…",`)."""
    return {nombre: var for var, nombre in re.findall(r'\b(\w+): \w+ === "([^"]+)",', t)}


def poner_por_defecto(t, prop, antes, ahora):
    """Cambia el estado por defecto de `antes` a `ahora`: el Tweak, el `??` de `renderVals` y los `hint-placeholder-val`."""
    m = re.search(r'("' + re.escape(prop) + r'":\{"editor":"enum","options":\[[^\]]*\],"default":)"[^"]*"', t)
    t = t[:m.start()] + m.group(1) + json.dumps(ahora, ensure_ascii=False) + t[m.end():]
    p = re.escape(prop)
    patron = r"(this\.props\." + p + r" \?\? )" + re.escape(json.dumps(antes, ensure_ascii=False))
    if len(re.findall(patron, t)) == 1:
        t = re.sub(patron, lambda k: k.group(1) + json.dumps(ahora, ensure_ascii=False), t)
        vs = variables(t)
    else:
        # El Inicio no tiene `e`: cada estado es `var: this.props.pendientes === '…'`, y el de por defecto lleva el `??`.
        a, b = re.escape(antes), re.escape(ahora)
        m_a = re.search(r"(\w+): \(this\.props\." + p + r" \?\? '" + a + r"'\) === '" + a + r"',", t)
        m_b = re.search(r"(\w+): this\.props\." + p + r" === '" + b + r"',", t)
        assert m_a and m_b, (prop, antes, ahora)
        vs = {antes: m_a.group(1), ahora: m_b.group(1)}
        t = t.replace(m_a.group(0), f"{m_a.group(1)}: this.props.{prop} === '{antes}',")
        t = t.replace(m_b.group(0), f"{m_b.group(1)}: (this.props.{prop} ?? '{ahora}') === '{ahora}',")
    for nombre, valor in ((antes, "no"), (ahora, "si")):
        var = vs[nombre]
        patron = r'(<sc-if value="\{\{' + re.escape(var) + r'\}\}" hint-placeholder-val="\{\{)(si|no)(\}\}")'
        assert re.search(patron, t), var
        t = re.sub(patron, lambda k: k.group(1) + valor + k.group(3), t)
    return t


def pasar(meta, siempre, prop):
    copia = leer_de_commit(meta, COMMIT)
    base = leer_de_commit(siempre, COMMIT)
    titulo = re.search(r"<title>.*?</title>", base, re.S).group(0)
    opciones_base, defecto_base = tweak(base, prop)
    opciones_copia, defecto_copia = tweak(copia, prop)
    faltan = [o for o in opciones_base if o not in opciones_copia]
    assert not faltan, (meta, faltan)
    nuevas = [o for o in opciones_copia if o not in opciones_base]
    t = re.sub(r"<title>.*?</title>", lambda _: titulo, copia, count=1, flags=re.S)
    t = ordenar_opciones(t, opciones_base + nuevas, prop)
    if defecto_copia != defecto_base:
        t = poner_por_defecto(t, prop, defecto_copia, defecto_base)
    assert "para aprobar" not in t.split("</title>")[0], meta
    (LIENZO / f"{siempre}.dc.html").write_text(t, encoding="utf-8")
    print(f"{siempre}: {len(nuevas)} estados nuevos, por defecto «{defecto_base}»")


def main():
    for meta, siempre, prop in PARES:
        pasar(meta, siempre, prop)


if __name__ == "__main__":
    main()
