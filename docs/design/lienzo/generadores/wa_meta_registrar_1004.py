"""Escribe `canvas-wa-meta.json`, el índice del lienzo aparte «Propuesta · Estados de WhatsApp que manda Meta» (KAN-42,
KAN-88, KAN-52 y KAN-109). Los tableros `-Meta` son copias de los de siempre con los estados nuevos primero; los escriben
`wa_meta_numeros_1004.py`, `wa_meta_avisos_1004.py` y `wa_meta_difusiones_1004.py`. Toma el título de cada tablero de su
`<title>` y el sistema de diseño de `canvas.json`. Se puede volver a correr."""
import json
import re
from pathlib import Path

LIENZO = Path(__file__).resolve().parent.parent
PAGINA = "propuesta-wa-meta"

# (compu, teléfono) por fila; cada par ocupa 1440 + 80 + 390 y lo separan 160.
FILAS = [
    [("WA-Admin-Meta", "M-WA-Admin-Meta"), ("WA-Alta-Elegir-Meta", "M-WA-Alta-Elegir-Meta"), ("Plat-WA-Numero-Meta", "M-Plat-WA-Numero-Meta")],
    [("Inicio-Org-Meta", "M-Inicio-Org-Meta"), ("WA-Chats-Meta", "M-WA-Conversacion-Meta"),
     ("WA-Difusiones-Meta", "M-WA-Difusiones-Meta"), ("WA-Contactos-Importar-Meta", "M-WA-Contactos-Importar-Meta")],
]
NOTA_W = 620
X0 = NOTA_W + 80
PASO = 1440 + 80 + 390 + 160
ALTO_FILA = 900 + 160

NOTA = """Propuesta · Estados de WhatsApp que manda Meta, para aprobar (KAN-42, KAN-88, KAN-52 y KAN-109). Cada tablero es una copia del de siempre con los estados nuevos primero en «estado»; los de siempre siguen detrás, para comparar. Está aparte porque el lienzo principal no admite más archivos: al aprobarse, los estados nuevos pasan a los tableros de siempre.

1. Reconectar (KAN-42 y KAN-88). Si Meta deja de aceptar el permiso de un número, el número queda «Para reconectar»: en Números y en Plataforma con su (i) y «Reconectar» en el ⋮, en Chats donde se escribe y en «Para resolver». Reconectar abre la ventana de Meta y actualiza el permiso del mismo número: sigue con su bot y sus chats.

2. Difusión pausada (KAN-88). Si el número no puede mandar (para reconectar, sin medio de pago o restringido por Meta), la difusión queda «Pausada» con su motivo en la (i), en lugar de quedar «Programada» o «Enviando».

3. Calidad y restricciones (KAN-52). Números suma la columna «Calidad» (Alta, Media o Baja, como la informa Meta) y el estado «Restringido por Meta», que pausa las difusiones y va a «Para resolver». La calidad baja sola no va.

4. Elegí qué número conectar (KAN-109). En el alta de Coexistencia, si la cuenta de Meta tiene más de un número, se elige cuál; el que ya está conectado va apagado. Si Meta rechaza el registro por la verificación en dos pasos (133005), el error lo dice y da los pasos.

Preguntas, dibujadas con la recomendada:
A. Al resolverse el número, una difusión pausada: queda pausada hasta que alguien toca «Reanudar» (recomendada: una promo puede quedar vieja) o sigue sola.
B. Importar contactos con «Sí» en «Acepta promociones»: una casilla sin marcar que confirma el consentimiento; sin marcarla, entran como «Sin respuesta» (recomendada), o casilla obligatoria para importar, o sin casilla, como hoy."""


def titulo(tablero):
    texto = (LIENZO / f"{tablero}.dc.html").read_text(encoding="utf-8")
    return re.search(r"<title>(.*?)</title>", texto, re.S).group(1).strip()


def main():
    principal = json.loads((LIENZO / "canvas.json").read_text(encoding="utf-8"))
    tableros, orden = {}, []
    for f, fila in enumerate(FILAS):
        for c, (compu, tel) in enumerate(fila):
            x, y = X0 + c * PASO, f * ALTO_FILA
            for nombre, dx, w, h in ((compu, 0, 1440, 900), (tel, 1440 + 80, 390, 844)):
                archivo = f"{nombre}.dc.html"
                tableros[archivo] = {"x": x + dx, "y": y, "w": w, "h": h, "title": titulo(nombre), "page": PAGINA,
                                     "is_interactive": True}
                orden.append(archivo)
    canvas = {
        "v": 3,
        "createdOnFiles": {"v": 1, "at": "2026-11-29T20:00:00Z"},
        "title": "Propuesta · Estados de WhatsApp que manda Meta",
        "launch": {"view": "canvas", "page": PAGINA},
        "pages": [{"id": PAGINA, "name": "Propuesta · Estados de WhatsApp que manda Meta"}],
        "boards": tableros,
        "order": orden,
        "notes": {PAGINA: {"color": "blue", "page": PAGINA, "text": NOTA, "w": NOTA_W, "x": 0, "y": 0}},
        "designSystems": principal["designSystems"],
    }
    (LIENZO / "canvas-wa-meta.json").write_text(json.dumps(canvas, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("canvas-wa-meta.json:", len(tableros), "tableros")


if __name__ == "__main__":
    main()
