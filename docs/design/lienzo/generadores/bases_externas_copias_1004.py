"""Propuesta · Bases externas: las copias con sufijo `-BX` de los tableros de siempre que cambian (los aprobados no se tocan
hasta que el usuario apruebe):

- `Organizacion-BX` (interactivo) y `M-Organizacion-BX`: la ficha de una organización en Plataforma con las pestañas «Bases
  externas» (el túnel de la plataforma, habilitarlo o no, y las conexiones a pedido: agregar, editar, suspender, reactivar y dar
  de baja, siempre con motivo) y «Consultas» (las consultas `SELECT` declaradas, con su baja con motivo), y la fila «Bases
  externas» en Módulos;
- `Rol-BX` y `M-Rol-BX`: el área «Bases externas» (`externaldatabases.manage`) en los permisos de un rol de la organización, con
  un estado nuevo, «Editar el rol Sistemas: Bases externas»;
- `Cuenta-Plat-BX` y `M-Cuenta-Plat-BX`: el área «Bases externas» de un operador (`platform.externaldatabases.manage` y
  `platform.externaldatabases.queries`), antes de «Configuración».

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
import roles_matriz_1004 as rm  # noqa: E402
from estados_util import ordenar_opciones, rango_bloque, rep, sumar_opcion  # noqa: E402

PROJ = bx.PROJ
APROBAR = " · para aprobar"


def leer(nombre):
    return (PROJ / f"{nombre}.dc.html").read_text(encoding="utf-8")


def escribir(nombre, t):
    assert t.count("<sc-if") == t.count("</sc-if>"), nombre
    (PROJ / f"{nombre}.dc.html").write_text(t, encoding="utf-8")
    print("ok", nombre, len(t))
    return nombre


def titular(t, sufijo):
    m = re.search(r"<title>([^<]*)</title>", t)
    return t[:m.start(1)] + m.group(1) + sufijo + APROBAR + t[m.end(1):]


def con_css(t, css):
    return rep(t, "</helmet>", f'<style data-bx="copia">\n{css}</style>\n</helmet>')


def svg16(cuerpo):
    return (f'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" '
            f'stroke-linejoin="round" aria-hidden="true">{cuerpo}</svg>')


KEB = ('<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5.5" r="1.6"/>'
       '<circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="18.5" r="1.6"/></svg>')
I_LAPIZ = svg16('<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>')
I_SUSP = svg16('<circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/>')
I_PLAY = svg16('<path d="M8 5.5v13l10.5-6.5Z"/>')
I_BORRAR = svg16('<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6.5 7l1 12.5h9l1-12.5"/>')

# Lo nuevo en la compu: la cabecera de una tarjeta con su acción y la pieza de etiqueta y valor (291).
CSS_ORG = """
/* Bases externas (propuesta del 2026-12-08). */
.tarjeta.bx-vis { overflow: visible; }
.bx-cab { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 48px; padding: 0 8px 0 16px; border-bottom: 1px solid var(--borde); color: var(--t1); font-size: 14px; font-weight: 600; }
.bx-cab .ac { display: flex; align-items: center; gap: 8px; }
.bx-cab .b { height: 32px; font-size: 13px; }
.bx-nota { padding: 10px 16px; border-bottom: 1px solid var(--borde); color: var(--t2); font-size: 13px; line-height: 1.45; }
.ev { display: grid; grid-template-columns: minmax(min-content, 1fr) 3fr; margin: 0; border: 1px solid var(--borde2); border-radius: 3px; overflow: hidden; background: #fff; }
.ev > dt, .ev > dd { margin: 0; padding: 9px 16px; border-top: 1px solid var(--borde); font-size: 13px; line-height: 1.4; min-width: 0; }
.ev > dt { background: oklch(0.97 0.014 95); color: var(--t2); border-right: 1px solid var(--borde); }
.ev > dd { color: var(--t1); overflow-wrap: anywhere; }
.ev > dt:first-of-type, .ev > dt:first-of-type + dd { border-top: 0; }
.ev.bab { border: 0; border-radius: 0; }
"""

# ---------------------------------------------------------------------------------------------------------------- Organizacion-BX
COLS_C = "minmax(0, 1.15fr) minmax(0, 1.1fr) minmax(0, 1.25fr) minmax(0, 0.85fr) 200px 140px 28px"
COLS_Q = "minmax(0, 1.3fr) minmax(0, 1.1fr) minmax(0, 1.2fr) 130px 140px 28px"
LLENAS = "No se pudo habilitar: las cuentas de Cloudflare de la plataforma están llenas. Sumá una en Configuración."

JS_DATOS = """// Bases externas (propuesta del 2026-12-08): las conexiones de la organización y las consultas que declaró Plataforma.
const BX_CONEX = [
  { id: 'c1', n: 'Contabilidad', alcance: 'Toda la organización', modo: 'Túnel propio', base: 'Contab_2026', estado: 'Llave vencida', pill: 'mal', ultima: '30/11/2026, 23:58' },
  { id: 'c2', n: 'Depósito Norte', alcance: 'Delta Norte S.A.', modo: 'Túnel de la plataforma', base: 'Stock_Norte', estado: 'Pendiente de instalar', pill: 'pend', ultima: '—' },
  { id: 'c3', n: 'ERP central', alcance: 'Toda la organización', modo: 'Túnel de la plataforma', base: 'ERP_Delta', estado: 'Activa', pill: 'ok', ultima: '08/12/2026, 14:32' },
  { id: 'c4', n: 'Facturación vieja', alcance: 'Delta S.A.', modo: 'Túnel propio', base: 'Fact_Hist', estado: 'Pausada', pill: 'alerta', ultima: '06/12/2026, 18:20' },
  { id: 'c5', n: 'Precios mayoristas', alcance: 'Delta S.A.', modo: 'Túnel de la plataforma', base: 'Precios', estado: 'Suspendida por Plataforma', pill: 'alerta', ultima: '05/12/2026, 10:12' },
  { id: 'c6', n: 'Sucursal Córdoba', alcance: 'Delta Sur S.R.L.', modo: 'Túnel propio', base: 'Ventas_Cba', estado: 'No responde', pill: 'mal', ultima: '08/12/2026, 11:04' },
];
const BX_CONSULTAS = [
  { id: 'q1', n: 'Clientes con saldo', conexion: 'Contabilidad', ofrece: 'Asistente', estado: 'Activa', pill: 'ok', revisada: '02/12/2026, 16:10' },
  { id: 'q2', n: 'Precios de lista', conexion: 'ERP central', ofrece: 'Catálogos', estado: 'Activa', pill: 'ok', revisada: '04/12/2026, 11:25' },
  { id: 'q3', n: 'Stock por depósito', conexion: 'ERP central', ofrece: 'Catálogos y Asistente', estado: 'Activa', pill: 'ok', revisada: '08/12/2026, 09:45' },
  { id: 'q4', n: 'Ventas del mes', conexion: 'Sucursal Córdoba', ofrece: 'Asistente', estado: 'Dada de baja', pill: 'off', revisada: '20/11/2026, 15:00' },
];
const BX_LLENAS = '@LLENAS@';
""".replace("@LLENAS@", LLENAS)

JS_METODOS = """  // Bases externas: lo que abre cada estado del Tweak «bx» (la pestaña, un ⋮ o una confirmación con motivo).
  bxInicial(clave) {
    const k = clave ?? 'Sin diálogo';
    const tunel = !(k === 'Habilitar el túnel de la plataforma: motivo' || k === 'Las cuentas de Cloudflare, llenas');
    const base = { claveBx: clave, bxTunel: tunel, bxLlenas: k === 'Las cuentas de Cloudflare, llenas', bxConex: tunel ? BX_CONEX : BX_CONEX.filter((c) => c.modo === 'Túnel propio'), bxConsultas: BX_CONSULTAS, abierto: null, confirmar: null, motivo: '', errMotivo: '', aviso: '', avisoTipo: 'ok' };
    const erp = BX_CONEX[2];
    const stock = BX_CONSULTAS[2];

    if (k === 'El ⋮ de una conexión') return { ...base, pestana: 'bx', abierto: 'fila:bx:' + erp.id };
    if (k === 'Habilitar el túnel de la plataforma: motivo') return { ...base, pestana: 'bx', confirmar: this.bxPedido('habilitar') };
    if (k === 'Agregar a pedido: motivo') return { ...base, pestana: 'bx', confirmar: this.bxPedido('agregar') };
    if (k === 'Suspender: motivo') return { ...base, pestana: 'bx', confirmar: this.bxPedido('suspender', erp) };
    if (k === 'Reactivar: motivo') return { ...base, pestana: 'bx', confirmar: this.bxPedido('reactivar', BX_CONEX[4]) };
    if (k === 'Dar de baja a pedido: motivo') return { ...base, pestana: 'bx', confirmar: this.bxPedido('baja', erp) };
    if (k === 'Las cuentas de Cloudflare, llenas') return { ...base, pestana: 'bx', aviso: BX_LLENAS, avisoTipo: 'error' };
    if (k === 'El ⋮ de una consulta') return { ...base, pestana: 'bxq', abierto: 'fila:bxq:' + stock.id };
    if (k === 'Dar de baja una consulta: motivo') return { ...base, pestana: 'bxq', confirmar: this.bxPedido('bajaConsulta', stock) };

    return base;
  }

  // Todo lo que Plataforma hace en las bases externas de una organización pide motivo y queda en su historial (D4).
  bxPedido(tipo, x) {
    const n = x ? x.n : '';
    const c = {
      habilitar: { titulo: '¿Habilitar el túnel de la plataforma para Grupo Delta?', texto: 'Grupo Delta puede crear conexiones con el túnel de la plataforma, en una cuenta de Cloudflare con lugar.', boton: 'Habilitar', peligro: false, accion: (m) => this.bxTunelA(true, m) },
      deshabilitar: { titulo: '¿Deshabilitar el túnel de la plataforma para Grupo Delta?', texto: 'No puede crear conexiones nuevas con ese túnel. Las que ya tiene siguen andando.', boton: 'Deshabilitar', accion: (m) => this.bxTunelA(false, m) },
      agregar: { titulo: '¿Agregar una conexión a pedido de Grupo Delta?', texto: 'Entrás a Grupo Delta para cargar la conexión y queda en su historial con tu nombre y el motivo.', boton: 'Entrar', peligro: false, accion: (m) => { this.anotar('Entró a cargar una base externa a pedido', m); this.avisar('Entraste a Grupo Delta para cargar la conexión.'); } },
      editar: { titulo: '¿Editar «' + n + '» a pedido de Grupo Delta?', texto: 'Entrás a Grupo Delta para editar la conexión y queda en su historial con tu nombre y el motivo.', boton: 'Entrar', peligro: false, accion: (m) => { this.anotar('Entró a editar la base externa ' + n + ' a pedido', m); this.avisar('Entraste a Grupo Delta para editar «' + n + '».'); } },
      suspender: { titulo: '¿Suspender «' + n + '»?', texto: 'Grupo Delta no puede usarla ni reactivarla hasta que la reactives. Los catálogos y el asistente dejan de leerla.', boton: 'Suspender', accion: (m) => this.bxConexA(x.id, { estado: 'Suspendida por Plataforma', pill: 'alerta' }, 'Suspendió la base externa ' + n, 'Suspendimos «' + n + '».', m) },
      reactivar: { titulo: '¿Reactivar «' + n + '»?', texto: 'Grupo Delta vuelve a usarla, y los catálogos y el asistente vuelven a leerla.', boton: 'Reactivar', peligro: false, accion: (m) => this.bxConexA(x.id, { estado: 'Activa', pill: 'ok' }, 'Reactivó la base externa ' + n, 'Reactivamos «' + n + '».', m) },
      baja: { titulo: '¿Dar de baja «' + n + '» a pedido de Grupo Delta?', texto: 'Se borran la conexión, sus datos de acceso y su túnel en Cloudflare, y los catálogos que la leen dejan de actualizarse. No se puede deshacer.', boton: 'Dar de baja', accion: (m) => { this.setState({ bxConex: this.state.bxConex.filter((c) => c.id !== x.id) }); this.anotar('Dio de baja la base externa ' + n + ' a pedido', m); this.avisar('Dimos de baja «' + n + '».'); } },
      bajaConsulta: { titulo: '¿Dar de baja «' + n + '»?', texto: 'Deja de ofrecerse en Catálogos y en el asistente de Grupo Delta, y los catálogos que la leen dejan de actualizarse.', boton: 'Dar de baja', accion: (m) => { this.setState({ bxConsultas: this.state.bxConsultas.map((q) => (q.id === x.id ? { ...q, estado: 'Dada de baja', pill: 'off' } : q)) }); this.anotar('Dio de baja la consulta ' + n, m); this.avisar('Dimos de baja «' + n + '».'); } },
    }[tipo];

    return { ...c, motivo: true };
  }

  bxTunelA(prendido, motivo) {
    if (prendido && this.state.bxLlenas) {
      this.avisar(BX_LLENAS, 'error');

      return;
    }
    this.setState({ bxTunel: prendido });
    this.anotar(prendido ? 'Habilitó el túnel de la plataforma' : 'Deshabilitó el túnel de la plataforma', motivo);
    this.avisar(prendido ? 'Habilitamos el túnel de la plataforma.' : 'Deshabilitamos el túnel de la plataforma.');
  }

  bxConexA(id, cambios, que, aviso, motivo) {
    this.setState({ bxConex: this.state.bxConex.map((c) => (c.id === id ? { ...c, ...cambios } : c)) });
    this.anotar(que, motivo);
    this.avisar(aviso);
  }

  bxFila(c) {
    const suspendida = c.estado === 'Suspendida por Plataforma';

    return { ...c, f: this.fila('bx:' + c.id, c.n), puedeSuspender: !suspendida && c.estado !== 'Pendiente de instalar', puedeReactivar: suspendida, editar: () => this.pedirConfirmacion(this.bxPedido('editar', c)), suspender: () => this.pedirConfirmacion(this.bxPedido('suspender', c)), reactivar: () => this.pedirConfirmacion(this.bxPedido('reactivar', c)), baja: () => this.pedirConfirmacion(this.bxPedido('baja', c)) };
  }

  bxConsulta(q) {
    return { ...q, f: this.fila('bxq:' + q.id, q.n), activa: q.estado !== 'Dada de baja', baja: () => this.pedirConfirmacion(this.bxPedido('bajaConsulta', q)) };
  }

"""

JS_VALS = """      enBx: s.pestana === 'bx',
      enBxq: s.pestana === 'bxq',
      bxConex: s.bxConex.map((c) => this.bxFila(c)),
      bxConsultas: s.bxConsultas.map((q) => this.bxConsulta(q)),
      bxTunelEstado: s.bxTunel ? 'Habilitado' : 'Deshabilitado',
      bxTunelPill: s.bxTunel ? 'ok' : 'off',
      bxTunelCuenta: s.bxTunel ? 'Plataforma 1' : '—',
      bxTunelQuien: s.bxTunel ? 'Martín Sosa · «Lo pidió la Dueña por el ticket 4790.»' : '—',
      bxTunelDesde: s.bxTunel ? '02/12/2026, 10:30' : '—',
      bxBotonTunel: s.bxTunel ? 'Deshabilitar' : 'Habilitar',
      bxAlternarTunel: () => this.pedirConfirmacion(this.bxPedido(s.bxTunel ? 'deshabilitar' : 'habilitar')),
      bxAgregar: () => this.pedirConfirmacion(this.bxPedido('agregar')),
"""

BX_DIALOGOS = ["Sin diálogo", "El ⋮ de una conexión", "Habilitar el túnel de la plataforma: motivo", "Agregar a pedido: motivo",
               "Suspender: motivo", "Reactivar: motivo", "Dar de baja a pedido: motivo", "Las cuentas de Cloudflare, llenas",
               "El ⋮ de una consulta", "Dar de baja una consulta: motivo"]


def panel_bx():
    th = (f'<div class="tt-h" style="grid-template-columns: {COLS_C};"><span>Nombre</span><span>Alcance</span><span>Modo</span><span>Base</span>'
          '<span>Estado</span><span>Última lectura</span><span class="sr">Acciones</span></div>')
    fila = (f'<div class="tt-f" style="grid-template-columns: {COLS_C};">'
            '<span class="c1">{{c.n}}</span><span class="c1 n">{{c.alcance}}</span><span class="c1 n">{{c.modo}}</span><span class="c1 n">{{c.base}}</span>'
            '<span><span class="pill {{c.pill}}">{{c.estado}}</span></span><span class="c1 n">{{c.ultima}}</span>'
            '<span class="envoltura der"><button type="button" class="kebab" aria-haspopup="menu" aria-expanded="{{c.f.exp}}" aria-label="{{c.f.ariaMenu}}" '
            f'onClick="{{{{c.f.alternar}}}}">{KEB}</button>'
            '<sc-if value="{{c.f.menu}}" hint-placeholder-val="{{no}}"><div class="menu der" role="menu" aria-label="{{c.f.ariaMenu}}">'
            f'<button type="button" class="menu-it" role="menuitem" onClick="{{{{c.editar}}}}">{I_LAPIZ} Editar a pedido</button>'
            f'<sc-if value="{{{{c.puedeSuspender}}}}" hint-placeholder-val="{{{{si}}}}"><button type="button" class="menu-it" role="menuitem" onClick="{{{{c.suspender}}}}">{I_SUSP} Suspender</button></sc-if>'
            f'<sc-if value="{{{{c.puedeReactivar}}}}" hint-placeholder-val="{{{{no}}}}"><button type="button" class="menu-it" role="menuitem" onClick="{{{{c.reactivar}}}}">{I_PLAY} Reactivar</button></sc-if>'
            '<div class="menu-sep" role="separator"></div>'
            f'<button type="button" class="menu-it pel" role="menuitem" onClick="{{{{c.baja}}}}">{I_BORRAR} Dar de baja a pedido</button>'
            '</div></sc-if></span></div>')
    return ('\n          <sc-if value="{{enBx}}" hint-placeholder-val="{{no}}">\n'
            '            <div role="tabpanel" aria-label="Bases externas" style="display: flex; flex-direction: column; gap: 16px; margin-top: 16px;">'
            '<div class="tarjeta"><div class="bx-cab"><span>Túnel de la plataforma</span><span class="ac">'
            '<button type="button" class="b b-sec" onClick="{{bxAlternarTunel}}">{{bxBotonTunel}}</button></span></div>'
            '<div class="bx-nota">Con el túnel de la plataforma, Grupo Delta puede crear conexiones sin una cuenta propia de Cloudflare: '
            'la plataforma crea el túnel y le da un comando para su servidor.</div>'
            '<dl class="ev bab"><dt>Estado</dt><dd><span class="pill {{bxTunelPill}}">{{bxTunelEstado}}</span></dd>'
            '<dt>Cuenta de Cloudflare</dt><dd>{{bxTunelCuenta}}</dd><dt>Lo habilitó</dt><dd>{{bxTunelQuien}}</dd><dt>Desde</dt><dd>{{bxTunelDesde}}</dd></dl></div>'
            '<div class="tarjeta bx-vis"><div class="bx-cab"><span>Conexiones</span><span class="ac">'
            '<button type="button" class="b b-sec" onClick="{{bxAgregar}}">Agregar a pedido</button></span></div>'
            f'{th}<sc-for list="{{{{bxConex}}}}" as="c" hint-placeholder-count="3">{fila}</sc-for></div></div>\n'
            '          </sc-if>')


def panel_bxq():
    th = (f'<div class="tt-h" style="grid-template-columns: {COLS_Q};"><span>Nombre</span><span>Conexión</span><span>Se ofrece en</span>'
          '<span>Estado</span><span>Revisada</span><span class="sr">Acciones</span></div>')
    fila = (f'<div class="tt-f" style="grid-template-columns: {COLS_Q};">'
            '<span class="c1">{{q.n}}</span><span class="c1 n">{{q.conexion}}</span><span class="c1 n">{{q.ofrece}}</span>'
            '<span><span class="pill {{q.pill}}">{{q.estado}}</span></span><span class="c1 n">{{q.revisada}}</span>'
            '<span class="envoltura der"><sc-if value="{{q.activa}}" hint-placeholder-val="{{si}}"><button type="button" class="kebab" aria-haspopup="menu" '
            f'aria-expanded="{{{{q.f.exp}}}}" aria-label="{{{{q.f.ariaMenu}}}}" onClick="{{{{q.f.alternar}}}}">{KEB}</button>'
            '<sc-if value="{{q.f.menu}}" hint-placeholder-val="{{no}}"><div class="menu der" role="menu" aria-label="{{q.f.ariaMenu}}">'
            f'<a class="menu-it" role="menuitem" href="Plat-BX-Consulta.dc.html">{I_LAPIZ} Editar</a>'
            '<div class="menu-sep" role="separator"></div>'
            f'<button type="button" class="menu-it pel" role="menuitem" onClick="{{{{q.baja}}}}">{I_BORRAR} Dar de baja</button>'
            '</div></sc-if></sc-if></span></div>')
    return ('\n          <sc-if value="{{enBxq}}" hint-placeholder-val="{{no}}">\n'
            '            <div class="tarjeta bx-vis" role="tabpanel" aria-label="Consultas" style="margin-top: 16px;">'
            '<div class="bx-cab"><span>Consultas de solo lectura</span><span class="ac"><a class="b b-sec" href="Plat-BX-Consulta.dc.html">Nueva consulta</a></span></div>'
            '<div class="bx-nota">Las consultas SELECT que Grupo Delta puede usar en Catálogos o en el asistente. Las declara Plataforma, '
            'cada una con su motivo.</div>'
            f'{th}<sc-for list="{{{{bxConsultas}}}}" as="q" hint-placeholder-count="3">{fila}</sc-for></div>\n'
            '          </sc-if>')


def organizacion():
    t = titular(leer("Organizacion"), " · Bases externas")
    # El Tweak: dos pestañas más, «Bases externas» por omisión, y el estado de lo que se abre en ellas.
    t = sumar_opcion(t, "Página pública", "Bases externas", "pestana")
    t = sumar_opcion(t, "Bases externas", "Consultas", "pestana")
    t = rep(t, '"default":"Historial","section":"Estado"},"pagina"', '"default":"Bases externas","section":"Estado"},"pagina"')
    props_bx = json.dumps({"editor": "enum", "options": BX_DIALOGOS, "default": BX_DIALOGOS[0], "section": "Bases externas"},
                          ensure_ascii=False, separators=(",", ":"))
    t = rep(t, ',"$preview":{"width":1440,"height":900}}\'', f',"bx":{props_bx},"$preview":{{"width":1440,"height":900}}}}\'')
    t = rep(t, "const PESTANAS = { 'Historial': 'historial', 'Dueños': 'admins', 'Módulos': 'modulos', 'Dominio verificado': 'dominio', 'Página pública': 'pagina' };",
            "const PESTANAS = { 'Historial': 'historial', 'Dueños': 'admins', 'Módulos': 'modulos', 'Dominio verificado': 'dominio', 'Página pública': 'pagina', "
            "'Bases externas': 'bx', 'Consultas': 'bxq' };\n" + JS_DATOS)
    t = rep(t, "  { id: 'd', n: 'Formularios', estado: 'prendido', origen: 'Manual', hasta: '' },\n",
            "  { id: 'd', n: 'Formularios', estado: 'prendido', origen: 'Manual', hasta: '' },\n"
            "  { id: 'x', n: 'Bases externas', estado: 'prendido', origen: 'Manual', hasta: '' },\n")
    t = rep(t, "pestana: PESTANAS[props.pestana ?? 'Historial']", "pestana: PESTANAS[props.pestana ?? 'Bases externas']")
    t = rep(t, "modulos: MODULOS, fecha: '', errFecha: '' };\n",
            "modulos: MODULOS, fecha: '', errFecha: '' };\n    Object.assign(this.state, this.bxInicial(props.bx));\n")
    t = rep(t, "PESTANAS[this.props.pestana ?? 'Historial'] });\n",
            "PESTANAS[this.props.pestana ?? 'Bases externas'] });\n"
            "    if (this.props.bx !== this.state.claveBx) this.setState(this.bxInicial(this.props.bx));\n")
    t = rep(t, "  componentDidUpdate() {\n", JS_METODOS + "  componentDidUpdate() {\n")
    t = rep(t, "{ id: 'pagina', n: 'Página pública', c: '' }]",
            "{ id: 'pagina', n: 'Página pública', c: '' }, { id: 'bx', n: 'Bases externas', c: String(s.bxConex.length) }, "
            "{ id: 'bxq', n: 'Consultas', c: String(s.bxConsultas.length) }]")
    t = rep(t, "      enPagina: s.pestana === 'pagina',\n", "      enPagina: s.pestana === 'pagina',\n" + JS_VALS)
    i, j = rango_bloque(t, "enPagina")
    t = t[:j] + panel_bx() + panel_bxq() + t[j:]
    return escribir("Organizacion-BX", con_css(t, CSS_ORG))


# ---------------------------------------------------------------------------------------------------------------- M-Organizacion-BX
CSS_TEL_ORG = """
/* Bases externas (propuesta del 2026-12-08): el motivo en una hoja. */
.ap-hoja .hb { padding: 6px 20px 14px; display: flex; flex-direction: column; gap: 14px; }
.ap-hoja .hp .cb.lleno.cb-pel { background: var(--peligro); border-color: var(--peligro); color: #fff; }
.bx-tcmp { display: flex; flex-direction: column; gap: 6px; }
.bx-tcmp .rt { display: inline-flex; align-items: center; gap: 2px; color: var(--t2); font-size: 13.5px; font-weight: 600; }
.bx-tcmp .rt .req { color: var(--peligro); margin-left: 2px; }
.bx-tin { box-sizing: border-box; display: flex; align-items: flex-start; width: 100%; min-height: 96px; padding: 12px 14px; border: 1px solid var(--borde2); border-radius: 10px; background: #fff; color: var(--t1); font-size: 16px; }
.bx-tin.err { border-color: oklch(0.57 0.2 25); box-shadow: 0 0 0 1px oklch(0.57 0.2 25); }
.bx-terr { color: var(--peligro); font-size: 13.5px; }
"""
TEL_ESTADO = {"Activa": "", "Pendiente de instalar": "off", "Pausada": "pend", "Suspendida por Plataforma": "pend", "No responde": "mal",
              "Llave vencida": "mal", "Dada de baja": "off"}
CONSULTAS = [("Clientes con saldo", "Contabilidad", "Asistente", "Activa"),
             ("Precios de lista", "ERP central", "Catálogos", "Activa"),
             ("Stock por depósito", "ERP central", "Catálogos y Asistente", "Activa"),
             ("Ventas del mes", "Sucursal Córdoba", "Asistente", "Dada de baja")]
KEB_TEL = ('<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5.5" r="1.7"/>'
           '<circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="18.5" r="1.7"/></svg>')
CHEV_TEL = ('<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
            'stroke-linejoin="round" aria-hidden="true"><path d="m9.5 6 6 6-6 6"/></svg>')


def fila_tel(q, estado, l2, acciones=True, href=None):
    keb = f'<button type="button" class="ap-ib" aria-label="Acciones de {q}">{KEB_TEL}</button>' if acciones else ""
    tx = (f'<div class="tx"><span class="l1"><span class="q">{q}</span><span class="w-est {TEL_ESTADO.get(estado, "")}">{estado}</span></span>'
          f'<span class="l2">{l2}</span></div>')
    if href:
        return f'<a class="ap-fila" href="{href}">{tx}<span class="ap-ib" aria-hidden="true">{CHEV_TEL}</span></a>'
    return f'<div class="ap-fila">{tx}{keb}</div>'


def cuerpo_bx_tel():
    tunel = ('<span class="ap-gtit">Túnel de la plataforma<a href="#">Deshabilitar</a></span><div class="ap-grupo" style="flex-shrink: 0;">'
             '<div class="ap-it"><span class="tx"><b>Habilitado</b><span>Plataforma 1 · desde 02/12/2026 · Martín Sosa</span></span></div></div>')
    filas = "".join(fila_tel(c[0], c[5], f"{c[1]} · {c[2]}") for c in bx.CONEX)
    return (f'<div class="ap-cuerpo">{tunel}<span class="ap-gtit">Conexiones<a href="#">Agregar a pedido</a></span>{filas}</div>')


def cuerpo_bxq_tel():
    filas = "".join(fila_tel(n, e, f"{c} · {o}", href="M-Plat-BX-Consulta.dc.html" if e != "Dada de baja" else None, acciones=False)
                    for n, c, o, e in CONSULTAS)
    return f'<div class="ap-cuerpo"><span class="ap-gtit">Consultas de solo lectura</span>{filas}</div>'


def hoja_conexion():
    return ('<div class="as-velo"></div><div class="as-hoja" role="dialog" aria-label="ERP central"><span class="as-asa"></span>'
            f'<div class="as-hc"><h2>ERP central</h2><button type="button" class="ap-ib" aria-label="Cerrar">{bx.SVG_X_TEL}</button></div>'
            f'<div class="as-hacc"><button type="button" class="as-ha">{I_LAPIZ.replace("16", "20")}<span>Editar a pedido</span></button>'
            f'<button type="button" class="as-ha">{I_SUSP.replace("16", "20")}<span>Suspender</span></button>'
            f'<button type="button" class="as-ha pel">{I_BORRAR.replace("16", "20")}<span>Dar de baja a pedido</span></button></div></div>')


def m_organizacion():
    t = titular(leer("M-Organizacion"), " · Bases externas")
    tabs = re.compile(r'(<span(?: class="on")? role="tab">Módulos <span class="c">)4(</span></span>)')
    n = len(tabs.findall(t))
    assert n == 7, n
    t = tabs.sub(lambda m: m.group(1) + "5" + m.group(2), t)
    t = rep(t, '<span role="tab">Página pública</span>', '<span role="tab">Página pública</span><span role="tab">Bases externas <span class="c">6</span></span>'
            '<span role="tab">Consultas <span class="c">4</span></span>', 7)
    # La fila de Bases externas en Módulos, después de Formularios.
    form = re.compile(r'<div class="ap-fila"><div class="tx"><span class="l1"><span class="q">Formularios</span>.*?aria-label="Acciones de Formularios">'
                      r'<svg.*?</svg></button></div>', re.S)
    filas = form.findall(t)
    assert len(filas) == 2, len(filas)
    t = form.sub(lambda m: m.group(0) + m.group(0).replace("Formularios", "Bases externas"), t)
    # Los estados nuevos, primero: copias de «Módulos» con otra pestaña y otro cuerpo.
    i, j = rango_bloque(t, "eMod")
    base = t[i:j]
    base = base.replace('<span class="on" role="tab">Módulos', '<span role="tab">Módulos', 1)
    k = base.index('<div class="ap-cuerpo')
    from base2_comun import fin_div
    cuerpo_viejo = base[k:fin_div(base, k)]

    def estado(var, pestana, cuerpo, hoja=""):
        b = base.replace(cuerpo_viejo, cuerpo, 1)
        b = b.replace(f'<span role="tab">{pestana} <span class="c">', f'<span class="on" role="tab">{pestana} <span class="c">', 1)
        # Las pestañas, corridas hasta la elegida (se deslizan).
        b = rep(b, '<div class="ap-tabs desliza" role="tablist">', '<div class="ap-tabs desliza" role="tablist" style="justify-content: flex-end;">')
        b = re.sub(r'^<sc-if value="\{\{eMod\}\}" hint-placeholder-val="\{\{no\}\}">',
                   '<sc-if value="{{%s}}" hint-placeholder-val="{{%s}}">' % (var, "si" if var == "bx0" else "no"), b, count=1)
        assert b.endswith("</sc-if>")
        return b[:-len("</sc-if>")] + hoja + "</sc-if>"

    motivo = bx.hoja_motivo("¿Suspender «ERP central»?",
                            "Grupo Delta no puede usarla ni reactivarla hasta que la reactives. Los catálogos y el asistente dejan de leerla.",
                            "Suspender", "cb-pel", "Consultas que frenaban el servidor del ERP.")
    nuevos = [("bx0", "Bases externas", estado("bx0", "Bases externas", cuerpo_bx_tel())),
              ("bx1", "Bases externas: acciones de una conexión", estado("bx1", "Bases externas", cuerpo_bx_tel(), hoja_conexion())),
              ("bx2", "Bases externas: suspender con motivo", estado("bx2", "Bases externas", cuerpo_bx_tel(), motivo)),
              ("bx3", "Consultas", estado("bx3", "Consultas", cuerpo_bxq_tel()))]
    i0, _ = rango_bloque(t, "e0")
    t = t[:i0] + "".join(b for _, _, b in nuevos) + t[i0:]
    t = rep(t, '<sc-if value="{{e0}}" hint-placeholder-val="{{si}}">', '<sc-if value="{{e0}}" hint-placeholder-val="{{no}}">')
    m = re.search(r'"estado":\{"editor":"enum","options":\[([^\]]*)\]', t)
    viejas = json.loads("[" + m.group(1) + "]")
    t = t[:m.start(1)] + ",".join(json.dumps(o, ensure_ascii=False) for o in [n for _, n, _ in nuevos] + viejas) + t[m.end(1):]
    t = rep(t, '"default":"Historial","section":"Estado"', '"default":"Bases externas","section":"Estado"')
    t = rep(t, 'const e = this.props.estado ?? "Historial";', 'const e = this.props.estado ?? "Bases externas";')
    t = rep(t, "      no: false,\n", "      no: false,\n" + "".join(f'      {v}: e === "{n}",\n' for v, n, _ in nuevos))
    return escribir("M-Organizacion-BX", con_css(t, CSS_TEL_ORG))


# ---------------------------------------------------------------------------------------------------------------- los permisos
AREA_ORG = ("externaldatabases", "Bases externas", [
    ("externaldatabases.manage", "Administrar bases externas",
     "Conectar, probar, pausar y dar de baja las bases de solo lectura de la organización.")])
AREA_PLAT = ("platform.externaldatabases", "Bases externas", [
    ("platform.externaldatabases.manage", "Administrar bases externas",
     "Habilitar el túnel de la plataforma, administrar conexiones a pedido y suspenderlas."),
    ("platform.externaldatabases.queries", "Declarar consultas",
     "Cargar, revisar y dar de baja las consultas de solo lectura de cada organización.")])
ORG_BX = rm.ORG + [AREA_ORG]
PLAT_BX = rm.PLAT[:-1] + [AREA_PLAT] + rm.PLAT[-1:]
TODOS_ORG_BX = rm.TODOS_ORG + ["externaldatabases.manage"]
SISTEMAS = ["settings.read", "externaldatabases.manage"]
MANAGE = "platform.externaldatabases.manage"
SISTEMAS_MODO = "Editar el rol Sistemas: Bases externas"


def rol():
    t = titular(leer("Rol"), " · Bases externas")
    t = rep(t, "  { a: 'formcatalogs', n: 'Catálogos', ps: [['formcatalogs.read', 'Ver catálogos', 'La lista de catálogos y su ficha.'], "
               "['formcatalogs.manage', 'Administrar catálogos', 'Crear catálogos y editar sus opciones y filtros.']] },\n",
            "  { a: 'formcatalogs', n: 'Catálogos', ps: [['formcatalogs.read', 'Ver catálogos', 'La lista de catálogos y su ficha.'], "
            "['formcatalogs.manage', 'Administrar catálogos', 'Crear catálogos y editar sus opciones y filtros.']] },\n"
            "  { a: 'externaldatabases', n: 'Bases externas', ps: [['externaldatabases.manage', 'Administrar bases externas', "
            "'Conectar, probar, pausar y dar de baja las bases de solo lectura de la organización.']] },\n")
    t = rep(t, "MODOS['Editar el rol Recursos humanos: qué permite Usuarios'] = { ...MODOS['Editar el rol Recursos humanos'], ayuda: 'Usuarios' };\n",
            "MODOS['Editar el rol Recursos humanos: qué permite Usuarios'] = { ...MODOS['Editar el rol Recursos humanos'], ayuda: 'Usuarios' };\n"
            f"MODOS['{SISTEMAS_MODO}'] = {{ nombre: 'Sistemas', vale: 'org', descripcion: 'Conecta las bases del ERP.', u: 2, "
            "elegidos: ['settings.read', 'externaldatabases.manage'], ayuda: 'Bases externas' };\n")
    t = rep(t, '"options":["Editar el rol Solo lectura",', f'"options":["{SISTEMAS_MODO}","Editar el rol Solo lectura",')
    t = rep(t, '"default":"Editar el rol Solo lectura"', f'"default":"{SISTEMAS_MODO}"')
    t = rep(t, "const m = MODOS[modo ?? 'Editar el rol Solo lectura'];", f"const m = MODOS[modo ?? '{SISTEMAS_MODO}'];")
    return escribir("Rol-BX", t)


def m_rol():
    t = titular(leer("M-Rol"), " · Bases externas")
    hr = ["users.read", "users.invite", "users.manage"]
    t = rep(t, rm.bandas(rm.ORG, hr), rm.bandas(ORG_BX, hr))
    t = rep(t, rm.bandas(rm.ORG, hr, abierta="Usuarios"), rm.bandas(ORG_BX, hr, abierta="Usuarios"))
    t = rep(t, rm.bandas(rm.ORG, rm.TODOS_ORG, True), rm.bandas(ORG_BX, TODOS_ORG_BX, True))
    # El estado nuevo, primero: Sistemas, con la lista ya bajada hasta Bases externas y su (i) abierta.
    i, j = rango_bloque(t, "e2")
    b = t[i:j]
    b = re.sub(r'^<sc-if value="\{\{e2\}\}" hint-placeholder-val="\{\{no\}\}">', '<sc-if value="{{e6}}" hint-placeholder-val="{{si}}">', b, count=1)
    b = rep(b, "<h1>Recursos humanos</h1>", "<h1>Sistemas</h1>")
    b = rep(b, "0 usuarios lo tienen", "2 usuarios lo tienen")
    b = rep(b, '<div class="ct">Recursos humanos</div>', '<div class="ct">Sistemas</div>')
    b = rep(b, '<div class="ct area">Invita, edita y da de baja usuarios.</div>', '<div class="ct area">Conecta las bases del ERP.</div>')
    b = rep(b, rm.bandas(ORG_BX, hr), rm.bandas(ORG_BX, SISTEMAS))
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
    return escribir("M-Rol-BX", t)


def cuenta_plat():
    t = titular(leer("Cuenta-Plat"), " · Bases externas")
    t = rep(t, rm.matriz(rm.PLAT, rm.LAURA, leer=True), rm.matriz(PLAT_BX, rm.LAURA + [MANAGE], leer=True))
    t = rep(t, rm.matriz(rm.PLAT, rm.JULIETA, leer=True), rm.matriz(PLAT_BX, rm.JULIETA, leer=True))
    for elegidos, et in ((rm.ELIGE, "r212-et-perm"), (rm.VUELTA, "r212-et-perm2")):
        e = f'aria-labelledby="{et}"'
        t = rep(t, rm.matriz(rm.PLAT, elegidos, etiqueta=e), rm.matriz(PLAT_BX, elegidos + [MANAGE], etiqueta=e))
    t = rep(t, '"default":"Persona","section":"Estado"},"$preview"', '"default":"Operador","section":"Estado"},"$preview"')
    # Laura suma «Administrar bases externas»: tres permisos.
    t = rep(t, "Operador · 2 permisos · último ingreso", "Operador · 3 permisos · último ingreso")
    t = rep(t, 'Permisos<span class="cnt">2</span>', 'Permisos<span class="cnt">3</span>')
    return escribir("Cuenta-Plat-BX", t)


def m_cuenta_plat():
    t = titular(leer("M-Cuenta-Plat"), " · Bases externas")
    t = rep(t, rm.bandas(rm.PLAT, rm.LAURA, leer=True, marco=False), rm.bandas(PLAT_BX, rm.LAURA + [MANAGE], leer=True, marco=False), 11)
    t = rep(t, rm.bandas(rm.PLAT, rm.JULIETA, leer=True, marco=False), rm.bandas(PLAT_BX, rm.JULIETA, leer=True, marco=False), 2)
    e = 'aria-labelledby="r212-et-perm"'
    for elegidos in (rm.ELIGE, rm.VUELTA):
        t = rep(t, rm.bandas(rm.PLAT, elegidos, etiqueta=e), rm.bandas(PLAT_BX, elegidos + [MANAGE], etiqueta=e))
    t = rep(t, '"default":"Persona","section":"Estado"', '"default":"Operador","section":"Estado"')
    t = rep(t, 'const e = this.props.estado ?? "Persona";', 'const e = this.props.estado ?? "Operador";')
    t = rep(t, " · operador · 2 permisos", " · operador · 3 permisos", 11)
    t = rep(t, 'Permisos <span class="c">2</span>', 'Permisos <span class="c">3</span>', 11)
    return escribir("M-Cuenta-Plat-BX", t)


COPIAS = []


def main():
    for f in (organizacion, m_organizacion, rol, m_rol, cuenta_plat, m_cuenta_plat):
        COPIAS.append(f())
    if "--sin-piezas" not in sys.argv:
        subprocess.run([sys.executable, str(pathlib.Path(__file__).with_name("traspaso10_piezas_1004.py")), "--tableros", ",".join(COPIAS)],
                       check=True)


if __name__ == "__main__":
    main()
