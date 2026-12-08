"""Escribe `canvas-bx.json`, el índice del lienzo aparte «Propuesta · Bases externas» (pedido del 2026-12-08): los tableros
nuevos del módulo `external-databases` (`bases_externas_1004.py`) y las copias `-BX` de los de siempre que cambian
(`bases_externas_copias_1004.py`), cada pantalla de la compu con su teléfono al lado. Toma el título de cada tablero de su
`<title>`, la medida de su Tweak (`$preview`) y el sistema de diseño de `canvas.json`. Se puede volver a correr."""
import json
import re
from pathlib import Path

LIENZO = Path(__file__).resolve().parent.parent
PAGINA = "propuesta-bx"
NOMBRE = "Propuesta · Bases externas"
NOTA_W = 620
X0 = NOTA_W + 80
SEP = 160

FILAS = [
    # La organización: /org/configuracion › Bases externas.
    [("BX-Configuracion", "M-BX-Configuracion"), ("BX-Conexion", "M-BX-Conexion"), ("BX-Probar", "M-BX-Probar")],
    # Plataforma: la ficha de la organización, una consulta declarada y las cuentas de Cloudflare.
    [("Organizacion-BX", "M-Organizacion-BX"), ("Plat-BX-Consulta", "M-Plat-BX-Consulta"), ("Config-Plat-BX", "M-Config-Plat-BX")],
    # Los permisos.
    [("Rol-BX", "M-Rol-BX"), ("Cuenta-Plat-BX", "M-Cuenta-Plat-BX")],
]

NOTA = """Propuesta · Bases externas, para aprobar (2026-12-08). Todas las pantallas del módulo `external-databases`: una organización conecta bases SQL Server de solo lectura por un túnel de Cloudflare, y los catálogos y el asistente las leen con las consultas que declara Plataforma. Cada pantalla de la compu tiene su teléfono al lado y sus estados en el Tweak. Está aparte porque el lienzo principal no admite más archivos: al aprobarse, pasa a los tableros de siempre.

1. La organización (fila de arriba, `externaldatabases.manage`). En Configuración, la zona «Bases externas» con cada conexión y su estado (Activa, Pendiente de instalar, Pausada, Suspendida por Plataforma, No responde, Llave vencida) y su ⋮; en el teléfono, su pantalla. El alta y la edición, con los dos modos: «Túnel propio» (lo que hace falta, sus datos y sus errores) y «Túnel de la plataforma» (apagado con su motivo si Plataforma no lo habilitó; «Crear túnel» y el comando que se ve una vez, y qué hacer si ya hay otro servicio Cloudflared). Los secretos guardados no se vuelven a ver: se reemplazan. «Probar conexión» con cada resultado.

2. Plataforma (fila del medio). En la ficha de la organización, las pestañas «Bases externas» (habilitar el túnel de la plataforma y las conexiones a pedido: agregar, editar, suspender, reactivar y dar de baja) y «Consultas» (las consultas SELECT declaradas); todo pide motivo y queda en el historial de la organización. Una consulta, con su SQL revisado, sus parámetros, dónde se ofrece y su prueba. En Configuración, las cuentas de Cloudflare con sus llaves en uso (de 50 por cuenta).

3. Los permisos (fila de abajo). «Bases externas» en los roles de la organización y en los permisos de un operador («Administrar bases externas» y «Declarar consultas»), y la fila del módulo en Módulos de la ficha."""


def titulo(tablero):
    texto = (LIENZO / f"{tablero}.dc.html").read_text(encoding="utf-8")
    return re.search(r"<title>(.*?)</title>", texto, re.S).group(1).strip()


def medida(tablero):
    texto = (LIENZO / f"{tablero}.dc.html").read_text(encoding="utf-8")
    props = json.loads(re.search(r"data-props='([^']*)'", texto).group(1))
    return props["$preview"]["width"], props["$preview"]["height"]


def main():
    principal = json.loads((LIENZO / "canvas.json").read_text(encoding="utf-8"))
    tableros, orden, y = {}, [], 0
    for fila in FILAS:
        x, alto = X0, 0
        for grupo in fila:
            for nombre in grupo:
                archivo = f"{nombre}.dc.html"
                if not (LIENZO / archivo).exists():
                    raise SystemExit(f"falta {archivo}")
                w, h = medida(nombre)
                tableros[archivo] = {"x": x, "y": y, "w": w, "h": h, "title": titulo(nombre), "page": PAGINA, "is_interactive": True}
                orden.append(archivo)
                x += w + 80
                alto = max(alto, h)
            x += SEP - 80
        y += alto + SEP
    canvas = {
        "v": 3,
        "createdOnFiles": {"v": 1, "at": "2026-12-08T20:00:00Z"},
        "title": NOMBRE,
        "launch": {"view": "canvas", "page": PAGINA},
        "pages": [{"id": PAGINA, "name": NOMBRE}],
        "boards": tableros,
        "order": orden,
        "notes": {PAGINA: {"color": "blue", "page": PAGINA, "text": NOTA, "w": NOTA_W, "x": 0, "y": 0}},
        "designSystems": principal["designSystems"],
    }
    (LIENZO / "canvas-bx.json").write_text(json.dumps(canvas, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("ok canvas-bx.json:", len(tableros), "tableros")


if __name__ == "__main__":
    main()
