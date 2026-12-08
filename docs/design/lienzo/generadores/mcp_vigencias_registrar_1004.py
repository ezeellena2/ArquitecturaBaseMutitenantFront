"""Escribe `canvas-mcp.json`, el índice del lienzo aparte «Propuesta · Vigencias e integraciones MCP» (pedido del 2026-12-08): los
tableros nuevos (`mcp_vigencias_1004.py`) y las copias `-MCP` de los de siempre que cambian (`mcp_vigencias_copias_1004.py`), cada
pantalla de la compu con su teléfono al lado. Toma el título de cada tablero de su `<title>`, la medida de su Tweak (`$preview`) y el
sistema de diseño de `canvas.json`. Se puede volver a correr."""
import json
import re
from pathlib import Path

LIENZO = Path(__file__).resolve().parent.parent
PAGINA = "propuesta-mcp"
NOMBRE = "Propuesta · Vigencias e integraciones MCP"
NOTA_W = 620
X0 = NOTA_W + 80
SEP = 160

FILAS = [
    # Plataforma: la vigencia máxima de la cola de salida y el plazo de los comentarios (KAN-475, D6 de KAN-341).
    [("Config-Plat-MCP", "M-Config-Plat-MCP")],
    # La organización: Configuración › Integraciones (KAN-341 F0).
    [("MCP-Integraciones-Org", "M-MCP-Integraciones-Org"), ("MCP-Integracion-Alta", "M-MCP-Integracion-Alta"),
     ("MCP-Integracion-Secreto", "M-MCP-Integracion-Secreto"), ("MCP-Integracion-Rotar", "M-MCP-Integracion-Rotar"),
     ("MCP-Integracion-Baja", "M-MCP-Integracion-Baja"), ("MCP-Integracion-Comentarios", "M-MCP-Integracion-Comentarios")],
    # La organización: Configuración › Conexiones MCP (KAN-476, ADR 0079).
    [("MCP-Cliente", "M-MCP-Cliente"), ("MCP-Cliente-Alta", "M-MCP-Cliente-Alta"), ("MCP-Cliente-Probar", "M-MCP-Cliente-Probar")],
    # Plataforma: la ficha de la organización; y el aviso de la campana.
    [("Organizacion-MCP", "M-Organizacion-MCP"), ("Campana-MCP", "M-Campana-MCP")],
    # Los permisos.
    [("Rol-MCP", "M-Rol-MCP"), ("Cuenta-Plat-MCP", "M-Cuenta-Plat-MCP")],
]

NOTA = """Propuesta · Vigencias e integraciones MCP, para aprobar (2026-12-08). Cada pantalla de la compu tiene su teléfono al lado y sus estados en el Tweak. Está aparte porque el lienzo principal no admite más archivos: al aprobarse, pasa a los tableros de siempre.

1. Configuración de Plataforma (fila de arriba, KAN-475). La zona «Vigencia máxima de la cola de salida», con la regla de siempre (motivo, «Confirmá que sos vos», 409 y solo lectura): bot 15 minutos; chat y plantillas 24 horas (vence antes si se cierra la ventana de 24 horas de Meta); difusiones 24 horas desde el envío programado; avisos de cuenta y alertas 24 horas; avisos legales de baja o cierre 72 horas. Los códigos de ingreso, las invitaciones y los Flows no entran. En «Privacidad y retención», los comentarios de las integraciones: 90 días.

2. Integraciones (segunda fila, `integrations.manage`, módulo `integrations`). En Configuración de la organización, la zona con cada credencial (Activa, Vencida, De baja), el alta (roles sin el Dueño y vencimiento de 30, 90, 180 o 365 días), el secreto `abmi_…` una sola vez con la dirección y el encabezado, rotar, dar de baja y la ficha con los comentarios del agente.

3. Conexiones MCP (tercera fila, `mcp.manage`, módulo `mcp-client`). Los servidores MCP de afuera que consulta el asistente: la lista (Activa, Pausada, Esquema cambiado, No responde), el alta y la edición con la credencial que no se vuelve a ver, y «Probar y aprobar herramientas» (solo las de lectura; prueba exitosa, sin conexión, dirección no permitida y esquema cambiado).

4. Plataforma y avisos (cuarta fila). En la ficha de la organización, las pestañas «Integraciones» (crear, rotar y dar de baja, con motivo; el secreto una vez; el módulo apagado) y «Conexiones MCP» (agregar o editar a pedido, pausar, reactivar y borrar, con motivo), y las dos filas en Módulos. La campana avisa siete días antes de que venza una integración.

5. Los permisos (fila de abajo). «Integraciones» y «Conexiones MCP» en los roles de la organización, e «Integraciones» (ver y administrar) en los permisos de un operador."""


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
    (LIENZO / "canvas-mcp.json").write_text(json.dumps(canvas, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("ok canvas-mcp.json:", len(tableros), "tableros")


if __name__ == "__main__":
    main()
