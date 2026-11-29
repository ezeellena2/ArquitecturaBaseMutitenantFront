"""Propuesta · Estados de WhatsApp que manda Meta (KAN-42 y KAN-88, 2026-11-29): los avisos de Plataforma, de los chats y de
«Para resolver». Lee los tableros de siempre y escribe sus copias `-Meta`, con los estados nuevos primero en el Tweak y el
primero nuevo por defecto; los de siempre quedan para comparar. Se puede volver a correr: siempre parte del tablero de siempre.

- `Plat-WA-Numero-Meta` y `M-Plat-WA-Numero-Meta`: el número de la plataforma «Para reconectar», con su ⓘ (clonado de «Falta
  medio de pago»), el ⋮ con «Reconectar» primero (de «Menú del número»), «Reconectando…» con el aro en el botón del diálogo y
  «Reconectado», con «Conectado» y el aviso de abajo.
- `WA-Chats-Meta` y `M-WA-Conversacion-Meta`: «Número para reconectar» donde se escribe y su ⓘ (de «Sin medio de pago»).
- `Inicio-Org-Meta` y `M-Inicio-Org-Meta`: «Para resolver» con «Números para reconectar», «Números restringidos por Meta» y
  «Difusiones pausadas», junto a los grupos de siempre salvo «Números sin medio de pago» (un número tiene un solo estado), en el estado «Con los avisos de WhatsApp de Meta» (de «Con pendientes»).

No toca los tableros de siempre ni `canvas.json`."""
import json
import pathlib
import re
import sys

sys.stdout.reconfigure(encoding="utf-8")
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from estados_util import nombre_de, ordenar_opciones, rep  # noqa: E402

PROJ = pathlib.Path(__file__).resolve().parent.parent
MARCA = 'data-wa-meta="avisos"'

# El aro de un botón que trabaja, como «Guardando…» de WA-Asistente (115): conserva su color.
CSS_ARO = """/* Propuesta · Meta: el aro del botón que trabaja, como «Guardando…» de WA-Asistente (115). */
.cb.k-trabaja[aria-disabled="true"] { opacity: 1; cursor: progress; }
.cb .girar2 { width: 14px; height: 14px; box-sizing: border-box; border-radius: 50%; border: 2px solid currentColor; border-right-color: transparent; display: inline-block; animation: girar2 0.8s linear infinite; flex-shrink: 0; }
@keyframes girar2 { to { transform: rotate(360deg); } }
"""

TILDE = '<path d="m8.5 12 2.4 2.4 4.6-4.8"/>'
AVISO_OK = ('<div class="ta-toast" role="status"><span class="ok"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" '
            'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
            f'<circle cx="12" cy="12" r="8.5"/>{TILDE}</svg></span><span>{{texto}}</span></div>')
FRANJA_OK = ('<div class="ta-snack" role="status"><span class="ok"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" '
             'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
             f'<circle cx="12" cy="12" r="8.5"/>{TILDE}</svg></span><span class="tx">{{texto}}</span></div>')
ARO = '<button type="button" class="cb cb-pri k-trabaja" aria-disabled="true" aria-busy="true"><span class="girar2" aria-hidden="true"></span>{texto}</button>'


def leer(nombre):
    # Los tableros de siempre antes de recibir estos estados (v190 los pasó a esos mismos tableros).
    from estados_util import leer_de_commit
    return leer_de_commit(nombre, "1ae92c36")


def bloques(t, var):
    """Los rangos de todos los bloques `<sc-if value="{{var}}" …>…</sc-if>` (un estado puede tener la pantalla y su diálogo)."""
    rangos = []
    for m in re.finditer(r'<sc-if value="\{\{' + re.escape(var) + r'\}\}"[^>]*>', t):
        if any(i <= m.start() < j for i, j in rangos):
            continue
        prof = 0
        for k in re.finditer(r"<sc-if\b|</sc-if>", t[m.start():]):
            prof += 1 if k.group(0) == "<sc-if" else -1
            if prof == 0:
                rangos.append((m.start(), m.start() + k.end()))
                break
    assert rangos, var
    return rangos


def clonar(t, var_base, var_nuevo, nombre_nuevo, cambios):
    """Como `estados_util.clonar`, pero con todos los bloques del estado: cada copia va después de su bloque, y `cambios`
    [(viejo, nuevo[, veces])] cuenta en todas las copias juntas."""
    assert not re.search(r"\{\{" + re.escape(var_nuevo) + r"\}\}", t), var_nuevo
    rangos = bloques(t, var_base)
    copias = [re.sub(r'^<sc-if value="\{\{' + re.escape(var_base) + r'\}\}" hint-placeholder-val="\{\{(si|no)\}\}">',
                     '<sc-if value="{{' + var_nuevo + '}}" hint-placeholder-val="{{no}}">', t[i:j], count=1) for i, j in rangos]
    junto = "\x00".join(copias)
    for c in cambios:
        viejo, bueno = c[0], c[1]
        veces = c[2] if len(c) > 2 else 1
        assert junto.count(viejo) == veces, (var_nuevo, viejo[:120], junto.count(viejo))
        junto = junto.replace(viejo, bueno)
    copias = junto.split("\x00")
    for (i, j), copia in reversed(list(zip(rangos, copias))):
        t = t[:j] + copia + t[j:]
    base = nombre_de(t, var_base)
    linea = f'      {var_base}: e === "{base}",\n'
    return rep(t, linea, linea + f'      {var_nuevo}: e === "{nombre_nuevo}",\n')


def nuevos_primero(t, nuevos, prop="estado"):
    """Suma `nuevos` primero al Tweak `prop`, con el primero por defecto, y deja los de siempre detrás, en su orden.
    Devuelve el texto y el estado que era el de por defecto."""
    m = re.search(r'"' + re.escape(prop) + r'":\{"editor":"enum","options":\[([^\]]*)\],"default":"([^"]*)"', t)
    assert m, prop
    viejas = json.loads("[" + m.group(1) + "]")
    assert not set(nuevos) & set(viejas), nuevos
    t = t[:m.start(1)] + ",".join(json.dumps(o, ensure_ascii=False) for o in list(nuevos) + viejas) + t[m.end(1):]
    m2 = re.search(r'("' + re.escape(prop) + r'":\{"editor":"enum","options":\[[^\]]*\],"default":)"([^"]*)"', t)
    t = t[:m2.start(2)] + nuevos[0] + t[m2.end(2):]
    return ordenar_opciones(t, list(nuevos) + viejas, prop), m.group(2)


def por_defecto(t, viejas, nuevas):
    """El dibujo del lienzo sin Tweak: los bloques de `nuevas` se ven y los de `viejas` no."""
    for v in viejas:
        t = t.replace('<sc-if value="{{' + v + '}}" hint-placeholder-val="{{si}}">', '<sc-if value="{{' + v + '}}" hint-placeholder-val="{{no}}">')
    for v in nuevas:
        t = t.replace('<sc-if value="{{' + v + '}}" hint-placeholder-val="{{no}}">', '<sc-if value="{{' + v + '}}" hint-placeholder-val="{{si}}">')
    return t


def para_aprobar(t):
    m = re.search(r"<title>([^<]*)</title>", t)
    assert m and "para aprobar" not in m.group(1)
    return t[:m.start(1)] + m.group(1) + " · para aprobar" + t[m.end(1):]


def con_css(t, css):
    assert t.count("</helmet>") == 1
    return t.replace("</helmet>", f"<style {MARCA}>\n{css}</style>\n</helmet>")


def escribir(nombre, t, nuevos, prop="estado"):
    t = para_aprobar(t)
    t, viejo = nuevos_primero(t, nuevos, prop)
    assert t.count(f'?? "{viejo}"') + t.count(f"?? '{viejo}'") >= 1, (nombre, viejo)
    t = t.replace(f'?? "{viejo}"', f'?? "{nuevos[0]}"')
    (PROJ / f"{nombre}-Meta.dc.html").write_text(t, encoding="utf-8")
    print(f"{nombre}-Meta:", " · ".join(nuevos))


# ---------------------------------------------------------------- 1. Reconectar el número de la plataforma
PLAT = "011 15-4000-1000"
MOTIVO_PLAT = ("Meta dejó de aceptar el permiso del número de la plataforma",
               "Los códigos y los avisos salen solo por correo. Las consultas siguen llegando, pero no se pueden responder")
PASOS = ["Tocá «Reconectar»", "En la ventana de Meta, entrá con la cuenta que administra este número",
         "Aceptá los permisos: el número sigue con su bot y sus chats"]
PASOS_PAGO = ["Entrá a tu WhatsApp Manager de Meta", "Agregá un medio de pago a la cuenta", "Volvé acá y tocá «Comprobar»"]
RECONECTADO = f"{PLAT} está conectado de nuevo"

# La compu
t = leer("Plat-WA-Numero")
FILA = [('<p class="res"><span style="color: var(--peligro);">Falta medio de pago</span></p>',
         '<p class="res"><span style="color: var(--peligro);">Para reconectar</span></p>'),
        ('<span class="w-est mal">Falta medio de pago</span><button type="button" class="o-i" aria-label="Por qué no puede mandar mensajes">',
         '<span class="w-est mal">Para reconectar</span><button type="button" class="o-i" aria-label="Por qué necesita reconectarse">')]
BOTON = '<div class="df"><button type="button" class="cb cb-pri">Reconectar</button></div>'
pasos = lambda ps: "".join(f'<li><span class="n">{k}</span>{p}</li>' for k, p in enumerate(ps, 1))  # noqa: E731
t = clonar(t, "e1", "m0", "Para reconectar", FILA + [
    ('aria-label="Falta medio de pago"', 'aria-label="Para reconectar"'),
    (f"<span>{PLAT} no puede mandar mensajes</span>", f"<span>{PLAT} necesita reconectarse</span>"),
    ("<b>Falta medio de pago en Meta</b><span>Los códigos y los avisos salen solo por correo. Las consultas siguen hasta 1.000 por mes</span>",
     f"<b>{MOTIVO_PLAT[0]}</b><span>{MOTIVO_PLAT[1]}</span>"),
    (pasos(PASOS_PAGO), pasos(PASOS)),
    ('<div class="df"><button type="button" class="cb cb-sec">Comprobar</button><button type="button" class="cb cb-pri">Ir a Meta</button></div>', BOTON)])
t = clonar(t, "e4", "m1", "Menú del número para reconectar", FILA + [
    ("</svg> Comprobar medio de pago</span>", "</svg> Reconectar</span>")])
t = clonar(t, "m0", "m2", "Reconectando…", [(BOTON, '<div class="df">' + ARO.format(texto="Reconectando…") + "</div>")])
t = clonar(t, "e0", "m3", "Reconectado", [])
t = rep(t, "</div>\n</x-dc>", '<sc-if value="{{m3}}" hint-placeholder-val="{{no}}">' + AVISO_OK.format(texto=RECONECTADO) + "</sc-if></div>\n</x-dc>")
t = por_defecto(con_css(t, CSS_ARO), ["e0"], ["m0"])
escribir("Plat-WA-Numero", t, ["Para reconectar", "Menú del número para reconectar", "Reconectando…", "Reconectado"])

# El teléfono
t = leer("M-Plat-WA-Numero")
FILA_M = [('<span class="w-est mal">Falta medio de pago</span><button type="button" class="ap-i" aria-label="Por qué no puede mandar mensajes">',
           '<span class="w-est mal">Para reconectar</span><button type="button" class="ap-i" aria-label="Por qué necesita reconectarse">')]
BOTON_M = '<div class="hp"><button type="button" class="cb cb-pri">Reconectar</button></div>'
pasos_m = lambda ps: "".join(f'<span class="it">{k}. {p}</span>' for k, p in enumerate(ps, 1))  # noqa: E731
t = clonar(t, "e1", "m0", "Para reconectar", FILA_M + [
    (f'aria-label="{PLAT} no puede mandar mensajes"', f'aria-label="{PLAT} necesita reconectarse"'),
    (f"<h2>{PLAT} no puede mandar mensajes</h2>", f"<h2>{PLAT} necesita reconectarse</h2>"),
    ("<b>Falta medio de pago en Meta</b><br>Los códigos y los avisos salen solo por correo. Las consultas siguen hasta 1.000 por mes",
     f"<b>{MOTIVO_PLAT[0]}</b><br>{MOTIVO_PLAT[1]}"),
    (pasos_m(PASOS_PAGO), pasos_m(PASOS)),
    ('<div class="hp"><button type="button" class="cb cb-sec">Comprobar</button><button type="button" class="cb cb-pri">Ir a Meta</button></div>', BOTON_M)])
t = clonar(t, "e4", "m1", "Menú del número para reconectar", FILA_M + [
    ('<span role="menuitem">Comprobar medio de pago</span>', '<span role="menuitem">Reconectar</span>')])
t = clonar(t, "m0", "m2", "Reconectando…", [(BOTON_M, '<div class="hp">' + ARO.format(texto="Reconectando…") + "</div>")])
t = clonar(t, "e0", "m3", "Reconectado", [("</nav></div></sc-if>", "</nav>" + FRANJA_OK.format(texto=RECONECTADO) + "</div></sc-if>")])
t = por_defecto(con_css(t, CSS_ARO), ["e0"], ["m0"])
escribir("M-Plat-WA-Numero", t, ["Para reconectar", "Menú del número para reconectar", "Reconectando…", "Reconectado"])

# ---------------------------------------------------------------- 2. Chats: el número de la conversación, para reconectar
NUMERO = "0351 15-555-0200"
CHAT = [('<span class="w-est mal">Sin medio de pago</span>', '<span class="w-est mal">Número para reconectar</span>')]
MOTIVO_CHAT = [(f"<b>Falta medio de pago en Meta</b><span>{NUMERO} ya usó los mensajes gratis de este mes</span>",
                f"<b>{NUMERO} necesita reconectarse</b><span>Meta dejó de aceptar su permiso. Los mensajes siguen llegando</span>"),
               ("Pedile a quien administra WhatsApp que agregue un medio de pago en Meta", "Pedile a quien administra WhatsApp que reconecte el número")]

t = leer("WA-Chats")
t = clonar(t, "e7", "m0", "Número para reconectar", CHAT)
t = clonar(t, "e8", "m1", "Número para reconectar · qué significa", CHAT + MOTIVO_CHAT)
t = por_defecto(t, ["e0"], ["m0"])
escribir("WA-Chats", t, ["Número para reconectar", "Número para reconectar · qué significa"])

t = leer("M-WA-Conversacion")
t = clonar(t, "e6", "m0", "Número para reconectar", CHAT)
t = clonar(t, "e7", "m1", "Número para reconectar · qué significa", CHAT + MOTIVO_CHAT)
t = por_defecto(t, ["e0"], ["m0"])
escribir("M-WA-Conversacion", t, ["Número para reconectar", "Número para reconectar · qué significa"])

# ---------------------------------------------------------------- 3. Para resolver
META = "Con los avisos de WhatsApp de Meta"
DESDE = "28/11/2026"
# (título del grupo, pendiente, estado, clase, acción, tablero de la compu, tablero del teléfono)
GRUPOS = [("Números para reconectar", NUMERO, "Para reconectar", "mal", "Reconectar", "WA-Admin", "M-WA-Admin"),
          ("Números restringidos por Meta", "011 15-5555-0100", "Restringido por Meta", "mal", "Ver", "WA-Admin", "M-WA-Admin"),
          ("Difusiones pausadas", "Promo de fin de año", "Pausada", "alerta", "Ver", "WA-Difusiones", "M-WA-Difusiones")]
NUM_VIEJO = "+54 9 351 555-0200"
# Un número tiene un solo estado: 0351 está para reconectar, así que su grupo «Números sin medio de pago» sale de este estado.
TOTAL_VIEJO, TOTAL = "5", "10"  # la suma de los grupos: 1 + 1 + 1 + 4 + 1 + 1 + 1


def grupo_de(molde, cambios):
    for viejo, nuevo in cambios:
        molde = rep(molde, viejo, nuevo)
    return molde


# La compu
t = leer("Inicio-Org")
i, j = bloques(t, "conPendientes")[0]
viejo = t[i:j]
w = re.search(r'<div class="pr-g"><b>Números sin medio de pago</b>.*?<a class="lnk" href="WA-Admin-Pago\.dc\.html">Cargar</a></div>', viejo).group(0)
nuevos = "".join(grupo_de(w, [("<b>Números sin medio de pago</b>", f"<b>{g}</b>"), (f'<span class="c1">{NUM_VIEJO}</span>', f'<span class="c1">{p}</span>'),
                              ('<span class="pill mal">Falta medio de pago</span>', f'<span class="pill {c}">{e}</span>'),
                              ('<span class="c1 n">02/10/2026</span>', f'<span class="c1 n">{DESDE}</span>'),
                              ('<a class="lnk" href="WA-Admin-Pago.dc.html">Cargar</a>', f'<a class="lnk" href="{h}.dc.html">{a}</a>')])
                 for g, p, e, c, a, h, _ in GRUPOS)
bloque = grupo_de(viejo, [('<sc-if value="{{conPendientes}}" hint-placeholder-val="{{si}}">', '<sc-if value="{{conMeta}}" hint-placeholder-val="{{si}}">'),
                          (f'Para resolver <span class="cnt">{TOTAL_VIEJO}</span>', f'Para resolver <span class="cnt">{TOTAL}</span>'),
                          (w, nuevos)])
t = t[:i] + bloque + viejo.replace('hint-placeholder-val="{{si}}"', 'hint-placeholder-val="{{no}}"', 1) + t[j:]
t = rep(t, "      conPendientes: (this.props.pendientes ?? 'Con pendientes') === 'Con pendientes',\n",
        f"      conMeta: (this.props.pendientes ?? '{META}') === '{META}',\n"
        "      conPendientes: this.props.pendientes === 'Con pendientes',\n")
t = para_aprobar(t)
t, _ = nuevos_primero(t, [META], "pendientes")
(PROJ / "Inicio-Org-Meta.dc.html").write_text(t, encoding="utf-8")
print("Inicio-Org-Meta:", META)

# El teléfono
t = leer("M-Inicio-Org")
i, j = bloques(t, "conPend")[0]
viejo = t[i:j]
w = re.search(r'<div class="c-g"><b>Números sin medio de pago</b>.*?<a class="c-btn" href="M-WA-Admin-Pago\.dc\.html">Cargar</a></div>', viejo).group(0)
nuevos = "".join(grupo_de(w, [("<b>Números sin medio de pago</b>", f"<b>{g}</b>"), (f"<b>{NUM_VIEJO}</b>", f"<b>{p}</b>"),
                              ('<span class="c-ic mal">', f'<span class="c-ic {c}">'),
                              ('<span class="e mal">Falta medio de pago</span>', f'<span class="e {c}">{e}</span>'),
                              ('<a class="c-btn" href="M-WA-Admin-Pago.dc.html">Cargar</a>', f'<a class="c-btn" href="{hm}.dc.html">{a}</a>')])
                 for g, p, e, c, a, _, hm in GRUPOS)
bloque = grupo_de(viejo, [('<sc-if value="{{conPend}}" hint-placeholder-val="{{si}}">', '<sc-if value="{{conMeta}}" hint-placeholder-val="{{si}}">'),
                          (w, nuevos)])
t = t[:i] + bloque + viejo.replace('hint-placeholder-val="{{si}}"', 'hint-placeholder-val="{{no}}"', 1) + t[j:]
# El globito de WhatsApp cuenta sus pendientes: para reconectar, restringido y la difusión pausada.
t = rep(t, '<sc-if value="{{hayPend}}" hint-placeholder-val="{{si}}"><span class=c-bad>1</span></sc-if></span>WhatsApp</a>',
        '<sc-if value="{{hayPend}}" hint-placeholder-val="{{si}}"><span class=c-bad>{{badWa}}</span></sc-if></span>WhatsApp</a>')
t = rep(t, '      conPend: e === "Con pendientes",\n',
        f'      conMeta: e === "{META}",\n      conPend: e === "Con pendientes",\n      badWa: e === "{META}" ? "3" : "1",\n')
t = rep(t, '      cantPend: e === "Con pendientes" ? "5"', f'      cantPend: e === "{META}" ? "{TOTAL}" : e === "Con pendientes" ? "5"')
escribir("M-Inicio-Org", t, [META], "pendientes")
