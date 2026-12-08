"""Propuesta · Vigencias e integraciones MCP: las copias con sufijo `-MCP` de los tableros de siempre que cambian (los aprobados no
se tocan hasta que el usuario apruebe):

- `Organizacion-MCP` (interactivo) y `M-Organizacion-MCP`: la ficha de una organización en Plataforma con las pestañas
  «Integraciones» (crear, rotar y dar de baja a pedido, siempre con motivo; el secreto una sola vez; el módulo apagado) y
  «Conexiones MCP» (agregar o editar a pedido, pausar, reactivar y borrar, con motivo; el módulo apagado), y las filas
  «Integraciones» y «Conexiones MCP» en Módulos;
- `Rol-MCP` y `M-Rol-MCP`: las áreas «Integraciones» (`integrations.manage`) y «Conexiones MCP» (`mcp.manage`) en los permisos de
  un rol de la organización, con un estado nuevo, «Editar el rol Sistemas: Integraciones y MCP»;
- `Cuenta-Plat-MCP` y `M-Cuenta-Plat-MCP`: el área «Integraciones» de un operador (`platform.integrations.read` y `.manage`),
  antes de «Configuración»;
- `Campana-MCP` y `M-Campana-MCP`: el aviso de una integración que vence en siete días.

Escribe medidas de antes de la escala y después corre la pasada de las piezas sobre las copias. Se puede volver a correr: siempre
parte de los tableros aprobados.
"""
import json
import pathlib
import re
import subprocess
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import bases_externas_1004 as bx  # noqa: E402
import bases_externas_copias_1004 as bc  # noqa: E402
import mcp_vigencias_1004 as mv  # noqa: E402
import roles_matriz_1004 as rm  # noqa: E402
from base2_comun import fin_div  # noqa: E402
from estados_util import rango_bloque, rep, sumar_opcion  # noqa: E402

PROJ = bx.PROJ
SUFIJO = " · Vigencias e integraciones MCP"
leer = bc.leer
escribir = bc.escribir
svg16 = bc.svg16
KEB = bc.KEB
I_LAPIZ, I_SUSP, I_PLAY, I_BORRAR = bc.I_LAPIZ, bc.I_SUSP, bc.I_PLAY, bc.I_BORRAR
I_ROTAR = svg16('<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/>')
I_ATEN = ('<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="oklch(0.62 0.15 65)" stroke-width="1.9" stroke-linecap="round" '
          'stroke-linejoin="round" aria-hidden="true"><path d="M12 4 2.8 19.5h18.4Z"/><path d="M12 10v4"/><path d="M12 17h.01"/></svg>')
CHEV = ('<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
        'stroke-linejoin="round" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>')


def titular(t):
    return bc.titular(t, SUFIJO)


def con_css(t, css):
    return rep(t, "</helmet>", f'<style data-mcp="copia">\n{css}</style>\n</helmet>')


# ---------------------------------------------------------------------------------------------------------------- Organizacion-MCP
CSS_ORG = bc.CSS_ORG.replace("Bases externas (propuesta del 2026-12-08)", "Vigencias e integraciones MCP (propuesta del 2026-12-08)") + """
.mc-code { font-family: ui-monospace, "Cascadia Mono", Consolas, monospace; font-size: 12px; overflow-wrap: anywhere; }
.mc-sel { display: flex; align-items: center; justify-content: space-between; gap: 8px; color: var(--t1); }
.mc-ay { font-size: 12px; color: var(--t3); line-height: 1.4; }
.mc-av { display: flex; align-items: flex-start; gap: 10px; padding: 10px 14px; border: 1px solid oklch(0.85 0.08 80); border-radius: 3px; background: oklch(0.97 0.035 90); color: var(--t1); font-size: 13px; line-height: 1.45; }
.mc-av svg { flex-shrink: 0; margin-top: 1px; }
.mc-copia { display: flex; align-items: center; gap: 8px; padding: 6px 6px 6px 12px; border: 1px solid var(--borde2); border-radius: 3px; background: oklch(0.98 0.008 95); }
.mc-copia code { flex: 1; min-width: 0; }
.mc-copia .b { height: 30px; flex-shrink: 0; }
.bx-nota.mc-off { background: oklch(0.97 0.035 90); color: var(--t1); }
"""
COLS_I = "minmax(0, 1.1fr) minmax(0, 1.5fr) 90px 120px 150px 150px 28px"
COLS_M = "minmax(0, 1.1fr) minmax(0, 1.5fr) minmax(0, 1fr) 110px 150px 150px 28px"
PILL = {"ok": "ok", "mal": "mal", "off": "off", "aten": "alerta"}


def _js(x):
    return json.dumps(x, ensure_ascii=False).replace("'", "\\'").replace('"', "'") if isinstance(x, str) else json.dumps(x)


def js_integ():
    filas = []
    for k, (n, roles, ult4, clase, estado, _, vence, uso) in enumerate(mv.INTEG, 1):
        venc = "14/12/2026 · en 6 días" if n == "Agente de compras" else (vence or "—")
        filas.append(f"  {{ id: 'i{k}', n: {_js(n)}, roles: {_js(roles)}, ult4: '{ult4}', estado: {_js(estado)}, pill: '{PILL[clase]}', "
                     f"vence: {_js(venc)}, uso: {_js(uso or '—')} }},")
    return "\n".join(filas)


def js_conex():
    filas = []
    for k, (n, dir_, alcance, herr, clase, estado, _, ultima) in enumerate(mv.CONEX, 1):
        filas.append(f"  {{ id: 'm{k}', n: {_js(n)}, dir: {_js(dir_)}, alcance: {_js(alcance)}, herr: {_js(herr)}, estado: {_js(estado)}, "
                     f"pill: '{PILL[clase]}', ultima: {_js(ultima)} }},")
    return "\n".join(filas)


SECRETO_NUEVO = mv.secreto("e41b")
SECRETO_ROTADO = mv.secreto("3d9a", "Hn5wQ2cT")
NUEVA = "Conector de pedidos"
JS_DATOS = f"""// Vigencias e integraciones MCP (propuesta del 2026-12-08): las integraciones y las conexiones MCP de la organización.
const MCP_INTEG = [
{js_integ()}
];
const MCP_CONEX = [
{js_conex()}
];
const MCP_SECRETOS = {{ nuevo: '{SECRETO_NUEVO}', rotado: '{SECRETO_ROTADO}' }};
"""

JS_METODOS = """  // Vigencias e integraciones MCP: lo que abre cada estado del Tweak «mcp» (la pestaña, un ⋮, el secreto o una confirmación con motivo).
  mcpInicial(clave) {
    const k = clave ?? 'Sin diálogo';
    const apagar = { 'Integraciones: módulo apagado': 'i', 'Conexiones MCP: módulo apagado': 'm' }[k];
    const base = { claveMcp: clave, mcpInteg: MCP_INTEG, mcpConex: MCP_CONEX, mcpSecreto: null, modulos: MODULOS.map((m) => (m.id === apagar ? { ...m, estado: 'apagado' } : m)), abierto: null, confirmar: null, motivo: '', errMotivo: '', aviso: '', avisoTipo: 'ok' };
    const bi = MCP_INTEG[1];
    const erp = MCP_INTEG[3];
    const cat = MCP_CONEX[0];

    if (k === 'El ⋮ de una integración') return { ...base, pestana: 'int', abierto: 'fila:int:' + bi.id };
    if (k === 'Crear a pedido: motivo') return { ...base, pestana: 'int', confirmar: this.mcpPedido('crear') };
    if (k === 'El secreto, una sola vez') return { ...base, pestana: 'int', mcpInteg: [MCP_INTEG[0], MCP_INTEG[1], { id: 'i9', n: '@NUEVA@', roles: 'Ventas', ult4: 'e41b', estado: 'Activa', pill: 'ok', vence: '08/03/2027', uso: '—' }, ...MCP_INTEG.slice(2)], mcpSecreto: { n: '@NUEVA@', valor: MCP_SECRETOS.nuevo, vence: '08/03/2027, en 90 días', rotado: false } };
    if (k === 'Rotar a pedido: motivo') return { ...base, pestana: 'int', confirmar: this.mcpPedido('rotar', erp) };
    if (k === 'Dar de baja a pedido: motivo') return { ...base, pestana: 'int', confirmar: this.mcpPedido('baja', bi) };
    if (k === 'Integraciones: módulo apagado') return { ...base, pestana: 'int' };
    if (k === 'El ⋮ de una conexión MCP') return { ...base, pestana: 'mcpc', abierto: 'fila:mcpc:' + cat.id };
    if (k === 'Pausar a pedido: motivo') return { ...base, pestana: 'mcpc', confirmar: this.mcpPedido('pausar', cat) };
    if (k === 'Borrar a pedido: motivo') return { ...base, pestana: 'mcpc', confirmar: this.mcpPedido('borrar', cat) };
    if (k === 'Conexiones MCP: módulo apagado') return { ...base, pestana: 'mcpc' };

    return base;
  }

  // Plataforma crea, rota y da de baja integraciones, y agrega, pausa y borra conexiones MCP a pedido: siempre con motivo (D3, ADR 0079).
  mcpPedido(tipo, x) {
    const n = x ? x.n : '';
    const c = {
      crear: { titulo: '¿Crear una integración a pedido de Grupo Delta?', texto: 'Ves el secreto una sola vez, igual que Grupo Delta. Queda en su historial con tu nombre y el motivo.', boton: 'Crear', peligro: false, extra: 'crear', accion: (m) => { this.setState({ mcpInteg: [...this.state.mcpInteg, { id: 'i9', n: '@NUEVA@', roles: 'Ventas', ult4: 'e41b', estado: 'Activa', pill: 'ok', vence: '08/03/2027', uso: '—' }].sort((a, b) => a.n.localeCompare(b.n)), mcpSecreto: { n: '@NUEVA@', valor: MCP_SECRETOS.nuevo, vence: '08/03/2027, en 90 días', rotado: false } }); this.anotar('Creó la integración @NUEVA@ a pedido', m); } },
      rotar: { titulo: '¿Rotar el secreto de «' + n + '»?', texto: 'El secreto actual deja de andar en el acto. Ves el nuevo una sola vez.', boton: 'Rotar', peligro: false, extra: 'rotar', accion: (m) => { this.setState({ mcpInteg: this.state.mcpInteg.map((i) => (i.id === x.id ? { ...i, ult4: '3d9a', estado: 'Activa', pill: 'ok', vence: '08/03/2027' } : i)), mcpSecreto: { n, valor: MCP_SECRETOS.rotado, vence: '08/03/2027, en 90 días', rotado: true } }); this.anotar('Rotó el secreto de la integración ' + n + ' a pedido', m); } },
      baja: { titulo: '¿Dar de baja «' + n + '» a pedido de Grupo Delta?', texto: 'Deja de andar en el acto y no se puede reactivar: para volver a conectar ese sistema, hay que crear otra.', boton: 'Dar de baja', accion: (m) => { this.setState({ mcpInteg: this.state.mcpInteg.map((i) => (i.id === x.id ? { ...i, estado: 'De baja', pill: 'off', vence: '—' } : i)) }); this.anotar('Dio de baja la integración ' + n + ' a pedido', m); this.avisar('Dimos de baja «' + n + '».'); } },
      agregar: { titulo: '¿Agregar una conexión MCP a pedido de Grupo Delta?', texto: 'Entrás a Grupo Delta para cargarla, probarla y aprobar sus herramientas, y queda en su historial con tu nombre y el motivo.', boton: 'Entrar', peligro: false, accion: (m) => { this.anotar('Entró a agregar una conexión MCP a pedido', m); this.avisar('Entraste a Grupo Delta para agregar la conexión.'); } },
      editar: { titulo: '¿Editar «' + n + '» a pedido de Grupo Delta?', texto: 'Entrás a Grupo Delta para editarla y queda en su historial con tu nombre y el motivo.', boton: 'Entrar', peligro: false, accion: (m) => { this.anotar('Entró a editar la conexión MCP ' + n + ' a pedido', m); this.avisar('Entraste a Grupo Delta para editar «' + n + '».'); } },
      pausar: { titulo: '¿Pausar «' + n + '»?', texto: 'El asistente de Grupo Delta deja de consultarla hasta que la reactiven. Las herramientas aprobadas no cambian.', boton: 'Pausar', peligro: false, accion: (m) => this.mcpConexA(x.id, { estado: 'Pausada', pill: 'alerta' }, 'Pausó la conexión MCP ' + n, 'Pausamos «' + n + '».', m) },
      reactivar: { titulo: '¿Reactivar «' + n + '»?', texto: 'El asistente de Grupo Delta vuelve a consultarla con las herramientas aprobadas.', boton: 'Reactivar', peligro: false, accion: (m) => this.mcpConexA(x.id, { estado: 'Activa', pill: 'ok' }, 'Reactivó la conexión MCP ' + n, 'Reactivamos «' + n + '».', m) },
      borrar: { titulo: '¿Borrar «' + n + '» a pedido de Grupo Delta?', texto: 'Se borran la conexión, su credencial y las herramientas aprobadas, y el asistente deja de consultarla. No se puede deshacer.', boton: 'Borrar', accion: (m) => { this.setState({ mcpConex: this.state.mcpConex.filter((c) => c.id !== x.id) }); this.anotar('Borró la conexión MCP ' + n + ' a pedido', m); this.avisar('Borramos «' + n + '».'); } },
    }[tipo];

    return { ...c, motivo: true };
  }

  mcpConexA(id, cambios, que, aviso, motivo) {
    this.setState({ mcpConex: this.state.mcpConex.map((c) => (c.id === id ? { ...c, ...cambios } : c)) });
    this.anotar(que, motivo);
    this.avisar(aviso);
  }

  mcpModulo(id) {
    return this.state.modulos.some((m) => m.id === id && m.estado !== 'apagado');
  }

  mcpFilaInt(i) {
    const viva = i.estado !== 'De baja';

    return { ...i, f: this.fila('int:' + i.id, i.n), secreto: '…' + i.ult4, conMenu: viva && this.mcpModulo('i'), rotar: () => this.pedirConfirmacion(this.mcpPedido('rotar', i)), baja: () => this.pedirConfirmacion(this.mcpPedido('baja', i)) };
  }

  mcpFilaCli(c) {
    const pausada = c.estado === 'Pausada';

    return { ...c, f: this.fila('mcpc:' + c.id, c.n), conMenu: this.mcpModulo('m'), puedePausar: !pausada, puedeReactivar: pausada, editar: () => this.pedirConfirmacion(this.mcpPedido('editar', c)), pausar: () => this.pedirConfirmacion(this.mcpPedido('pausar', c)), reactivar: () => this.pedirConfirmacion(this.mcpPedido('reactivar', c)), borrar: () => this.pedirConfirmacion(this.mcpPedido('borrar', c)) };
  }

""".replace("@NUEVA@", NUEVA)

JS_VALS = """      enInt: s.pestana === 'int',
      enMcpc: s.pestana === 'mcpc',
      mcpInteg: s.mcpInteg.map((i) => this.mcpFilaInt(i)),
      mcpConex: s.mcpConex.map((c) => this.mcpFilaCli(c)),
      mcpIntOn: this.mcpModulo('i'),
      mcpIntOff: !this.mcpModulo('i'),
      mcpCliOn: this.mcpModulo('m'),
      mcpCliOff: !this.mcpModulo('m'),
      mcpCrear: () => this.pedirConfirmacion(this.mcpPedido('crear')),
      mcpAgregar: () => this.pedirConfirmacion(this.mcpPedido('agregar')),
      claseDlgConf: s.confirmar && s.confirmar.extra === 'crear' ? '' : 'chico',
      mcpCamposCrear: !!(s.confirmar && s.confirmar.extra === 'crear'),
      mcpCamposRotar: !!(s.confirmar && s.confirmar.extra === 'rotar'),
      mcpHaySecreto: !!s.mcpSecreto,
      mcpSecTitulo: s.mcpSecreto ? (s.mcpSecreto.rotado ? 'Secreto nuevo de «' + s.mcpSecreto.n + '»' : 'Creamos «' + s.mcpSecreto.n + '»: copiá el secreto') : '',
      mcpSecAviso: s.mcpSecreto && s.mcpSecreto.rotado ? 'El secreto anterior ya no anda. Copiá este ahora: no lo vas a volver a ver.' : 'Copialo ahora: no lo vas a volver a ver. Si se pierde, hay que rotarlo.',
      mcpSecValor: s.mcpSecreto ? s.mcpSecreto.valor : '',
      mcpSecNombre: s.mcpSecreto ? s.mcpSecreto.n : '',
      mcpSecVence: s.mcpSecreto ? s.mcpSecreto.vence : '',
      mcpCerrarSecreto: () => { const x = s.mcpSecreto; this.setState({ mcpSecreto: null }); this.avisar(x.rotado ? 'Rotamos el secreto de «' + x.n + '».' : 'Creamos «' + x.n + '».'); },
"""

MCP_DIALOGOS = ["Sin diálogo", "El ⋮ de una integración", "Crear a pedido: motivo", "El secreto, una sola vez", "Rotar a pedido: motivo",
                "Dar de baja a pedido: motivo", "Integraciones: módulo apagado", "El ⋮ de una conexión MCP", "Pausar a pedido: motivo",
                "Borrar a pedido: motivo", "Conexiones MCP: módulo apagado"]


def boton_cab(texto, accion, on):
    return (f'<sc-if value="{{{{{on}On}}}}" hint-placeholder-val="{{{{si}}}}"><button type="button" class="b b-sec" onClick="{{{{{accion}}}}}">{texto}</button></sc-if>'
            f'<sc-if value="{{{{{on}Off}}}}" hint-placeholder-val="{{{{no}}}}"><button type="button" class="b b-sec" disabled="">{texto}</button></sc-if>')


def nota_off(var, texto):
    return f'<sc-if value="{{{{{var}Off}}}}" hint-placeholder-val="{{{{no}}}}"><div class="bx-nota mc-off">{texto}</div></sc-if>'


def panel_int():
    th = (f'<div class="tt-h" style="grid-template-columns: {COLS_I};"><span>Nombre</span><span>Roles</span><span>Secreto</span>'
          '<span>Estado</span><span>Vence</span><span>Último uso</span><span class="sr">Acciones</span></div>')
    fila = (f'<div class="tt-f" style="grid-template-columns: {COLS_I};">'
            '<span class="c1">{{i.n}}</span><span class="c1 n">{{i.roles}}</span><span class="c1 n mc-code">{{i.secreto}}</span>'
            '<span><span class="pill {{i.pill}}">{{i.estado}}</span></span><span class="c1 n">{{i.vence}}</span><span class="c1 n">{{i.uso}}</span>'
            '<span class="envoltura der"><sc-if value="{{i.conMenu}}" hint-placeholder-val="{{si}}"><button type="button" class="kebab" aria-haspopup="menu" '
            f'aria-expanded="{{{{i.f.exp}}}}" aria-label="{{{{i.f.ariaMenu}}}}" onClick="{{{{i.f.alternar}}}}">{KEB}</button>'
            '<sc-if value="{{i.f.menu}}" hint-placeholder-val="{{no}}"><div class="menu der" role="menu" aria-label="{{i.f.ariaMenu}}">'
            f'<button type="button" class="menu-it" role="menuitem" onClick="{{{{i.rotar}}}}">{I_ROTAR} Rotar el secreto a pedido</button>'
            '<div class="menu-sep" role="separator"></div>'
            f'<button type="button" class="menu-it pel" role="menuitem" onClick="{{{{i.baja}}}}">{I_BORRAR} Dar de baja a pedido</button>'
            '</div></sc-if></sc-if></span></div>')
    return ('\n          <sc-if value="{{enInt}}" hint-placeholder-val="{{no}}">\n'
            '            <div class="tarjeta bx-vis" role="tabpanel" aria-label="Integraciones" style="margin-top: 16px;">'
            f'<div class="bx-cab"><span>Integraciones</span><span class="ac">{boton_cab("Crear a pedido", "mcpCrear", "mcpInt")}</span></div>'
            '<div class="bx-nota">Las credenciales con las que los sistemas de Grupo Delta usan sus datos por MCP. Lo que hagas acá pide motivo '
            'y queda en su historial. Los comentarios de sus agentes los lee solo Grupo Delta.</div>'
            + nota_off("mcpInt", "El módulo Integraciones está apagado en Grupo Delta: sus integraciones no autentican y no se pueden crear, rotar "
                                 "ni dar de baja. Prendelo en Módulos.")
            + f'{th}<sc-for list="{{{{mcpInteg}}}}" as="i" hint-placeholder-count="3">{fila}</sc-for></div>\n'
            '          </sc-if>')


def panel_mcpc():
    th = (f'<div class="tt-h" style="grid-template-columns: {COLS_M};"><span>Nombre</span><span>Dirección</span><span>Alcance</span>'
          '<span>Herramientas</span><span>Estado</span><span>Última verificación</span><span class="sr">Acciones</span></div>')
    fila = (f'<div class="tt-f" style="grid-template-columns: {COLS_M};">'
            '<span class="c1">{{c.n}}</span><span class="c1 n mc-code">{{c.dir}}</span><span class="c1 n">{{c.alcance}}</span>'
            '<span class="c1 n">{{c.herr}}</span><span><span class="pill {{c.pill}}">{{c.estado}}</span></span><span class="c1 n">{{c.ultima}}</span>'
            '<span class="envoltura der"><sc-if value="{{c.conMenu}}" hint-placeholder-val="{{si}}"><button type="button" class="kebab" aria-haspopup="menu" '
            f'aria-expanded="{{{{c.f.exp}}}}" aria-label="{{{{c.f.ariaMenu}}}}" onClick="{{{{c.f.alternar}}}}">{KEB}</button>'
            '<sc-if value="{{c.f.menu}}" hint-placeholder-val="{{no}}"><div class="menu der" role="menu" aria-label="{{c.f.ariaMenu}}">'
            f'<button type="button" class="menu-it" role="menuitem" onClick="{{{{c.editar}}}}">{I_LAPIZ} Editar a pedido</button>'
            f'<sc-if value="{{{{c.puedePausar}}}}" hint-placeholder-val="{{{{si}}}}"><button type="button" class="menu-it" role="menuitem" onClick="{{{{c.pausar}}}}">{I_SUSP} Pausar</button></sc-if>'
            f'<sc-if value="{{{{c.puedeReactivar}}}}" hint-placeholder-val="{{{{no}}}}"><button type="button" class="menu-it" role="menuitem" onClick="{{{{c.reactivar}}}}">{I_PLAY} Reactivar</button></sc-if>'
            '<div class="menu-sep" role="separator"></div>'
            f'<button type="button" class="menu-it pel" role="menuitem" onClick="{{{{c.borrar}}}}">{I_BORRAR} Borrar a pedido</button>'
            '</div></sc-if></sc-if></span></div>')
    return ('\n          <sc-if value="{{enMcpc}}" hint-placeholder-val="{{no}}">\n'
            '            <div class="tarjeta bx-vis" role="tabpanel" aria-label="Conexiones MCP" style="margin-top: 16px;">'
            f'<div class="bx-cab"><span>Conexiones MCP</span><span class="ac">{boton_cab("Agregar a pedido", "mcpAgregar", "mcpCli")}</span></div>'
            '<div class="bx-nota">Los servidores MCP de afuera que el asistente de Grupo Delta consulta, con las herramientas de lectura que '
            'aprobó. Lo que hagas acá pide motivo y queda en su historial.</div>'
            + nota_off("mcpCli", "El módulo Conexiones MCP está apagado en Grupo Delta: el asistente no consulta estas conexiones. "
                                 "Prendelo en Módulos para agregar o reactivar.")
            + f'{th}<sc-for list="{{{{mcpConex}}}}" as="c" hint-placeholder-count="3">{fila}</sc-for></div>\n'
            '          </sc-if>')


def sel(valor, id_):
    return f'<div class="in2 mc-sel" id="{id_}" role="button" tabindex="0" aria-haspopup="listbox"><span>{valor}</span>{CHEV}</div>'


CAMPOS_DLG = (
    '<sc-if value="{{mcpCamposCrear}}" hint-placeholder-val="{{no}}">'
    '<div class="campo2"><label class="et" for="mcp-n">Nombre<span class="req" aria-hidden="true">*</span></label>'
    f'<input class="in2" id="mcp-n" type="text" value="{NUEVA}"></div>'
    '<div class="campo2"><label class="et" for="mcp-d">Descripción</label>'
    '<input class="in2" id="mcp-d" type="text" value="El sistema de pedidos de la sucursal Córdoba."></div>'
    '<div class="campo2"><label class="et" for="mcp-r">Roles de la organización<span class="req" aria-hidden="true">*</span></label>'
    + sel("Ventas", "mcp-r") + '<span class="mc-ay">Cualquier rol menos el Dueño. Sus permisos son los de la integración.</span></div>'
    '<div class="campo2"><label class="et" for="mcp-v">Vence en<span class="req" aria-hidden="true">*</span></label>'
    + sel("90 días · 08/03/2027", "mcp-v") + '</div></sc-if>'
    '<sc-if value="{{mcpCamposRotar}}" hint-placeholder-val="{{no}}">'
    '<div class="campo2"><label class="et" for="mcp-v2">El secreto nuevo vence en<span class="req" aria-hidden="true">*</span></label>'
    + sel("90 días · 08/03/2027", "mcp-v2") + '</div></sc-if>')


def copia(valor, aria):
    return f'<div class="mc-copia" aria-label="{aria}"><code class="mc-code">{valor}</code><button type="button" class="b b-sec">Copiar</button></div>'


DLG_SECRETO = (
    '<sc-if value="{{mcpHaySecreto}}" hint-placeholder-val="{{no}}">\n'
    '    <div class="velo"><div class="dlg" role="dialog" aria-modal="true" aria-labelledby="mcp-sec-t">'
    '<div class="dlg-h"><h2 id="mcp-sec-t">{{mcpSecTitulo}}</h2></div>'
    f'<div class="dlg-b una"><div class="mc-av">{I_ATEN}<b>{{{{mcpSecAviso}}}}</b></div>'
    '<div class="campo2"><span class="et">Secreto</span>' + copia("{{mcpSecValor}}", "Secreto") + '</div>'
    '<div class="campo2"><span class="et">Dirección del servidor MCP</span>' + copia(mv.DIRECCION, "Dirección del servidor MCP")
    + '<span class="mc-ay">Grupo Delta la carga en el cliente MCP de su sistema, con el encabezado de abajo.</span></div>'
    '<div class="campo2"><span class="et">Encabezado</span>' + copia("Authorization: Bearer {{mcpSecValor}}", "Encabezado") + '</div>'
    '<dl class="ev"><dt>Integración</dt><dd>{{mcpSecNombre}}</dd><dt>Vence</dt><dd>{{mcpSecVence}}</dd></dl></div>'
    '<div class="dlg-f"><button type="button" class="b b-pri" onClick="{{mcpCerrarSecreto}}">Listo</button></div></div></div>\n'
    '  </sc-if>\n  ')


def organizacion():
    t = titular(leer("Organizacion"))
    t = sumar_opcion(t, "Página pública", "Integraciones", "pestana")
    t = sumar_opcion(t, "Integraciones", "Conexiones MCP", "pestana")
    t = rep(t, '"default":"Historial","section":"Estado"},"pagina"', '"default":"Integraciones","section":"Estado"},"pagina"')
    props = json.dumps({"editor": "enum", "options": MCP_DIALOGOS, "default": MCP_DIALOGOS[0], "section": "Integraciones y MCP"},
                       ensure_ascii=False, separators=(",", ":"))
    t = rep(t, ',"$preview":{"width":1440,"height":900}}\'', f',"mcp":{props},"$preview":{{"width":1440,"height":900}}}}\'')
    t = rep(t, "const PESTANAS = { 'Historial': 'historial', 'Dueños': 'admins', 'Módulos': 'modulos', 'Dominio verificado': 'dominio', 'Página pública': 'pagina' };",
            "const PESTANAS = { 'Historial': 'historial', 'Dueños': 'admins', 'Módulos': 'modulos', 'Dominio verificado': 'dominio', 'Página pública': 'pagina', "
            "'Integraciones': 'int', 'Conexiones MCP': 'mcpc' };\n" + JS_DATOS)
    t = rep(t, "  { id: 'd', n: 'Formularios', estado: 'prendido', origen: 'Manual', hasta: '' },\n",
            "  { id: 'd', n: 'Formularios', estado: 'prendido', origen: 'Manual', hasta: '' },\n"
            "  { id: 'i', n: 'Integraciones', estado: 'prendido', origen: 'Manual', hasta: '' },\n"
            "  { id: 'm', n: 'Conexiones MCP', estado: 'prendido', origen: 'Manual', hasta: '' },\n")
    t = rep(t, "pestana: PESTANAS[props.pestana ?? 'Historial']", "pestana: PESTANAS[props.pestana ?? 'Integraciones']")
    t = rep(t, "modulos: MODULOS, fecha: '', errFecha: '' };\n",
            "modulos: MODULOS, fecha: '', errFecha: '' };\n    Object.assign(this.state, this.mcpInicial(props.mcp));\n")
    t = rep(t, "PESTANAS[this.props.pestana ?? 'Historial'] });\n",
            "PESTANAS[this.props.pestana ?? 'Integraciones'] });\n"
            "    if (this.props.mcp !== this.state.claveMcp) this.setState(this.mcpInicial(this.props.mcp));\n")
    t = rep(t, "  componentDidUpdate() {\n", JS_METODOS + "  componentDidUpdate() {\n")
    t = rep(t, "{ id: 'pagina', n: 'Página pública', c: '' }]",
            "{ id: 'pagina', n: 'Página pública', c: '' }, { id: 'int', n: 'Integraciones', c: String(s.mcpInteg.length) }, "
            "{ id: 'mcpc', n: 'Conexiones MCP', c: String(s.mcpConex.length) }]")
    t = rep(t, "      enPagina: s.pestana === 'pagina',\n", "      enPagina: s.pestana === 'pagina',\n" + JS_VALS)
    i, j = rango_bloque(t, "enPagina")
    t = t[:j] + panel_int() + panel_mcpc() + t[j:]
    # La confirmación con motivo suma los campos de crear y de rotar, y se ensancha para crear.
    t = rep(t, '<div class="dlg chico" role="alertdialog" aria-modal="true" aria-labelledby="conf-t">',
            '<div class="dlg {{claseDlgConf}}" role="alertdialog" aria-modal="true" aria-labelledby="conf-t">')
    t = rep(t, '<div class="dlg-b una" style="padding-top: 0;">\n', '<div class="dlg-b una" style="padding-top: 0;">\n            ' + CAMPOS_DLG + "\n")
    t = rep(t, '<sc-if value="{{aviso}}" hint-placeholder-val="{{no}}">\n    <div class="toast2',
            DLG_SECRETO + '<sc-if value="{{aviso}}" hint-placeholder-val="{{no}}">\n    <div class="toast2')
    return escribir("Organizacion-MCP", con_css(t, CSS_ORG))


# ---------------------------------------------------------------------------------------------------------------- M-Organizacion-MCP
CSS_TEL_ORG = bc.CSS_TEL_ORG.replace("Bases externas (propuesta del 2026-12-08)", "Vigencias e integraciones MCP (propuesta del 2026-12-08)") + """
.bx-tin.uno { min-height: 48px; align-items: center; justify-content: space-between; gap: 8px; }
.bx-tin.mc-code { font-family: ui-monospace, "Cascadia Mono", Consolas, monospace; font-size: 14px; overflow-wrap: anywhere; min-width: 0; }
.mc-tav { display: flex; gap: 10px; padding: 12px 14px; border: 1px solid oklch(0.85 0.08 80); border-left: 4px solid oklch(0.72 0.15 70); border-radius: 10px; background: oklch(0.97 0.035 90); color: var(--t1); font-size: 15px; line-height: 1.45; }
.mc-tav svg { flex-shrink: 0; margin-top: 2px; }
.mc-tnota { margin: 0 0 4px; padding: 12px 14px; border-radius: 10px; background: oklch(0.97 0.035 90); color: var(--t1); font-size: 14.5px; line-height: 1.45; flex-shrink: 0; }
"""
TEL_ESTADO_MCP = {"Vencida": "mal", "De baja": "off", "Esquema cambiado": "pend"}


def cuerpo_int_tel(apagado=False):
    filas = "".join(bc.fila_tel(n, estado, f"{roles} · …{ult4} · " + (f"vence el {vence}" if vence else "sin vencimiento"),
                                acciones=estado != "De baja" and not apagado)
                    for n, roles, ult4, _, estado, _, vence, _ in mv.INTEG)
    if apagado:
        cab = ('<span class="ap-gtit">Integraciones</span><p class="mc-tnota">El módulo Integraciones está apagado en Grupo Delta: sus '
               'integraciones no autentican y no se pueden crear, rotar ni dar de baja. Prendelo en Módulos.</p>')
    else:
        cab = '<span class="ap-gtit">Integraciones<a href="#">Crear a pedido</a></span>'
    return f'<div class="ap-cuerpo">{cab}{filas}</div>'


def cuerpo_mcpc_tel():
    filas = "".join(bc.fila_tel(n, estado, f"{alcance} · {herr} herramientas") for n, _, alcance, herr, _, estado, _, _ in mv.CONEX)
    return f'<div class="ap-cuerpo"><span class="ap-gtit">Conexiones MCP<a href="#">Agregar a pedido</a></span>{filas}</div>'


def hoja_integracion():
    return ('<div class="as-velo"></div><div class="as-hoja" role="dialog" aria-label="BI de ventas"><span class="as-asa"></span>'
            f'<div class="as-hc"><h2>BI de ventas</h2><button type="button" class="ap-ib" aria-label="Cerrar">{bx.SVG_X_TEL}</button></div>'
            f'<div class="as-hacc"><button type="button" class="as-ha">{I_ROTAR.replace("16", "20")}<span>Rotar el secreto a pedido</span></button>'
            f'<button type="button" class="as-ha pel">{I_BORRAR.replace("16", "20")}<span>Dar de baja a pedido</span></button></div></div>')


def tcampo(rotulo, valor, req=True, mono=False, sel_=False):
    r = '<span class="req">*</span>' if req else ""
    clase = "bx-tin uno" + (" mc-code" if mono else "")
    return (f'<div class="bx-tcmp"><span class="rt">{rotulo}{r}</span><div class="{clase}"><span>{valor}</span>'
            f'{CHEV.replace("14", "18") if sel_ else ""}</div></div>')


def hoja_crear():
    return ('<div class="ap-velo"></div><div class="ap-hoja" role="alertdialog" aria-label="Crear una integración a pedido"><span class="asa"></span>'
            '<div class="hc"><h2>Crear una integración a pedido</h2></div><div class="hb">'
            + tcampo("Nombre", NUEVA) + tcampo("Roles de la organización", "Ventas", sel_=True) + tcampo("Vence en", "90 días · 08/03/2027", sel_=True)
            + '<div class="bx-tcmp"><span class="rt">Motivo<span class="req">*</span></span><div class="bx-tin area">Lo pidió la Dueña por el ticket 4812.</div></div>'
            '<p class="ap-txt-l" style="margin: 0;">Ves el secreto una sola vez, igual que Grupo Delta.</p></div>'
            '<div class="hp"><button type="button" class="cb cb-pri lleno">Crear</button><button type="button" class="cb cb-sec">Cancelar</button></div></div>')


def hoja_secreto():
    return ('<div class="ap-velo"></div><div class="ap-hoja" role="dialog" aria-label="El secreto"><span class="asa"></span>'
            f'<div class="hc"><h2>Creamos «{NUEVA}»: copiá el secreto</h2></div><div class="hb">'
            f'<div class="mc-tav">{I_ATEN}<b>Copialo ahora: no lo vas a volver a ver.</b></div>'
            + tcampo("Secreto", SECRETO_NUEVO, req=False, mono=True) + tcampo("Dirección del servidor MCP", mv.DIRECCION, req=False, mono=True)
            + tcampo("Encabezado", "Authorization: Bearer abmi_…", req=False, mono=True)
            + '</div><div class="hp"><button type="button" class="cb cb-pri lleno">Copiar el secreto</button>'
            '<button type="button" class="cb cb-sec">Listo</button></div></div>')


def m_organizacion():
    bc.TEL_ESTADO.update(TEL_ESTADO_MCP)
    t = titular(leer("M-Organizacion"))
    tabs = re.compile(r'(<span(?: class="on")? role="tab">Módulos <span class="c">)4(</span></span>)')
    n = len(tabs.findall(t))
    assert n == 7, n
    t = tabs.sub(lambda m: m.group(1) + "6" + m.group(2), t)
    t = rep(t, '<span role="tab">Página pública</span>', '<span role="tab">Página pública</span><span role="tab">Integraciones <span class="c">5</span></span>'
            '<span role="tab">Conexiones MCP <span class="c">4</span></span>', 7)
    # Las filas de Integraciones y Conexiones MCP en Módulos, después de Formularios.
    form = re.compile(r'<div class="ap-fila"><div class="tx"><span class="l1"><span class="q">Formularios</span>.*?aria-label="Acciones de Formularios">'
                      r'<svg.*?</svg></button></div>', re.S)
    assert len(form.findall(t)) == 2
    t = form.sub(lambda m: m.group(0) + m.group(0).replace("Formularios", "Integraciones") + m.group(0).replace("Formularios", "Conexiones MCP"), t)
    # Los estados nuevos, primero: copias de «Módulos» con otra pestaña y otro cuerpo.
    i, j = rango_bloque(t, "eMod")
    base = t[i:j].replace('<span class="on" role="tab">Módulos', '<span role="tab">Módulos', 1)
    k = base.index('<div class="ap-cuerpo')
    cuerpo_viejo = base[k:fin_div(base, k)]

    def estado(var, pestana, cuerpo, hoja=""):
        b = base.replace(cuerpo_viejo, cuerpo, 1)
        b = b.replace(f'<span role="tab">{pestana} <span class="c">', f'<span class="on" role="tab">{pestana} <span class="c">', 1)
        b = rep(b, '<div class="ap-tabs desliza" role="tablist">', '<div class="ap-tabs desliza" role="tablist" style="justify-content: flex-end;">')
        b = re.sub(r'^<sc-if value="\{\{eMod\}\}" hint-placeholder-val="\{\{no\}\}">',
                   '<sc-if value="{{%s}}" hint-placeholder-val="{{%s}}">' % (var, "si" if var == "mc0" else "no"), b, count=1)
        assert b.endswith("</sc-if>")
        return b[:-len("</sc-if>")] + hoja + "</sc-if>"

    baja = bx.hoja_motivo("¿Dar de baja «BI de ventas» a pedido de Grupo Delta?",
                          "Deja de andar en el acto y no se puede reactivar: para volver a conectar ese sistema, hay que crear otra.",
                          "Dar de baja", "cb-pel", "Grupo Delta cambió de sistema de reportes.")
    rotar = bx.hoja_motivo("¿Rotar el secreto de «ERP contable»?", "El secreto actual deja de andar en el acto. Ves el nuevo una sola vez.",
                           "Rotar", "cb-pri", "Se venció y Grupo Delta lo necesita hoy.")
    rotar = rotar.replace('<div class="bx-tcmp"><span class="rt">Motivo', tcampo("El secreto nuevo vence en", "90 días · 08/03/2027", sel_=True)
                          + '<div class="bx-tcmp"><span class="rt">Motivo', 1)
    pausar = bx.hoja_motivo("¿Pausar «Catálogo de proveedores»?",
                            "El asistente de Grupo Delta deja de consultarla hasta que la reactiven. Las herramientas aprobadas no cambian.",
                            "Pausar", "cb-pri", "El proveedor avisó que su servidor está en mantenimiento.")
    nuevos = [("mc0", "Integraciones", estado("mc0", "Integraciones", cuerpo_int_tel())),
              ("mc1", "Integraciones: acciones de una integración", estado("mc1", "Integraciones", cuerpo_int_tel(), hoja_integracion())),
              ("mc2", "Integraciones: crear a pedido", estado("mc2", "Integraciones", cuerpo_int_tel(), hoja_crear())),
              ("mc3", "Integraciones: el secreto, una sola vez", estado("mc3", "Integraciones", cuerpo_int_tel(), hoja_secreto())),
              ("mc4", "Integraciones: rotar con motivo", estado("mc4", "Integraciones", cuerpo_int_tel(), rotar)),
              ("mc5", "Integraciones: dar de baja con motivo", estado("mc5", "Integraciones", cuerpo_int_tel(), baja)),
              ("mc6", "Integraciones: módulo apagado", estado("mc6", "Integraciones", cuerpo_int_tel(apagado=True))),
              ("mc7", "Conexiones MCP", estado("mc7", "Conexiones MCP", cuerpo_mcpc_tel())),
              ("mc8", "Conexiones MCP: pausar con motivo", estado("mc8", "Conexiones MCP", cuerpo_mcpc_tel(), pausar))]
    i0, _ = rango_bloque(t, "e0")
    t = t[:i0] + "".join(b for _, _, b in nuevos) + t[i0:]
    t = rep(t, '<sc-if value="{{e0}}" hint-placeholder-val="{{si}}">', '<sc-if value="{{e0}}" hint-placeholder-val="{{no}}">')
    m = re.search(r'"estado":\{"editor":"enum","options":\[([^\]]*)\]', t)
    viejas = json.loads("[" + m.group(1) + "]")
    t = t[:m.start(1)] + ",".join(json.dumps(o, ensure_ascii=False) for o in [n for _, n, _ in nuevos] + viejas) + t[m.end(1):]
    t = rep(t, '"default":"Historial","section":"Estado"', '"default":"Integraciones","section":"Estado"')
    t = rep(t, 'const e = this.props.estado ?? "Historial";', 'const e = this.props.estado ?? "Integraciones";')
    t = rep(t, "      no: false,\n", "      no: false,\n" + "".join(f'      {v}: e === "{n}",\n' for v, n, _ in nuevos))
    return escribir("M-Organizacion-MCP", con_css(t, CSS_TEL_ORG))


# ---------------------------------------------------------------------------------------------------------------- los permisos
AREA_INT = ("integrations", "Integraciones", [
    ("integrations.manage", "Administrar integraciones",
     "Crear, rotar y dar de baja las credenciales de los sistemas que se conectan por MCP, y leer sus comentarios.")])
AREA_MCP = ("mcp", "Conexiones MCP", [
    ("mcp.manage", "Administrar conexiones MCP",
     "Conectar servidores MCP externos al asistente, aprobar sus herramientas, pausarlas y borrarlas.")])
AREA_PLAT = ("platform.integrations", "Integraciones", [
    ("platform.integrations.read", "Ver integraciones", "Ver las integraciones y las conexiones MCP de cada organización."),
    ("platform.integrations.manage", "Administrar integraciones",
     "Crear, rotar y dar de baja integraciones, y agregar, pausar y borrar conexiones MCP, a pedido y con motivo.")])
ORG_MCP = rm.ORG + [AREA_INT, AREA_MCP]
PLAT_MCP = rm.PLAT[:-1] + [AREA_PLAT] + rm.PLAT[-1:]
TODOS_ORG_MCP = rm.TODOS_ORG + ["integrations.manage", "mcp.manage"]
SISTEMAS = ["settings.read", "integrations.manage", "mcp.manage"]
MANAGE = "platform.integrations.manage"
SISTEMAS_MODO = "Editar el rol Sistemas: Integraciones y MCP"


def js_area(a):
    clave, nombre, ps = a
    return (f"  {{ a: '{clave}', n: '{nombre}', ps: ["
            + ", ".join(f"['{p}', '{n}', '{d}']" for p, n, d in ps) + "] },\n")


def rol():
    t = titular(leer("Rol"))
    cat = ("  { a: 'formcatalogs', n: 'Catálogos', ps: [['formcatalogs.read', 'Ver catálogos', 'La lista de catálogos y su ficha.'], "
           "['formcatalogs.manage', 'Administrar catálogos', 'Crear catálogos y editar sus opciones y filtros.']] },\n")
    t = rep(t, cat, cat + js_area(AREA_INT) + js_area(AREA_MCP))
    t = rep(t, "MODOS['Editar el rol Recursos humanos: qué permite Usuarios'] = { ...MODOS['Editar el rol Recursos humanos'], ayuda: 'Usuarios' };\n",
            "MODOS['Editar el rol Recursos humanos: qué permite Usuarios'] = { ...MODOS['Editar el rol Recursos humanos'], ayuda: 'Usuarios' };\n"
            f"MODOS['{SISTEMAS_MODO}'] = {{ nombre: 'Sistemas', vale: 'org', descripcion: 'Conecta los sistemas de la organización.', u: 2, "
            "elegidos: ['settings.read', 'integrations.manage', 'mcp.manage'], ayuda: 'Integraciones' };\n")
    t = rep(t, '"options":["Editar el rol Solo lectura",', f'"options":["{SISTEMAS_MODO}","Editar el rol Solo lectura",')
    t = rep(t, '"default":"Editar el rol Solo lectura"', f'"default":"{SISTEMAS_MODO}"')
    t = rep(t, "const m = MODOS[modo ?? 'Editar el rol Solo lectura'];", f"const m = MODOS[modo ?? '{SISTEMAS_MODO}'];")
    return escribir("Rol-MCP", t)


def m_rol():
    t = titular(leer("M-Rol"))
    hr = ["users.read", "users.invite", "users.manage"]
    t = rep(t, rm.bandas(rm.ORG, hr), rm.bandas(ORG_MCP, hr))
    t = rep(t, rm.bandas(rm.ORG, hr, abierta="Usuarios"), rm.bandas(ORG_MCP, hr, abierta="Usuarios"))
    t = rep(t, rm.bandas(rm.ORG, rm.TODOS_ORG, True), rm.bandas(ORG_MCP, TODOS_ORG_MCP, True))
    # El estado nuevo, primero: Sistemas, con la lista ya bajada hasta Integraciones y Conexiones MCP.
    i, j = rango_bloque(t, "e2")
    b = t[i:j]
    b = re.sub(r'^<sc-if value="\{\{e2\}\}" hint-placeholder-val="\{\{no\}\}">', '<sc-if value="{{e6}}" hint-placeholder-val="{{si}}">', b, count=1)
    b = rep(b, "<h1>Recursos humanos</h1>", "<h1>Sistemas</h1>")
    b = rep(b, "0 usuarios lo tienen", "2 usuarios lo tienen")
    b = rep(b, '<div class="ct">Recursos humanos</div>', '<div class="ct">Sistemas</div>')
    b = rep(b, '<div class="ct area">Invita, edita y da de baja usuarios.</div>', '<div class="ct area">Conecta los sistemas de la organización.</div>')
    b = rep(b, rm.bandas(ORG_MCP, hr), rm.bandas(ORG_MCP, SISTEMAS))
    b = rep(b, '<div class="ap-cuerpo" style="padding: 4px 20px 0; gap: 14px;">',
            '<div class="ap-cuerpo" style="padding: 4px 20px 0; gap: 14px; justify-content: flex-end; overflow: hidden;">')
    b = b.replace('<button type="button" class="cb cb-pri full apag">Guardar cambios</button>',
                  '<button type="button" class="cb cb-pri full">Guardar cambios</button>', 1)
    i0, _ = rango_bloque(t, "e0")
    t = t[:i0] + b + t[i0:]
    t = rep(t, '<sc-if value="{{e0}}" hint-placeholder-val="{{si}}">', '<sc-if value="{{e0}}" hint-placeholder-val="{{no}}">')
    t = rep(t, '"options":["Editar el rol Solo lectura",', f'"options":["{SISTEMAS_MODO}","Editar el rol Solo lectura",')
    t = rep(t, '"default":"Editar el rol Solo lectura"', f'"default":"{SISTEMAS_MODO}"')
    t = rep(t, 'const e = this.props.estado ?? "Editar el rol Solo lectura";', f'const e = this.props.estado ?? "{SISTEMAS_MODO}";')
    t = rep(t, "      no: false,\n", f'      no: false,\n      e6: e === "{SISTEMAS_MODO}",\n')
    return escribir("M-Rol-MCP", t)


def cuenta_plat():
    t = titular(leer("Cuenta-Plat"))
    t = rep(t, rm.matriz(rm.PLAT, rm.LAURA, leer=True), rm.matriz(PLAT_MCP, rm.LAURA + [MANAGE], leer=True))
    t = rep(t, rm.matriz(rm.PLAT, rm.JULIETA, leer=True), rm.matriz(PLAT_MCP, rm.JULIETA, leer=True))
    for elegidos, et in ((rm.ELIGE, "r212-et-perm"), (rm.VUELTA, "r212-et-perm2")):
        e = f'aria-labelledby="{et}"'
        t = rep(t, rm.matriz(rm.PLAT, elegidos, etiqueta=e), rm.matriz(PLAT_MCP, elegidos + [MANAGE], etiqueta=e))
    t = rep(t, '"default":"Persona","section":"Estado"},"$preview"', '"default":"Operador","section":"Estado"},"$preview"')
    # Laura suma «Administrar integraciones»: tres permisos.
    t = rep(t, "Operador · 2 permisos · último ingreso", "Operador · 3 permisos · último ingreso")
    t = rep(t, 'Permisos<span class="cnt">2</span>', 'Permisos<span class="cnt">3</span>')
    return escribir("Cuenta-Plat-MCP", t)


def m_cuenta_plat():
    t = titular(leer("M-Cuenta-Plat"))
    t = rep(t, rm.bandas(rm.PLAT, rm.LAURA, leer=True, marco=False), rm.bandas(PLAT_MCP, rm.LAURA + [MANAGE], leer=True, marco=False), 11)
    t = rep(t, rm.bandas(rm.PLAT, rm.JULIETA, leer=True, marco=False), rm.bandas(PLAT_MCP, rm.JULIETA, leer=True, marco=False), 2)
    e = 'aria-labelledby="r212-et-perm"'
    for elegidos in (rm.ELIGE, rm.VUELTA):
        t = rep(t, rm.bandas(rm.PLAT, elegidos, etiqueta=e), rm.bandas(PLAT_MCP, elegidos + [MANAGE], etiqueta=e))
    t = rep(t, '"default":"Persona","section":"Estado"', '"default":"Operador","section":"Estado"')
    t = rep(t, 'const e = this.props.estado ?? "Persona";', 'const e = this.props.estado ?? "Operador";')
    t = rep(t, " · operador · 2 permisos", " · operador · 3 permisos", 11)
    t = rep(t, 'Permisos <span class="c">2</span>', 'Permisos <span class="c">3</span>', 11)
    return escribir("M-Cuenta-Plat-MCP", t)


# ---------------------------------------------------------------------------------------------------------------- la campana
VENCE = "Una integración vence pronto"
AVISO = "La integración «Agente de compras» vence el 14/12/2026. Rotá su secreto para que siga andando."
FECHA_AVISO = "07/12/2026, 00:00"
I_LLAVE = ('<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" '
           'stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="15" r="4"/><path d="m10.8 12.2 8.2-8.2"/><path d="m16 7 2.5 2.5"/>'
           '<path d="m13.5 9.5 2 2"/></svg>')


def campana():
    t = titular(leer("Campana"))
    m = re.search(r'<sc-if value="\{\{cmpCon\}\}" hint-placeholder-val="\{\{si\}\}">(<div class="cmp-lista".*?</div>)</sc-if>', t, re.S)
    lista = m.group(1)
    a = lista.index('<a class="cmp-it')
    item = ('<a class="cmp-it sin-leer" href="MCP-Integracion-Comentarios.dc.html" aria-label="' + AVISO + ', sin leer">'
            f'<span class="cmp-ic espera">{I_LLAVE}</span><span class="cmp-tx">{AVISO}<small>{FECHA_AVISO}</small></span>'
            '<span class="cmp-punto" aria-hidden="true"></span></a>')
    nueva = rep(lista[:a], '<div class="cmp-cab">Avisos<span>1</span></div>', '<div class="cmp-cab">Avisos<span>2</span></div>') + item + lista[a:]
    t = rep(t, '<sc-if value="{{cmpCon}}" hint-placeholder-val="{{si}}">',
            f'<sc-if value="{{{{cmpInteg}}}}" hint-placeholder-val="{{{{si}}}}">{nueva}</sc-if><sc-if value="{{{{cmpCon}}}}" hint-placeholder-val="{{{{no}}}}">')
    t = rep(t, '"campana":{"editor":"enum","options":["Con avisos",', f'"campana":{{"editor":"enum","options":["{VENCE}","Con avisos",')
    t = rep(t, '"options":["' + VENCE + '","Con avisos","Versión nueva","Sin avisos"],"default":"Con avisos"',
            '"options":["' + VENCE + '","Con avisos","Versión nueva","Sin avisos"],"default":"' + VENCE + '"')
    t = rep(t, "cmpCon: (this.props.campana ?? 'Con avisos') === 'Con avisos',",
            f"cmpCon: this.props.campana === 'Con avisos', cmpInteg: (this.props.campana ?? '{VENCE}') === '{VENCE}',")
    t = rep(t, "cmpCant: {'Versión nueva': '2', 'Sin avisos': '0'}[this.props.campana] ?? '1',",
            f"cmpCant: {{'Versión nueva': '2', 'Sin avisos': '0', 'Con avisos': '1'}}[this.props.campana] ?? '2',")
    return escribir("Campana-MCP", t)


def m_campana():
    t = titular(leer("M-Campana"))
    i, j = rango_bloque(t, "s0")
    b = t[i:j]
    a = b.index('<a class="cp-fila"')
    item = ('<a class="cp-fila" href="M-MCP-Integracion-Comentarios.dc.html">'
            f'<span class="cmp-ic espera">{I_LLAVE}</span><span class="tx"><b style="font-weight: 600;">{AVISO}</b><small>{FECHA_AVISO}</small></span>'
            '<span class="cmp-punto" aria-hidden="true" style="align-self: center; width: 9px; height: 9px; border-radius: 50%; background: var(--marca); flex-shrink: 0;"></span></a>')
    b = b[:a] + item + b[a:]
    b = rep(b, '<sc-if value="{{s0}}" hint-placeholder-val="{{si}}">', '<sc-if value="{{s9}}" hint-placeholder-val="{{si}}">')
    t = t[:i] + b + t[i:]
    t = rep(t, '<sc-if value="{{s0}}" hint-placeholder-val="{{si}}">', '<sc-if value="{{s0}}" hint-placeholder-val="{{no}}">')
    t = rep(t, '"options":["Con avisos","Versión nueva","Sin avisos"],"default":"Con avisos"',
            f'"options":["{VENCE}","Con avisos","Versión nueva","Sin avisos"],"default":"{VENCE}"')
    t = rep(t, 'const e = this.props.estado ?? "Con avisos";', f'const e = this.props.estado ?? "{VENCE}";')
    t = rep(t, "      s0: k === 0,\n", f'      s9: e === "{VENCE}",\n      s0: k === 0,\n')
    return escribir("M-Campana-MCP", t)


COPIAS = []


def main():
    for f in (organizacion, m_organizacion, rol, m_rol, cuenta_plat, m_cuenta_plat, campana, m_campana):
        COPIAS.append(f())
    if "--sin-piezas" not in sys.argv:
        subprocess.run([sys.executable, str(pathlib.Path(__file__).with_name("traspaso10_piezas_1004.py")), "--tableros", ",".join(COPIAS)],
                       check=True)


if __name__ == "__main__":
    main()
