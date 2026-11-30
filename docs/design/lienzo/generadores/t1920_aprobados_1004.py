"""Pasa a los tableros de siempre lo que el usuario aprobó el 2026-11-29 de las decisiones 290, 291 y 292 (decisión 306
de la hoja de ruta; v191): sin permiso dentro de la app, la pieza de etiqueta y valor `.ev`, las tarjetas del chat del
asistente y contraer el menú con un panel abierto.

Parte de las copias `-T1920` de la propuesta y de los tableros de siempre tal como estaban en `ec8b305c`, así que se
puede volver a correr. A cada tablero de siempre le deja la copia entera (lo que cambió y lo que no), con su título, su
estado por defecto y sus estados de siempre primero, y los nuevos detrás, en el orden de la propuesta. Los tableros sin
Tweak (`Criterio-Menus`, `Criterio-Tablas`) solo recuperan su título; sus altos nuevos van en `canvas.json` con
`--registrar`."""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from estados_util import leer_de_commit, ordenar_opciones  # noqa: E402
from wa_meta_aprobados_1004 import poner_por_defecto, tweak  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")
LIENZO = Path(__file__).resolve().parent.parent
COMMIT = "ec8b305c"
SUFIJO = "-T1920"
ALTOS = {"Criterio-Menus": 3491, "Criterio-Tablas": 5180}


def copias():
    salida = sorted(p.name[: -len(SUFIJO + ".dc.html")] for p in LIENZO.glob(f"*{SUFIJO}.dc.html"))
    if salida:
        return salida
    import subprocess
    lista = subprocess.run(["git", "ls-tree", "--name-only", COMMIT, "docs/design/lienzo/"], cwd=LIENZO,
                           capture_output=True, check=True, text=True, encoding="utf-8").stdout.split()
    return sorted(Path(n).name[: -len(SUFIJO + ".dc.html")] for n in lista if n.endswith(SUFIJO + ".dc.html"))


def prop_del_tweak(t):
    """El Tweak de estados de la copia: el primer enum, salvo `pendientes` (el del Inicio, que no cambia)."""
    nombres = re.findall(r'"(\w+)":\{"editor":"enum"', t)
    nombres = [n for n in nombres if n != "pendientes"]
    return nombres[0] if nombres else None


def por_defecto_con_comillas(t, prop, antes, ahora):
    """Para los tableros que leen el estado con `this.props.<prop> ?? '…'` entre comillas simples y lo pasan por una
    función (`Asistente-Org`): cambia el Tweak y cada `??`; los `hint-placeholder-val` quedan como están, porque solo
    se ven mientras carga."""
    m = re.search(r'("' + re.escape(prop) + r'":\{"editor":"enum","options":\[[^\]]*\],"default":)"[^"]*"', t)
    t = t[:m.start()] + m.group(1) + json.dumps(ahora, ensure_ascii=False) + t[m.end():]
    for q in ("'", '"'):
        viejo = f"this.props.{prop} ?? {q}{antes}{q}"
        if viejo in t:
            return t.replace(viejo, f"this.props.{prop} ?? {q}{ahora}{q}")
    raise AssertionError((prop, antes))


def pasar(siempre):
    copia = leer_de_commit(siempre + SUFIJO, COMMIT)
    base = leer_de_commit(siempre, COMMIT)
    titulo = re.search(r"<title>.*?</title>", base, re.S).group(0)
    t = re.sub(r"<title>.*?</title>", lambda _: titulo, copia, count=1, flags=re.S)
    prop = prop_del_tweak(base)
    if prop:
        opciones_base, defecto_base = tweak(base, prop)
        opciones_copia, defecto_copia = tweak(copia, prop)
        faltan = [o for o in opciones_base if o not in opciones_copia]
        assert not faltan, (siempre, faltan)
        nuevas = [o for o in opciones_copia if o not in opciones_base]
        t = ordenar_opciones(t, opciones_base + nuevas, prop)
        if defecto_copia != defecto_base:
            try:
                t = poner_por_defecto(t, prop, defecto_copia, defecto_base)
            except (AssertionError, KeyError):
                t = por_defecto_con_comillas(t, prop, defecto_copia, defecto_base)
        detalle = f"{len(nuevas)} estados nuevos, por defecto «{defecto_base}»"
    else:
        detalle = "sin Tweak"
    assert "para aprobar" not in t.split("</title>")[0], siempre
    (LIENZO / f"{siempre}.dc.html").write_text(t, encoding="utf-8")
    print(f"{siempre}: {detalle}")


def registrar(ruta):
    canvas = json.loads(ruta.read_text(encoding="utf-8"))
    for nombre, alto in ALTOS.items():
        canvas["boards"][f"{nombre}.dc.html"]["h"] = alto
    ruta.write_text(json.dumps(canvas, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(ruta.name, "con los altos de", ", ".join(ALTOS))


def main():
    if "--registrar" in sys.argv:
        i = sys.argv.index("--canvas") + 1 if "--canvas" in sys.argv else None
        registrar(Path(sys.argv[i]) if i else LIENZO / "canvas.json")
        return
    for siempre in copias():
        pasar(siempre)


if __name__ == "__main__":
    main()
