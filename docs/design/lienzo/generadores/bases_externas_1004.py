"""Propuesta · Bases externas (pedido del usuario del 2026-12-08; plan del back `docs/plans/2026-12-07-bases-externas-por-tunel.md`
y su revisión de arquitectura, H7, H8 y H11). Escribe los tableros nuevos del módulo `external-databases`, para aprobar en su
lienzo aparte (el principal tiene 510 de sus 512 archivos):

- en la organización (`/org/configuracion` › Bases externas, con `externaldatabases.manage`):
  - `BX-Configuracion` y `M-BX-Configuracion`: la zona «Bases externas» de Configuración, vacía y con una conexión en cada estado
    (Activa, Pendiente de instalar, Pausada, Suspendida por Plataforma, No responde y Llave vencida), su ⋮ según el estado y las
    confirmaciones de pausar, dar de baja y borrar; en el teléfono, su pantalla, con una tarjeta por conexión;
  - `BX-Conexion` y `M-BX-Conexion`: el alta y la edición, con el alcance y el modo en la pieza para elegir (262), «Túnel de la
    plataforma» apagado con su motivo si Plataforma no lo habilitó, lo que necesita el túnel propio, sus datos y sus errores,
    «Crear túnel» con el comando que se ve una vez y qué hacer si ya hay otro servicio `Cloudflared`, y los secretos guardados,
    que nadie vuelve a ver;
  - `BX-Probar` y `M-BX-Probar`: «Probar conexión» con cada resultado: anda y es de solo lectura, no responde, abierta sin
    Cloudflare Access, con permisos de escritura o administración (nombrados) y la llave vencida;
- en Plataforma:
  - `Plat-BX-Consulta` y `M-Plat-BX-Consulta`: una consulta `SELECT` declarada para una organización, con sus parámetros, dónde
    se ofrece, la revisión, la prueba, el motivo y la baja;
  - `Config-Plat-BX` y `M-Config-Plat-BX`: las cuentas de Cloudflare de Plataforma, con sus llaves en uso (12, 45 y 50 de 50),
    el alta de una cuenta y el reemplazo de su token.

Los tableros de siempre que cambian (`Organizacion`, `Rol`, `Cuenta-Plat` y sus teléfonos) los copia con sufijo `-BX`
`bases_externas_copias_1004.py`, y `bases_externas_registrar_1004.py` escribe `canvas-bx.json`.

Cada tablero parte del marco de un tablero aprobado (`Configuracion-Base2`, `M-Configuracion-Base2`, `Config-Plat-Base2` y
`M-Config-Plat-Base2`) con las piezas de `base2_comun.py`, y escribe las medidas de antes de la escala: después corre la pasada de
las piezas (`traspaso10_piezas_1004.py --tableros …`). Se puede volver a correr.
"""
import pathlib
import re
import subprocess
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import base2_comun as b2  # noqa: E402
from base2_comun import (AD, ARO, NADA_T, SVG_ATEN, SVG_BORRAR, SVG_ERR, SVG_I, SVG_KEB, SVG_LAPIZ, SVG_OK, SVG_REENVIAR,  # noqa: E402
                         SVG_TILDE, SVG_X, campo, cabeza, fin_div, lista, op, pk_tel, tarjeta, tip)
from estados_util import rango_bloque  # noqa: E402

PROJ = b2.PROJ
APROBAR = " · para aprobar"
ORG = "Grupo Delta"

# ---------------------------------------------------------------------------------------------------------------- íconos
def _svg(cuerpo, tam=16, grosor=2):
    return (f'<svg width="{tam}" height="{tam}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="{grosor}" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{cuerpo}</svg>')


SVG_MAS = _svg('<path d="M12 5v14"/><path d="M5 12h14"/>', 16, 2.25)
SVG_PAUSA = _svg('<rect x="7" y="5" width="3.5" height="14" rx="1"/><rect x="13.5" y="5" width="3.5" height="14" rx="1"/>')
SVG_PLAY = _svg('<path d="M8 5.5v13l10.5-6.5Z"/>')
SVG_PROBAR = _svg('<path d="M9 7V3M15 7V3"/><path d="M6 7h12v4a6 6 0 0 1-12 0Z"/><path d="M12 17v4"/>')
SVG_COPIAR = _svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>')
SVG_VOL = _svg('<path d="M14.5 5.5 8 12l6.5 6.5"/>')
SVG_VOL_TEL = _svg('<path d="M14.5 5.5 8 12l6.5 6.5"/>', 24, 2)
SVG_SUSP = _svg('<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>')
SVG_X_TEL = _svg('<path d="M7 7l10 10"/><path d="M17 7 7 17"/>', 22, 2)

# ---------------------------------------------------------------------------------------------------------------- datos
# (nombre, alcance, modo, base, clase del estado, estado, por qué, última lectura). En orden de nombre (264).
CONEX = [
    ("Contabilidad", "Toda la organización", "Túnel propio", "Contab_2026", "mal", "Llave vencida",
     "Cloudflare rechazó la llave el 01/12/2026, 08:00. Creá un service token nuevo en Cloudflare Access y reemplazá el Client ID "
     "y el Client Secret de la conexión.", "30/11/2026, 23:58"),
    ("Depósito Norte", "Delta Norte S.A.", "Túnel de la plataforma", "Stock_Norte", "pend", "Pendiente de instalar",
     "Falta correr el comando en el servidor de Delta Norte S.A. Si lo perdiste, generá otro desde el ⋮.", None),
    ("ERP central", "Toda la organización", "Túnel de la plataforma", "ERP_Delta", "ok", "Activa", None, "08/12/2026, 14:32"),
    ("Facturación vieja", "Delta S.A.", "Túnel propio", "Fact_Hist", "aten", "Pausada",
     "Se pausó sola el 07/12/2026, 03:00: el nombre quedó abierto a internet sin Cloudflare Access. Protegelo otra vez en "
     "Cloudflare y reactivala.", "06/12/2026, 18:20"),
    ("Precios mayoristas", "Delta S.A.", "Túnel de la plataforma", "Precios", "aten", "Suspendida por Plataforma",
     "La suspendió Plataforma el 05/12/2026, 10:20, por «Consultas que frenaban el servidor del ERP». Para reactivarla, escribí a "
     "soporte.", "05/12/2026, 10:12"),
    ("Sucursal Córdoba", "Delta Sur S.R.L.", "Túnel propio", "Ventas_Cba", "mal", "No responde",
     "No responde desde el 08/12/2026, 11:05. Revisá que el servidor esté prendido y con internet, y que el servicio Cloudflared "
     "esté corriendo.", "08/12/2026, 11:04"),
]
EMPRESAS = ["Delta Norte S.A.", "Delta S.A.", "Delta Sur S.R.L."]
COMANDO = ("cloudflared.exe service install eyJhIjoiNGY2YzFhOWUyYjdkNGUwZjhhM2M1YjFkOWU3ZjJhNjAiLCJ0IjoiYjA3ZTVkMmMtOWE0MS00YjNk"
           "LThhMmUtNmMxZjBkOTI3ZTQ1IiwicyI6Ik5qWmhPV1V6WXpFdE1EWmlPQzAwTVRKaUxXRXpNRFF0WVdZeE1UQTJOREptTkRZeCJ9")

# Lo que dice cada «Probar conexión» (B3 del plan: la conexión, los privilegios y el control «sin llave»).
PRUEBA_OK = [("Servidor", "SQL Server 2019 (15.0)"), ("Base", "Ventas_Cba"), ("Login", "lector_abmt"),
             ("Permisos", "Solo lectura"), ("Sin la llave", "Cloudflare no deja entrar"), ("Probada", "08/12/2026, 14:35")]
NO_RESPONDE = ("El servidor no responde.",
               "No hubo respuesta en 5 segundos. Revisá que el servidor esté prendido y con internet, y que el servicio Cloudflared "
               "esté corriendo.")
SIN_ACCESS = ("erp.deltasur.com.ar está abierto a internet sin Cloudflare Access.",
              "Cloudflare dejó entrar sin la llave, y así no se puede guardar. Protegé ese nombre con una aplicación de Cloudflare Access, con la política "
              "Service Auth y su service token, y probá de nuevo.")
ESCRITURA = ("El login lector_abmt puede escribir o administrar la base.",
             "Así no se puede guardar: quitale estos permisos en SQL Server y probá de nuevo.")
EXCESOS = [("db_owner", "Administra toda la base"), ("db_datawriter", "Escribe en todas las tablas"),
           ("EXECUTE en el esquema dbo", "Corre procedimientos, que pueden escribir")]
LLAVE = ("Cloudflare no aceptó la llave.",
         "El service token venció o se borró, y así no se puede guardar. Creá uno nuevo en Cloudflare Access, reemplazá el Client ID y el Client Secret, y probá de nuevo.")

MOTIVO_APAGADO = f"Plataforma todavía no habilitó el túnel de la plataforma para {ORG}. Pedíselo a soporte."
MODOS = [("Túnel propio", "Lo creás en tu cuenta de Cloudflare y cargás sus datos acá."),
         ("Túnel de la plataforma", "Lo crea la plataforma en su cuenta de Cloudflare y te da un comando para tu servidor.")]
REQUISITOS = ["Una cuenta de Cloudflare. El plan gratis alcanza.",
              "Un dominio cargado en esa cuenta, para darle un nombre al túnel.",
              "Alguien técnico que instale el túnel en el servidor de SQL Server, publique el nombre con el servicio "
              "tcp://localhost:1433 y lo proteja con Cloudflare Access, con la política Service Auth y un service token."]
OTRO_CLOUDFLARED = ["Cloudflare instala un solo servicio Cloudflared por servidor: si ya hay uno, el comando avisa que ya existe.",
                    "Si ese servicio es de otro sistema, no lo borres: revisalo con quien lo administra.",
                    "Si es de una conexión de Grupo Delta que ya diste de baja, desinstalalo con cloudflared.exe service uninstall "
                    "y corré de nuevo el comando.",
                    "Si necesitás dos conexiones en el mismo servidor, escribí a soporte."]

# ---------------------------------------------------------------------------------------------------------------- estilos
# Medidas de antes de la escala: la pasada de las piezas las achica en la compu (180).
CSS_BX = """
/* Bases externas (propuesta del 2026-12-08). */
.w-caja.bx-vis, .tarjeta.bx-vis, .hoja.bx-vis, .w-body.bx-vis { overflow: visible; }
.bx-t .w-th, .bx-t .w-tr { grid-template-columns: var(--bx-cols); }
.bx-t .w-tr { min-height: 44px; }
.bx-t .w-tr > span { min-width: 0; overflow-wrap: anywhere; }
.bx-t a.nm { color: var(--t1); font-weight: 600; text-decoration: none; }
.bx-num { justify-self: end; text-align: right; }
.bx-env { position: relative; display: flex; justify-content: flex-end; }
.bx-mn { position: absolute; z-index: 30; right: 0; top: calc(100% + 4px); min-width: 240px; padding: 4px 0; border: 1px solid var(--borde2); border-radius: 3px; background: #fff; box-shadow: 0 12px 32px oklch(0.24 0.014 78 / 0.14); text-align: left; }
.bx-mi { position: relative; display: flex; align-items: center; gap: 10px; box-sizing: border-box; width: 100%; min-height: 36px; padding: 0 14px; border: 0; border-top: 1px solid var(--borde); background: transparent; color: var(--t1); font: inherit; font-size: 14px; text-align: left; white-space: nowrap; }
.bx-mi:first-child { border-top: 0; }
.bx-mi > svg { flex: none; width: 16px; height: 16px; color: var(--t3); }
.bx-mi.sep { border-top: 4px solid var(--s3); }
.bx-mi.pel, .bx-mi.pel > svg { color: var(--peligro); }
.bx-mi.apag, .bx-mi.apag > svg { color: var(--t3); }
.bx-mi .acc-tip { left: auto; right: 0; bottom: calc(100% - 2px); width: 280px; white-space: normal; }
.bx-mi .acc-tip::after { left: auto; right: 18px; }
.bx-t .b2-i .acc-tip, .tarjeta .tt-f .b2-i .acc-tip, .bx-der .acc-tip { left: auto !important; right: -10px; }
.bx-t .b2-i .acc-tip::after, .tarjeta .tt-f .b2-i .acc-tip::after, .bx-der .acc-tip::after { left: auto !important; right: 12px; }
.b2-op.apag .acc-tip { top: calc(100% - 6px); bottom: auto; }
.b2-op.apag .acc-tip::after { top: auto; bottom: 100%; border-top-color: transparent; border-bottom-color: oklch(0.27 0.012 60); }
.bx-vac { padding: 36px 16px; color: var(--t2); font-size: 14px; text-align: center; }
.bx-cab { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 40px; padding: 0 6px 0 16px; border-bottom: 1px solid oklch(0.89 0.031 95); background: oklch(0.945 0.027 95); color: var(--t1); font-size: 13px; font-weight: 600; }
.bx-cab .ac { display: flex; align-items: center; gap: 8px; }
.bx-tit { display: inline-flex; align-items: center; gap: 2px; }
.bx-zona { display: flex; flex-direction: column; gap: 12px; padding: 16px 20px 20px; }
.bx-g2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 16px; align-items: start; }
.bx-g2 > .todo { grid-column: 1 / -1; }
.bx-fila { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.bx-sec { display: flex; align-items: center; gap: 10px; min-height: 36px; padding: 0 10px 0 12px; border: 1px solid var(--borde2); border-radius: 3px; background: var(--s3); color: var(--t1); font-size: 14px; }
.bx-sec .v { flex: 1; min-width: 0; font-family: ui-monospace, "Cascadia Mono", Consolas, monospace; letter-spacing: 0.04em; }
.bx-in { box-sizing: border-box; width: 100%; height: 36px; padding: 0 12px; border: 1px solid var(--borde2); border-radius: 3px; background: #fff; color: var(--t1); font: inherit; font-size: 14px; }
.bx-in.err { border-color: oklch(0.57 0.2 25); box-shadow: 0 0 0 1px oklch(0.57 0.2 25); }
.bx-in.apag { background: var(--s3); color: var(--t3); }
.bx-in.mono { font-family: ui-monospace, "Cascadia Mono", Consolas, monospace; }
.bx-err { display: block; margin-top: 5px; color: var(--peligro); font-size: 12.5px; }
.bx-rt { display: inline-flex; align-items: center; gap: 2px; color: var(--t2); font-size: 13px; font-weight: 600; }
.bx-rt .req { color: var(--peligro); margin-left: 2px; }
.bx-cmp { position: relative; display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.bx-cmd { display: flex; align-items: flex-start; gap: 10px; padding: 10px 10px 10px 12px; border: 1px solid var(--borde2); border-radius: 3px; background: var(--s2); }
.bx-cmd code { flex: 1; min-width: 0; color: var(--t1); font-family: ui-monospace, "Cascadia Mono", Consolas, monospace; font-size: 13px; line-height: 1.5; overflow-wrap: anywhere; word-break: break-all; }
.bx-sql { box-sizing: border-box; width: 100%; min-height: 150px; margin: 0; padding: 10px 12px; border: 1px solid var(--borde2); border-radius: 3px; background: #fff; color: var(--t1); font-family: ui-monospace, "Cascadia Mono", Consolas, monospace; font-size: 13px; line-height: 1.6; white-space: pre-wrap; }
.bx-sql.err { border-color: oklch(0.57 0.2 25); box-shadow: 0 0 0 1px oklch(0.57 0.2 25); }
.bx-sql .kw { color: oklch(0.45 0.12 250); font-weight: 600; }
.bx-av { display: flex; align-items: flex-start; gap: 10px; padding: 10px 12px; border: 1px solid var(--borde2); border-left: 3px solid oklch(0.57 0.2 25); border-radius: 3px; background: #fff; color: var(--t1); font-size: 14px; line-height: 1.45; }
.bx-av > svg { flex: none; margin-top: 1px; color: oklch(0.57 0.2 25); }
.bx-av.ok { border-left-color: oklch(0.6 0.13 155); }
.bx-av.ok > svg { color: oklch(0.55 0.13 155); }
.bx-av.aten { border-left-color: oklch(0.72 0.15 70); }
.bx-av.aten > svg { color: oklch(0.6 0.14 70); }
.bx-av .tx { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.bx-av .tx b { font-weight: 600; }
.bx-av .ev { margin-top: 4px; }
.bx-pasos { margin: 0; padding: 0; list-style: none; counter-reset: bx; display: flex; flex-direction: column; gap: 10px; }
.bx-pasos li { position: relative; padding-left: 30px; color: var(--t1); font-size: 14px; line-height: 1.5; counter-increment: bx; }
.bx-pasos li::before { content: counter(bx); position: absolute; left: 0; top: 0; display: inline-flex; width: 21px; height: 21px; align-items: center; justify-content: center; border-radius: 50%; background: var(--marca-t); color: var(--marca-tx); font-size: 12px; font-weight: 700; }
.bx-pasos code, .bx-av code { font-family: ui-monospace, "Cascadia Mono", Consolas, monospace; font-size: 12.5px; }
.bx-dlg-b { padding: 16px 20px 18px; display: flex; flex-direction: column; gap: 14px; }
.p-dlg.bx-ancho { width: 520px; }
.bx-muestra { border: 1px solid var(--borde2); border-radius: 3px; overflow: hidden; }
.bx-muestra .h, .bx-muestra .f { display: grid; grid-template-columns: var(--bx-cols); gap: 12px; padding: 0 12px; align-items: center; }
.bx-muestra .h { min-height: 34px; background: oklch(0.945 0.027 95); color: var(--t2); font-size: 13px; font-weight: 600; }
.bx-muestra .f { min-height: 32px; border-top: 1px solid var(--borde); font-size: 13px; }
.bx-muestra .pie { padding: 7px 12px; border-top: 1px solid var(--borde); color: var(--t2); font-size: 12.5px; }
/* 291 · TC5-A: la pieza de etiqueta y valor. */
.ev { display: grid; grid-template-columns: minmax(min-content, 1fr) 2fr; margin: 0; border: 1px solid var(--borde2); border-radius: 3px; overflow: hidden; background: #fff; }
.ev > dt, .ev > dd { margin: 0; padding: 9px 14px; border-top: 1px solid var(--borde); font-size: 13px; line-height: 1.4; min-width: 0; }
.ev > dt { background: oklch(0.97 0.014 95); color: var(--t2); border-right: 1px solid var(--borde); }
.ev > dd { color: var(--t1); overflow-wrap: anywhere; }
.ev > dt:first-of-type, .ev > dt:first-of-type + dd { border-top: 0; }
.ev.bab { border: 0; border-radius: 0; }
.ev.tel { grid-template-columns: minmax(min-content, 2fr) 3fr; }
.ev code { font-family: ui-monospace, "Cascadia Mono", Consolas, monospace; font-size: 12.5px; }
"""

CSS_BX_TEL = """
/* Bases externas en el teléfono: la hoja de acciones (sin íconos, v136), un campo, la llave guardada y el comando. */
.bx-hop { display: flex; align-items: center; min-height: 56px; padding: 0 20px; border-top: 1px solid var(--borde); color: var(--t1); font-size: 16px; }
.bx-hop:first-child { border-top: 0; }
.bx-hop.sep { border-top: 6px solid var(--s3); }
.bx-hop.pel { color: var(--peligro); }
.bx-hop.apag { color: var(--t3); }
.bx-hops { display: flex; flex-direction: column; padding: 0 0 26px; }
.ap-hoja .hb { padding: 6px 20px 14px; display: flex; flex-direction: column; gap: 14px; }
.ap-hoja .hp .cb.lleno.cb-pel { background: var(--peligro); border-color: var(--peligro); color: #fff; }
.bx-tcmp { display: flex; flex-direction: column; gap: 6px; }
.bx-tcmp .rt { display: inline-flex; align-items: center; gap: 2px; color: var(--t2); font-size: 13.5px; font-weight: 600; }
.bx-tcmp .rt .req { color: var(--peligro); margin-left: 2px; }
.bx-tin { box-sizing: border-box; display: flex; align-items: center; width: 100%; min-height: 48px; padding: 0 14px; border: 1px solid var(--borde2); border-radius: 10px; background: #fff; color: var(--t1); font: inherit; font-size: 16px; }
.bx-tin.err { border-color: oklch(0.57 0.2 25); box-shadow: 0 0 0 1px oklch(0.57 0.2 25); }
.bx-tin.apag { background: var(--s3); color: var(--t3); }
.bx-tin.mono, .bx-tsec .v { font-family: ui-monospace, "Cascadia Mono", Consolas, monospace; font-size: 15px; }
.bx-tin.area { min-height: 96px; align-items: flex-start; padding-top: 12px; }
.bx-terr { color: var(--peligro); font-size: 13.5px; }
.bx-tsec { display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 0 6px 0 14px; border: 1px solid var(--borde2); border-radius: 10px; background: var(--s3); }
.bx-tsec .v { flex: 1; min-width: 0; letter-spacing: 0.04em; }
.bx-tsec .cb { height: 40px; border-radius: 10px; }
.bx-tcmd { display: flex; flex-direction: column; gap: 10px; padding: 12px; border: 1px solid var(--borde2); border-radius: 12px; background: var(--s2); }
.bx-tcmd code { font-family: ui-monospace, "Cascadia Mono", Consolas, monospace; font-size: 13.5px; line-height: 1.5; word-break: break-all; }
.bx-tcmd .cb { height: 44px; border-radius: 10px; justify-content: center; }
.bx-tzona { display: flex; flex-direction: column; gap: 14px; margin: 0 16px; padding: 16px; border-radius: 14px; background: #fff; box-shadow: 0 0 0 1px var(--borde); }
.bx-tav { display: flex; gap: 10px; padding: 12px 14px; border: 1px solid var(--borde2); border-left: 3px solid oklch(0.57 0.2 25); border-radius: 10px; background: #fff; font-size: 15px; line-height: 1.45; }
.bx-tav > svg { flex: none; margin-top: 2px; color: oklch(0.57 0.2 25); }
.bx-tav.ok { border-left-color: oklch(0.6 0.13 155); }
.bx-tav.ok > svg { color: oklch(0.55 0.13 155); }
.bx-tav.aten { border-left-color: oklch(0.72 0.15 70); }
.bx-tav.aten > svg { color: oklch(0.6 0.14 70); }
.bx-tav .tx { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.bx-tav .tx b { font-weight: 600; }
.bx-tbtn { display: flex; }
.bx-tbtn .cb { flex: 1; height: 48px; border-radius: 12px; justify-content: center; font-size: 16px; }
.bx-tsql { margin: 0; padding: 12px; border: 1px solid var(--borde2); border-radius: 10px; background: var(--s2); font-family: ui-monospace, "Cascadia Mono", Consolas, monospace; font-size: 13px; line-height: 1.55; white-space: pre-wrap; word-break: break-word; }
.bx-tsql .kw { color: oklch(0.45 0.12 250); font-weight: 600; }
.ev.tel > dt, .ev.tel > dd { padding: 9px 12px; font-size: 14.5px; }
.ap-cuerpo.bx-cue { padding: 4px 0 24px; gap: 0; overflow: hidden; }
.bx-tvac { margin: 60px 32px 0; color: var(--t2); font-size: 16px; text-align: center; }
.b2-tj .v .b2-est { white-space: normal; }
.b2-tj .v .b2-nw { white-space: normal; flex-wrap: wrap; }
.b2-tj .b2-i .acc-tip { left: auto; right: -100px; }
.b2-tj .b2-i .acc-tip::after { left: auto; right: 101px; }
.ap-fab.bx-abajo { bottom: 40px; }
.acc-pk .op.apag .acc-tip { top: calc(100% - 6px); bottom: auto; }
.acc-pk .op.apag .acc-tip::after { top: auto; bottom: 100%; border-top-color: transparent; border-bottom-color: oklch(0.27 0.012 60); }
.bx-tin.mono { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; line-height: 46px; font-size: 14px; }
"""


def css(tel=False):
    return b2.css(tel) + CSS_BX + (CSS_BX_TEL if tel else "")


# ---------------------------------------------------------------------------------------------------------------- el tablero
def tablero(base, nombre_tablero, titulo, cuerpos, estados, ancho, alto, tel=False):
    """Un tablero con un Tweak «estado» y un `sc-if` por estado, con la cabecera (y sus estilos) de `base`."""
    assert len(cuerpos) == len(estados), (nombre_tablero, len(cuerpos), len(estados))
    t = b2.tablero(base, titulo + APROBAR, css(tel), b2.por_estado(cuerpos), estados, ancho, alto)
    # `cabeza` saca los estilos propios del tablero de partida (`data-b2`): vuelven, ya escalados, para lo que queda de su pantalla.
    cab_base = (PROJ / f"{base}.dc.html").read_text(encoding="utf-8")
    propios = re.findall(r'<style data-b2="base2">(.*?)</style>', cab_base[:cab_base.index("</helmet>")], re.S)
    if propios:
        t = t.replace('<style data-b2="base2">', '<style data-bx="base">' + "".join(propios) + '</style>' + chr(10) + '<style data-b2="base2">', 1)
    assert t.count("<sc-if") == t.count("</sc-if>"), nombre_tablero
    (PROJ / f"{nombre_tablero}.dc.html").write_text(t, encoding="utf-8")
    print("ok", nombre_tablero, len(estados), "estados,", len(t))
    return nombre_tablero


def interior(nombre, var="e0"):
    t = (PROJ / f"{nombre}.dc.html").read_text(encoding="utf-8")
    i, j = rango_bloque(t, var)
    bloque = t[i:j]
    return bloque[bloque.index(">") + 1:-len("</sc-if>")]


def cambiar_div(t, inicio, nuevo):
    i = t.index(inicio)
    return t[:i] + nuevo + t[fin_div(t, i):]


def una(t, a, b):
    assert t.count(a) == 1, (a[:120], t.count(a))
    return t.replace(a, b)


def nw(x):
    return f'<span class="b2-nw">{x}</span>'


def est(clase, texto, por_que=None, abierto=False, tip_clase=""):
    return b2.est(clase, texto, por_que, abierto, tip_clase)


def info(texto, abierto=False, tip_clase=""):
    return b2.info(texto, abierto, tip_clase)


def ev(filas, clase=""):
    return f'<dl class="ev{(" " + clase) if clase else ""}">' + "".join(f"<dt>{k}</dt><dd>{v}</dd>" for k, v in filas) + "</dl>"


def sql_html(texto):
    palabras = r"\b(SELECT|FROM|JOIN|ON|WHERE|AND|AS|ORDER BY|INSERT INTO|VALUES|TOP)\b"
    return re.sub(palabras, r'<span class="kw">\1</span>', texto)


# ---------------------------------------------------------------------------------------------------------------- la compu de la organización
MARCO_ORG = interior("Configuracion-Base2")


def org_pagina(miga, banda, cuerpo, extra=""):
    t = una(MARCO_ORG, "<span>Inicio / Configuración</span>", f"<span>{miga}</span>")
    t = cambiar_div(t, '<div class="w-bnd">', banda)
    t = cambiar_div(t, '<div class="w-body">', cuerpo)
    if extra:
        k = t.rindex("</div>")
        t = t[:k] + extra + t[k:]
    return t


def banda_org(titulo, res="", acciones="", volver=None):
    vol = f'<a class="vol" href="{volver}" aria-label="Volver">{SVG_VOL}</a>' if volver else ""
    return (f'<div class="w-bnd"><div class="iz">{vol}<div style="min-width: 0;"><h1>{titulo}</h1><p class="res">{res}</p></div></div>'
            f'<div class="ac">{acciones}</div></div>')


def boton(texto, clase="cb-sec", apagado=None, tip_abierto=False, extra="", href=None):
    dis = AD if apagado else ""
    t = tip(apagado) if apagado and tip_abierto else ""
    if href:
        return f'<a class="cb {clase}" href="{href}"{extra}>{texto}</a>'
    b = f'<button type="button" class="cb {clase}"{dis}{extra}>{texto}</button>'
    return f'<span class="bx-env bx-der" style="display: inline-flex;">{b}{t}</span>' if apagado else b


def menu_org(items):
    """El ⋮ de una fila, abierto: (texto, ícono, clase, motivo de apagada, tooltip abierto)."""
    h = []
    for texto, icono, clase, apagada, abierto in items:
        t = tip(apagada) if apagada and abierto else ""
        h.append(f'<button type="button" class="bx-mi {clase}" role="menuitem"{AD if apagada else ""}>{icono}<span>{texto}</span>{t}</button>')
    return f'<div class="bx-mn" role="menu">{"".join(h)}</div>'


def dlg_org(titulo, cuerpo, botones, alerta=False, cerrar=True, ancho=False):
    x = f'<button type="button" class="ib" aria-label="Cerrar">{SVG_X}</button>' if cerrar else ""
    rol = "alertdialog" if alerta else "dialog"
    return ('<div class="w-oscuro" style="z-index: 6;"></div>'
            f'<div class="p-dlg{" bx-ancho" if ancho else ""}" role="{rol}" aria-modal="true" aria-label="{titulo}"><div class="dc"><span>{titulo}</span>{x}</div>'
            f'{cuerpo}<div class="df">{botones}</div></div>')


def confirmar_org(titulo, texto, boton_txt, clase="cb-pri"):
    return b2.confirmar_w(titulo, texto, boton_txt, clase)


def aviso_org(texto, error=False):
    icono = SVG_ERR if error else SVG_OK
    x = f'<button type="button" class="ib" aria-label="Cerrar">{SVG_X}</button>' if error else ""
    return f'<div class="toast2{" mal" if error else ""}" role="status">{icono}<span>{texto}</span>{x}</div>'


# ---------------------------------------------------------------------------------------------------------------- BX-Configuracion
COLS_ORG = "minmax(0, 1.2fr) minmax(0, 1.15fr) minmax(0, 1.2fr) minmax(0, 0.85fr) 200px 150px 40px"


def acciones_conexion(c, extra_pausa=None):
    """Lo que ofrece el ⋮ de una conexión según su estado (209: la tarea primero, lo destructivo al final y en rojo)."""
    nombre, estado = c[0], c[5]
    if estado == "Pendiente de instalar":
        return [("Generar otro comando", SVG_REENVIAR, "", None, False), ("Editar", SVG_LAPIZ, "", None, False),
                ("Borrar", SVG_BORRAR, "sep pel", None, False)]
    if estado == "Suspendida por Plataforma":
        return [("Editar", SVG_LAPIZ, "", None, False),
                ("Reactivar", SVG_PLAY, "apag", "La suspendió Plataforma: solo Plataforma la reactiva.", extra_pausa == "tip"),
                ("Dar de baja", SVG_BORRAR, "sep pel", None, False)]
    pausa = ("Reactivar", SVG_PLAY, "", None, False) if estado == "Pausada" else ("Pausar", SVG_PAUSA, "", None, False)
    return [("Editar", SVG_LAPIZ, "", None, False), ("Probar conexión", SVG_PROBAR, "", None, False), pausa,
            ("Dar de baja", SVG_BORRAR, "sep pel", None, False)]


def filas_org(abierta=None, tip_en=None, menu_tip=None, cambio=None):
    h = []
    for c in CONEX:
        nombre, alcance, modo, base, clase, estado, por_que, ultima = c
        if cambio and nombre in cambio:
            clase, estado, por_que = cambio[nombre]
        abierto = nombre == abierta
        menu = menu_org(acciones_conexion((nombre, alcance, modo, base, clase, estado), menu_tip)) if abierto else ""
        h.append(f'<div class="w-tr"><span><a class="nm" href="BX-Probar.dc.html">{nombre}</a></span><span>{alcance}</span><span>{modo}</span>'
                 f'<span>{base}</span><span>{est(clase, estado, por_que, tip_en == nombre, "b2-tip-abajo")}</span>'
                 f'<span>{ultima or NADA_T}</span><span class="bx-env"><button type="button" class="ib{" on" if abierto else ""}" '
                 f'aria-haspopup="menu" aria-expanded="{"true" if abierto else "false"}" aria-label="Acciones de {nombre}">{SVG_KEB}</button>{menu}</span></div>')
    return "".join(h)


def zona_bx(filas=None, vacia=False):
    cab = (f'<div class="w-cab"><span class="bx-tit">Bases externas{info("Bases SQL Server de solo lectura, conectadas por un túnel de Cloudflare. Las leen los catálogos y el asistente.")}</span>'
           f'<a class="cb cb-sec ch" href="BX-Conexion.dc.html">{SVG_MAS} Agregar conexión</a></div>')
    if vacia:
        return f'<div class="w-caja">{cab}<div class="bx-vac">Todavía no hay bases externas.</div></div>'
    th = ('<div class="w-th"><span>Nombre<span class="b2-fl" aria-hidden="true">↑</span></span><span>Alcance</span><span>Modo</span><span>Base</span>'
          '<span>Estado</span><span>Última lectura</span><span class="sr">Acciones</span></div>')
    return f'<div class="w-caja bx-vis bx-t" style="--bx-cols: {COLS_ORG};">{cab}{th}{filas}</div>'


def config_cuerpo(zona):
    """El cuerpo de Configuración tal cual, con «Bases externas» al final (una zona más de la pantalla de ajustes)."""
    t = MARCO_ORG
    i = t.index('<div class="w-body">')
    cuerpo = t[i:fin_div(t, i)]
    k = cuerpo.rindex("</div>")
    return cuerpo[:k].replace('<div class="w-body">', '<div class="w-body bx-vis" style="overflow: visible;">', 1) + zona + cuerpo[k:]


BANDA_CONFIG = banda_org("Configuración", "", '<button type="button" class="cb cb-sec">Descartar cambios</button>'
                         '<button type="button" class="cb cb-pri" disabled="">Guardar cambios</button>')


def bx_configuracion():
    miga = "Inicio / Configuración"
    E = []

    def sumar(nombre, cuerpo, extra=""):
        E.append((nombre, org_pagina(miga, BANDA_CONFIG, config_cuerpo(cuerpo), extra)))

    sumar("Con conexiones", zona_bx(filas_org()))
    sumar("Sin conexiones", zona_bx(vacia=True))
    sumar("El ⋮ de una activa", zona_bx(filas_org(abierta="ERP central")))
    sumar("El ⋮ de una pausada", zona_bx(filas_org(abierta="Facturación vieja")))
    sumar("El ⋮ de una pendiente de instalar", zona_bx(filas_org(abierta="Depósito Norte")))
    sumar("El ⋮ de una suspendida por Plataforma", zona_bx(filas_org(abierta="Precios mayoristas", menu_tip="tip")))
    sumar("Pausar: confirmación", zona_bx(filas_org()),
          confirmar_org("¿Pausar «ERP central»?", "Los catálogos y el asistente dejan de leerla hasta que la reactives.", "Pausar"))
    sumar("Pausada: el aviso", zona_bx(filas_org(cambio={"ERP central": ("", "Pausada", "La pausó Lucía Fernández el 08/12/2026, 14:40.")})),
          aviso_org("Pausamos «ERP central»."))
    sumar("Dar de baja: confirmación", zona_bx(filas_org()),
          confirmar_org("¿Dar de baja «ERP central»?",
                        "Se borran la conexión, sus datos de acceso y el túnel que creó la plataforma en Cloudflare, y los catálogos "
                        "que la leen dejan de actualizarse. No se puede deshacer.", "Dar de baja", "cb-pel lleno"))
    sumar("Borrar: confirmación", zona_bx(filas_org()),
          confirmar_org("¿Borrar «Depósito Norte»?",
                        "Se borran la conexión y el túnel que creó la plataforma en Cloudflare. No se puede deshacer.", "Borrar",
                        "cb-pel lleno"))
    sumar("La (i) de No responde", zona_bx(filas_org(tip_en="Sucursal Córdoba")))
    sumar("La (i) de Pausada sola", zona_bx(filas_org(tip_en="Facturación vieja")))
    sumar("La (i) de Suspendida por Plataforma", zona_bx(filas_org(tip_en="Precios mayoristas")))
    sumar("La (i) de Llave vencida", zona_bx(filas_org(tip_en="Contabilidad")))
    nombres, cuerpos = zip(*E)
    return tablero("Configuracion-Base2", "BX-Configuracion", "Configuración · Bases externas · /org/configuracion", list(cuerpos),
                   list(nombres), 1440, 900)


# ---------------------------------------------------------------------------------------------------------------- BX-Conexion
def cmp_org(rotulo, control, req=True, ayuda=None, error=None, clase=""):
    i = info(ayuda) if ayuda else ""
    r = ' <span class="req">*</span>' if req else ""
    e = f'<span class="bx-err" role="alert">{error}</span>' if error else ""
    return f'<div class="bx-cmp {clase}"><span class="bx-rt">{rotulo}{r}{i}</span>{control}{e}</div>'


def entrada(valor, error=False, apagado=False, mono=False, tipo="text", aria=""):
    clase = "bx-in" + (" err" if error else "") + (" apag" if apagado else "") + (" mono" if mono else "")
    dis = ' disabled=""' if apagado else ""
    return f'<input class="{clase}" type="{tipo}" value="{valor}" aria-label="{aria}"{dis}>'


def secreto(final, aria):
    return (f'<div class="bx-sec" aria-label="{aria}"><span class="v">•••• {final}</span>'
            f'<button type="button" class="cb cb-sec ch">Reemplazar</button></div>')


def caja(titulo, cuerpo, ayuda=None, accion="", visible=False):
    i = info(ayuda) if ayuda else ""
    return (f'<div class="w-caja{" bx-vis" if visible else ""}"><div class="w-cab"><span class="bx-tit">{titulo}{i}</span>{accion}</div>'
            f'<div class="bx-zona">{cuerpo}</div></div>')


def zona_conexion(nombre="", alcance="Toda la organización", modo=None, abierta=None, apagado_tip=False, nombre_err=None,
                  modo_apagado=False):
    """«Conexión»: el nombre, el alcance (toda la organización o una empresa, en la pieza) y el modo."""
    if abierta == "alcance":
        ops = [op("Toda la organización", "La usan todas las empresas.", elegida=alcance == "Toda la organización",
                  activa=alcance == "Toda la organización")]
        ops += [op(e, None, elegida=alcance == e, sep=k == 0) for k, e in enumerate(EMPRESAS)]
        alc = campo(alcance, abierto=True, aria="Alcance", extra=lista(ops))
    else:
        alc = campo(alcance, aria="Alcance")
    if abierta == "modo":
        ops = [op(MODOS[0][0], MODOS[0][1], elegida=modo == MODOS[0][0]),
               op(MODOS[1][0], MODOS[1][1], elegida=modo == MODOS[1][0], apagada=MOTIVO_APAGADO if apagado_tip else None,
                  tip_abierto=apagado_tip)]
        mod = campo(modo or "Elegí el modo", vacio=not modo, abierto=True, aria="Modo", extra=lista(ops))
    elif modo_apagado:
        mod = campo(modo, apagado="El modo no se cambia: para usar el otro, agregá una conexión nueva.", aria="Modo", tip_abierto=False)
    else:
        mod = campo(modo or "Elegí el modo", vacio=not modo, aria="Modo")
    cuerpo = (f'<div class="bx-g2">{cmp_org("Nombre", entrada(nombre, error=bool(nombre_err), aria="Nombre"), error=nombre_err)}'
              f'{cmp_org("Alcance", alc, ayuda="Toda la organización, o una empresa: entonces solo la usan los permisos de esa empresa.")}'
              f'{cmp_org("Modo", mod, ayuda="Quién crea el túnel de Cloudflare: tu organización o la plataforma.")}</div>')
    return caja("Conexión", cuerpo, visible=abierta is not None)


def zona_cloudflare(datos=None, errores=None, guardado=False):
    d = datos or {}
    e = errores or {}
    host = cmp_org("Nombre del túnel", entrada(d.get("host", ""), error="host" in e, mono=True, aria="Nombre del túnel"),
                   ayuda="El nombre público que publicaste en Cloudflare con el servicio tcp://localhost:1433, por ejemplo "
                         "erp.tuempresa.com.", error=e.get("host"), clase="todo")
    cid = cmp_org("Client ID", entrada(d.get("cid", ""), error="cid" in e, mono=True, aria="Client ID"), error=e.get("cid"),
                  ayuda="El del service token de la aplicación de Cloudflare Access.")
    if guardado:
        csec = cmp_org("Client Secret", secreto("9f2c", "Client Secret guardado"), ayuda="Se guarda cifrado y nadie lo vuelve a ver.")
    else:
        csec = cmp_org("Client Secret", entrada(d.get("csec", ""), error="csec" in e, tipo="password", aria="Client Secret"),
                       ayuda="Se guarda cifrado y nadie lo vuelve a ver.", error=e.get("csec"))
    acc = f'<button type="button" class="ib" aria-label="Lo que necesita el túnel propio">{SVG_I}</button>'
    return caja("Cloudflare", f'<div class="bx-g2">{host}{cid}{csec}</div>', accion=acc)


def zona_base(datos=None, errores=None, guardado=False, apagada=None, prueba="", probando=False):
    d = datos or {}
    e = errores or {}
    base = cmp_org("Nombre de la base", entrada(d.get("base", ""), error="base" in e, apagado=bool(apagada), aria="Nombre de la base"),
                   error=e.get("base"))
    usu = cmp_org("Usuario del login lector", entrada(d.get("usu", ""), error="usu" in e, apagado=bool(apagada), aria="Usuario"),
                  ayuda="Un login de SQL Server que solo puede leer: sin db_owner, db_datawriter, db_ddladmin ni EXECUTE.",
                  error=e.get("usu"))
    if guardado:
        pas = cmp_org("Contraseña", secreto("3a71", "Contraseña guardada"), ayuda="Se guarda cifrada y nadie la vuelve a ver.")
    else:
        pas = cmp_org("Contraseña", entrada(d.get("pas", ""), error="pas" in e, tipo="password", apagado=bool(apagada), aria="Contraseña"),
                      ayuda="Se guarda cifrada y nadie la vuelve a ver.", error=e.get("pas"))
    if probando:
        btn = f'<button type="button" class="cb cb-sec" aria-disabled="true">{ARO} Probando…</button>'
    elif apagada:
        btn = boton("Probar conexión", apagado=apagada)
    else:
        btn = boton("Probar conexión")
    cuerpo = f'<div class="bx-g2">{base}<span></span>{usu}{pas}</div><div class="bx-fila">{btn}</div>{prueba}'
    return caja("Base de datos", cuerpo, visible=bool(apagada))


def zona_tunel(paso):
    """El túnel de la plataforma: «Crear túnel», creando, el comando que se ve una vez, o pendiente de instalar sin el comando."""
    ayuda = "La plataforma crea el túnel en su cuenta de Cloudflare, con su nombre y su llave, y te da un comando para tu servidor."
    if paso in ("crear", "creando"):
        btn = (f'<button type="button" class="cb cb-pri" aria-disabled="true">{ARO} Creando túnel…</button>' if paso == "creando"
               else '<button type="button" class="cb cb-pri">Crear túnel</button>')
        return caja("Túnel", f'<div class="bx-fila">{btn}</div>', ayuda=ayuda)
    if paso == "pendiente":
        cuerpo = ev([("Nombre", "erp-7c41.tuneles-abmt.com"), ("Cuenta de Cloudflare", "La de la plataforma"),
                     ("Creado", "08/12/2026, 14:20"), ("Instalado", "Todavía no")], "bab")
        return (f'<div class="w-caja"><div class="w-cab"><span class="bx-tit">Túnel{info(ayuda)}</span>'
                f'<button type="button" class="cb cb-sec ch">Generar otro comando</button></div>{cuerpo}</div>')
    cmd = (f'<div class="bx-cmd"><code>{COMANDO}</code><button type="button" class="cb cb-sec ch">{SVG_COPIAR} Copiar</button></div>')
    cuerpo = (f'<div class="bx-av aten">{SVG_ATEN}<div class="tx"><span><b>Copialo ahora: no se vuelve a ver.</b> Si lo perdés, generá otro desde el ⋮ de la conexión.</span></div></div>'
              + cmp_org("Comando para instalar el túnel", cmd, req=False)
              + ev([("Dónde", "En el servidor Windows donde está SQL Server"), ("Cómo", "En PowerShell, abierto como Administrador"),
                    ("Nombre del túnel", "erp-7c41.tuneles-abmt.com")])
              + '<div class="bx-fila"><button type="button" class="cb cb-sec ch">Ya hay otro servicio Cloudflared en ese servidor</button></div>')
    return caja("Túnel", cuerpo, ayuda=ayuda)


def dlg_requisitos():
    cuerpo = ('<div class="bx-dlg-b"><ol class="bx-pasos">' + "".join(f"<li>{r}</li>" for r in REQUISITOS) + "</ol></div>")
    return dlg_org("Lo que necesita el túnel propio", cuerpo, '<button type="button" class="cb cb-pri">Entendido</button>', ancho=True)


def dlg_otro_cloudflared():
    cuerpo = ('<div class="bx-dlg-b"><ol class="bx-pasos">' + "".join(f"<li>{r}</li>" for r in OTRO_CLOUDFLARED) + "</ol></div>")
    return dlg_org("Si ya hay otro servicio Cloudflared", cuerpo, '<button type="button" class="cb cb-pri">Entendido</button>', ancho=True)


PROPIO = {"host": "erp.deltasur.com.ar", "cid": "4f1c2a9be07d3e5f1a2b3c4d5e6f7a8b.access", "csec": "••••••••••••••••••••••••",
          "base": "Ventas_Cba", "usu": "lector_abmt", "pas": "••••••••••••"}


def bx_conexion():
    miga = "Inicio / Configuración / Nueva conexión"
    vol = "BX-Configuracion.dc.html"
    nueva = banda_org("Nueva conexión", "", boton("Cancelar", href=vol) + boton("Guardar conexión", "cb-pri"), vol)
    nueva_sin_tunel = banda_org("Nueva conexión", "", boton("Cancelar", href=vol)
                                + boton("Guardar conexión", "cb-pri", apagado="Primero creá el túnel."), vol)
    E = []

    def sumar(nombre, banda, zonas, extra="", m=miga):
        E.append((nombre, org_pagina(m, banda, f'<div class="w-body bx-vis" style="overflow: visible;">{"".join(zonas)}</div>', extra)))

    sin_modo = zona_base(apagada="Primero elegí el modo.")
    sumar("Nueva: el modo, abierto", nueva, [zona_conexion("Depósito Norte", "Delta Norte S.A.", None, "modo"), sin_modo])
    sumar("Nueva: el túnel de la plataforma, apagado", nueva,
          [zona_conexion("Depósito Norte", "Delta Norte S.A.", None, "modo", apagado_tip=True), sin_modo])
    sumar("Nueva: el alcance, abierto", nueva, [zona_conexion("Depósito Norte", "Delta Norte S.A.", None, "alcance"), sin_modo])
    sumar("Túnel propio: lo que necesitás", nueva,
          [zona_conexion("Sucursal Córdoba", "Delta Sur S.R.L.", "Túnel propio"), zona_cloudflare(), zona_base()], dlg_requisitos())
    sumar("Túnel propio: los datos", nueva,
          [zona_conexion("Sucursal Córdoba", "Delta Sur S.R.L.", "Túnel propio"), zona_cloudflare(PROPIO), zona_base(PROPIO)])
    sumar("Túnel propio: faltan datos", nueva,
          [zona_conexion("Sucursal Córdoba", "Delta Sur S.R.L.", "Túnel propio"),
           zona_cloudflare({"host": "192.168.0.10", "cid": PROPIO["cid"]},
                           {"host": "Escribí un nombre de tu dominio en Cloudflare, no una dirección IP.", "csec": "Escribí el Client Secret."}),
           zona_base({"base": "Ventas_Cba", "usu": "lector_abmt"}, {"pas": "Escribí la contraseña."})])
    sumar("Túnel propio: guardando", banda_org("Nueva conexión", "", boton("Cancelar", href=vol)
                                                + f'<button type="button" class="cb cb-pri" aria-disabled="true">{ARO} Probando y guardando…</button>', vol),
          [zona_conexion("Sucursal Córdoba", "Delta Sur S.R.L.", "Túnel propio"), zona_cloudflare(PROPIO), zona_base(PROPIO)])
    plat = zona_conexion("Depósito Norte", "Delta Norte S.A.", "Túnel de la plataforma")
    sin_tunel = zona_base({"base": "", "usu": ""}, apagada="Primero creá el túnel.")
    sumar("Túnel de la plataforma: crear el túnel", nueva_sin_tunel, [plat, zona_tunel("crear"), sin_tunel])
    sumar("Túnel de la plataforma: creando…", nueva_sin_tunel, [plat, zona_tunel("creando"), sin_tunel])
    sumar("Túnel de la plataforma: no se pudo crear", nueva_sin_tunel, [plat, zona_tunel("crear"), sin_tunel],
          aviso_org("No se pudo crear el túnel en Cloudflare. Probá de nuevo en unos minutos.", error=True))
    pend = banda_org("Depósito Norte", est("pend", "Pendiente de instalar"),
                     f'<button type="button" class="ib" aria-label="Acciones de Depósito Norte">{SVG_KEB}</button>'
                     + boton("Descartar cambios") + boton("Guardar cambios", "cb-pri", extra=' disabled=""'), vol)
    plat_ed = zona_conexion("Depósito Norte", "Delta Norte S.A.", "Túnel de la plataforma", modo_apagado=True)
    base_pend = zona_base({"base": "Stock_Norte", "usu": "lector_abmt"}, guardado=True)
    m2 = "Inicio / Configuración / Depósito Norte"
    sumar("Túnel de la plataforma: el comando", pend, [plat_ed, zona_tunel("comando"), base_pend], m=m2)
    sumar("Túnel de la plataforma: ya hay otro Cloudflared", pend, [plat_ed, zona_tunel("comando"), base_pend], dlg_otro_cloudflared(), m=m2)
    sumar("Pendiente de instalar: después de salir", pend, [plat_ed, zona_tunel("pendiente"), base_pend], m=m2)
    sumar("Generar otro comando: confirmación", pend, [plat_ed, zona_tunel("pendiente"), base_pend],
          confirmar_org("¿Generar otro comando para «Depósito Norte»?",
                        "El comando de antes deja de servir. Si ya lo instalaste, volvé a correr el nuevo en el servidor.",
                        "Generar comando"), m=m2)
    m3 = "Inicio / Configuración / Sucursal Córdoba"
    ed = banda_org("Sucursal Córdoba", est("ok", "Activa"),
                   f'<button type="button" class="ib" aria-label="Acciones de Sucursal Córdoba">{SVG_KEB}</button>'
                   + boton("Descartar cambios") + boton("Guardar cambios", "cb-pri", extra=' disabled=""'), vol)
    zonas_ed = [zona_conexion("Sucursal Córdoba", "Delta Sur S.R.L.", "Túnel propio", modo_apagado=True),
                zona_cloudflare(PROPIO, guardado=True), zona_base(PROPIO, guardado=True)]
    sumar("Editar: los secretos guardados", ed, zonas_ed, m=m3)
    campo_nuevo = ('<div class="bx-dlg-b">' + cmp_org("Client Secret nuevo", entrada("••••••••••••••••••••", tipo="password", aria="Client Secret nuevo"),
                                                         ayuda="Se guarda cifrado y nadie lo vuelve a ver.") + "</div>")
    sumar("Editar: reemplazar el Client Secret", ed, zonas_ed,
          dlg_org("Reemplazar el Client Secret", campo_nuevo, boton("Cancelar") + boton("Reemplazar", "cb-pri")), m=m3)
    nombres, cuerpos = zip(*E)
    return tablero("Configuracion-Base2", "BX-Conexion", "Nueva conexión y edición · los dos modos · /org/configuracion/bases-externas",
                   list(cuerpos), list(nombres), 1440, 900)


# ---------------------------------------------------------------------------------------------------------------- BX-Probar
def resultado_org(clave):
    if clave == "ok":
        return ('<div class="bx-av ok">' + SVG_OK + '<div class="tx"><b>Anda y es de solo lectura.</b>' + ev(PRUEBA_OK) + "</div></div>")
    titulo, texto = {"no": NO_RESPONDE, "access": SIN_ACCESS, "llave": LLAVE, "escritura": ESCRITURA}[clave]
    extra = ev([(f"<code>{p}</code>", d) for p, d in EXCESOS]) if clave == "escritura" else ""
    return f'<div class="bx-av">{SVG_ERR}<div class="tx"><b>{titulo}</b><span>{texto}</span>{extra}</div></div>'


def bx_probar():
    vol = "BX-Configuracion.dc.html"
    miga = "Inicio / Configuración / Sucursal Córdoba"
    E = []
    casos = [("Probando…", "ok", None), ("Anda y es de solo lectura", "ok", "ok"), ("No responde", "mal", "no"),
             ("Abierta sin Cloudflare Access", "mal", "access"), ("Con permisos de escritura o administración", "mal", "escritura"),
             ("Llave vencida", "mal", "llave")]
    estados_banda = {"no": ("mal", "No responde"), "llave": ("mal", "Llave vencida")}
    for nombre, _, clave in casos:
        c, e = estados_banda.get(clave, ("ok", "Activa"))
        ban = banda_org("Sucursal Córdoba", est(c, e),
                        f'<button type="button" class="ib" aria-label="Acciones de Sucursal Córdoba">{SVG_KEB}</button>'
                        + boton("Descartar cambios") + boton("Guardar cambios", "cb-pri", extra=' disabled=""'), vol)
        zonas = [zona_conexion("Sucursal Córdoba", "Delta Sur S.R.L.", "Túnel propio", modo_apagado=True),
                 zona_cloudflare(PROPIO, guardado=True),
                 zona_base(PROPIO, guardado=True, prueba=resultado_org(clave) if clave else "", probando=clave is None)]
        E.append((nombre, org_pagina(miga, ban, f'<div class="w-body bx-vis" style="overflow: visible;">{"".join(zonas)}</div>')))
    nombres, cuerpos = zip(*E)
    return tablero("Configuracion-Base2", "BX-Probar", "Probar conexión · cada resultado · /org/configuracion/bases-externas/:id",
                   list(cuerpos), list(nombres), 1440, 900)


# ---------------------------------------------------------------------------------------------------------------- el teléfono de la organización
MARCO_TEL_ORG = interior("M-Configuracion-Base2")


def tel(marco, titulo, sub, volver, cuerpo, fijo="", extra="", nav=False):
    """Una pantalla del teléfono con el marco de `marco`: la barra con «‹», el cuerpo y lo fijo abajo."""
    t = marco
    i = t.index('<div class="ap-bar')
    t = t[:i] + (f'<div class="ap-bar int"><a class="ap-ib" aria-label="Volver" href="{volver}">{SVG_VOL_TEL}</a>'
                 f'<div class="tit"><h1>{titulo}</h1><span class="sub">{sub}</span></div></div>') + t[fin_div(t, i):]
    i = t.index('<div class="ap-cuerpo')
    t = t[:i] + cuerpo + t[fin_div(t, i):]
    if '<div class="ap-fijo' in t:
        i = t.index('<div class="ap-fijo')
        t = t[:i] + fijo + t[fin_div(t, i):]
    elif fijo:
        t = t.replace('<span class="ap-raya"></span>', fijo + '<span class="ap-raya"></span>', 1)
    if extra:
        t = t.replace('<span class="ap-raya"></span>', extra + '<span class="ap-raya"></span>', 1)
    return t


def hoja_acciones(titulo, items):
    filas = "".join(f'<div class="bx-hop {c}" role="menuitem"{AD if c == "apag" else ""}>{n}</div>' for n, c in items)
    return ('<div class="ap-velo"></div><div class="ap-hoja" role="dialog" aria-label="' + titulo + '"><span class="asa"></span>'
            f'<div class="hc"><h2>{titulo}</h2><button type="button" class="ap-ib" aria-label="Cerrar">{SVG_X_TEL}</button></div>'
            f'<div class="bx-hops" role="menu">{filas}</div></div>')


def hoja_motivo(titulo, texto, boton_txt, clase="cb-pri", motivo="", error=None):
    e = f'<span class="bx-terr" role="alert">{error}</span>' if error else ""
    return ('<div class="ap-velo"></div><div class="ap-hoja" role="alertdialog" aria-label="' + titulo + '"><span class="asa"></span>'
            f'<div class="hc"><h2>{titulo}</h2></div><div class="hb"><p class="ap-txt-l" style="margin: 0;">{texto}</p>'
            f'<div class="bx-tcmp"><span class="rt">Motivo<span class="req">*</span></span><div class="bx-tin area{" err" if error else ""}">{motivo}</div>{e}</div></div>'
            f'<div class="hp"><button type="button" class="cb {clase} lleno">{boton_txt}</button><button type="button" class="cb cb-sec">Cancelar</button></div></div>')


def tarjetas_conex(tip_en=None, para="org", desde=0):
    h = []
    for nombre, alcance, modo, base, clase, estado, por_que, ultima in CONEX[desde:]:
        datos = [("Estado", est(clase, estado, por_que, tip_en == nombre, "b2-tip-abajo"), True), ("Alcance", alcance), ("Modo", modo), ("Base", base),
                 ("Última lectura", ultima or "—")]
        h.append(tarjeta(nombre, datos, acciones=nombre, href="M-BX-Probar.dc.html" if para == "org" else "#"))
    return "".join(h)


def m_bx_configuracion():
    fab = f'<button type="button" class="ap-fab bx-abajo" aria-label="Agregar conexión">{SVG_MAS.replace("16", "26")}</button>'
    E = []

    def sumar(nombre, cuerpo, extra=""):
        E.append((nombre, tel(MARCO_TEL_ORG, "Bases externas", "Configuración", "M-Configuracion.dc.html", cuerpo, "",
                              fab + extra)))

    lista_html = f'<div class="ap-cuerpo bx-cue">{tarjetas_conex()}</div>'
    sumar("Con conexiones", lista_html)
    sumar("Sin conexiones", '<div class="ap-cuerpo bx-cue"><p class="bx-tvac">Todavía no hay bases externas.</p></div>')
    sumar("El ⋮ de una activa", lista_html, hoja_acciones("ERP central", [("Editar", ""), ("Probar conexión", ""), ("Pausar", ""),
                                                                           ("Dar de baja", "sep pel")]))
    sumar("Dar de baja: confirmación", lista_html,
          b2.hoja_tel("¿Dar de baja «ERP central»?", "Se borran la conexión, sus datos de acceso y el túnel que creó la plataforma "
                      "en Cloudflare, y los catálogos que la leen dejan de actualizarse. No se puede deshacer.", "Dar de baja", "cb-pel"))
    sumar("La (i) de Suspendida por Plataforma", f'<div class="ap-cuerpo bx-cue">{tarjetas_conex("Precios mayoristas", desde=3)}</div>')
    # La entrada: en Configuración, un grupo más que lleva a esta pantalla.
    chev = _svg('<path d="m9.5 6 6 6-6 6"/>', 18)
    grupo = ('<span class="ap-gtit" style="margin: 6px 0px -6px;">Bases externas</span><div class="ap-grupo" style="margin: 0px;">'
             f'<a class="ap-it" href="M-BX-Configuracion.dc.html"><span class="tx"><b>6 conexiones</b><span>{est("mal", "2 con problemas")}</span></span>'
             f'<span style="margin-left: auto; color: var(--t3); display: inline-flex;">{chev}</span></a></div>')
    entrada = MARCO_TEL_ORG.replace('</div><div class="ap-fijo">', grupo + '</div><div class="ap-fijo">', 1)
    assert entrada != MARCO_TEL_ORG
    E.append(("Configuración: la entrada", entrada))
    nombres, cuerpos = zip(*E)
    return tablero("M-Configuracion-Base2", "M-BX-Configuracion", "Bases externas · teléfono", list(cuerpos), list(nombres), 390, 844, tel=True)


def tcmp(rotulo, valor, req=True, error=None, mono=False, apagado=False, clase="", ayuda=None):
    r = '<span class="req">*</span>' if req else ""
    i = info(ayuda) if ayuda else ""
    e = f'<span class="bx-terr" role="alert">{error}</span>' if error else ""
    c = "bx-tin" + (" err" if error else "") + (" mono" if mono else "") + (" apag" if apagado else "") + (f" {clase}" if clase else "")
    return f'<div class="bx-tcmp"><span class="rt">{rotulo}{r}{i}</span><div class="{c}">{valor}</div>{e}</div>'


def tsec(rotulo, final, ayuda="Se guarda cifrado y nadie lo vuelve a ver."):
    return (f'<div class="bx-tcmp"><span class="rt">{rotulo}{info(ayuda)}</span><div class="bx-tsec"><span class="v">•••• {final}</span>'
            '<button type="button" class="cb cb-sec">Reemplazar</button></div></div>')


def tpicker(rotulo, valor, vacio=False, apagado=None):
    return (f'<div class="bx-tcmp"><span class="rt">{rotulo}<span class="req">*</span></span>'
            f'{campo(valor, vacio=vacio, apagado=apagado, aria=rotulo, tip_abierto=False)}</div>')


def tzona(titulo, cuerpo, accion=""):
    return f'<span class="ap-gtit">{titulo}{accion}</span><div class="bx-tzona">{cuerpo}</div>'


def m_bx_conexion():
    E = []
    fijo_nueva = ('<div class="ap-fijo"><button type="button" class="cb cb-sec full">Cancelar</button>'
                  '<button type="button" class="cb cb-pri full">Guardar</button></div>')

    def sumar(nombre, titulo, cuerpo, fijo=fijo_nueva, extra=""):
        E.append((nombre, tel(MARCO_TEL_ORG, titulo, "Bases externas", "M-BX-Configuracion.dc.html",
                              f'<div class="ap-cuerpo bx-cue" style="gap: 0;">{cuerpo}</div>', fijo, extra)))

    pk = pk_tel("Modo", [(MODOS[0][0], MODOS[0][1], False, None), (MODOS[1][0], MODOS[1][1], False, MOTIVO_APAGADO)],
                tip_en=MODOS[1][0])
    base_con = tzona("Conexión", tcmp("Nombre", "Depósito Norte") + tpicker("Alcance", "Delta Norte S.A.")
                     + tpicker("Modo", "Elegí el modo", vacio=True))
    sumar("Nueva: el modo, con el túnel de la plataforma apagado", "Nueva conexión", base_con, extra=pk)
    propio = (tzona("Conexión", tcmp("Nombre", "Sucursal Córdoba") + tpicker("Alcance", "Delta Sur S.R.L.") + tpicker("Modo", "Túnel propio"))
              + tzona("Cloudflare", tcmp("Nombre del túnel", "erp.deltasur.com.ar", mono=True) + tcmp("Client ID", PROPIO["cid"], mono=True)
                      + tcmp("Client Secret", "••••••••••••••••", ayuda="Se guarda cifrado y nadie lo vuelve a ver."),
                      f'<a href="#" aria-label="Lo que necesita el túnel propio">{SVG_I}</a>'))
    sumar("Túnel propio: los datos", "Nueva conexión", propio)
    cmd = (f'<div class="bx-tcmd"><code>{COMANDO}</code><button type="button" class="cb cb-sec">{SVG_COPIAR} Copiar</button></div>')
    tunel = (tzona("Túnel", f'<div class="bx-tav aten">{SVG_ATEN}<div class="tx"><span><b>Copialo ahora: no se vuelve a ver.</b> Si lo perdés, generá otro desde el ⋮.</span></div></div>'
                     + f'<div class="bx-tcmp"><span class="rt">Comando para instalar el túnel</span>{cmd}</div>'
                     + ev([("Dónde", "En el servidor Windows donde está SQL Server"), ("Cómo", "En PowerShell, como Administrador")], "tel")
                     + '<div class="bx-tbtn"><button type="button" class="cb cb-sec">Ya hay otro servicio Cloudflared</button></div>'))
    fijo_ed = ('<div class="ap-fijo"><button type="button" class="cb cb-sec full">Descartar cambios</button>'
               '<button type="button" class="cb cb-pri full apag">Guardar cambios</button></div>')
    sumar("Túnel de la plataforma: el comando", "Depósito Norte", tunel, fijo_ed)
    editar = (tzona("Cloudflare", tcmp("Nombre del túnel", "erp.deltasur.com.ar", mono=True) + tcmp("Client ID", PROPIO["cid"], mono=True)
                    + tsec("Client Secret", "9f2c"))
              + tzona("Base de datos", tcmp("Nombre de la base", "Ventas_Cba") + tcmp("Usuario del login lector", "lector_abmt")
                      + tsec("Contraseña", "3a71", "Se guarda cifrada y nadie la vuelve a ver.")
                      + '<div class="bx-tbtn"><button type="button" class="cb cb-sec">Probar conexión</button></div>'))
    sumar("Editar: los secretos guardados", "Sucursal Córdoba", editar, fijo_ed)
    nombres, cuerpos = zip(*E)
    return tablero("M-Configuracion-Base2", "M-BX-Conexion", "Nueva conexión y edición · teléfono", list(cuerpos), list(nombres), 390, 844, tel=True)


def m_bx_probar():
    E = []
    fijo_ed = ('<div class="ap-fijo"><button type="button" class="cb cb-sec full">Descartar cambios</button>'
               '<button type="button" class="cb cb-pri full apag">Guardar cambios</button></div>')
    for nombre, clave in [("Anda y es de solo lectura", "ok"), ("Con permisos de escritura o administración", "escritura"),
                          ("Abierta sin Cloudflare Access", "access"), ("No responde", "no"), ("Llave vencida", "llave")]:
        if clave == "ok":
            res = f'<div class="bx-tav ok">{SVG_OK}<div class="tx"><b>Anda y es de solo lectura.</b>{ev(PRUEBA_OK, "tel")}</div></div>'
        else:
            titulo, texto = {"no": NO_RESPONDE, "access": SIN_ACCESS, "llave": LLAVE, "escritura": ESCRITURA}[clave]
            extra = ev([(f"<code>{p}</code>", d) for p, d in EXCESOS], "tel") if clave == "escritura" else ""
            res = f'<div class="bx-tav">{SVG_ERR}<div class="tx"><b>{titulo}</b><span>{texto}</span>{extra}</div></div>'
        cuerpo = tzona("Base de datos · Ventas_Cba", '<div class="bx-tbtn"><button type="button" class="cb cb-sec">Probar conexión</button></div>' + res)
        E.append((nombre, tel(MARCO_TEL_ORG, "Sucursal Córdoba", "Bases externas", "M-BX-Configuracion.dc.html",
                              f'<div class="ap-cuerpo bx-cue" style="gap: 0;">{cuerpo}</div>', fijo_ed)))
    nombres, cuerpos = zip(*E)
    return tablero("M-Configuracion-Base2", "M-BX-Probar", "Probar conexión · teléfono", list(cuerpos), list(nombres), 390, 844, tel=True)


# ---------------------------------------------------------------------------------------------------------------- la compu de Plataforma
MARCO_PLAT = interior("Config-Plat-Base2")
GESTION = ('<aside class="adm-panel" id="pl-panel" aria-label="Gestión"><div class="adm-cab"><strong>Gestión</strong>'
           '<button type="button" class="adm-cerrar" aria-label="Cerrar Gestión">@X@</button></div><nav class="ab-sidebar__nav" aria-label="Gestión">'
           '<ul class="ab-sidebar__list"><li><a class="ab-sidebar__link ab-sidebar__link--active" href="Organizacion-BX.dc.html" aria-current="page">@ORG@'
           '<span class="ab-sidebar__link-label">Organizaciones</span></a></li><li><a class="ab-sidebar__link" href="Cuentas.dc.html">@CTA@'
           '<span class="ab-sidebar__link-label">Cuentas</span></a></li><li><a class="ab-sidebar__link" href="Recuperaciones.dc.html">@REC@'
           '<span class="ab-sidebar__link-label">Recuperaciones</span></a></li></ul></nav></aside>')


def _gestion():
    t = (PROJ / "Organizacion.dc.html").read_text(encoding="utf-8")
    i, j = rango_bloque(t, "plEsGestion")
    g = t[i:j]
    svgs = re.findall(r"<svg.*?</svg>", g, re.S)
    assert len(svgs) >= 4, len(svgs)
    return GESTION.replace("@X@", svgs[0]).replace("@ORG@", svgs[1]).replace("@CTA@", svgs[2]).replace("@REC@", svgs[3])


def plat_pagina(miga, banda, cuerpo, extra="", gestion=False, alto=None):
    t = MARCO_PLAT
    if gestion:
        i = t.index('<aside class="adm-panel"')
        j = t.index("</aside>", i) + len("</aside>")
        t = t[:i] + _gestion() + t[j:]
        t = t.replace('class="ab-sidebar__link adm-btn " aria-controls="pl-panel" aria-expanded="false"',
                      'class="ab-sidebar__link adm-btn ab-sidebar__link--active" aria-controls="pl-panel" aria-expanded="true"', 1)
        t = t.replace('class="ab-sidebar__link adm-btn ab-sidebar__link--active" aria-controls="pl-panel" aria-expanded="true"><',
                      'class="ab-sidebar__link adm-btn ab-sidebar__link--active" aria-controls="pl-panel" aria-expanded="true"><', 1)
        # Administración queda cerrada.
        k = t.index('<div class="admin-grupo">')
        t = t[:k] + t[k:].replace("ab-sidebar__link adm-btn ab-sidebar__link--active", "ab-sidebar__link adm-btn ", 1).replace(
            'aria-expanded="true"', 'aria-expanded="false"', 1)
    i = t.index('<ol class="ab-breadcrumbs__list">')
    j = t.index("</ol>", i)
    partes = miga.split(" / ")
    items = []
    for k, p in enumerate(partes):
        if k:
            items.append('<li class="ab-breadcrumbs__separator" aria-hidden="true">/</li>')
        if k == len(partes) - 1:
            items.append(f'<li class="ab-breadcrumbs__item ab-breadcrumbs__item--current" aria-current="page">{p}</li>')
        else:
            items.append(f'<li class="ab-breadcrumbs__item"><a class="ab-breadcrumbs__link" href="Organizacion-BX.dc.html">{p}</a></li>')
    t = t[:i] + '<ol class="ab-breadcrumbs__list">' + "".join(items) + t[j:]
    t = cambiar_div(t, '<div class="banda-pag">', banda)
    t = cambiar_div(t, '<div class="pagina">', cuerpo)
    if extra:
        k = t.rindex("</main>")
        t = t[:k] + extra + t[k:]
    if alto:
        t = t.replace("height: 1820px;", f"height: {alto}px;", 1)
    return t


def banda_plat(titulo, res="", acciones="", volver=None):
    vol = f'<a class="atras" href="{volver}" aria-label="Volver">{SVG_VOL}</a>' if volver else ""
    return (f'<div class="banda-pag"><div class="izq">{vol}<div style="min-width: 0;"><div class="tit"><h1>{titulo}</h1></div>'
            f'<p class="res">{res}</p></div></div><div class="acciones">{acciones}</div></div>')


def bp(texto, clase="b-sec", apagado=None, tip_abierto=False, extra=""):
    dis = AD if apagado else ""
    t = tip(apagado) if apagado and tip_abierto else ""
    b = f'<button type="button" class="b {clase}"{dis}{extra}>{texto}</button>'
    return f'<span class="bx-env bx-der" style="display: inline-flex;">{b}{t}</span>' if apagado else b


def dlg_plat(titulo, texto="", campos="", botones="", cerrar=True, ancho=False):
    x = f'<button type="button" class="dlg-x" aria-label="Cerrar">{SVG_X}</button>' if cerrar else ""
    t = f'<div class="dlg-t">{texto}</div>' if texto else ""
    c = f'<div class="dlg-b una">{campos}</div>' if campos else ""
    return (f'<div class="velo"><div class="dlg chico"{" style=\"width: 560px;\"" if ancho else ""} role="dialog" aria-modal="true" aria-label="{titulo}">'
            f'<div class="dlg-h"><h2>{titulo}</h2>{x}</div>{t}{c}<div class="dlg-f">{botones}</div></div></div>')


def cp(rotulo, control, req=True, ayuda=None, error=None, ancho=False):
    i = info(ayuda) if ayuda else ""
    r = '<span class="req" aria-hidden="true">*</span>' if req else ""
    e = f'<span class="err2" role="alert">{error}</span>' if error else ""
    return f'<div class="campo2{" ancho" if ancho else ""}"><span class="et">{rotulo}{r}{i}</span>{control}{e}</div>'


def inp(valor, tipo="text", error=False, mono=False):
    st = ' style="font-family: ui-monospace, Consolas, monospace;"' if mono else ""
    return f'<input class="in2{" mal" if error else ""}" type="{tipo}" value="{valor}"{st}>'


def motivo_campo(valor="", error=None):
    e = f'<span class="err2" role="alert">{error}</span>' if error else ""
    return (f'<div class="campo2"><label class="et">Motivo<span class="req" aria-hidden="true">*</span></label>'
            f'<textarea class="in2{" mal" if error else ""}">{valor}</textarea>{e}</div>')


# ---------------------------------------------------------------------------------------------------------------- Config-Plat-BX
CUENTA1 = ("Plataforma 1", "4f6c1a9e2b7d4e0f8a3c5b1d9e7f2a60", "tuneles-abmt.com")
CUENTA2 = ("Plataforma 2", "9b2e7d41c0a85f3e6d1b4c7a2e9f0d38", "tuneles2-abmt.com")
CASI = ("Quedan 5 llaves, una por organización. Cuando se llene, las organizaciones nuevas usan otra cuenta: sumá una, o pedile a "
        "Cloudflare que suba el límite.")
LLENA = "No entran organizaciones nuevas en esta cuenta."
COLS_CF = "minmax(0, 1fr) minmax(0, 1.9fr) minmax(0, 1.2fr) 110px 130px 32px"


def tabla_cf(filas, abierta=None, tip_en=None):
    h = [f'<div class="tt-h" style="grid-template-columns: {COLS_CF};"><span>Cuenta<span class="b2-fl" aria-hidden="true">↑</span></span>'
         f'<span>Account ID</span><span>Dominio de túneles</span><span class="bx-num">Llaves{info("Una llave (service token) por organización. Cloudflare admite 50 por cuenta.")}</span>'
         '<span>Estado</span><span class="sr">Acciones</span></div>']
    for (n, aid, dom), usadas, (clase, e, por) in filas:
        menu = ""
        if n == abierta:
            items = [("Reemplazar el token", SVG_LAPIZ, "", None, False),
                     ("Dar de baja", SVG_BORRAR, "sep pel apag", f"Tiene {usadas.split()[0]} organizaciones: se da de baja vacía.", True)]
            menu = menu_org(items)
        h.append(f'<div class="tt-f" style="grid-template-columns: {COLS_CF};"><span class="c1">{n}</span><span><code style="font-size: 13px;">{aid}</code></span>'
                 f'<span>{dom}</span><span class="bx-num">{usadas}</span><span>{est(clase, e, por, tip_en == n, "b2-tip-abajo")}</span>'
                 f'<span class="bx-env"><button type="button" class="kebab" aria-haspopup="menu" aria-expanded="{"true" if n == abierta else "false"}" '
                 f'aria-label="Acciones de {n}">{SVG_KEB}</button>{menu}</span></div>')
    return "".join(h)


def zona_cf(filas=None, abierta=None, tip_en=None, vacia=False):
    cab = (f'<div class="bx-cab"><span class="bx-tit">Cuentas de Cloudflare{info("Las usa el túnel de la plataforma: en cada una, la plataforma crea los túneles, sus nombres y sus llaves.")}</span>'
           f'<span class="ac">{bp("Agregar cuenta")}</span></div>')
    cuerpo = '<div class="bx-vac">Todavía no hay cuentas de Cloudflare.</div>' if vacia else tabla_cf(filas, abierta, tip_en)
    return f'<div class="tarjeta bx-vis">{cab}{cuerpo}</div>'


def config_plat_cuerpo(zona):
    t = MARCO_PLAT
    i = t.index('<div class="pagina">')
    pag = t[i:fin_div(t, i)]
    a = pag.index(">") + 1
    return pag[:a] + zona + pag[a:]


def config_plat_bx():
    banda = banda_plat("Configuración", "", bp("Descartar cambios") + '<button type="button" class="b b-pri" disabled="">Guardar cambios</button>')
    normal = [(CUENTA1, "12 de 50", ("ok", "En uso", None))]
    casi = [(CUENTA1, "45 de 50", ("aten", "Casi llena", CASI)), (CUENTA2, "3 de 50", ("ok", "En uso", None))]
    llena = [(CUENTA1, "50 de 50", ("mal", "Llena", LLENA)), (CUENTA2, "47 de 50", ("aten", "Casi llena", CASI.replace("5 llaves", "3 llaves")))]
    E = []

    def sumar(nombre, zona, extra=""):
        E.append((nombre, plat_pagina("Plataforma / Configuración", banda, config_plat_cuerpo(zona), extra, alto=1100)))

    sumar("Una cuenta, 12 de 50", zona_cf(normal))
    sumar("Casi llena, 45 de 50", zona_cf(casi, tip_en="Plataforma 1"))
    sumar("Llena, 50 de 50", zona_cf(llena, tip_en="Plataforma 1"))
    sumar("Sin cuentas", zona_cf(vacia=True))
    campos = (cp("Nombre", inp("Plataforma 2")) + cp("Account ID", inp(CUENTA2[1], mono=True))
              + cp("Zone ID", inp("e3c94b0f7a2d4815b6c0d9e1f2a3b4c5", mono=True), ayuda="La zona del dominio de túneles.")
              + cp("Dominio de túneles", inp(CUENTA2[2]), ayuda="Un dominio solo para los túneles, distinto del de la plataforma y de las páginas públicas.")
              + cp("API Token", inp("••••••••••••••••••••••••••••", "password"),
                   ayuda="Con permisos de Cloudflare Tunnel, DNS y Access. Se guarda cifrado y nadie lo vuelve a ver.")
              + motivo_campo("La cuenta 1 llegó a 45 de 50 llaves."))
    sumar("Agregar cuenta", zona_cf(casi), dlg_plat("Agregar una cuenta de Cloudflare", "", campos, bp("Cancelar") + bp("Agregar cuenta", "b-pri"), ancho=True))
    campos_err = campos.replace(
        '<input class="in2" type="password" value="••••••••••••••••••••••••••••">',
        '<input class="in2 mal" type="password" value="••••••••••••••••••••••••••••"><span class="err2" role="alert">Cloudflare rechazó el token: '
        'le falta el permiso Access: Service Tokens.</span>')
    sumar("Agregar cuenta: el token no sirve", zona_cf(casi),
          dlg_plat("Agregar una cuenta de Cloudflare", "", campos_err, bp("Cancelar") + bp("Agregar cuenta", "b-pri"), ancho=True))
    sumar("El ⋮ de una cuenta", zona_cf(normal, abierta="Plataforma 1"))
    sumar("Reemplazar el token", zona_cf(normal),
          dlg_plat("Reemplazar el token de Plataforma 1", "",
                   cp("API Token nuevo", inp("••••••••••••••••••••••••••••", "password"), ayuda="Se guarda cifrado y nadie lo vuelve a ver.")
                   + motivo_campo("Se rotó el token en Cloudflare."), bp("Cancelar") + bp("Reemplazar", "b-pri")))
    nombres, cuerpos = zip(*E)
    return tablero("Config-Plat-Base2", "Config-Plat-BX", "Configuración de la plataforma · las cuentas de Cloudflare",
                   list(cuerpos), list(nombres), 1440, 1100)


# ---------------------------------------------------------------------------------------------------------------- Plat-BX-Consulta
SQL = ("SELECT d.Codigo, d.Nombre, s.Articulo, s.Cantidad\nFROM dbo.Stock AS s\nJOIN dbo.Depositos AS d ON d.Id = s.DepositoId\n"
       "WHERE d.Codigo = @deposito AND s.Cantidad &gt; @minimo")
SQL_MAL = ("SELECT d.Codigo, s.Articulo, s.Cantidad\nINTO #copia\nFROM dbo.Stock AS s\nJOIN dbo.Depositos AS d ON d.Id = s.DepositoId\n"
           "WHERE d.Codigo = @deposito")
PARAMS = [("@deposito", "Texto", "Sí", "NOR"), ("@minimo", "Número", "No", "0")]
MUESTRA = [("NOR", "Depósito Norte", "Tornillo 6 mm", "1.240"), ("NOR", "Depósito Norte", "Tuerca 6 mm", "980"),
           ("NOR", "Depósito Norte", "Arandela 6 mm", "3.115")]
COLS_P = "minmax(0, 1fr) minmax(0, 1fr) minmax(0, 0.8fr) minmax(0, 1fr) 32px"


def zona_consulta(se_ofrece="Catálogos, Asistente", abierta=False, vacia=False):
    if abierta:
        ops = [op("Catálogos", "Origen de un catálogo, que se actualiza solo.", elegida=True, multiple=True),
               op("Asistente", "Lectura que el asistente puede hacer con sus permisos.", elegida=True, multiple=True)]
        ofr = campo(se_ofrece, abierto=True, aria="Se ofrece en", extra=lista(ops, multiple=True))
    else:
        ofr = campo(se_ofrece if not vacia else "Elegí dónde", vacio=vacia, aria="Se ofrece en")
    con = campo("ERP central" if not vacia else "Elegí la conexión", vacio=vacia, aria="Conexión")
    return (f'<div class="hoja bx-vis" role="group" aria-label="Consulta"><h2>Consulta</h2>'
            + cp("Nombre", inp("" if vacia else "Stock por depósito")) + cp("Conexión", con)
            + cp("Se ofrece en", ofr, ayuda="En Catálogos, como origen de un catálogo; en el asistente, como una lectura más.") + "<span></span></div>")


def zona_sql(texto=SQL, revisada=True, error=None, vacia=False):
    clase = "bx-sql" + (" err" if error else "")
    e = f'<span class="err2" role="alert">{error}</span>' if error else ""
    if vacia:
        res = ""
    elif revisada and not error:
        res = (f'<div class="bx-av ok" style="grid-column: 1 / -1;">{SVG_OK}<div class="tx"><b>Revisada: un solo SELECT, de solo lectura.</b>'
               + ev([("Columnas", "Codigo, Nombre, Articulo, Cantidad"), ("Parámetros", "@deposito, @minimo"),
                     ("Sello", "<code>3f9a2c71e0b4…d58c21e</code>")]) + "</div></div>")
    else:
        res = ""
    btn = '<div class="bx-fila" style="grid-column: 1 / -1;"><button type="button" class="b b-sec">Revisar</button></div>'
    return (f'<div class="hoja bx-vis" role="group" aria-label="SQL"><h2 class="b2-tit-i">SQL{info("Un solo SELECT: sin INTO, sin procedimientos ni otros servidores, y con los parámetros con @. Corre con un tope de filas y de tiempo.")}</h2>'
            f'<div class="campo2 ancho"><pre class="{clase}" aria-label="SQL">{"" if vacia else sql_html(texto)}</pre>{e}</div>{btn}{res}</div>')


def zona_params(vacia=False):
    if vacia:
        return ('<div class="hoja" role="group" aria-label="Parámetros"><h2>Parámetros</h2>'
                '<div class="bx-vac" style="grid-column: 1 / -1; padding: 12px 0;">Los parámetros salen del SQL al revisarlo.</div></div>')
    filas = [f'<div class="tt-h" style="grid-template-columns: {COLS_P};"><span>Parámetro</span><span>Tipo</span><span>Obligatorio</span>'
             '<span>Valor de prueba</span><span class="sr">Editar</span></div>']
    for n, tipo, ob, val in PARAMS:
        filas.append(f'<div class="tt-f" style="grid-template-columns: {COLS_P};"><span><code>{n}</code></span><span>{tipo}</span><span>{ob}</span>'
                     f'<span>{val}</span><span><button type="button" class="kebab" aria-label="Editar {n}">{SVG_LAPIZ}</button></span></div>')
    muestra = ('<div class="bx-muestra" style="--bx-cols: 70px minmax(0, 1.2fr) minmax(0, 1.2fr) 90px;"><div class="h"><span>Codigo</span>'
               '<span>Nombre</span><span>Articulo</span><span class="bx-num">Cantidad</span></div>'
               + "".join(f'<div class="f"><span>{a}</span><span>{b}</span><span>{c}</span><span class="bx-num">{d}</span></div>' for a, b, c, d in MUESTRA)
               + '<div class="pie">Primeras 3 de 128 filas · 0,4 s</div></div>')
    return (f'<div class="hoja" role="group" aria-label="Parámetros"><h2>Parámetros</h2><div class="tarjeta" style="grid-column: 1 / -1;">{"".join(filas)}</div>'
            f'<div class="bx-fila" style="grid-column: 1 / -1;"><button type="button" class="b b-sec">Probar consulta</button></div>'
            f'<div style="grid-column: 1 / -1;">{muestra}</div></div>')


def plat_bx_consulta():
    vol = "Organizacion-BX.dc.html"
    miga = "Plataforma / Organizaciones / Grupo Delta / Nueva consulta"
    nueva = banda_plat("Nueva consulta", "Grupo Delta", bp("Cancelar") + bp("Guardar consulta", "b-pri"), vol)
    E = []

    def sumar(nombre, banda, zonas, extra="", m=miga):
        E.append((nombre, plat_pagina(m, banda, f'<div class="pagina">{"".join(zonas)}</div>', extra, gestion=True, alto=1100)))

    sumar("Nueva: cargada, revisada y probada", nueva, [zona_consulta(), zona_sql(), zona_params()])
    sumar("Nueva: vacía", nueva, [zona_consulta(vacia=True), zona_sql(vacia=True), zona_params(vacia=True)])
    sumar("El SQL no es de solo lectura", nueva,
          [zona_consulta(), zona_sql(SQL_MAL, error="Tiene que ser un solo SELECT, sin INTO: copia los datos a otra tabla."),
           zona_params(vacia=True)])
    sumar("Se ofrece en: la lista", nueva, [zona_consulta(abierta=True), zona_sql(), zona_params()])
    campos_p = (cp("Tipo", campo("Número", aria="Tipo")) + cp("Obligatorio", campo("No", aria="Obligatorio"))
                + cp("Valor de prueba", inp("0"), req=False))
    sumar("Editar un parámetro", nueva, [zona_consulta(), zona_sql(), zona_params()],
          dlg_plat("Parámetro @minimo", "", campos_p, bp("Cancelar") + bp("Guardar", "b-pri")))
    sumar("Guardar: motivo", nueva, [zona_consulta(), zona_sql(), zona_params()],
          dlg_plat("¿Guardar «Stock por depósito»?",
                   "Grupo Delta la ve en Catálogos y en el asistente. Queda en su historial con tu nombre y el motivo.",
                   motivo_campo("Lo pidió Lucía Fernández por el ticket 4821."), bp("Cancelar") + bp("Guardar", "b-pri"), cerrar=False))
    m2 = "Plataforma / Organizaciones / Grupo Delta / Stock por depósito"
    ed = banda_plat("Stock por depósito", est("ok", "Activa"),
                    f'<button type="button" class="kebab" aria-label="Acciones de Stock por depósito">{SVG_KEB}</button>'
                    + bp("Descartar cambios") + bp("Guardar cambios", "b-pri", apagado="Revisá el SQL antes de guardar.", tip_abierto=True), vol)
    sql_cambiado = SQL.replace("s.Cantidad &gt; @minimo", "s.Cantidad &gt;= @minimo")
    sumar("Editar: el SQL cambió", ed, [zona_consulta(), zona_sql(sql_cambiado, revisada=False), zona_params()], m=m2)
    ed2 = banda_plat("Stock por depósito", est("ok", "Activa"),
                     f'<button type="button" class="kebab" aria-label="Acciones de Stock por depósito">{SVG_KEB}</button>'
                     + bp("Descartar cambios") + '<button type="button" class="b b-pri" disabled="">Guardar cambios</button>', vol)
    sumar("Dar de baja: motivo", ed2, [zona_consulta(), zona_sql(), zona_params()],
          dlg_plat("¿Dar de baja «Stock por depósito»?",
                   "Deja de ofrecerse en Catálogos y en el asistente de Grupo Delta, y los catálogos que la leen dejan de actualizarse.",
                   motivo_campo(), bp("Cancelar") + '<button type="button" class="b b-pel" style="background: var(--peligro) !important; color: #fff !important;">Dar de baja</button>',
                   cerrar=False), m=m2)
    nombres, cuerpos = zip(*E)
    return tablero("Config-Plat-Base2", "Plat-BX-Consulta", "Una consulta de una organización · /plataforma/organizaciones/:id/consultas",
                   list(cuerpos), list(nombres), 1440, 1100)


# ---------------------------------------------------------------------------------------------------------------- el teléfono de Plataforma
MARCO_TEL_PLAT = interior("M-Config-Plat-Base2")


def m_config_plat_bx():
    E = []
    fijo = ""

    def tj(n, aid, dom, usadas, clase, e, por, abierto=False):
        return tarjeta(n, [("Llaves", usadas), ("Estado", est(clase, e, por, abierto, "b2-tip-abajo")), ("Dominio de túneles", dom, True),
                           ("Account ID", f"<code>{aid}</code>", True)], acciones=n)

    def sumar(nombre, cuerpo, extra=""):
        E.append((nombre, tel(MARCO_TEL_PLAT, "Cuentas de Cloudflare", "Configuración", "M-Config-Plat-Base2.dc.html",
                              f'<div class="ap-cuerpo bx-cue">{cuerpo}</div>', fijo,
                              f'<button type="button" class="ap-fab bx-abajo" aria-label="Agregar cuenta">{SVG_MAS.replace("16", "26")}</button>' + extra)))

    sumar("Una cuenta, 12 de 50", tj(*CUENTA1, "12 de 50", "ok", "En uso", None))
    sumar("Casi llena, 45 de 50", tj(*CUENTA1, "45 de 50", "aten", "Casi llena", CASI, True) + tj(*CUENTA2, "3 de 50", "ok", "En uso", None))
    sumar("Llena, 50 de 50", tj(*CUENTA1, "50 de 50", "mal", "Llena", LLENA, True) + tj(*CUENTA2, "47 de 50", "aten", "Casi llena", None))
    form = ('<div class="ap-hoja" role="dialog" aria-label="Agregar una cuenta" style="top: 44px;"><span class="asa"></span>'
            f'<div class="hc"><h2>Agregar una cuenta</h2><button type="button" class="ap-ib" aria-label="Cerrar">{SVG_X_TEL}</button></div>'
            '<div class="hb">' + tcmp("Nombre", "Plataforma 2") + tcmp("Account ID", CUENTA2[1], mono=True)
            + tcmp("Zone ID", "e3c94b0f7a2d4815b6c0d9e1f2a3b4c5", mono=True) + tcmp("Dominio de túneles", CUENTA2[2])
            + tcmp("API Token", "••••••••••••••••", ayuda="Se guarda cifrado y nadie lo vuelve a ver.")
            + tcmp("Motivo", "La cuenta 1 llegó a 45 de 50 llaves.", clase="area") + '</div><div class="hp">'
            '<button type="button" class="cb cb-pri lleno">Agregar cuenta</button></div></div>')
    sumar("Agregar cuenta", tj(*CUENTA1, "45 de 50", "aten", "Casi llena", CASI), '<div class="ap-velo"></div>' + form)
    nombres, cuerpos = zip(*E)
    return tablero("M-Config-Plat-Base2", "M-Config-Plat-BX", "Cuentas de Cloudflare · teléfono", list(cuerpos), list(nombres), 390, 844, tel=True)


def m_plat_bx_consulta():
    E = []
    datos = ev([("Organización", "Grupo Delta"), ("Conexión", "ERP central"), ("Se ofrece en", "Catálogos, Asistente"),
                ("Estado", est("ok", "Activa")), ("Revisada", "08/12/2026, 09:45")], "tel")
    sqlt = f'<pre class="bx-tsql">{sql_html(SQL)}</pre>'
    params = ev([(f"<code>{n}</code>", f"{t} · {'obligatorio' if o == 'Sí' else 'opcional'}") for n, t, o, _ in PARAMS], "tel")
    cuerpo = (tzona("Consulta", datos) + tzona("SQL", sqlt) + tzona("Parámetros", params))

    fijo = '<div class="ap-fijo"><button type="button" class="cb cb-pel full">Dar de baja</button></div>'

    def pantalla(extra=""):
        return tel(MARCO_TEL_PLAT, "Stock por depósito", "Consultas de Grupo Delta", "M-Organizacion-BX.dc.html",
                   f'<div class="ap-cuerpo bx-cue" style="gap: 0;">{cuerpo}</div>', fijo, extra)

    E.append(("Ver una consulta", pantalla()))
    E.append(("Dar de baja: motivo", pantalla(hoja_motivo("¿Dar de baja «Stock por depósito»?",
                                                          "Deja de ofrecerse en Catálogos y en el asistente de Grupo Delta.", "Dar de baja", "cb-pel"))))
    nombres, cuerpos = zip(*E)
    return tablero("M-Config-Plat-Base2", "M-Plat-BX-Consulta", "Una consulta de una organización · teléfono", list(cuerpos), list(nombres),
                   390, 844, tel=True)


NUEVOS = []


def main():
    for f in (bx_configuracion, bx_conexion, bx_probar, m_bx_configuracion, m_bx_conexion, m_bx_probar,
              config_plat_bx, plat_bx_consulta, m_config_plat_bx, m_plat_bx_consulta):
        NUEVOS.append(f())
    if "--sin-piezas" not in sys.argv:
        subprocess.run([sys.executable, str(pathlib.Path(__file__).with_name("traspaso10_piezas_1004.py")), "--tableros", ",".join(NUEVOS)],
                       check=True)


if __name__ == "__main__":
    main()
