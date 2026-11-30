"""Escribe `canvas-t1920.json`, el índice del lienzo aparte «Propuesta · Sin permiso, etiqueta y valor, tarjetas del chat y
menú» (decisiones 290, 291 y 292 de la hoja de ruta, tanda 1 de los traspasos 19 y 20). Los tableros `-T1920` son copias
de los de siempre con lo que cambia primero; los escriben `t1920_marco_1004.py`, `t1920_pieza_1004.py`,
`t1920_tarjetas_e25_1004.py` y `t1920_tarjetas_acciones_1004.py`. Toma el título de cada tablero de su `<title>`, el
alto del tablero de siempre en `canvas.json` (o el de ALTOS) y el sistema de diseño de `canvas.json`. Se puede volver a
correr."""
import json
import re
from pathlib import Path

LIENZO = Path(__file__).resolve().parent.parent
PAGINA = "propuesta-t1920"
SUFIJO = "-T1920"

# Cada fila es una lista de grupos; un grupo es la compu y su teléfono (o uno solo).
FILAS = [
    [("Error-Org", "M-Error-Org"), ("Asistente-Org-25", "M-Asistente-Org-25"),
     ("Asistente-Org-Acciones", "M-Asistente-Org-Acciones"), ("Asistente-Org", "M-Asistente-Org"),
     ("WA-Asistente-Probar", "M-WA-Asistente")],
    [],  # las pantallas con la pieza: se completan con PANTALLAS
    [("Criterio-Menus",), ("Criterio-Tablas",)],
]
PANTALLAS = [("Config-Plat-Base2", "M-Config-Plat-Base2"), ("Invitacion", "M-Invitacion"),
             ("FRM-Catalogo", "M-FRM-Catalogo", "M-FRM-Catalogo-Campos"),
             ("WA-Difusion-Resultados-Base2", "M-WA-Difusion-Resultados-Base2"), ("M-Filas-Base2",),
             ("FRM-Respuesta-19", "M-FRM-Respuesta-19")]  # grupos de la fila 2
ALTOS = {"Criterio-Menus": 3491, "Criterio-Tablas": 5180}

NOTA_W = 620
X0 = NOTA_W + 80
SEP = 160

NOTA = """Propuesta · Sin permiso, etiqueta y valor, tarjetas del chat y menú, para aprobar (decisiones 290, 291 y 292 del 2026-11-29, tanda 1 de los traspasos 19 y 20, con lo que eligió ArquitecturaBase: SP1-B, TC1-B a TC5-A y MC3-D). Las decisiones ya están tomadas: esto es cómo quedan en nuestras pantallas. Cada tablero es una copia del de siempre con lo que cambia primero en su Tweak; lo que no cambia sigue detrás, para comparar. Está aparte porque el lienzo principal no admite más archivos: al aprobarse, pasa a los tableros de siempre.

1. Sin permiso, dentro de la app (290). La pantalla conserva su dirección, el marco y su título (el de su entrada del menú, con «volver» si es hija) y muestra el vacío con «Volver al inicio»; en Inicio, sin botón. La 404 también va adentro. Un 403 al guardar vuelve a leer la pantalla: queda en solo lectura, o sin permiso. Un panel o un diálogo contesta en su lugar. Se va /sin-permiso.

2. Una sola pieza de etiqueta y valor (291, TC5-A). Una tabla de dos columnas con el dato en la columna teñida; dentro de una tarjeta, de una zona con banda o de una celda, de borde a borde. Reemplaza a los renglones sueltos y a los resúmenes grises. Está en «Criterio · Tablas y listas» y en las pantallas que la usan.

3. Las tarjetas del chat del asistente (291, TC1-B a TC4-A). La propuesta pierde el resumen gris y cierra con un pie del tono de la banda; la muestra de un catálogo o de una importación nombra cada columna («A · CUIT») y dice «Primeras 3 de 86 filas»; las preguntas de un formulario van en una tabla; las fuentes de una respuesta, en la misma tarjeta.

4. Contraer el menú con un panel abierto (292, MC3-D). «⋘» en el renglón de Inicio, contra el borde derecho; contraído, «⋙» debajo del ícono de Inicio. Se ven también con un panel abierto y reemplazan a la flecha redonda del borde. En el teléfono no cambia nada. Está en «Criterio · Menús y desplegables»."""


def titulo(tablero):
    texto = (LIENZO / f"{tablero}.dc.html").read_text(encoding="utf-8")
    return re.search(r"<title>(.*?)</title>", texto, re.S).group(1).strip()


def medida(base, principal):
    b = principal["boards"].get(f"{base}.dc.html")
    w = b["w"] if b else (390 if base.startswith("M-") else 1440)
    h = ALTOS.get(base) or (b["h"] if b else (844 if base.startswith("M-") else 900))
    return w, h


def main():
    principal = json.loads((LIENZO / "canvas.json").read_text(encoding="utf-8"))
    filas = [f if f else PANTALLAS for f in FILAS]
    tableros, orden, y = {}, [], 0
    for fila in filas:
        x, alto = X0, 0
        for grupo in fila:
            for base in grupo:
                nombre = base + SUFIJO
                if not (LIENZO / f"{nombre}.dc.html").exists():
                    raise SystemExit(f"falta {nombre}.dc.html")
                w, h = medida(base, principal)
                archivo = f"{nombre}.dc.html"
                tableros[archivo] = {"x": x, "y": y, "w": w, "h": h, "title": titulo(nombre), "page": PAGINA,
                                     "is_interactive": True}
                orden.append(archivo)
                x += w + 80
                alto = max(alto, h)
            x += SEP - 80
        if fila:
            y += alto + SEP
    sueltas = sorted(p.name for p in LIENZO.glob(f"*{SUFIJO}.dc.html") if p.name not in tableros)
    if sueltas:
        raise SystemExit("copias sin lugar en el índice: " + ", ".join(sueltas))
    canvas = {
        "v": 3,
        "createdOnFiles": {"v": 1, "at": "2026-11-29T23:00:00Z"},
        "title": "Propuesta · Sin permiso, etiqueta y valor, tarjetas del chat y menú",
        "launch": {"view": "canvas", "page": PAGINA},
        "pages": [{"id": PAGINA, "name": "Propuesta · Sin permiso, etiqueta y valor, tarjetas del chat y menú"}],
        "boards": tableros,
        "order": orden,
        "notes": {PAGINA: {"color": "blue", "page": PAGINA, "text": NOTA, "w": NOTA_W, "x": 0, "y": 0}},
        "designSystems": principal["designSystems"],
    }
    (LIENZO / "canvas-t1920.json").write_text(json.dumps(canvas, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("canvas-t1920.json:", len(tableros), "tableros")


if __name__ == "__main__":
    main()
