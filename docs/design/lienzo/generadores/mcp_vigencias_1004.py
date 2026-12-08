"""Propuesta · Vigencias e integraciones MCP (pedido del usuario del 2026-12-08; tanda 1 del encargo de Diseño). Escribe los
tableros nuevos, para aprobar en su lienzo aparte (el principal tiene 510 de sus 512 archivos):

- Configuración de Plataforma (`KAN-475` y la D6 de `KAN-341`): `Config-Plat-MCP` y `M-Config-Plat-MCP`, con la zona «Vigencia
  máxima de la cola de salida» (cinco plazos, regla 270: motivo, «Confirmá que sos vos», 409 y solo lectura) y el plazo de los
  comentarios de las integraciones en «Privacidad y retención». Parten del marco de `Config-Plat-Base2` (la página entera) con los
  diálogos de `Config-Plat`.
- El servidor MCP entrante (`KAN-341`, F0), en Configuración de la organización con `integrations.manage`:
  - `MCP-Integraciones-Org`: la zona «Integraciones», vacía y con datos, el ⋮ y la (i) de cada estado;
  - `MCP-Integracion-Alta`: nombre, descripción, vencimiento en la pieza (30, 90, 180 o 365 días) y roles como en Usuarios,
    sin el rol Dueño;
  - `MCP-Integracion-Secreto`: el secreto `abmi_…` una sola vez, con Copiar, la dirección `/mcp` y el encabezado;
  - `MCP-Integracion-Rotar` y `MCP-Integracion-Baja`: las confirmaciones;
  - `MCP-Integracion-Comentarios`: la ficha de una integración, con los comentarios del agente externo (D6).
- Las conexiones MCP salientes del asistente (`KAN-476`, ADR 0079), con `mcp.manage`:
  - `MCP-Cliente`: la zona «Conexiones MCP», vacía y con datos, pausar, reactivar y borrar;
  - `MCP-Cliente-Alta`: el alta y la edición, con el alcance en la pieza y la credencial que no se vuelve a ver;
  - `MCP-Cliente-Probar`: «Probar y aprobar herramientas», con cada resultado.

Cada uno con su teléfono (`M-*`). Las copias `-MCP` de los tableros de siempre (`Organizacion`, `Rol`, `Cuenta-Plat`, `Campana` y
sus teléfonos) las escribe `mcp_vigencias_copias_1004.py`, y `mcp_vigencias_registrar_1004.py` escribe `canvas-mcp.json`.

Usa las piezas de la propuesta de Bases externas (`bases_externas_1004.py`), para que las dos propuestas queden iguales, y escribe
las medidas de antes de la escala: termina con la pasada de las piezas (`traspaso10_piezas_1004.py --tableros …`; `--sin-piezas`
la saltea). Se puede volver a correr.
"""
import datetime
import pathlib
import re
import subprocess
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import base2_comun as b2  # noqa: E402
import bases_externas_1004 as bx  # noqa: E402
from base2_comun import (AD, ARO, NADA_T, SVG_ATEN, SVG_BORRAR, SVG_ERR, SVG_KEB, SVG_LAPIZ, SVG_OK, SVG_REENVIAR,  # noqa: E402
                         SVG_TILDE, campo, fin_div, lista, op, pk_tel, tarjeta, tip)

PROJ = bx.PROJ
APROBAR = bx.APROBAR
ORG = bx.ORG
EMPRESAS = bx.EMPRESAS
est, info, ev, boton, menu_org, dlg_org, confirmar_org, aviso_org = (bx.est, bx.info, bx.ev, bx.boton, bx.menu_org, bx.dlg_org,
                                                                     bx.confirmar_org, bx.aviso_org)
cmp_org, entrada, caja, tel, tcmp, tpicker, tzona = bx.cmp_org, bx.entrada, bx.caja, bx.tel, bx.tcmp, bx.tpicker, bx.tzona
SVG_MAS, SVG_PAUSA, SVG_PLAY, SVG_PROBAR, SVG_COPIAR, SVG_X_TEL = bx.SVG_MAS, bx.SVG_PAUSA, bx.SVG_PLAY, bx.SVG_PROBAR, bx.SVG_COPIAR, bx.SVG_X_TEL

HOY = datetime.date(2026, 12, 8)
DIRECCION = "https://arquitecturabase.ejemplo.com/mcp"


def vence(dias):
    return (HOY + datetime.timedelta(days=dias)).strftime("%d/%m/%Y")


def secreto(last4, prefijo="7Kq2xR9m"):
    cuerpo = "Zr4V1tXw8bN3pLq6sYc0dFh2jKm5nPq7rSt9uVw"[:39] + last4
    assert len(cuerpo) == 43, len(cuerpo)
    return f"abmi_{prefijo}_{cuerpo}"


def mono(x):
    return f'<code class="mc-code">{x}</code>'


# ---------------------------------------------------------------------------------------------------------------- datos
# Integraciones: (nombre, roles, últimos 4, clase, estado, por qué, vence, último uso). En orden de nombre (264).
INTEG = [
    ("Agente de compras", "Ventas en Delta Norte S.A.", "41c7", "ok", "Activa",
     "Vence en 6 días. Rotá el secreto antes del 14/12/2026 para que siga andando.", "14/12/2026", "08/12/2026, 09:05"),
    ("BI de ventas", "Auditor", "8f2a", "ok", "Activa", None, "08/03/2027", "08/12/2026, 14:32"),
    ("Conector de stock", "Ventas mayoristas, y Depósito en Delta Sur S.R.L.", "5b30", "ok", "Activa", None, "06/06/2027", None),
    ("ERP contable", "Recursos humanos", "c09e", "mal", "Vencida",
     "Venció el 01/12/2026, 00:00. Rotá el secreto para volver a usarla.", "01/12/2026", "30/11/2026, 23:58"),
    ("Tablero de gerencia", "Auditor", "77d1", "off", "De baja",
     "La dio de baja Lucía Fernández el 20/11/2026, 15:00. No se reactiva: para volver a conectar, creá otra.", None,
     "19/11/2026, 18:40"),
]
ROLES_ORG = [("Dueño", "Tiene todos los permisos de la organización."), ("Administración de personas", "Invita y edita personas y roles."),
             ("Auditor", "Ve los usuarios y la auditoría. No cambia nada."), ("Recursos humanos", "Invita, edita y da de baja usuarios."),
             ("Ventas", "Atiende a los clientes por WhatsApp."), ("Ventas mayoristas", "Atiende a los clientes mayoristas.")]
ROLES_EMP = [("Compras", "Pide y recibe mercadería."), ("Depósito", "Ve y mueve el stock."), ("Ventas", "Vende y factura.")]
SIN_DUENO = "Una integración no puede tener el rol Dueño."
VENCIMIENTOS = [30, 90, 180, 365]
# Comentarios del agente (D6): (tipo, herramienta, detalle, fecha). Lo más nuevo primero.
COMENTARIOS = [
    ("Le faltó algo", "org_users_v1", "Necesitaba filtrar los usuarios por fecha de alta y la herramienta no tiene ese filtro.",
     "08/12/2026, 14:35"),
    ("Error", "org_users_v1", "Pedí pageSize=200 y volvieron 50 filas. Probé con <limit>200</limit> en el pedido y tampoco cambió nada; "
     "si hay un tope, la descripción no lo dice.", "08/12/2026, 11:02"),
    ("Descripción confusa", "catalogoptions_edit_v1", "No queda claro si «target» es el nombre del catálogo o su identificador.",
     "07/12/2026, 16:48"),
    ("Resultado inesperado", "roles_edit_v1", "Sumé un permiso al rol Ventas, la respuesta dice que cambió y la versión sigue igual.",
     "06/12/2026, 10:20"),
    ("Otro", None, "Sería útil una herramienta para ver los formularios publicados.", "05/12/2026, 09:20"),
]
TIPOS = {"Le faltó algo": "missing", "Resultado inesperado": "unexpected", "Error": "error", "Descripción confusa": "unclear", "Otro": "other"}

# Conexiones MCP salientes: (nombre, dirección, alcance, herramientas, clase, estado, por qué, última verificación).
CONEX = [
    ("Catálogo de proveedores", "https://mcp.proveedores-delta.com.ar/mcp", "Toda la organización", "3 de 4", "ok", "Activa", None,
     "08/12/2026, 14:20"),
    ("Clima y rutas", "https://mcp.rutas.ejemplo.net/mcp", "Delta Norte S.A.", "2 de 2", "aten", "Pausada",
     "La pausó Lucía Fernández el 05/12/2026, 10:30. El asistente no la consulta hasta que la reactives.", "05/12/2026, 10:28"),
    ("Precios de la competencia", "https://api.precios.ejemplo.com/mcp", "Delta S.A.", "2 de 3", "aten", "Esquema cambiado",
     "El 08/12/2026, 09:15 cambió el esquema de «buscar_precio». Probala y aprobala de nuevo: hasta entonces el asistente no la usa.",
     "08/12/2026, 09:15"),
    ("Tickets de soporte", "https://soporte.delta.ejemplo.com/mcp", "Toda la organización", "6 de 6", "mal", "No responde",
     "No respondió el 08/12/2026, 13:50. El asistente no la consulta hasta que vuelva a responder: revisá el servidor y probala.",
     "08/12/2026, 13:50"),
]
# Herramientas de «Catálogo de proveedores»: (nombre, qué hace, clase, estado, por qué, aprobada, de lectura).
HERR = [
    ("buscar_proveedor", "Busca proveedores por nombre o CUIT.", "ok", "Aprobada", None, True, True),
    ("consultar_precio", "Devuelve el precio vigente de un artículo.", "ok", "Aprobada", None, True, True),
    ("crear_pedido", "Crea un pedido de compra.", "off", "Escribe datos", None, False, False),
    ("listar_pedidos", "Lista los pedidos abiertos de un proveedor.", "pend", "Sin aprobar", None, False, True),
    ("stock_proveedor", "El stock que informa el proveedor por artículo.", "ok", "Aprobada", None, True, True),
]
SOLO_LECTURA = "Escribe datos: el asistente solo usa herramientas de lectura."
HERR_PRECIOS = [
    ("actualizar_precio", "Cambia el precio de lista de un artículo.", "off", "Escribe datos", None, False, False),
    ("buscar_precio", "Busca el precio de un artículo en cada competidor.", "aten", "Cambió el esquema",
     "Ahora pide «moneda», que antes no pedía. Si la aprobás, el asistente la vuelve a usar con el esquema nuevo.", False, True),
    ("historial_precios", "El precio de un artículo en los últimos 90 días.", "ok", "Aprobada", None, True, True),
    ("listar_competidores", "Los competidores que sigue el servicio.", "ok", "Aprobada", None, True, True),
]
PRUEBA_OK = [("Servidor", "Proveedores Delta MCP 1.4.0"), ("Protocolo", "MCP 2025-06-18"),
             ("Herramientas", "5: 4 de lectura y 1 que escribe datos"), ("Probada", "08/12/2026, 14:35")]

# ---------------------------------------------------------------------------------------------------------------- estilos
CSS_MCP = """
/* Vigencias e integraciones MCP (propuesta del 2026-12-08). */
.bx-in.area { height: 76px; padding: 8px 12px; line-height: 1.45; resize: none; }
.w-body > .w-caja { flex-shrink: 0; }
.mc-code { font-family: ui-monospace, "Cascadia Mono", Consolas, monospace; font-size: 13px; }
.mc-det { white-space: pre-wrap; overflow-wrap: anywhere; }
.mc-cb { display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; width: 16px; height: 16px; border: 1.5px solid var(--borde2); border-radius: 3px; background: #fff; color: #fff; }
.mc-cb.on { background: var(--marca); border-color: var(--marca); }
.mc-cb.apag { background: var(--s3); border-color: var(--borde); }
.mc-cb svg { width: 12px; height: 12px; }
.bx-cmd .cb { flex: none; }
.p-dlg.mc-ancho { width: 600px; }
.mc-lado { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.bx-t .w-tr.mc-sin { color: var(--t3); }
.bx-t .w-tr .bx-env.mc-cbx { justify-content: flex-start; }
.b2-av { display: flex; align-items: center; gap: 10px; padding: 10px 14px; border: 1px solid var(--borde2); border-left: 3px solid oklch(0.72 0.15 70); border-radius: 3px; background: #fff; color: var(--t1); font-size: 14px; }
.b2-av > svg { flex: none; color: oklch(0.6 0.14 70); }
.b2-av .acc { margin-left: auto; color: var(--marca-tx); font-weight: 600; text-decoration: none; white-space: nowrap; }
"""

CSS_MCP_TEL = """
.mc-tlista .acc-tip { left: -150px !important; max-width: 290px; }
.mc-tlista .acc-tip::after { left: 154px !important; }
/* Vigencias e integraciones MCP en el teléfono. */
.mc-trow { display: flex; align-items: flex-start; gap: 12px; padding: 14px 16px; border-top: 1px solid var(--borde); background: #fff; }
.mc-trow:first-child { border-top: 0; }
.mc-trow .tx { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.mc-trow .tx b { font-family: ui-monospace, "Cascadia Mono", Consolas, monospace; font-size: 14.5px; font-weight: 600; }
.mc-trow .tx span { color: var(--t2); font-size: 14px; line-height: 1.4; }
.mc-trow .mc-cb { width: 22px; height: 22px; border-radius: 6px; margin-top: 1px; flex: none; }
.mc-trow .mc-cb svg { width: 15px; height: 15px; }
.mc-tlista { margin: 0 16px; border-radius: 14px; overflow: visible; box-shadow: 0 0 0 1px var(--borde); background: #fff; }
.mc-tlista .mc-trow:first-child { border-top-left-radius: 14px; border-top-right-radius: 14px; }
.mc-tlista .mc-trow:last-child { border-bottom-left-radius: 14px; border-bottom-right-radius: 14px; }
.mc-tcmd { display: flex; flex-direction: column; gap: 10px; padding: 12px; border: 1px solid var(--borde2); border-radius: 12px; background: var(--s2); }
.mc-tcmd code { font-family: ui-monospace, "Cascadia Mono", Consolas, monospace; font-size: 13.5px; line-height: 1.5; word-break: break-all; }
.mc-tcmd .cb { height: 44px; border-radius: 10px; justify-content: center; }
.ap-hoja.mc-alta { top: 44px; }
.mc-tdet { white-space: pre-wrap; overflow-wrap: anywhere; }
"""


def css(tel=False):
    return bx.css(tel) + CSS_MCP + (CSS_MCP_TEL if tel else "")


def tablero(base, nombre_tablero, titulo, cuerpos, estados, ancho, alto, tel=False):
    """Como `bx.tablero`, con los estilos de esta propuesta."""
    assert len(cuerpos) == len(estados), (nombre_tablero, len(cuerpos), len(estados))
    t = b2.tablero(base, titulo + APROBAR, css(tel), b2.por_estado(cuerpos), estados, ancho, alto)
    cab_base = (PROJ / f"{base}.dc.html").read_text(encoding="utf-8")
    propios = re.findall(r'<style data-b2="base2">(.*?)</style>', cab_base[:cab_base.index("</helmet>")], re.S)
    if propios:
        t = t.replace('<style data-b2="base2">', '<style data-bx="base">' + "".join(propios) + '</style>' + chr(10) + '<style data-b2="base2">', 1)
    assert t.count("<sc-if") == t.count("</sc-if>"), nombre_tablero
    (PROJ / f"{nombre_tablero}.dc.html").write_text(t, encoding="utf-8")
    print("ok", nombre_tablero, len(estados), "estados,", len(t))
    return nombre_tablero


def casilla(on=False, apag=False):
    return f'<span class="mc-cb{" on" if on else ""}{" apag" if apag else ""}" aria-hidden="true">{SVG_TILDE if on else ""}</span>'


def area(valor="", aria=""):
    return f'<textarea class="bx-in area" aria-label="{aria}">{valor}</textarea>'


def copiable(texto, aria):
    return f'<div class="bx-cmd" aria-label="{aria}"><code>{texto}</code><button type="button" class="cb cb-sec ch">{SVG_COPIAR} Copiar</button></div>'


def franja_409(texto):
    return (f'<div class="b2-av" role="alert" style="margin: 0 0 14px;">{SVG_ATEN}<span>{texto}</span>'
            '<a class="acc" href="#">Revisar valores actuales</a></div>')


# ---------------------------------------------------------------------------------------------------------------- la organización: Integraciones
MIGA = "Inicio / Configuración"
VOL_INT = "MCP-Integraciones-Org.dc.html"
FICHA = "MCP-Integracion-Comentarios.dc.html"
COLS_INT = "minmax(0, 1.05fr) minmax(0, 1.5fr) 100px 150px 110px 150px 40px"
AYUDA_INT = (f"Credenciales para que un sistema externo (un ERP, un tablero o un agente) use los datos de {ORG} por MCP, con los "
             "permisos de sus roles.")


def acciones_int(estado):
    if estado == "De baja":
        return []
    return [("Rotar el secreto", SVG_REENVIAR, "", None, False), ("Dar de baja", SVG_BORRAR, "sep pel", None, False)]


def filas_int(abierta=None, tip_en=None, cambio=None, sumar=None):
    datos = list(INTEG)
    if sumar:
        datos = sorted(datos + [sumar], key=lambda x: x[0])
    h = []
    for nombre, roles, l4, clase, estado, por_que, vto, ultimo in datos:
        if cambio and nombre in cambio:
            clase, estado, por_que, vto = cambio[nombre]
        items = acciones_int(estado)
        abierto = nombre == abierta
        menu = menu_org(items) if abierto else ""
        keb = (f'<button type="button" class="ib{" on" if abierto else ""}" aria-haspopup="menu" aria-expanded="{"true" if abierto else "false"}" '
               f'aria-label="Acciones de {nombre}">{SVG_KEB}</button>{menu}') if items else ""
        h.append(f'<div class="w-tr"><span><a class="nm" href="{FICHA}">{nombre}</a></span><span>{roles}</span><span>{mono("…" + l4)}</span>'
                 f'<span>{est(clase, estado, por_que, tip_en == nombre, "b2-tip-abajo")}</span><span>{vto or NADA_T}</span>'
                 f'<span>{ultimo or "Nunca"}</span><span class="bx-env">{keb}</span></div>')
    return "".join(h)


def zona_int(filas=None, vacia=False):
    cab = (f'<div class="w-cab"><span class="bx-tit">Integraciones{info(AYUDA_INT)}</span>'
           f'<a class="cb cb-sec ch" href="MCP-Integracion-Alta.dc.html">{SVG_MAS} Nueva integración</a></div>')
    if vacia:
        return f'<div class="w-caja">{cab}<div class="bx-vac">Todavía no hay integraciones.</div></div>'
    th = ('<div class="w-th"><span>Nombre<span class="b2-fl" aria-hidden="true">↑</span></span><span>Roles</span><span>Secreto</span>'
          '<span>Estado</span><span>Vence</span><span>Último uso</span><span class="sr">Acciones</span></div>')
    return f'<div class="w-caja bx-vis bx-t" style="--bx-cols: {COLS_INT};">{cab}{th}{filas}</div>'


def pagina_config(zona, extra=""):
    return bx.org_pagina(MIGA, bx.BANDA_CONFIG, bx.config_cuerpo(zona), extra)


def mcp_integraciones_org():
    E = []

    def sumar(nombre, zona, extra=""):
        E.append((nombre, pagina_config(zona, extra)))

    sumar("Con integraciones", zona_int(filas_int()))
    sumar("Sin integraciones", zona_int(vacia=True))
    sumar("El ⋮ de una activa", zona_int(filas_int(abierta="BI de ventas")))
    sumar("El ⋮ de una vencida", zona_int(filas_int(abierta="ERP contable")))
    sumar("La (i) de una que vence pronto", zona_int(filas_int(tip_en="Agente de compras")))
    sumar("La (i) de Vencida", zona_int(filas_int(tip_en="ERP contable")))
    sumar("La (i) de De baja", zona_int(filas_int(tip_en="Tablero de gerencia")))
    nombres, cuerpos = zip(*E)
    return tablero("Configuracion-Base2", "MCP-Integraciones-Org", "Configuración · Integraciones · /org/configuracion", list(cuerpos),
                   list(nombres), 1440, 900)


# ---------------------------------------------------------------------------------------------------------------- MCP-Integracion-Alta
def pk_vence(elegido=90, abierto=False, aria="Vence en"):
    if not abierto:
        return campo(f"{elegido} días", aria=aria)
    ops = [op(f"{d} días", f"Vence el {vence(d)}", elegida=d == elegido, activa=d == elegido) for d in VENCIMIENTOS]
    return campo(f"{elegido} días", abierto=True, aria=aria, extra=lista(ops))


def pk_roles_org(elegidos=(), abierto=False, error=False):
    valor = ", ".join(elegidos) if elegidos else "Sin roles"
    if not abierto:
        return campo(valor, vacio=not elegidos, error=error, aria="Roles de la organización")
    ops = [op(n, d, elegida=n in elegidos, multiple=True, apagada=SIN_DUENO if n == "Dueño" else None, tip_abierto=n == "Dueño")
           for n, d in ROLES_ORG]
    return campo(valor, vacio=not elegidos, abierto=True, aria="Roles de la organización",
                 extra=lista(ops, multiple=True, buscar="", cantidad="6 opciones"))


def pk_empresa(elegida=None, abierto=False):
    valor = elegida or "Ninguna"
    if not abierto:
        return campo(valor, vacio=not elegida, aria="Empresa")
    ops = [op("Ninguna", None, elegida=not elegida)] + [op(e, None, elegida=e == elegida, sep=k == 0) for k, e in enumerate(EMPRESAS)]
    return campo(valor, abierto=True, aria="Empresa", extra=lista(ops))


def pk_roles_emp(empresa=None, elegidos=(), abierto=False):
    if not empresa:
        return campo("Elegí una empresa primero", vacio=True, apagado="Elegí una empresa primero.", aria="Roles en la empresa",
                     tip_abierto=False)
    valor = ", ".join(elegidos) if elegidos else "Sin roles"
    if not abierto:
        return campo(valor, vacio=not elegidos, aria="Roles en la empresa")
    ops = [op(n, d, elegida=n in elegidos, multiple=True) for n, d in ROLES_EMP]
    return campo(valor, abierto=True, aria="Roles en la empresa", extra=lista(ops, multiple=True))


AYUDA_VENCE = "Al vencer deja de andar. Siete días antes, la campana avisa a quienes administran integraciones."
AYUDA_ROLES = ("Los permisos de la integración salen de sus roles, como los de un miembro: un rol de la organización, o un rol en una "
               "empresa. Solo podés dar roles cuyos permisos tenés, y nunca el rol Dueño.")


def zona_datos(nombre="", desc="", vto=90, abierta=None, nombre_err=None, con_vence=True, apagado=False):
    ent = entrada(nombre, error=bool(nombre_err), apagado=apagado, aria="Nombre")
    campos = cmp_org("Nombre", ent, error=nombre_err)
    if con_vence:
        campos += cmp_org("Vence en", pk_vence(vto, abierta == "vence"), ayuda=AYUDA_VENCE)
    else:
        campos += "<div></div>"
    d = area(desc, "Descripción") if not apagado else f'<textarea class="bx-in area apag" disabled="" aria-label="Descripción">{desc}</textarea>'
    campos += cmp_org("Descripción", d, req=False, clase="todo", ayuda="Para qué la usa. Solo la ve tu organización.")
    return caja("Integración", f'<div class="bx-g2">{campos}</div>', visible=abierta == "vence")


def zona_roles(org=(), empresa=None, emp=(), abierta=None, error=None, apagado=False):
    if apagado:
        c1 = campo(", ".join(org) or "Sin roles", apagado="Está dada de baja.", aria="Roles de la organización", tip_abierto=False)
        c2 = campo(empresa or "Ninguna", apagado="Está dada de baja.", aria="Empresa", tip_abierto=False)
        c3 = campo(", ".join(emp) or "Sin roles", apagado="Está dada de baja.", aria="Roles en la empresa", tip_abierto=False)
    else:
        c1 = pk_roles_org(org, abierta == "org", bool(error))
        c2 = pk_empresa(empresa, abierta == "empresa")
        c3 = pk_roles_emp(empresa, emp, abierta == "emp")
    cuerpo = (f'<div class="bx-g2">{cmp_org("Roles de la organización", c1, req=False, error=error, clase="todo")}'
              f'{cmp_org("Empresa", c2, req=False)}{cmp_org("Roles en la empresa", c3, req=False)}</div>')
    return caja("Roles", cuerpo, ayuda=AYUDA_ROLES, visible=abierta is not None)


def mcp_integracion_alta():
    banda = bx.banda_org("Nueva integración", "", boton("Cancelar", href=VOL_INT) + boton("Crear integración", "cb-pri"), VOL_INT)
    creando = bx.banda_org("Nueva integración", "", boton("Cancelar", href=VOL_INT)
                           + f'<button type="button" class="cb cb-pri" aria-disabled="true">{ARO} Creando…</button>', VOL_INT)
    miga = "Inicio / Configuración / Nueva integración"
    E = []

    def sumar(nombre, zonas, b=banda, extra=""):
        E.append((nombre, bx.org_pagina(miga, b, f'<div class="w-body bx-vis" style="overflow: visible;">{"".join(zonas)}</div>', extra)))

    desc = "El tablero de Power BI de la gerencia comercial."
    sumar("Nueva: vacía", [zona_datos(), zona_roles()])
    sumar("Nueva: llena", [zona_datos("BI de ventas", desc), zona_roles(["Auditor"])])
    sumar("Vence en: abierto", [zona_datos("BI de ventas", desc, abierta="vence"), zona_roles(["Auditor"])])
    sumar("Roles de la organización: sin el Dueño", [zona_datos("BI de ventas", desc), zona_roles(["Auditor"], abierta="org")])
    sumar("Roles en una empresa", [zona_datos("Agente de compras", "El agente que arma los pedidos a proveedores.", 30),
                                   zona_roles([], "Delta Norte S.A.", ["Ventas"], abierta="emp")])
    sumar("Faltan datos", [zona_datos("", desc, nombre_err="Escribí un nombre."), zona_roles(error="Elegí al menos un rol.")])
    sumar("Guardar: el nombre ya existe", [zona_datos("ERP contable", "El ERP de administración.", nombre_err=
                                                      "Ya hay una integración activa con ese nombre."), zona_roles(["Recursos humanos"])])
    sumar("Creando", [zona_datos("BI de ventas", desc), zona_roles(["Auditor"])], creando)
    nombres, cuerpos = zip(*E)
    return tablero("Configuracion-Base2", "MCP-Integracion-Alta", "Nueva integración · /org/configuracion/integraciones/nueva",
                   list(cuerpos), list(nombres), 1440, 900)


# ---------------------------------------------------------------------------------------------------------------- MCP-Integracion-Secreto
def cuerpo_secreto(nombre, last4, dias, rotada=False):
    s = secreto(last4)
    aviso = ("El secreto anterior ya no anda. Copiá este ahora: no lo vas a volver a ver." if rotada else
             "Copialo ahora: no lo vas a volver a ver. Si lo perdés, rotá el secreto para generar otro.")
    return ('<div class="bx-dlg-b">'
            f'<div class="bx-av aten">{SVG_ATEN}<div class="tx"><b>{aviso}</b></div></div>'
            + cmp_org("Secreto", copiable(s, "Secreto"), req=False)
            + cmp_org("Dirección del servidor MCP", copiable(DIRECCION, "Dirección del servidor MCP"), req=False,
                      ayuda="Cargala en el cliente MCP del sistema externo, con el encabezado de abajo.")
            + cmp_org("Encabezado", copiable(f"Authorization: Bearer {s}", "Encabezado"), req=False,
                      ayuda="El cliente lo manda en cada pedido. Sin él, o con un secreto vencido o dado de baja, el servidor responde 401.")
            + ev([("Integración", nombre), ("Vence", f"{vence(dias)}, en {dias} días")])
            + "</div>")


def dlg_secreto(nombre, last4, dias, rotada=False):
    titulo = f"Secreto nuevo de «{nombre}»" if rotada else f"Creamos «{nombre}»: copiá el secreto"
    d = dlg_org(titulo, cuerpo_secreto(nombre, last4, dias, rotada), boton("Listo", "cb-pri"), cerrar=False)
    return d.replace('class="p-dlg"', 'class="p-dlg mc-ancho"', 1)


NUEVA = ("BI de ventas 2", "Auditor", "e41b", "ok", "Activa", None, vence(90), None)


def mcp_integracion_secreto():
    E = []

    def sumar(nombre, zona, extra):
        E.append((nombre, pagina_config(zona, extra)))

    sumar("Recién creada", zona_int(filas_int(sumar=NUEVA)), dlg_secreto("BI de ventas 2", "e41b", 90))
    sumar("Copiado", zona_int(filas_int(sumar=NUEVA)), dlg_secreto("BI de ventas 2", "e41b", 90) + aviso_org("Copiamos el secreto."))
    sumar("Después de rotar", zona_int(filas_int(cambio={"ERP contable": ("ok", "Activa", None, vence(90))})),
          dlg_secreto("ERP contable", "9d3e", 90, rotada=True))
    nombres, cuerpos = zip(*E)
    return tablero("Configuracion-Base2", "MCP-Integracion-Secreto", "El secreto de una integración, una sola vez · /org/configuracion",
                   list(cuerpos), list(nombres), 1440, 900)


# ---------------------------------------------------------------------------------------------------------------- Rotar y Baja
def dlg_rotar(nombre, abierto=False):
    cuerpo = ('<div class="bx-dlg-b"><p class="tx" style="margin: 0; padding: 0;">El secreto de ahora deja de andar en el acto: el '
              'sistema que la usa tiene que cargar el nuevo.</p>'
              + cmp_org("Vence en", pk_vence(90, abierto), ayuda="Cuenta desde hoy, también si estaba vencida.") + "</div>")
    d = dlg_org(f"¿Rotar el secreto de «{nombre}»?", cuerpo, boton("Cancelar") + boton("Rotar secreto", "cb-pri"), alerta=True, cerrar=False)
    return d.replace('class="p-dlg"', 'class="p-dlg bx-vis" style="overflow: visible;"', 1) if abierto else d


def mcp_integracion_rotar():
    E = []

    def sumar(nombre, zona, extra):
        E.append((nombre, pagina_config(zona, extra)))

    sumar("Confirmación", zona_int(filas_int()), dlg_rotar("ERP contable"))
    sumar("Vence en: abierto", zona_int(filas_int()), dlg_rotar("ERP contable", True))
    rotando = dlg_rotar("ERP contable").replace('<button type="button" class="cb cb-pri">Rotar secreto</button>',
                                                f'<button type="button" class="cb cb-pri" aria-disabled="true">{ARO} Rotando…</button>')
    sumar("Rotando", zona_int(filas_int()), rotando)
    sumar("Otra persona la cambió", zona_int(filas_int()),
          aviso_org("Otra persona cambió «ERP contable» mientras la rotabas. Revisala y probá de nuevo.", error=True))
    nombres, cuerpos = zip(*E)
    return tablero("Configuracion-Base2", "MCP-Integracion-Rotar", "Rotar el secreto de una integración · /org/configuracion",
                   list(cuerpos), list(nombres), 1440, 900)


BAJA_TXT = ("Deja de andar en el acto y no se puede reactivar: para volver a conectar ese sistema, creá otra integración. Sus "
            "comentarios quedan hasta que se borren solos.")


def mcp_integracion_baja():
    E = []

    def sumar(nombre, zona, extra):
        E.append((nombre, pagina_config(zona, extra)))

    sumar("Confirmación", zona_int(filas_int()), confirmar_org("¿Dar de baja «BI de ventas»?", BAJA_TXT, "Dar de baja", "cb-pel lleno"))
    de_baja = {"BI de ventas": ("off", "De baja", "La dio de baja Lucía Fernández el 08/12/2026, 14:40. No se reactiva: para volver a "
                                                  "conectar, creá otra.", None)}
    sumar("Dada de baja: el aviso", zona_int(filas_int(cambio=de_baja)), aviso_org("Dimos de baja «BI de ventas»."))
    otra = {"BI de ventas": ("off", "De baja", "La dio de baja Martín Sosa, de Plataforma, el 08/12/2026, 14:39.", None)}
    sumar("Ya estaba de baja", zona_int(filas_int(cambio=otra)), aviso_org("Otra persona ya dio de baja «BI de ventas».", error=True))
    nombres, cuerpos = zip(*E)
    return tablero("Configuracion-Base2", "MCP-Integracion-Baja", "Dar de baja una integración · /org/configuracion", list(cuerpos),
                   list(nombres), 1440, 900)


# ---------------------------------------------------------------------------------------------------------------- la ficha y los comentarios
COLS_COM = "190px 210px minmax(0, 1fr) 150px"
AYUDA_COM = ("Lo que el sistema externo cuenta por MCP cuando no pudo hacer algo: qué le faltó, qué no esperaba o qué no entendió. "
             "Se borran a los 90 días.")


def zona_comentarios(vacia=False):
    cab = f'<div class="w-cab"><span class="bx-tit">Comentarios del agente{info(AYUDA_COM)}</span></div>'
    if vacia:
        return f'<div class="w-caja">{cab}<div class="bx-vac">Todavía no hay comentarios.</div></div>'
    th = ('<div class="w-th"><span>Tipo</span><span>Herramienta</span><span>Detalle</span>'
          '<span>Fecha<span class="b2-fl" aria-hidden="true">↓</span></span></div>')
    filas = "".join(f'<div class="w-tr"><span>{t}</span><span>{mono(h) if h else NADA_T}</span>'
                    f'<span class="mc-det">{d.replace("<", "&lt;").replace(">", "&gt;")}</span><span>{f}</span></div>'
                    for t, h, d, f in COMENTARIOS)
    return f'<div class="w-caja bx-vis bx-t" style="--bx-cols: {COLS_COM};">{cab}{th}{filas}</div>'


def zona_secreto(estado="Activa"):
    filas = [("Secreto", mono("…8f2a")), ("Vence", "08/03/2027" if estado == "Activa" else NADA_T),
             ("Último uso", "08/12/2026, 14:32"), ("La creó", "Lucía Fernández"), ("Creada", "08/12/2026, 10:15")]
    if estado != "Activa":
        filas.append(("La dio de baja", "Lucía Fernández, el 08/12/2026, 14:40"))
    return caja("Secreto", ev(filas), ayuda="El secreto no se vuelve a ver: rotalo para generar otro.")


def ficha(menu=False, baja=False, vacia=False, conflicto=False):
    keb = (f'<span class="bx-env" style="display: inline-flex;"><button type="button" class="ib{" on" if menu else ""}" aria-haspopup="menu" '
           f'aria-expanded="{"true" if menu else "false"}" aria-label="Acciones de BI de ventas">{SVG_KEB}</button>'
           + (menu_org(acciones_int("Activa")) if menu else "") + "</span>")
    if baja:
        banda = bx.banda_org("BI de ventas", est("off", "De baja", "La dio de baja Lucía Fernández el 08/12/2026, 14:40."), "", VOL_INT)
    else:
        guardar = boton("Guardar cambios", "cb-pri", extra="" if conflicto else ' disabled=""')
        banda = bx.banda_org("BI de ventas", est("ok", "Activa"), keb + boton("Descartar cambios") + guardar, VOL_INT)
    desc = "El tablero de Power BI de la gerencia comercial."
    zonas = (franja_409("Otra persona cambió esta integración mientras la editabas. Revisá los valores actuales.") if conflicto else "")
    zonas += (zona_datos("BI de ventas" if not conflicto else "BI comercial", desc, con_vence=False, apagado=baja)
              + zona_roles(["Auditor"], apagado=baja) + zona_secreto("De baja" if baja else "Activa") + zona_comentarios(vacia))
    return bx.org_pagina("Inicio / Configuración / BI de ventas", banda, f'<div class="w-body bx-vis" style="overflow: visible;">{zonas}</div>')


def mcp_integracion_comentarios():
    E = [("Con comentarios", ficha()), ("Sin comentarios", ficha(vacia=True)), ("El ⋮ de la banda", ficha(menu=True)),
         ("Guardar: otra persona la cambió", ficha(conflicto=True)), ("Dada de baja", ficha(baja=True))]
    nombres, cuerpos = zip(*E)
    tablero("Configuracion-Base2", "MCP-Integracion-Comentarios",
                   "Ficha de una integración · los comentarios del agente · /org/configuracion/integraciones/:id",
                   list(cuerpos), list(nombres), 1440, 1150)
    ruta = PROJ / "MCP-Integracion-Comentarios.dc.html"
    x = ruta.read_text(encoding="utf-8")
    x = x.replace("</helmet>", '<style data-mcp="alto">.w-app { height: 1150px; }</style>' + chr(10) + '</helmet>', 1)
    ruta.write_text(x, encoding="utf-8")
    return "MCP-Integracion-Comentarios"


# ---------------------------------------------------------------------------------------------------------------- la organización: Conexiones MCP
VOL_CLI = "MCP-Cliente.dc.html"
COLS_CLI = "minmax(0, 1.05fr) minmax(0, 1.55fr) minmax(0, 1fr) 110px 190px 150px 40px"
AYUDA_CLI = ("Servidores MCP de afuera que el asistente del Inicio puede consultar. Usa solo las herramientas de lectura que aprobaste, "
             "y nunca en la misma consulta que lee datos sensibles de la organización.")


def acciones_cli(estado, n):
    probar = ("Probar y aprobar herramientas", SVG_PROBAR, "", None, False)
    editar = ("Editar", SVG_LAPIZ, "", None, False)
    pausa = ("Reactivar", SVG_PLAY, "", None, False) if estado == "Pausada" else ("Pausar", SVG_PAUSA, "", None, False)
    borrar = ("Borrar", SVG_BORRAR, "sep pel", None, False)
    if estado in ("Esquema cambiado", "No responde"):
        return [probar, editar, pausa, borrar]
    return [editar, probar, pausa, borrar]


def filas_cli(abierta=None, tip_en=None, cambio=None):
    h = []
    for nombre, dire, alc, herr, clase, estado, por_que, ultima in CONEX:
        if cambio and nombre in cambio:
            clase, estado, por_que = cambio[nombre]
        abierto = nombre == abierta
        menu = menu_org(acciones_cli(estado, nombre)) if abierto else ""
        h.append(f'<div class="w-tr"><span><a class="nm" href="MCP-Cliente-Alta.dc.html">{nombre}</a></span><span>{mono(dire)}</span>'
                 f'<span>{alc}</span><span class="bx-num">{herr}</span><span>{est(clase, estado, por_que, tip_en == nombre, "b2-tip-abajo")}</span>'
                 f'<span>{ultima}</span><span class="bx-env"><button type="button" class="ib{" on" if abierto else ""}" aria-haspopup="menu" '
                 f'aria-expanded="{"true" if abierto else "false"}" aria-label="Acciones de {nombre}">{SVG_KEB}</button>{menu}</span></div>')
    return "".join(h)


def zona_cli(filas=None, vacia=False):
    cab = (f'<div class="w-cab"><span class="bx-tit">Conexiones MCP{info(AYUDA_CLI)}</span>'
           f'<a class="cb cb-sec ch" href="MCP-Cliente-Alta.dc.html">{SVG_MAS} Agregar conexión</a></div>')
    if vacia:
        return f'<div class="w-caja">{cab}<div class="bx-vac">Todavía no hay conexiones MCP.</div></div>'
    th = ('<div class="w-th"><span>Nombre<span class="b2-fl" aria-hidden="true">↑</span></span><span>Dirección</span><span>Alcance</span>'
          f'<span class="bx-num">Herramientas{info("Las aprobadas, de las de lectura que ofrece el servidor.")}</span><span>Estado</span>'
          '<span>Última verificación</span><span class="sr">Acciones</span></div>')
    return f'<div class="w-caja bx-vis bx-t" style="--bx-cols: {COLS_CLI};">{cab}{th}{filas}</div>'


def mcp_cliente():
    E = []

    def sumar(nombre, zona, extra=""):
        E.append((nombre, pagina_config(zona, extra)))

    sumar("Con conexiones", zona_cli(filas_cli()))
    sumar("Sin conexiones", zona_cli(vacia=True))
    sumar("El ⋮ de una activa", zona_cli(filas_cli(abierta="Catálogo de proveedores")))
    sumar("El ⋮ de una pausada", zona_cli(filas_cli(abierta="Clima y rutas")))
    sumar("El ⋮ con el esquema cambiado", zona_cli(filas_cli(abierta="Precios de la competencia")))
    sumar("Pausar: confirmación", zona_cli(filas_cli()),
          confirmar_org("¿Pausar «Catálogo de proveedores»?", "El asistente deja de consultarla hasta que la reactives.", "Pausar"))
    pausada = {"Catálogo de proveedores": ("aten", "Pausada", "La pausó Lucía Fernández el 08/12/2026, 14:40. El asistente no la "
                                                              "consulta hasta que la reactives.")}
    sumar("Pausada: el aviso", zona_cli(filas_cli(cambio=pausada)), aviso_org("Pausamos «Catálogo de proveedores»."))
    sumar("Reactivar: el aviso", zona_cli(filas_cli(cambio={"Clima y rutas": ("ok", "Activa", None)})), aviso_org("Reactivamos «Clima y rutas»."))
    sumar("Borrar: confirmación", zona_cli(filas_cli()),
          confirmar_org("¿Borrar «Clima y rutas»?", "Se borran la conexión, su credencial y las herramientas aprobadas, y el asistente "
                                                    "deja de consultarla. No se puede deshacer.", "Borrar", "cb-pel lleno"))
    sumar("La (i) de Esquema cambiado", zona_cli(filas_cli(tip_en="Precios de la competencia")))
    sumar("La (i) de No responde", zona_cli(filas_cli(tip_en="Tickets de soporte")))
    sumar("La (i) de Pausada", zona_cli(filas_cli(tip_en="Clima y rutas")))
    nombres, cuerpos = zip(*E)
    return tablero("Configuracion-Base2", "MCP-Cliente", "Configuración · Conexiones MCP · /org/configuracion", list(cuerpos), list(nombres),
                   1440, 900)


# ---------------------------------------------------------------------------------------------------------------- MCP-Cliente-Alta
AYUDA_DIR = "Solo https:// y una dirección pública: no se aceptan redes privadas, ni la plataforma, ni redirecciones."
AYUDA_ALC = "Toda la organización, o una empresa: entonces solo la consultan quienes tienen acceso a esa empresa."
AYUDA_CRED = ("Si el servidor pide una credencial, cargá el encabezado que manda el asistente en cada consulta. El valor se guarda "
              "cifrado y nadie lo vuelve a ver.")


def zona_conexion_cli(nombre="", dire="", alcance="Toda la organización", abierta=False, dir_err=None, nombre_err=None):
    if abierta:
        ops = [op("Toda la organización", "La consultan todas las personas de la organización.", elegida=alcance == "Toda la organización",
                  activa=alcance == "Toda la organización")]
        ops += [op(e, None, elegida=alcance == e, sep=k == 0) for k, e in enumerate(EMPRESAS)]
        alc = campo(alcance, abierto=True, aria="Alcance", extra=lista(ops))
    else:
        alc = campo(alcance, aria="Alcance")
    cuerpo = (f'<div class="bx-g2">{cmp_org("Nombre", entrada(nombre, error=bool(nombre_err), aria="Nombre"), error=nombre_err)}'
              f'{cmp_org("Alcance", alc, ayuda=AYUDA_ALC)}'
              f'{cmp_org("Dirección", entrada(dire, error=bool(dir_err), mono=True, aria="Dirección"), error=dir_err, clase="todo", ayuda=AYUDA_DIR)}</div>')
    return caja("Conexión", cuerpo, visible=abierta)


def zona_cred(encabezado="", valor="", guardada=False):
    if guardada:
        v = ('<div class="bx-sec" aria-label="Valor"><span class="v" style="font-family: inherit; letter-spacing: 0;">Configurado</span>'
             '<button type="button" class="cb cb-sec ch">Reemplazar</button><button type="button" class="cb cb-sec ch">Quitar</button></div>')
        e = entrada(encabezado, apagado=True, mono=True, aria="Encabezado")
        ayuda_e = "Para cambiarlo, quitá la credencial y cargala de nuevo."
    else:
        v = entrada(valor, tipo="password", aria="Valor")
        e = entrada(encabezado, mono=True, aria="Encabezado")
        ayuda_e = "El nombre del encabezado, por ejemplo Authorization o X-Api-Key."
    cuerpo = f'<div class="bx-g2">{cmp_org("Encabezado", e, req=False, ayuda=ayuda_e)}{cmp_org("Valor", v, req=False)}</div>'
    return caja("Credencial", cuerpo, ayuda=AYUDA_CRED)


CAT = ("Catálogo de proveedores", "https://mcp.proveedores-delta.com.ar/mcp")


def mcp_cliente_alta():
    nueva = bx.banda_org("Nueva conexión MCP", "", boton("Cancelar", href=VOL_CLI) + boton("Guardar y probar", "cb-pri"), VOL_CLI)
    probando = bx.banda_org("Nueva conexión MCP", "", boton("Cancelar", href=VOL_CLI)
                            + f'<button type="button" class="cb cb-pri" aria-disabled="true">{ARO} Probando…</button>', VOL_CLI)
    keb = f'<button type="button" class="ib" aria-label="Acciones de {CAT[0]}">{SVG_KEB}</button>'

    def banda_ed(cambios=False):
        return bx.banda_org(CAT[0], est("ok", "Activa"), keb + boton("Descartar cambios")
                            + boton("Guardar cambios", "cb-pri", extra="" if cambios else ' disabled=""'), VOL_CLI)

    E = []

    def sumar(nombre, banda, zonas, extra="", miga="Inicio / Configuración / Nueva conexión MCP"):
        E.append((nombre, bx.org_pagina(miga, banda, f'<div class="w-body bx-vis" style="overflow: visible;">{"".join(zonas)}</div>', extra)))

    sumar("Nueva: vacía", nueva, [zona_conexion_cli(), zona_cred()])
    sumar("Nueva: el alcance, abierto", nueva, [zona_conexion_cli(*CAT, abierta=True), zona_cred()])
    sumar("Nueva: con credencial", nueva, [zona_conexion_cli(*CAT), zona_cred("Authorization", "••••••••••••••••••••")])
    sumar("Nueva: la dirección no es https", nueva,
          [zona_conexion_cli(CAT[0], "http://mcp.proveedores-delta.com.ar/mcp", dir_err="Escribí una dirección que empiece con https://."),
           zona_cred("Authorization", "••••••••••••••••••••")])
    sumar("Guardar: la dirección no está permitida", nueva,
          [zona_conexion_cli("Intranet de depósitos", "https://depositos.delta.local/mcp",
                             dir_err="No se puede conectar a esa dirección: apunta a una red privada."), zona_cred()])
    sumar("Guardando y probando", probando, [zona_conexion_cli(*CAT), zona_cred("Authorization", "••••••••••••••••••••")])
    ed = "Inicio / Configuración / Catálogo de proveedores"
    zonas_ed = [zona_conexion_cli(*CAT), zona_cred("Authorization", guardada=True)]
    sumar("Editar: la credencial configurada", banda_ed(), zonas_ed, miga=ed)
    reemplazo = ('<div class="bx-dlg-b">' + cmp_org("Valor nuevo", entrada("••••••••••••••••••••", tipo="password", aria="Valor nuevo"),
                                                    ayuda="Se guarda cifrado y nadie lo vuelve a ver.") + "</div>")
    sumar("Editar: reemplazar la credencial", banda_ed(), zonas_ed,
          dlg_org("Reemplazar la credencial", reemplazo, boton("Cancelar") + boton("Reemplazar", "cb-pri")), miga=ed)
    sumar("Editar: quitar la credencial", banda_ed(), zonas_ed,
          confirmar_org(f"¿Quitar la credencial de «{CAT[0]}»?", "El asistente consulta el servidor sin credencial: si la pide, deja de "
                                                                 "responder.", "Quitar", "cb-pel lleno"), miga=ed)
    sumar("Editar: otra persona la cambió", banda_ed(True),
          [franja_409("Otra persona cambió esta conexión mientras la editabas. Revisá los valores actuales."),
           zona_conexion_cli("Proveedores", CAT[1]), zona_cred("Authorization", guardada=True)], miga=ed)
    nombres, cuerpos = zip(*E)
    return tablero("Configuracion-Base2", "MCP-Cliente-Alta", "Nueva conexión MCP y edición · /org/configuracion/conexiones-mcp",
                   list(cuerpos), list(nombres), 1440, 900)


# ---------------------------------------------------------------------------------------------------------------- MCP-Cliente-Probar
COLS_HERR = "40px minmax(0, 0.9fr) minmax(0, 1.6fr) 200px"


def tabla_herr(herr, marcar=(), todas=False, tip_en=None, apagar=False):
    th = '<div class="w-th"><span><span class="sr">Aprobar</span></span><span>Herramienta<span class="b2-fl" aria-hidden="true">↑</span></span><span>Qué hace</span><span>Estado</span></div>'
    h = []
    for n, d, clase, e, por_que, aprobada, lectura in herr:
        if todas and lectura:
            clase, e, por_que, aprobada = "ok", "Aprobada", None, True
        on = aprobada or n in marcar
        if not lectura:
            cb = f'<span class="bx-env mc-cbx" style="display: inline-flex;">{casilla(apag=True)}</span>'
            por_que = SOLO_LECTURA
        else:
            cb = casilla(on, apag=apagar)
        h.append(f'<div class="w-tr{" mc-sin" if not lectura else ""}"><span>{cb}</span><span>{mono(n)}</span><span>{d}</span>'
                 f'<span>{est(clase, e, por_que, tip_en == n, "b2-tip-abajo")}</span></div>')
    return f'{th}{"".join(h)}'


AYUDA_HERR = ("Solo se aprueban las de lectura. Al aprobar, se sella el esquema de cada una: si el servidor lo cambia, el asistente "
              "deja de usarla hasta que la apruebes de nuevo.")


def zona_herr(cuerpo):
    return (f'<div class="w-caja bx-vis bx-t" style="--bx-cols: {COLS_HERR};"><div class="w-cab"><span class="bx-tit">Herramientas'
            f'{info(AYUDA_HERR)}</span></div>{cuerpo}</div>')


def resultado(clave):
    if clave == "ok":
        return (f'<div class="bx-av ok">{SVG_OK}<div class="tx"><b>Conectamos con el servidor.</b>'
                f'<span>Marcá las herramientas que el asistente puede usar y aprobalas.</span>{ev(PRUEBA_OK)}</div></div>')
    if clave == "aprobadas":
        return (f'<div class="bx-av ok">{SVG_OK}<div class="tx"><b>Las 4 herramientas de lectura están aprobadas y selladas.</b>'
                f'{ev([("Aprobó", "Lucía Fernández"), ("Sellada", "08/12/2026, 14:36")])}</div></div>')
    if clave == "esquema":
        return (f'<div class="bx-av aten">{SVG_ATEN}<div class="tx"><b>Cambió el esquema de «buscar_precio».</b>'
                '<span>Revisá qué cambió y aprobala de nuevo: hasta entonces el asistente no la usa. Las demás siguen andando.</span></div></div>')
    titulo, texto = {
        "dir": ("No se puede conectar a esa dirección.",
                "mcp.proveedores-delta.com.ar apunta ahora a una red privada (10.0.4.12). Por seguridad, el asistente solo se conecta a "
                "direcciones públicas: revisá el DNS del servidor y probá de nuevo."),
        "sin": ("El servidor no respondió.",
                "No hubo respuesta en 10 segundos. Revisá que la dirección sea la correcta y que el servidor esté prendido, y probá de "
                "nuevo. Mientras tanto, el asistente no la consulta."),
    }[clave]
    return f'<div class="bx-av">{SVG_ERR}<div class="tx"><b>{titulo}</b><span>{texto}</span></div></div>'


def mcp_cliente_probar():
    E = []

    def pagina(nombre, estado_banda, botones, zonas, extra="", conexion=CAT[0]):
        keb = f'<button type="button" class="ib" aria-label="Acciones de {conexion}">{SVG_KEB}</button>'
        banda = bx.banda_org(conexion, est(*estado_banda), keb + botones, VOL_CLI)
        E.append((nombre, bx.org_pagina(f"Inicio / Configuración / {conexion} / Herramientas", banda,
                                        f'<div class="w-body bx-vis" style="overflow: visible; gap: 16px;">{"".join(zonas)}</div>', extra)))

    probar = boton("Probar de nuevo")
    aprobar = boton("Aprobar y sellar", "cb-pri")
    aprobar_no = boton("Aprobar y sellar", "cb-pri", apagado="Primero probá la conexión con éxito.")
    probando = f'<button type="button" class="cb cb-sec" aria-disabled="true">{ARO} Probando…</button>'
    pagina("Probando…", ("ok", "Activa"), probando + aprobar_no, [zona_herr(tabla_herr(HERR))])
    pagina("Prueba exitosa: aprobar y sellar", ("ok", "Activa"), probar + aprobar,
           [resultado("ok"), zona_herr(tabla_herr(HERR, marcar=("listar_pedidos",)))])
    pagina("Una que escribe datos: la (i)", ("ok", "Activa"), probar + aprobar,
           [resultado("ok"), zona_herr(tabla_herr(HERR, marcar=("listar_pedidos",), tip_en="crear_pedido"))])
    pagina("Aprobadas y selladas: el aviso", ("ok", "Activa"), probar + boton("Aprobar y sellar", "cb-pri", extra=' disabled=""'),
           [resultado("aprobadas"), zona_herr(tabla_herr(HERR, todas=True))], aviso_org("Aprobamos y sellamos 4 herramientas."))
    pagina("Esquema cambiado", ("aten", "Esquema cambiado"), probar + aprobar,
           [resultado("esquema"), zona_herr(tabla_herr(HERR_PRECIOS, tip_en="buscar_precio"))], conexion="Precios de la competencia")
    pagina("Sin conexión", ("mal", "No responde"), probar + aprobar_no,
           [resultado("sin"), zona_herr(tabla_herr(HERR, apagar=True))], conexion="Tickets de soporte")
    pagina("Dirección no permitida", ("mal", "No responde"), probar + aprobar_no,
           [resultado("dir"), zona_herr(tabla_herr(HERR, apagar=True))])
    nombres, cuerpos = zip(*E)
    return tablero("Configuracion-Base2", "MCP-Cliente-Probar",
                   "Probar y aprobar herramientas · /org/configuracion/conexiones-mcp/:id/herramientas", list(cuerpos), list(nombres), 1440, 900)


# ---------------------------------------------------------------------------------------------------------------- los teléfonos de la organización
MARCO_TEL_ORG = bx.MARCO_TEL_ORG
CHEV = bx._svg('<path d="m9.5 6 6 6-6 6"/>', 18)


def fab(aria):
    return f'<button type="button" class="ap-fab bx-abajo" aria-label="{aria}">{SVG_MAS.replace("16", "26")}</button>'


def entrada_config(titulo, href, linea1, linea2):
    grupo = (f'<span class="ap-gtit" style="margin: 6px 0px -6px;">{titulo}</span><div class="ap-grupo" style="margin: 0px;">'
             f'<a class="ap-it" href="{href}"><span class="tx"><b>{linea1}</b><span>{linea2}</span></span>'
             f'<span style="margin-left: auto; color: var(--t3); display: inline-flex;">{CHEV}</span></a></div>')
    t = MARCO_TEL_ORG.replace('</div><div class="ap-fijo">', grupo + '</div><div class="ap-fijo">', 1)
    assert t != MARCO_TEL_ORG
    return t


def tarjetas_int(tip_en=None, cambio=None, sumar=None):
    datos = list(INTEG)
    if sumar:
        datos = sorted(datos + [sumar], key=lambda x: x[0])
    h = []
    for nombre, roles, l4, clase, estado, por_que, vto, ultimo in datos:
        if cambio and nombre in cambio:
            clase, estado, por_que, vto = cambio[nombre]
        d = [("Estado", est(clase, estado, por_que, tip_en == nombre, "b2-tip-abajo"), True), ("Vence", vto or "—"),
             ("Secreto", mono("…" + l4)), ("Roles", roles, True), ("Último uso", ultimo or "Nunca", True)]
        h.append(tarjeta(nombre, d, acciones=nombre if estado != "De baja" else None, href="M-MCP-Integracion-Comentarios.dc.html"))
    return "".join(h)


def tel_lista(titulo, cuerpo, extra="", fab_aria=None):
    return tel(MARCO_TEL_ORG, titulo, "Configuración", "M-Configuracion.dc.html", f'<div class="ap-cuerpo bx-cue">{cuerpo}</div>', "",
               (fab(fab_aria) if fab_aria else "") + extra)


def m_mcp_integraciones_org():
    E = []
    lista_html = tarjetas_int()
    E.append(("Con integraciones", tel_lista("Integraciones", lista_html, fab_aria="Nueva integración")))
    E.append(("Sin integraciones", tel_lista("Integraciones", '<p class="bx-tvac">Todavía no hay integraciones.</p>', fab_aria="Nueva integración")))
    E.append(("El ⋮ de una activa", tel_lista("Integraciones", lista_html, bx.hoja_acciones("BI de ventas", [("Rotar el secreto", ""),
                                                                                                          ("Dar de baja", "sep pel")]),
                                              "Nueva integración")))
    E.append(("La (i) de Vencida", tel_lista("Integraciones", tarjetas_int(tip_en="ERP contable"), fab_aria="Nueva integración")))
    E.append(("Configuración: la entrada", entrada_config("Integraciones", "M-MCP-Integraciones-Org.dc.html", "5 integraciones",
                                                          est("mal", "1 vencida"))))
    nombres, cuerpos = zip(*E)
    return tablero("M-Configuracion-Base2", "M-MCP-Integraciones-Org", "Integraciones · teléfono", list(cuerpos), list(nombres), 390, 844,
                   tel=True)


FIJO_ALTA = ('<div class="ap-fijo"><button type="button" class="cb cb-sec full">Cancelar</button>'
             '<button type="button" class="cb cb-pri full">Crear</button></div>')
FIJO_ED = ('<div class="ap-fijo"><button type="button" class="cb cb-sec full">Descartar cambios</button>'
           '<button type="button" class="cb cb-pri full apag">Guardar cambios</button></div>')


def tel_form(titulo, sub, volver, cuerpo, fijo=FIJO_ALTA, extra=""):
    return tel(MARCO_TEL_ORG, titulo, sub, volver, f'<div class="ap-cuerpo bx-cue" style="gap: 0;">{cuerpo}</div>', fijo, extra)


def m_mcp_integracion_alta():
    E = []
    desc = "El tablero de Power BI de la gerencia comercial."

    def form(nombre="BI de ventas", roles="Auditor", vacio_roles=False, nombre_err=None, roles_err=None, empresa="Ninguna",
             roles_emp="Elegí una empresa primero"):
        z1 = tzona("Integración", tcmp("Nombre", nombre, error=nombre_err) + tcmp("Descripción", desc, req=False, clase="area")
                   + tpicker("Vence en", "90 días"))
        rol_org = (f'<div class="bx-tcmp"><span class="rt">Roles de la organización{info(AYUDA_ROLES)}</span>'
                   f'{campo(roles, vacio=vacio_roles, error=bool(roles_err), aria="Roles de la organización", tip_abierto=False)}'
                   + (f'<span class="bx-terr" role="alert">{roles_err}</span>' if roles_err else "") + "</div>")
        emp = (f'<div class="bx-tcmp"><span class="rt">Empresa</span>{campo(empresa, vacio=empresa == "Ninguna", aria="Empresa")}</div>'
               f'<div class="bx-tcmp"><span class="rt">Roles en la empresa</span>'
               f'{campo(roles_emp, vacio=empresa == "Ninguna", apagado="Elegí una empresa primero." if empresa == "Ninguna" else None, aria="Roles en la empresa", tip_abierto=False)}</div>')
        return z1 + tzona("Roles", rol_org + emp)

    sumar = lambda n, c, extra="": E.append((n, tel_form("Nueva integración", "Integraciones", "M-MCP-Integraciones-Org.dc.html", c,
                                                         extra=extra)))
    sumar("Nueva: llena", form())
    sumar("Vence en: abierto", form(), pk_tel("Vence en", [(f"{d} días", f"Vence el {vence(d)}", d == 90, None) for d in VENCIMIENTOS]))
    sumar("Roles de la organización: sin el Dueño", form(),
          pk_tel("Roles de la organización", [(n, d, n == "Auditor", SIN_DUENO if n == "Dueño" else None) for n, d in ROLES_ORG],
                 multiple=True, buscar="", cantidad="6 opciones", tip_en="Dueño", listo="Listo (1)"))
    sumar("Roles en una empresa", form(roles="Sin roles", vacio_roles=True, empresa="Delta Norte S.A.", roles_emp="Ventas"))
    sumar("Faltan datos", form(nombre="", roles="Sin roles", vacio_roles=True, nombre_err="Escribí un nombre.",
                               roles_err="Elegí al menos un rol."))
    nombres, cuerpos = zip(*E)
    return tablero("M-Configuracion-Base2", "M-MCP-Integracion-Alta", "Nueva integración · teléfono", list(cuerpos), list(nombres), 390, 844,
                   tel=True)


def hoja_secreto(nombre, last4, rotada=False):
    s = secreto(last4)
    aviso = ("El secreto anterior ya no anda. Copiá este ahora: no lo vas a volver a ver." if rotada else
             "Copialo ahora: no lo vas a volver a ver. Si lo perdés, rotá el secreto para generar otro.")
    titulo = f"Secreto nuevo de «{nombre}»" if rotada else f"Creamos «{nombre}»"

    def bloque(rotulo, texto, ayuda=None):
        i = info(ayuda) if ayuda else ""
        return (f'<div class="bx-tcmp"><span class="rt">{rotulo}{i}</span><div class="mc-tcmd"><code>{texto}</code>'
                f'<button type="button" class="cb cb-sec">{SVG_COPIAR} Copiar</button></div></div>')

    return ('<div class="ap-velo"></div><div class="ap-hoja mc-alta" role="dialog" aria-label="' + titulo + '"><span class="asa"></span>'
            f'<div class="hc"><h2>{titulo}</h2></div><div class="hb" style="overflow: auto;">'
            f'<div class="bx-tav aten">{SVG_ATEN}<div class="tx"><b>{aviso}</b></div></div>'
            + bloque("Secreto", s) + bloque("Dirección del servidor MCP", DIRECCION, "Cargala en el cliente MCP del sistema externo.")
            + bloque("Encabezado", f"Authorization: Bearer {s}")
            + ev([("Vence", f"{vence(90)}, en 90 días")], "tel")
            + '</div><div class="hp"><button type="button" class="cb cb-pri lleno">Listo</button></div></div>')


def m_mcp_integracion_secreto():
    E = [("Recién creada", tel_lista("Integraciones", tarjetas_int(sumar=NUEVA), hoja_secreto("BI de ventas 2", "e41b"))),
         ("Después de rotar", tel_lista("Integraciones", tarjetas_int(cambio={"ERP contable": ("ok", "Activa", None, vence(90))}),
                                        hoja_secreto("ERP contable", "9d3e", True)))]
    nombres, cuerpos = zip(*E)
    return tablero("M-Configuracion-Base2", "M-MCP-Integracion-Secreto", "El secreto de una integración · teléfono", list(cuerpos),
                   list(nombres), 390, 844, tel=True)


def hoja_rotar():
    return ('<div class="ap-velo"></div><div class="ap-hoja" role="alertdialog" aria-label="¿Rotar el secreto de «ERP contable»?"><span class="asa"></span>'
            '<div class="hc"><h2>¿Rotar el secreto de «ERP contable»?</h2></div><div class="hb"><p class="ap-txt-l" style="margin: 0;">'
            'El secreto de ahora deja de andar en el acto: el sistema que la usa tiene que cargar el nuevo.</p>'
            + tpicker("Vence en", "90 días") + '</div><div class="hp"><button type="button" class="cb cb-pri lleno">Rotar secreto</button>'
            '<button type="button" class="cb cb-sec">Cancelar</button></div></div>')


def m_mcp_integracion_rotar():
    lista_html = tarjetas_int()
    E = [("Confirmación", tel_lista("Integraciones", lista_html, hoja_rotar())),
         ("Vence en: abierto", tel_lista("Integraciones", lista_html,
                                         pk_tel("Vence en", [(f"{d} días", f"Vence el {vence(d)}", d == 90, None) for d in VENCIMIENTOS])))]
    nombres, cuerpos = zip(*E)
    return tablero("M-Configuracion-Base2", "M-MCP-Integracion-Rotar", "Rotar el secreto · teléfono", list(cuerpos), list(nombres), 390, 844,
                   tel=True)


def m_mcp_integracion_baja():
    lista_html = tarjetas_int()
    E = [("Confirmación", tel_lista("Integraciones", lista_html, b2.hoja_tel("¿Dar de baja «BI de ventas»?", BAJA_TXT, "Dar de baja", "cb-pel")))]
    nombres, cuerpos = zip(*E)
    return tablero("M-Configuracion-Base2", "M-MCP-Integracion-Baja", "Dar de baja una integración · teléfono", list(cuerpos), list(nombres),
                   390, 844, tel=True)


def m_mcp_integracion_comentarios():
    E = []

    def cuerpo(vacia=False, baja=False):
        filas = [("Estado", est("off", "De baja") if baja else est("ok", "Activa")), ("Secreto", mono("…8f2a")),
                 ("Vence", "—" if baja else "08/03/2027"), ("Último uso", "08/12/2026, 14:32"), ("Roles", "Auditor")]
        sec = tzona("Integración", ev(filas, "tel"))
        if vacia:
            com = '<p class="bx-tvac" style="margin: 24px 32px;">Todavía no hay comentarios.</p>'
        else:
            com = "".join(tarjeta(t, [("Herramienta", mono(h) if h else "—"), ("Fecha", f),
                                      ("Detalle", f'<span class="mc-tdet">{d.replace("<", "&lt;").replace(">", "&gt;")}</span>', True)])
                          for t, h, d, f in COMENTARIOS[:3])
        return (sec + f'<span class="ap-gtit">Comentarios del agente{info(AYUDA_COM)}</span>' + com)

    def sumar(n, c, fijo=FIJO_ED):
        E.append((n, tel(MARCO_TEL_ORG, "BI de ventas", "Integraciones", "M-MCP-Integraciones-Org.dc.html",
                         f'<div class="ap-cuerpo bx-cue" style="gap: 0;">{c}</div>', fijo)))

    sumar("Con comentarios", cuerpo())
    sumar("Sin comentarios", cuerpo(vacia=True))
    sumar("Dada de baja", cuerpo(baja=True), "")
    nombres, cuerpos = zip(*E)
    return tablero("M-Configuracion-Base2", "M-MCP-Integracion-Comentarios", "Ficha de una integración · teléfono", list(cuerpos),
                   list(nombres), 390, 844, tel=True)


def tarjetas_cli(tip_en=None, cambio=None):
    h = []
    for nombre, dire, alc, herr, clase, estado, por_que, ultima in CONEX:
        if cambio and nombre in cambio:
            clase, estado, por_que = cambio[nombre]
        d = [("Estado", est(clase, estado, por_que, tip_en == nombre, "b2-tip-abajo"), True), ("Alcance", alc), ("Herramientas", herr),
             ("Dirección", mono(dire), True), ("Última verificación", ultima, True)]
        h.append(tarjeta(nombre, d, acciones=nombre, href="M-MCP-Cliente-Alta.dc.html"))
    return "".join(h)


def m_mcp_cliente():
    E = []
    lista_html = tarjetas_cli()
    E.append(("Con conexiones", tel_lista("Conexiones MCP", lista_html, fab_aria="Agregar conexión")))
    E.append(("Sin conexiones", tel_lista("Conexiones MCP", '<p class="bx-tvac">Todavía no hay conexiones MCP.</p>', fab_aria="Agregar conexión")))
    E.append(("El ⋮ de una activa", tel_lista("Conexiones MCP", lista_html, bx.hoja_acciones(CAT[0], [
        ("Editar", ""), ("Probar y aprobar herramientas", ""), ("Pausar", ""), ("Borrar", "sep pel")]), "Agregar conexión")))
    E.append(("Pausar: confirmación", tel_lista("Conexiones MCP", lista_html, b2.hoja_tel(
        f"¿Pausar «{CAT[0]}»?", "El asistente deja de consultarla hasta que la reactives.", "Pausar"), "Agregar conexión")))
    E.append(("La (i) de Esquema cambiado", tel_lista("Conexiones MCP", tarjetas_cli(tip_en="Precios de la competencia"),
                                                      fab_aria="Agregar conexión")))
    E.append(("Configuración: la entrada", entrada_config("Conexiones MCP", "M-MCP-Cliente.dc.html", "4 conexiones",
                                                          est("mal", "2 con problemas"))))
    nombres, cuerpos = zip(*E)
    return tablero("M-Configuracion-Base2", "M-MCP-Cliente", "Conexiones MCP · teléfono", list(cuerpos), list(nombres), 390, 844, tel=True)


def m_mcp_cliente_alta():
    E = []

    def form(dire=CAT[1], dir_err=None, guardada=False, alcance="Toda la organización"):
        z1 = tzona("Conexión", tcmp("Nombre", CAT[0]) + tpicker("Alcance", alcance)
                   + tcmp("Dirección", dire, mono=True, error=dir_err))
        if guardada:
            cred = (tcmp("Encabezado", "Authorization", req=False, mono=True, apagado=True)
                    + '<div class="bx-tcmp"><span class="rt">Valor</span><div class="bx-tsec"><span class="v" style="font-family: inherit; '
                      'letter-spacing: 0;">Configurado</span><button type="button" class="cb cb-sec">Reemplazar</button>'
                      '<button type="button" class="cb cb-sec">Quitar</button></div></div>')
        else:
            cred = tcmp("Encabezado", "Authorization", req=False, mono=True) + tcmp("Valor", "••••••••••••••••", req=False)
        return z1 + tzona("Credencial", cred, info(AYUDA_CRED))

    fijo = ('<div class="ap-fijo"><button type="button" class="cb cb-sec full">Cancelar</button>'
            '<button type="button" class="cb cb-pri full">Guardar y probar</button></div>')
    E.append(("Nueva: con credencial", tel_form("Nueva conexión MCP", "Conexiones MCP", "M-MCP-Cliente.dc.html", form(), fijo)))
    E.append(("Nueva: el alcance, abierto", tel_form("Nueva conexión MCP", "Conexiones MCP", "M-MCP-Cliente.dc.html", form(), fijo,
                                                     pk_tel("Alcance", [("Toda la organización", "La consultan todas las personas de la organización.", True, None)]
                                                            + [(e, None, False, None) for e in EMPRESAS]))))
    E.append(("Nueva: la dirección no es https", tel_form("Nueva conexión MCP", "Conexiones MCP", "M-MCP-Cliente.dc.html",
                                                          form("http://mcp.proveedores-delta.com.ar/mcp",
                                                               "Escribí una dirección que empiece con https://."), fijo)))
    E.append(("Editar: la credencial configurada", tel_form(CAT[0], "Conexiones MCP", "M-MCP-Cliente.dc.html", form(guardada=True), FIJO_ED)))
    nombres, cuerpos = zip(*E)
    return tablero("M-Configuracion-Base2", "M-MCP-Cliente-Alta", "Nueva conexión MCP y edición · teléfono", list(cuerpos), list(nombres),
                   390, 844, tel=True)


def lista_herr_tel(herr, marcar=(), todas=False, tip_en=None, apagar=False):
    h = []
    for n, d, clase, e, por_que, aprobada, lectura in herr:
        if todas and lectura:
            clase, e, por_que, aprobada = "ok", "Aprobada", None, True
        if not lectura:
            por_que = SOLO_LECTURA
        on = (aprobada or n in marcar) and lectura
        h.append(f'<div class="mc-trow">{casilla(on, apag=not lectura or apagar)}<span class="tx"><b>{n}</b><span>{d}</span>'
                 f'{est(clase, e, por_que, tip_en == n, "b2-tip-abajo")}</span></div>')
    return f'<div class="mc-tlista">{"".join(h)}</div>'


def m_mcp_cliente_probar():
    E = []
    fijo = ('<div class="ap-fijo"><button type="button" class="cb cb-sec full">Probar de nuevo</button>'
            '<button type="button" class="cb cb-pri full">Aprobar y sellar</button></div>')
    fijo_no = fijo.replace('class="cb cb-pri full"', 'class="cb cb-pri full apag"')

    def tav(clave):
        r = resultado(clave)
        return r.replace('class="bx-av', 'class="bx-tav').replace(ev(PRUEBA_OK), ev(PRUEBA_OK, "tel"))

    def sumar(n, titulo, res, herr, f=fijo):
        cuerpo = f'<div style="margin: 0 16px 14px;">{res}</div><span class="ap-gtit">Herramientas{info(AYUDA_HERR)}</span>{herr}'
        E.append((n, tel(MARCO_TEL_ORG, titulo, "Herramientas", "M-MCP-Cliente.dc.html", f'<div class="ap-cuerpo bx-cue" style="gap: 0;">{cuerpo}</div>', f)))

    sumar("Prueba exitosa: aprobar y sellar", CAT[0], tav("ok"), lista_herr_tel(HERR, marcar=("listar_pedidos",)))
    sumar("Esquema cambiado", "Precios de la competencia", tav("esquema"), lista_herr_tel(HERR_PRECIOS, tip_en="buscar_precio"))
    sumar("Sin conexión", "Tickets de soporte", tav("sin"), lista_herr_tel(HERR, apagar=True), fijo_no)
    sumar("Dirección no permitida", CAT[0], tav("dir"), lista_herr_tel(HERR, apagar=True), fijo_no)
    nombres, cuerpos = zip(*E)
    return tablero("M-Configuracion-Base2", "M-MCP-Cliente-Probar", "Probar y aprobar herramientas · teléfono", list(cuerpos), list(nombres),
                   390, 844, tel=True)


# ---------------------------------------------------------------------------------------------------------------- Config-Plat-MCP
# (clave, rótulo, valor, unidad, ayuda) de la zona nueva (KAN-475; regla 270).
VIGENCIAS = [
    ("Bot", "Respuestas automáticas del bot", "15", "minutos", "De 1 a 60 minutos. Lo que el bot contesta solo."),
    ("Chat", "Mensajes de chat y plantillas", "24", "horas",
     "De 1 a 72 horas. Si la ventana de 24 horas de Meta cierra antes, el mensaje vence con la ventana."),
    ("Dif", "Difusiones", "24", "horas", "De 1 a 72 horas, contadas desde la hora programada de salida."),
    ("Avi", "Avisos de cuenta y alertas", "24", "horas", "De 1 a 72 horas. Los avisos de la cuenta y las alertas, por correo o por WhatsApp."),
    ("Leg", "Avisos legales obligatorios de baja o cierre", "72", "horas",
     "De 24 a 168 horas. Los que la ley obliga a mandar antes de dar de baja una cuenta o cerrar una organización."),
]
AYUDA_VIG = ("Lo que no sale dentro de su plazo no se manda más y queda como no enviado. Los códigos de ingreso, las invitaciones y "
             "los formularios por WhatsApp tienen su propio vencimiento.")
AYUDA_COM_RET = "De 1 a 365 días. Lo que cuentan los sistemas conectados por MCP cuando no pudieron hacer algo."
SIN_PERMISO = "No tenés permiso para cambiar la configuración."


def campo_num(clave, rotulo, valor, unidad, ayuda, error=None, tip_abierto=False, ro=False, ro_tip=False):
    inp = (f'<input class="in2{" err" if error else ""}" id="f-{clave}" type="number" value="{valor}"{" disabled=\"\"" if ro else ""}>'
           + (tip(SIN_PERMISO) if ro and ro_tip else ""))
    e = f'<span class="b2-err" role="alert">{error}</span>' if error else ""
    return (f'<div class="campo2"><label class="et" for="f-{clave}"><span class="b2-et">{rotulo}{info(ayuda, tip_abierto)}</span></label>'
            f'<div class="b2-num b2-env">{inp}<span class="u">{unidad}</span></div>{e}</div>')


def hoja_vigencias(valores=None, error=None, tip_en=None, ro=False):
    v = valores or {}
    campos = "".join(campo_num(k, r, v.get(k, val), u, a, error.get(k) if error else None, tip_en == k, ro, ro and k == "Bot")
                     for k, r, val, u, a in VIGENCIAS)
    return (f'<div class="hoja" role="group" aria-label="Vigencia máxima de la cola de salida"><h2 class="b2-tit-i">Vigencia máxima de la '
            f'cola de salida{info(AYUDA_VIG, tip_en == "zona", "b2-tip-abajo")}</h2><div class="b2-grid">{campos}</div></div>')


PLAT_CONFIG = bx.MARCO_PLAT


def config_plat_pagina(valores=None, error=None, tip_en=None, cambios=False, ro=False, conflicto=False, extra="", com="90"):
    t = PLAT_CONFIG
    # La zona nueva, antes de «Límites de uso».
    ancla = '<div class="hoja" role="group" aria-label="Límites de uso">'
    t = bx.una(t, ancla, hoja_vigencias(valores, error, tip_en, ro) + ancla)
    # El plazo de los comentarios, último en «Privacidad y retención».
    i = t.index('<div class="hoja" role="group" aria-label="Privacidad y retención">')
    g = t.index('<div class="b2-grid">', i)
    k = fin_div(t, g) - len("</div>")
    nuevo = campo_num("Com", "Comentarios de las integraciones", com, "días", AYUDA_COM_RET,
                      "Tiene que ser de 1 a 365." if com == "0" else None, tip_en == "com", ro)
    t = t[:k] + nuevo + t[k:]
    if ro:
        t = re.sub(r'<div class="acciones">.*?</div>', '<div class="acciones"></div>', t, count=1, flags=re.S)
        t = re.sub(r'(<input class="in2[^"]*"[^>]*?)>', lambda m: m.group(1) + ("" if "disabled" in m.group(1) else ' disabled=""') + ">", t)
        t = t.replace('<button type="button" class="b2-pkc"', '<button type="button" disabled="" class="b2-pkc"')
    elif cambios:
        t = bx.una(t, '<button type="button" class="b b-pri" disabled="">Guardar cambios</button>',
                   '<button type="button" class="b b-pri">Guardar cambios</button>')
    if conflicto:
        cartel = ('<div class="w-cartel" role="alert">' + SVG_ATEN + '<span class="tx">Otra persona cambió esto mientras lo editabas.</span>'
                  '<button type="button" class="lnk">Seguir editando</button><button type="button" class="b b-sec">Ver lo nuevo</button></div>')
        j = t.index('<div class="pagina">')
        a = t.index(">", j) + 1
        t = t[:a] + cartel + t[a:]
    if extra:
        k = t.rindex("</main>")
        t = t[:k] + extra + t[k:]
    return t.replace("height: 1820px;", "height: 2060px;", 1)


DLG_MOTIVO = ('<div class="velo"><div class="dlg chico" role="alertdialog" aria-modal="true" aria-label="¿Guardar la configuración?">'
              '<div class="dlg-h"><h2>¿Guardar la configuración?</h2></div><div class="dlg-t">Cambia cuánto espera la cola de salida antes de '
              'descartar un mensaje y cuánto se guardan los comentarios de las integraciones. Lo que ya salió no cambia.</div>'
              '<div class="dlg-b una" style="padding-top: 0;"><div class="campo2"><label class="et" for="conf-motivo">Motivo'
              '<span class="req" aria-hidden="true">*</span></label><textarea class="in2" id="conf-motivo">Las respuestas del bot que salen '
              'tarde confunden: se descartan a los 10 minutos.</textarea></div></div><div class="dlg-f"><button type="button" class="b b-sec">'
              'Cancelar</button><button type="button" class="b b-pri">Guardar</button></div></div></div>')
OTP = "".join(f'<input type="text" inputmode="numeric" maxlength="1" aria-label="Código {n}">' for n in range(1, 7))
DLG_REAUTH = ('<div class="velo"><div class="dlg chico" role="dialog" aria-modal="true" aria-label="Confirmá que sos vos"><div class="dlg-h">'
              '<h2>Confirmá que sos vos</h2></div><div class="dlg-t">Para guardar la configuración, escribí el código de tu app de '
              f'autenticación.</div><div class="dlg-b una ra" style="padding-top: 0;"><div class="otp " role="group" aria-label="Código">{OTP}'
              '</div><button type="button" class="lnk ra-rec">Usar un código de recuperación</button></div><div class="dlg-f">'
              '<button type="button" class="b b-sec">Cancelar</button><button type="button" class="b b-pri">Confirmar</button></div></div></div>')
CSS_REAUTH = """
.ra .otp { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; }
.ra .otp input { height: 48px; width: 100%; box-sizing: border-box; padding: 0; border: 1px solid var(--borde2); border-radius: 3px; text-align: center; font-size: 20px; font-weight: 600; color: var(--t1); background: #fff; font-family: inherit; }
.ra { gap: 10px !important; }
.ra .ra-rec { justify-self: start; font-size: 13.5px; margin-top: 4px; }
.w-cartel { display: flex; align-items: center; gap: 10px; min-height: 44px; box-sizing: border-box; padding: 6px 8px 6px 14px; margin-bottom: 16px; border-radius: 3px; font-size: 13px; background: oklch(0.96 0.06 85); color: oklch(0.4 0.1 70); }
.w-cartel .tx { flex: 1; }
.w-cartel svg { flex-shrink: 0; }
.w-cartel .lnk { color: var(--marca); font-weight: 600; }
"""


def config_plat_mcp():
    E = []
    cambio = {"Bot": "10"}
    E.append(("Sin cambios", config_plat_pagina()))
    E.append(("La (i) de la zona", config_plat_pagina(tip_en="zona")))
    E.append(("La (i) de chat y plantillas", config_plat_pagina(tip_en="Chat")))
    E.append(("La (i) de los comentarios", config_plat_pagina(tip_en="com")))
    E.append(("Con cambios", config_plat_pagina(cambio, cambios=True)))
    E.append(("Un plazo fuera de rango", config_plat_pagina({"Bot": "0", "Leg": "12"}, {"Bot": "Tiene que ser de 1 a 60.",
                                                                                       "Leg": "Tiene que ser de 24 a 168."}, cambios=True)))
    E.append(("Guardar: motivo", config_plat_pagina(cambio, cambios=True, extra=DLG_MOTIVO)))
    E.append(("Guardar: confirmá que sos vos", config_plat_pagina(cambio, cambios=True, extra=DLG_REAUTH)))
    E.append(("Guardado: el aviso", config_plat_pagina(cambio, extra='<div class="toast2" role="status">' + SVG_OK
                                                       + '<span>Guardamos la configuración.</span></div>')))
    E.append(("Otra persona cambió la configuración", config_plat_pagina(cambio, cambios=True, conflicto=True)))
    E.append(("Solo lectura", config_plat_pagina(ro=True)))
    nombres, cuerpos = zip(*E)
    t = tablero("Config-Plat-Base2", "Config-Plat-MCP",
                "Configuración de la plataforma · la vigencia de la cola de salida y el plazo de los comentarios de las integraciones",
                list(cuerpos), list(nombres), 1440, 2060)
    p = PROJ / f"{t}.dc.html"
    x = p.read_text(encoding="utf-8")
    x = x.replace("</helmet>", f'<style data-mcp="reauth">{CSS_REAUTH}</style>\n</helmet>', 1)
    p.write_text(x, encoding="utf-8")
    return t


# ---------------------------------------------------------------------------------------------------------------- M-Config-Plat-MCP
MARCO_TEL_PLAT = bx.MARCO_TEL_PLAT


def tel_num(rotulo, valor, unidad, ayuda, error=None, tip_abierto=False, ro=False):
    e = f'<span class="b2-err" role="alert">{error}</span>' if error else ""
    ct = f'<div class="ct{" err" if error else ""}"{" style=\"color: var(--t3); background: var(--s3);\"" if ro else ""}>{valor}</div>'
    return (f'<div class="ap-cmp"><span class="rt"><span class="b2-et">{rotulo}{info(ayuda, tip_abierto)}</span></span>'
            f'<div class="b2-num">{ct}<span class="u">{unidad}</span></div>{e}</div>')


def m_config_cuerpo(valores=None, error=None, tip_en=None, ro=False, banda=""):
    v = valores or {}
    t = MARCO_TEL_PLAT
    i = t.index('<div class="ap-cuerpo')
    j = fin_div(t, i)
    cuerpo = t[i:j]
    # «Privacidad y retención» con el plazo nuevo y la zona nueva después de WhatsApp: la pantalla, bajada hasta ahí.
    p = cuerpo.index('<span class="ap-sec b2-tit-i">Privacidad y retención')
    lim = cuerpo.index('<span class="ap-sec">Límites de uso')
    abre = cuerpo[:cuerpo.index(">") + 1]
    medio = cuerpo[p:lim]
    g = medio.index('<div class="ap-tarj">')
    k = fin_div(medio, g) - len("</div>")
    medio = medio[:k] + tel_num("Comentarios de las integraciones", "90", "días", AYUDA_COM_RET, ro=ro) + medio[k:]
    campos = "".join(tel_num(r, v.get(c, val), u, a, error.get(c) if error else None, tip_en == c, ro) for c, r, val, u, a in VIGENCIAS)
    zona = (f'<span class="ap-sec b2-tit-i">Vigencia máxima de la cola de salida{info(AYUDA_VIG, tip_en == "zona", "b2-tip-abajo")}</span>'
            f'<div class="ap-tarj">{campos}</div>')
    nuevo = abre.replace('gap: 8px;"', 'gap: 8px; justify-content: flex-end; overflow: hidden;"') + medio + zona + "</div>"
    t = t[:i] + banda + nuevo + t[j:]
    return t


FBANDA = ('<div class="f-banda amb" role="alert">' + SVG_ATEN + '<span class="tx">Otra persona cambió esto mientras lo editabas.'
          '<span class="acc"><a href="#">Seguir editando</a><a href="#">Ver lo nuevo</a></span></span></div>')
OTP_TEL = OTP
HOJA_REAUTH = ('<div class="ap-velo"></div><div class="ap-hoja" role="dialog" aria-label="Confirmá que sos vos"><span class="asa"></span>'
               f'<div class="hc"><div><h2>Confirmá que sos vos</h2></div><button type="button" class="ap-ib" aria-label="Cerrar">{SVG_X_TEL}</button></div>'
               '<div class="hb"><p class="ap-txt-l">Para guardar la configuración, escribí el código de tu app de autenticación.</p><div class="ra">'
               f'<div class="otp " role="group" aria-label="Código">{OTP_TEL}</div><button type="button" class="ra-rec">Usar un código de recuperación'
               '</button></div></div><div class="hp"><button type="button" class="cb cb-sec">Cancelar</button><button type="button" class="cb cb-pri">'
               'Confirmar</button></div></div>')
CSS_TEL_PLAT = """
.ra { display: flex; flex-direction: column; gap: 10px; }
.ra .otp { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; }
.ra .otp input { height: 52px; width: 100%; box-sizing: border-box; padding: 0; border: 1px solid var(--borde2); border-radius: 12px; text-align: center; font-size: 22px; font-weight: 600; color: var(--t1); background: #fff; font-family: inherit; }
.ra-rec { align-self: flex-start; border: 0; background: transparent; padding: 6px 0; font: inherit; font-size: 15px; font-weight: 600; color: var(--marca-tx); }
.f-banda { flex-shrink: 0; display: flex; align-items: flex-start; gap: 10px; padding: 12px 16px; font-size: 14.5px; line-height: 1.4; }
.f-banda svg { flex-shrink: 0; margin-top: 1px; }
.f-banda .tx { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
.f-banda .acc { display: flex; gap: 18px; }
.f-banda .acc a { font-weight: 600; text-decoration: none; color: inherit; }
.f-banda.amb { background: oklch(0.96 0.06 85); color: oklch(0.4 0.1 70); }
.b2-num .ct.err { border-color: var(--peligro); }
"""


def m_config_plat_mcp():
    E = []
    guardar = ('<div class="ap-fijo"><button type="button" class="cb cb-sec full">Descartar cambios</button>'
               '<button type="button" class="cb cb-pri full">Guardar cambios</button></div>')
    cambio = {"Bot": "10"}

    def con_fijo(t, fijo):
        i = t.index('<div class="ap-fijo')
        return t[:i] + fijo + t[fin_div(t, i):]

    E.append(("Sin cambios", m_config_cuerpo()))
    E.append(("La (i) de chat y plantillas", m_config_cuerpo(tip_en="Chat")))
    E.append(("Con cambios", con_fijo(m_config_cuerpo(cambio), guardar)))
    E.append(("Un plazo fuera de rango", con_fijo(m_config_cuerpo({"Bot": "0"}, {"Bot": "Tiene que ser de 1 a 60."}), guardar)))
    motivo = bx.hoja_motivo("¿Guardar la configuración?", "Cambia cuánto espera la cola de salida antes de descartar un mensaje. Lo que ya "
                            "salió no cambia.", "Guardar", motivo="Las respuestas del bot que salen tarde confunden.")
    E.append(("Guardar: motivo", b2.con_hoja(con_fijo(m_config_cuerpo(cambio), guardar), motivo)))
    E.append(("Guardar: confirmá que sos vos", b2.con_hoja(con_fijo(m_config_cuerpo(cambio), guardar), HOJA_REAUTH)))
    E.append(("Otra persona cambió la configuración", con_fijo(m_config_cuerpo(cambio, banda=FBANDA), guardar)))
    E.append(("Solo lectura", con_fijo(m_config_cuerpo(ro=True), "")))
    nombres, cuerpos = zip(*E)
    t = tablero("M-Config-Plat-Base2", "M-Config-Plat-MCP", "Configuración de la plataforma · la vigencia de la cola de salida · teléfono",
                list(cuerpos), list(nombres), 390, 844, tel=True)
    p = PROJ / f"{t}.dc.html"
    x = p.read_text(encoding="utf-8")
    x = x.replace("</helmet>", f'<style data-mcp="reauth">{CSS_TEL_PLAT}</style>\n</helmet>', 1)
    p.write_text(x, encoding="utf-8")
    return t


NUEVOS = []


def main():
    for f in (mcp_integraciones_org, mcp_integracion_alta, mcp_integracion_secreto, mcp_integracion_rotar, mcp_integracion_baja,
              mcp_integracion_comentarios, mcp_cliente, mcp_cliente_alta, mcp_cliente_probar,
              m_mcp_integraciones_org, m_mcp_integracion_alta, m_mcp_integracion_secreto, m_mcp_integracion_rotar, m_mcp_integracion_baja,
              m_mcp_integracion_comentarios, m_mcp_cliente, m_mcp_cliente_alta, m_mcp_cliente_probar,
              config_plat_mcp, m_config_plat_mcp):
        NUEVOS.append(f())
    if "--sin-piezas" not in sys.argv:
        subprocess.run([sys.executable, str(pathlib.Path(__file__).with_name("traspaso10_piezas_1004.py")), "--tableros", ",".join(NUEVOS)],
                       check=True)


if __name__ == "__main__":
    main()
