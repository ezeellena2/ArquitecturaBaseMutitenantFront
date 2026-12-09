"""Los ajustes de KAN-468 sobre los cuatro tableros aprobados de la E18.

Corre después de los generadores del lienzo vigente. Conserva su ubicación y los otros estados,
incluidos los de la E25 en Configuración. Se puede volver a correr sobre el mismo lienzo.
"""

import json
import re

from avisos_iconos_1004 import OCTOGONO
import e14_chats_formulario_1004 as piezas


SIN_ALMACENAMIENTO = "Sin almacenamiento"
FALLO_FOTO = "No pudimos bajar la foto"
TABLEROS = {
    "FRM-Config-Plat": "configuracion",
    "FRM-Publicar-18": "publicacion",
    "WA-Chats-Adjuntos": "chat",
    "M-WA-Chats-Adjuntos": "chat_movil",
}
ICONO_ERROR = (
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
    f'stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{OCTOGONO}</svg>'
)
CSS_CHAT = ".ad-baja.ad-falla { color: var(--peligro-tx); }"
CSS_CHAT_MOVIL = """.ad-aud .pl { width: 44px; height: 44px; flex: none; }
.ad-vid { position: relative; display: flex; align-items: center; justify-content: center;
  width: 220px; max-width: 100%; min-height: 84px; padding: 12px; border: 0; border-radius: 8px;
  background: var(--t1); color: var(--superficie); }
.ad-vid small { position: absolute; right: 8px; bottom: 6px; font-size: 13px; }
"""


def opciones(t, cambiar):
    """Modifica solo el selector Estado y conserva su valor inicial y la vista previa."""
    m = re.search(r"data-props='(\{.*?\})'", t)
    props = json.loads(m.group(1))
    props["estado"]["options"] = cambiar(props["estado"]["options"])
    return t[:m.start(1)] + json.dumps(props, ensure_ascii=False, separators=(",", ":")) + t[m.end(1):]


def configuracion(t):
    """311. La E18 abre la pantalla únicamente a quien puede administrarla."""
    i, j = piezas.bloque(t, "e5", '<div class="w-app">')
    t = opciones(t[:i] + t[j:], lambda estados: [e for e in estados if e != "Sin permiso"])
    t = piezas.una(t, ', "Sin permiso", "E25: Documentos recibidos"', ', "E25: Documentos recibidos"')
    t = piezas.una(t, ' e5: k === 5,', "")
    return re.sub(r"(e(?:[6-9]|1[01]): k === )(\d+)", lambda m: m[1] + str(int(m[2]) - 1), t)


def publicacion(t):
    """El diálogo existente presenta FilesUnavailable como otro problema de publicación."""
    t = opciones(t, lambda estados: estados + [SIN_ALMACENAMIENTO])
    t = piezas.una(t, '"Un título sin preguntas"].indexOf(e);', f'"Un título sin preguntas", "{SIN_ALMACENAMIENTO}"].indexOf(e);')
    t = piezas.una(t, "      s7: k === 7,", "      s7: k === 7 || k === 13,")
    t = piezas.con_var(t, "demasiadosArchivos", "k === 7")
    t = piezas.con_var(t, "sinAlmacenamiento", "k === 13")
    t = piezas.con_var(t, "topeFotos", "k === 13 ? 4 : 8")
    t = piezas.con_var(t, "topeDocumentos", "k === 13 ? 1 : 4")
    t = piezas.una(t, "Foto, hasta 8", "Foto, hasta {{topeFotos}}")
    t = piezas.una(t, "Documento, hasta 4", "Documento, hasta {{topeDocumentos}}")
    problema = re.search(r'<div class="z-f">.*?<b>Archivos: hasta 12 de 10</b>.*?</div>', t).group()
    icono = re.search(r'<span class="ic">.*?</span>', problema).group()
    sin_almacenamiento = (
        f'<div class="z-f">{icono}<span class="tx"><b>{SIN_ALMACENAMIENTO}</b>'
        '<span>Falta configurar dónde se guardan los archivos.</span></span></div>'
    )
    return piezas.una(t, problema, piezas.sc("demasiadosArchivos", problema).replace('{{no}}', '{{si}}')
                      + piezas.sc("sinAlmacenamiento", sin_almacenamiento))


def archivos(t, clase):
    t = opciones(t, lambda estados: estados + [FALLO_FOTO])
    t = piezas.una(t, '"Fuera de las 24 horas"].indexOf(e);', f'"Fuera de las 24 horas", "{FALLO_FOTO}"].indexOf(e);')
    t = piezas.con_var(t, "falloFoto", f'e === "{FALLO_FOTO}"')
    t = piezas.una(t, "      s0: k === 0,", f'      s0: k === 0 || e === "{FALLO_FOTO}",')
    t = t.replace("<small>0:14</small>", "<small>Audio · 320 KB</small>")
    aviso = f'<span class="ad-baja ad-falla" role="status">{ICONO_ERROR} {FALLO_FOTO}</span>'
    i, j = piezas.bloque(t, "s0", f'<div class="{clase} ent">')
    msjs = piezas.adentro(t, i, j)
    if clase == "w-m":
        espera = re.search(r'<span class="ad-baja">.*?Bajando la foto…</span>', msjs).group()
        t = piezas.con_var(t, "bajandoFoto", 'e === "Lo que llega"')
        t = re.sub(r'<span class="ad-vid" role="img" aria-label="Ver el video">(.*?)<small>0:32</small></span>',
                   r'<button type="button" class="ad-vid" aria-label="Reproducir el video de 6,8 MB">\1<small>Video · 6,8 MB</small></button>', t)
        i, j = piezas.bloque(t, "s0", f'<div class="{clase} ent">')
        t = t[:i] + piezas.una(t[i:j], espera, piezas.sc("bajandoFoto", espera).replace('{{no}}', '{{si}}')
                              + piezas.sc("falloFoto", aviso)) + t[j:]
        t = t.replace("Vos: presupuesto-octubre.pdf", "Vos: Documento")
        t = piezas.sumar_a_dicc(t, "vistaPrevia", {FALLO_FOTO: "Mandó un documento"})
        t = piezas.sumar_a_dicc(t, "hora", {FALLO_FOTO: "13/10/2026, 10:54"})
        css = CSS_CHAT + "\n.ad-vid { border: 0; padding: 0; }"
    else:
        play = re.search(r'<button type="button" class="pl" aria-label="Escuchar el audio">(.*?)</button>', msjs)[1]
        audio = re.search(r'<div class="ap-m ent"><span class="gl"><span class="ad-aud">.*?</div>', msjs).group()
        video = (f'<div class="ap-m ent"><span class="gl"><button type="button" class="ad-vid" aria-label="Reproducir el video de 6,8 MB">'
                 f'{play}<small>Video · 6,8 MB</small></button></span><span class="pie">10:52</span></div>')
        pendiente = piezas.sc("falloFoto", f'<div class="ap-m ent"><span class="gl">{aviso}</span>'
                               '<span class="pie">10:53</span></div>')
        actual = piezas.una(msjs, audio, audio + video)
        posicion = actual.rindex('<div class="ap-m ent">')
        t = t[:i] + piezas.una(t[i:j], msjs, actual[:posicion] + pendiente + actual[posicion:]) + t[j:]
        css = CSS_CHAT + "\n" + CSS_CHAT_MOVIL
    return piezas.una(t, "</helmet>", f'<style data-kan468="chat">\n{css}\n</style>\n</helmet>')


def aplicar(nombre, t):
    if '<!-- KAN-468 -->' in t:
        return t
    cambio = TABLEROS[nombre]
    if cambio == "configuracion":
        nuevo = configuracion(t)
    elif cambio == "publicacion":
        nuevo = publicacion(t)
    else:
        nuevo = archivos(t, "w-m" if cambio == "chat" else "ap-m")
    return piezas.una(nuevo, "</helmet>", "<!-- KAN-468 -->\n</helmet>")


if __name__ == "__main__":
    for nombre in TABLEROS:
        texto, salto = piezas.leer(nombre)
        nuevo = aplicar(nombre, texto)
        if nuevo != texto:
            piezas.escribir(nombre, nuevo, salto)
