// MO · Marca de cada organización. Maqueta del Estudio: los datos son ficticios y nada se guarda.
// <regla> Regla de colores. Entra lo que la persona elige y sale lo que pinta la app, siempre legible. Es la referencia de
// docs/plans/marca/casos-de-color.json en el back: enteros de 0 a 255 y pasos de 1 %, para que C# y TypeScript den lo mismo.
const FABRICA={principal:"#00695E",menu:"#232A32",acento:"#A3C9C5",barra:"#FFFFFF",encabezados:"#EDF2F9",filas:"#F9FBFE"}
const BLANCO="#FFFFFF",NEGRO="#000000",T1="#17253A",T2="#46556C",T3="#606D81",S3="#E7EDF6",FONDO="#F6F8FC"
const ESTADOS={ok:"#006533",alerta:"#8E5400",peligro:"#D32E34"},TEXTO=4.5,LINEA=3,DISTINGUE=1.8
const canales=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))
const luz=c=>{const [r,g,b]=canales(c).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b}
const contraste=(a,b)=>{const x=luz(a),y=luz(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
const mezcla=(a,b,t)=>{const d=canales(b);return "#"+canales(a).map((v,i)=>Math.round(v+(d[i]-v)*t).toString(16).padStart(2,"0")).join("").toUpperCase()}
/// Avanza de a 1 % hacia el destino hasta que sirve.
const hacia=(color,destino,sirve,desde=0)=>{for(let p=desde;p<=100;p++){const c=mezcla(color,destino,p/100);if(sirve(c))return c}return destino}
const seLee=(min,...fondos)=>c=>fondos.every(f=>contraste(c,f)>=min)
/// El mismo tono, más oscuro o más claro, hasta que se lee sobre todos esos fondos.
const legible=(color,fondos,min=TEXTO)=>hacia(color,contraste(NEGRO,fondos[0])>=contraste(BLANCO,fondos[0])?NEGRO:BLANCO,seLee(min,...fondos))
const tinte=(color,minimo)=>hacia(color,BLANCO,c=>luz(c)>=minimo,luz(color)<minimo?80:0)
/// Al pasar el mouse: más oscuro, y si ya es casi negro, más claro.
const realce=c=>mezcla(c,contraste(BLANCO,c)>=12?BLANCO:NEGRO,.16)
/// Un corrimiento que no se nota no se avisa.
const seNota=(a,b)=>canales(a).some((v,i)=>Math.abs(v-canales(b)[i])>10)
const tinta=fondo=>contraste(BLANCO,fondo)>=contraste(T1,fondo)?BLANCO:T1
/// Una superficie de color (el menú o la barra de arriba) con sus textos, sus líneas y sus realces.
function superficie(elegido,A){
  const I=tinta(elegido),lejos=I===BLANCO?NEGRO:BLANCO
  // Sobre un gris medio no se lee ni el blanco ni el oscuro: se corre lo justo.
  const fondo=hacia(elegido,lejos,seLee(TEXTO,I)),holgado=contraste(I,fondo)>=9
  const hover=holgado?mezcla(fondo,I===BLANCO?I:A,.07):mezcla(fondo,lejos,.12)
  const activo=holgado?mezcla(fondo,A,I===BLANCO?.24:.13):mezcla(fondo,lejos,.24)
  const fondos=[fondo,hover,activo],tope=Math.min(...fondos.map(f=>contraste(I,f)))
  const suave=(t,min)=>hacia(mezcla(I,fondo,t),I,seLee(Math.min(min,tope),...fondos))
  const linea=min=>hacia(fondo,I,c=>contraste(c,fondo)>=min)
  return {fondo,tinta:I,hover,activo,texto:suave(.12,7),tenue:suave(.24,TEXTO),borde:linea(1.3),separador:linea(1.75),
    // Hacia la tinta de la superficie, que se lee sobre las tres: hacia el negro o el blanco a secas, en un tono medio no llega.
    acento:hacia(A,I,seLee(TEXTO,...fondos))}
}
/// `m`: principal, menu, acento, barra, encabezados y filas en #RRGGBB. Lo que falta queda en «Automático».
function derivar(m={}){
  const e=Object.fromEntries(Object.keys(FABRICA).map(k=>[k,m[k]?m[k].toUpperCase():null])),v={},avisos=[]
  const avisar=(pieza,motivo,elegido,usado)=>{if(motivo==="letraOscura"||seNota(elegido,usado))avisos.push({pieza,motivo,elegido,usado})}
  if(Object.values(e).every(x=>!x))return {v,avisos}
  const P=e.principal??FABRICA.principal
  // El encabezado y las filas llevan los textos de siempre, que no cambian: tienen que quedar claros.
  const cab=e.encabezados?hacia(e.encabezados,BLANCO,f=>[T1,T2].every(t=>contraste(t,f)>=TEXTO)):FABRICA.encabezados
  const filas=e.filas?hacia(e.filas,BLANCO,f=>[T1,T2,T3,...Object.values(ESTADOS)].every(t=>contraste(t,f)>=TEXTO)):FABRICA.filas
  let marca=FABRICA.principal
  if(e.principal){
    // De un color casi blanco no sale un tinte que se vea: sale de su tono oscuro.
    const base=luz(P)>=.8?legible(P,[BLANCO]):P,hover=tinte(base,.9),tenue=tinte(base,.85)
    marca=legible(P,[BLANCO,tenue,hover,filas,S3,FONDO])
    // El botón lleva el color elegido. Con letra blanca si se lee; si le falta poco, se oscurece apenas; si es claro, letra oscura.
    const oscura=contraste(BLANCO,P)<LINEA,boton=oscura?hacia(P,BLANCO,seLee(TEXTO,T1)):hacia(P,NEGRO,seLee(TEXTO,BLANCO))
    const blanquito=luz(boton)>.8,M=e.menu??FABRICA.menu
    // Con un principal claro la portada saldría parda: usa el menú, si es oscuro, y deja el color elegido para el dibujo.
    const delMenu=oscura&&contraste(BLANCO,M)>=9,portada=delMenu?mezcla(M,NEGRO,.35):mezcla(marca,NEGRO,.58)
    Object.assign(v,{"--marca":marca,"--marca-tx":marca,"--marca-h":realce(marca),"--marca-t":tenue,"--fila-hover":hover,"--lado-hover":tenue,
      "--marca-boton":boton,"--marca-boton-h":oscura?mezcla(boton,blanquito?T1:BLANCO,blanquito?.08:.18):realce(boton),"--marca-boton-tx":oscura?T1:BLANCO,
      // Un botón claro sobre blanco se pierde: lleva un borde de su tono, con 3:1.
      ...(oscura?{"--marca-boton-borde":legible(boton,[BLANCO],LINEA)}:{}),
      // Sobre la portada hay botones translúcidos: el final aguanta un 20 % de blanco encima.
      "--portada":portada,"--portada-fin":hacia(delMenu?mezcla(M,BLANCO,.12):marca,NEGRO,c=>contraste(BLANCO,mezcla(c,BLANCO,.2))>=TEXTO),"--detalle":legible(P,[portada],LINEA),
      "--sugerencia-tx":mezcla(marca,NEGRO,.3),"--casilla-incluida":mezcla(BLANCO,marca,.45),"--foco":marca,"--foco-halo":mezcla(BLANCO,marca,.28)})
    if(oscura)avisar("principal","letraOscura",P,boton);else if(boton!==P)avisar("principal","casiIgual",P,boton)
    if(marca!==P&&marca!==boton)avisar("principal","enlaces",P,marca)
    // Un color casi tan oscuro como los textos no deja ver qué es un enlace: van subrayados.
    if(contraste(marca,T1)<DISTINGUE)avisos.push({pieza:"principal",motivo:"subrayados",elegido:P,usado:marca})
  }
  if(e.menu||e.acento||e.principal){
    const M=e.menu??FABRICA.menu,auto=e.principal||e.menu?mezcla(P,tinta(M),.5):FABRICA.acento,s=superficie(M,e.acento??auto)
    Object.assign(v,{"--lateral":s.fondo,"--lateral-titulo":s.tinta,"--lateral-texto":s.texto,"--lateral-tenue":s.tenue,"--lateral-borde":s.borde,"--lateral-hover":s.hover,
      "--lateral-activo":s.activo,"--lateral-separador":s.separador,"--lateral-seleccion":s.tinta===BLANCO?BLANCO:hacia(marca,T1,seLee(TEXTO,s.activo)),"--lateral-acento":s.acento})
    if(e.menu)avisar("menu","apenas",e.menu,s.fondo)
    if(e.acento)avisar("acento",s.tinta===BLANCO?"aclarado":"oscurecido",e.acento,s.acento)
  }
  if(e.barra&&e.barra!==BLANCO){
    const s=superficie(e.barra,P)
    Object.assign(v,{"--cabecera-fondo":s.fondo,"--cabecera-titulo":s.tinta,"--cabecera-texto":s.texto,"--cabecera-tenue":s.tenue,"--cabecera-borde":s.borde,"--cabecera-hover":s.hover,"--cabecera-acento":s.acento})
    avisar("barra","apenas",e.barra,s.fondo)
  }
  if(e.encabezados){Object.assign(v,{"--cab":cab,"--borde-cab":mezcla(cab,T1,.08)});avisar("encabezados","claro",e.encabezados,cab)}
  if(e.filas){v["--fila-alterna"]=filas;avisar("filas","claro",e.filas,filas)}
  v["--cab-acento"]=legible(marca,[cab])
  return {v,avisos}
}
// </regla>
const ICONOS="<symbol id=\"iHome\" viewBox=\"0 0 24 24\"><path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\"/><path d=\"M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/></symbol><symbol id=\"iChat\" viewBox=\"0 0 24 24\"><path d=\"M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719\"/></symbol><symbol id=\"iFile\" viewBox=\"0 0 24 24\"><path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M10 9H8\"/><path d=\"M16 13H8\"/><path d=\"M16 17H8\"/></symbol><symbol id=\"iShield\" viewBox=\"0 0 24 24\"><path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/><path d=\"m9 12 2 2 4-4\"/></symbol><symbol id=\"iUsers\" viewBox=\"0 0 24 24\"><path d=\"M18 21a8 8 0 0 0-16 0\"/><circle cx=\"10\" cy=\"8\" r=\"5\"/><path d=\"M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3\"/></symbol><symbol id=\"iBuilding\" viewBox=\"0 0 24 24\"><path d=\"M10 12h4\"/><path d=\"M10 8h4\"/><path d=\"M14 21v-3a2 2 0 0 0-4 0v3\"/><path d=\"M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2\"/><path d=\"M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16\"/></symbol><symbol id=\"iSliders\" viewBox=\"0 0 24 24\"><path d=\"M10 5H3\"/><path d=\"M12 19H3\"/><path d=\"M14 3v4\"/><path d=\"M16 17v4\"/><path d=\"M21 12h-9\"/><path d=\"M21 19h-5\"/><path d=\"M21 5h-7\"/><path d=\"M8 10v4\"/><path d=\"M8 12H3\"/></symbol><symbol id=\"iPalette\" viewBox=\"0 0 24 24\"><path d=\"M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z\"/><circle cx=\"13.5\" cy=\"6.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"17.5\" cy=\"10.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"6.5\" cy=\"12.5\" r=\".5\" fill=\"currentColor\"/><circle cx=\"8.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"/></symbol><symbol id=\"iGlobe\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\"/><path d=\"M2 12h20\"/></symbol><symbol id=\"iPanel\" viewBox=\"0 0 24 24\"><rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M3 9h18\"/></symbol><symbol id=\"iClipboard\" viewBox=\"0 0 24 24\"><rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\"/><path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\"/><path d=\"M12 11h4\"/><path d=\"M12 16h4\"/><path d=\"M8 11h.01\"/><path d=\"M8 16h.01\"/></symbol><symbol id=\"iSparkles\" viewBox=\"0 0 24 24\"><path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"/><path d=\"M20 2v4\"/><path d=\"M22 4h-4\"/><circle cx=\"4\" cy=\"20\" r=\"2\"/></symbol><symbol id=\"iLeft\" viewBox=\"0 0 24 24\"><path d=\"m15 18-6-6 6-6\"/></symbol><symbol id=\"iRight\" viewBox=\"0 0 24 24\"><path d=\"m9 18 6-6-6-6\"/></symbol><symbol id=\"iDown\" viewBox=\"0 0 24 24\"><path d=\"m6 9 6 6 6-6\"/></symbol><symbol id=\"iBell\" viewBox=\"0 0 24 24\"><path d=\"M10.268 21a2 2 0 0 0 3.464 0\"/><path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"/></symbol><symbol id=\"iCheck\" viewBox=\"0 0 24 24\"><path d=\"M20 6 9 17l-5-5\"/></symbol><symbol id=\"iInfo\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 16v-4\"/><path d=\"M12 8h.01\"/></symbol><symbol id=\"iAlert\" viewBox=\"0 0 24 24\"><path d=\"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3\"/><path d=\"M12 9v4\"/><path d=\"M12 17h.01\"/></symbol><symbol id=\"iOctagon\" viewBox=\"0 0 24 24\"><path d=\"M12 16h.01\"/><path d=\"M12 8v4\"/><path d=\"M15.312 2a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586l-4.688-4.688A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2z\"/></symbol><symbol id=\"iUndo\" viewBox=\"0 0 24 24\"><path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/></symbol><symbol id=\"iUpload\" viewBox=\"0 0 24 24\"><path d=\"M12 3v12\"/><path d=\"m17 8-5-5-5 5\"/><path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/></symbol><symbol id=\"iImage\" viewBox=\"0 0 24 24\"><rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\"/><circle cx=\"9\" cy=\"9\" r=\"2\"/><path d=\"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21\"/></symbol><symbol id=\"iTrash\" viewBox=\"0 0 24 24\"><path d=\"M10 11v6\"/><path d=\"M14 11v6\"/><path d=\"M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6\"/><path d=\"M3 6h18\"/><path d=\"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2\"/></symbol><symbol id=\"iX\" viewBox=\"0 0 24 24\"><path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/></symbol><symbol id=\"iPlus\" viewBox=\"0 0 24 24\"><path d=\"M5 12h14\"/><path d=\"M12 5v14\"/></symbol><symbol id=\"iSearch\" viewBox=\"0 0 24 24\"><path d=\"m21 21-4.34-4.34\"/><circle cx=\"11\" cy=\"11\" r=\"8\"/></symbol><symbol id=\"iDots\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"12\" cy=\"5\" r=\"1\"/><circle cx=\"12\" cy=\"19\" r=\"1\"/></symbol><symbol id=\"iUp\" viewBox=\"0 0 24 24\"><path d=\"m5 12 7-7 7 7\"/><path d=\"M12 19V5\"/></symbol><symbol id=\"iArrow\" viewBox=\"0 0 24 24\"><path d=\"M5 12h14\"/><path d=\"m12 5 7 7-7 7\"/></symbol><symbol id=\"iClip\" viewBox=\"0 0 24 24\"><path d=\"m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551\"/></symbol><symbol id=\"iMail\" viewBox=\"0 0 24 24\"><path d=\"m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7\"/><rect x=\"2\" y=\"4\" width=\"20\" height=\"16\" rx=\"2\"/></symbol><symbol id=\"iPin\" viewBox=\"0 0 24 24\"><path d=\"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0\"/><circle cx=\"12\" cy=\"10\" r=\"3\"/></symbol><symbol id=\"iPhone\" viewBox=\"0 0 24 24\"><path d=\"M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384\"/></symbol><symbol id=\"iOut\" viewBox=\"0 0 24 24\"><path d=\"M7 7h10v10\"/><path d=\"M7 17 17 7\"/></symbol><symbol id=\"iType\" viewBox=\"0 0 24 24\"><path d=\"M12 4v16\"/><path d=\"M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2\"/><path d=\"M9 20h6\"/></symbol><symbol id=\"iHistory\" viewBox=\"0 0 24 24\"><path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/><path d=\"M12 7v5l4 2\"/></symbol><symbol id=\"iLock\" viewBox=\"0 0 24 24\"><rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\"/><path d=\"M7 11V7a5 5 0 0 1 10 0v4\"/></symbol><symbol id=\"iTerminal\" viewBox=\"0 0 24 24\"><path d=\"m7 11 2-2-2-2\"/><path d=\"M11 13h4\"/><rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\"/></symbol><symbol id=\"iContacts\" viewBox=\"0 0 24 24\"><path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><path d=\"M16 3.128a4 4 0 0 1 0 7.744\"/><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/></symbol>"
function marca(){
  const root=document.querySelector("#dc-root .sc-host #mo")
  if(!root||root.dataset.view.includes("{{"))return requestAnimationFrame(marca)
  const {page:P,view:V}=root.dataset,cel=innerWidth<768,at=(...x)=>x.includes(V)
  document.documentElement.lang="es-AR"
  root.className="mo"
  root.insertAdjacentHTML("beforebegin",'<svg style="display:none" aria-hidden="true">'+ICONOS+"</svg>")
  // Dos veces: la segunda corrige lo que se movió al cargar la letra.
  const luego=f=>{setTimeout(f,40);setTimeout(f,260)}
  const ic=n=>`<svg class="i" aria-hidden="true"><use href="#i${n}"/></svg>`
  const mu=c=>`<i class="mu" style="background:${c}"></i>`,cod=c=>`<span class="cod">${mu(c)}${c}</span>`
  const btn=(t,c="",i="",a="")=>`<button type="button" class="btn ${c}" data-act="${a||t}">${i?ic(i):""}${t}</button>`
  const lnk=(t,a="",i="")=>`<button type="button" class="lnk" data-act="${a||t}">${i?ic(i):""}${t}</button>`
  const ib=(i,t,a="")=>`<button type="button" class="ib" aria-label="${t}" title="${t}" data-act="${a}">${ic(i)}</button>`
  const caja=(t,i,cuerpo,h="",id="",c="")=>`<section class="caja ${c}"${id?` id="${id}"`:""}><header><h2>${ic(i)}${t}</h2>${h}</header>${cuerpo}</section>`

  // Marcas ficticias. Los logos son de muestra, dibujados para estos tableros.
  const LOGO={
    delta:`<svg viewBox="0 0 176 34" role="img" aria-label="Grupo Delta"><path d="M17 3 32 31H2Z" fill="#E8792B"/><path d="M17 13 25 28H9Z" fill="#fff"/><text x="40" y="24" font-family="Verdana,sans-serif" font-weight="700" font-size="18" fill="#12355B" letter-spacing="-.6">Grupo Delta</text></svg>`,
    deltaCuadrado:`<svg viewBox="0 0 34 34" role="img" aria-label="Grupo Delta"><rect width="34" height="34" rx="7" fill="#fff"/><path d="M17 5 30 29H4Z" fill="#E8792B"/><path d="M17 14 24 26H10Z" fill="#fff"/></svg>`,
    aurora:`<svg viewBox="0 0 150 34" role="img" aria-label="Aurora"><path d="M5 26a13 13 0 0 1 26 0Z" fill="#D9762B"/><path d="M18 3v6M4 9l4 4M32 9l-4 4M1 29.500h34" stroke="#8A3B1C" stroke-width="2.600" stroke-linecap="round" fill="none"/><text x="43" y="27" font-family="Georgia,serif" font-weight="700" font-size="25" fill="#6B2D16">Aurora</text></svg>`,
    andina:`<svg viewBox="0 0 150 34" role="img" aria-label="Andina"><path d="M2 30 15 8l8 13 5-7 10 16Z" fill="#FFC20E"/><path d="m15 8 4.500 7.500-4.500 3-4.500-3Z" fill="#fff"/><text x="47" y="27" font-family="Verdana,sans-serif" font-weight="700" font-size="21" fill="#fff" letter-spacing="-.5">andina</text></svg>`,
    iconoAndina:`<svg viewBox="0 0 34 34" aria-hidden="true"><rect width="34" height="34" rx="7" fill="#10243F"/><path d="M4 27 14 10l6 10 3-5 8 12Z" fill="#FFC20E"/></svg>`
  }
  const PORTAL=`<span class="portal"><svg aria-hidden="true" viewBox="0 0 32 32"><path d="M2 8 16 1l14 7-14 7Z"/><path d="M2 15l5-2.500 9 4.500 9-4.500 5 2.500-14 7Z" opacity=".72"/><path d="M2 22l5-2.500 9 4.500 9-4.500 5 2.500-14 7Z" opacity=".48"/></svg><span>Portal</span></span>`
  const logo=(k,placa=false,nombre="")=>`<span class="lg${placa?" placa":""}">${LOGO[k]}${nombre?`<b>${nombre}</b>`:""}</span>`
  const EJEMPLOS={Petróleo:{},Lima:{principal:"#A3CE31",menu:"#222E27"},Noche:{principal:"#1B3A7A",menu:"#122256",acento:"#FF9CC6"},Cielo:{principal:"#00529A",menu:"#FFFFFF",barra:"#00529A"},Terracota:{principal:"#A4452C",menu:"#3B2A25"}}
  const AZUL={principal:"#1D5FBF"}
  const AURORA={principal:"#B4532A",menu:"#FBF4EA",acento:"#8A3B1C",encabezados:"#F3E4CF",filas:"#FDF9F2",letra:"Public Sans"}
  const ANDINA={principal:"#FFC20E",menu:"#10243F",acento:"#FFC20E",barra:"#10243F"}
  const LETRAS=["Inter","Public Sans","IBM Plex Sans","Source Sans 3","Hanken Grotesk","Nunito Sans","Poppins"]

  // Los valores de fábrica de todo lo que la regla puede cambiar: una vista previa no hereda la marca de la página.
  const BASE={"--marca":"#00695e","--marca-h":"#00584f","--marca-t":"#e5f0ef","--marca-tx":"#00695e","--fila-hover":"#edf5f4","--portada":"#072e35","--portada-fin":"#00695e","--detalle":"#84e3ce","--marca-boton":"#00695e","--marca-boton-h":"#00584f","--marca-boton-tx":"#fff","--marca-boton-borde":"transparent","--foco":"#00695e",
    "--lateral":"#232a32","--lateral-titulo":"#fff","--lateral-texto":"#dee0e2","--lateral-tenue":"#c6c8ca","--lateral-borde":"#434b55","--lateral-hover":"#343b42","--lateral-activo":"#1c4948","--lateral-separador":"#55626c","--lateral-seleccion":"#e6fffa","--lateral-acento":"#a3c9c5","--cab":"#edf2f9","--borde-cab":"#dbe3ef","--cab-acento":"#00695e","--fila-alterna":"#f9fbfe"}
  const pinta=m=>{const {v,avisos}=derivar(m);return `style="${Object.entries({...BASE,...v,"--letra":`'${m.letra||"Inter"}',Inter,system-ui,sans-serif`}).map(p=>p.join(":")).join(";")}"${v["--cabecera-fondo"]?" data-cabecera":""}${avisos.some(a=>a.motivo==="subrayados")?" data-enlaces":""}`}
  const usado=(m,k)=>{const {v}=derivar(m);return ({principal:FABRICA.principal,menu:FABRICA.menu,acento:v["--lateral-acento"]||FABRICA.acento,barra:FABRICA.barra,encabezados:FABRICA.encabezados,filas:FABRICA.filas})[k]}

  // Marco de la app
  const men=(i,t,on=false,b="",f=false,c="")=>`<div class="men ${c}"><a class="fila${on?" on":""}">${ic(i)}<span>${t}</span>${b?`<b>${b}</b>`:""}${f?ic("Right"):""}</a></div>`
  const lateral=(on,marcaLogo,org)=>`<aside class="side"><div class="tope">${marcaLogo||PORTAL}</div><div class="org"><b>${org}</b><small>Organización</small></div>${men("Home","Inicio",on==="Inicio")}${men("Chat","WhatsApp",false,"2",true)}${men("File","Gestión de formularios",false,"",true,"ult")}<div class="abajo">${men("Shield","Administración",on==="Administración","",true)}</div><div class="quien"><span class="ava">L</span><span><b>Lucía Fernández</b>lucia.fernandez@delta<wbr>.ejemplo.com</span></div></aside>`
  const PANEL=[["Users","Gestión de usuarios",1],["Building","Empresas"],["Sliders","Configuración"],["Palette","Marca"],["Globe","Página pública"],["Chat","WhatsApp",1],["Sparkles","Asistente",1],["Clipboard","Auditoría"]]
  const panel=on=>`<nav class="panel" aria-label="Administración"><div class="tope">Administración</div><ul>${PANEL.map(([i,t,g])=>t==="Gestión de usuarios"&&on==="Usuarios"?`<li><a class="fila g">${ic(i)}<span>${t}</span>${ic("Down")}</a><ul class="hijos"><li><a class="fila on"><span>Usuarios</span></a></li><li><a class="fila"><span>Roles y permisos</span></a></li></ul></li>`:`<li><a class="fila${g?" g":""}${t===on?" on":""}">${ic(i)}<span>${t}</span>${g?ic("Right"):""}</a></li>`).join("")}</ul></nav>`
  const barra=(migas,org)=>`<header class="barra"><div class="migas">${migas}</div>${ic("Bell")}<div class="yo"><span class="ava">L</span><span>Lucía Fernández<small>${org}</small></span>${ic("Down")}</div></header>`
  const cover=(t,s,i,der="")=>`<div class="portada"><span class="ic">${ic(i)}</span><div><h1>${t}</h1><p>${s}</p></div>${der?`<div class="der">${der}</div>`:""}</div>`
  function app({m={},titulo,sub,icono,cuerpo,pie="",on="Administración",enPanel="",org="Grupo Delta",marcaLogo="",der="",nav="",libre=""}){
    if(cel)return `<div class="tel" ${pinta(m)}><header class="bar">${nav?"":`<button class="vu" aria-label="Volver a Más" data-act="volver">${ic("Left")}</button>`}<div><h1>${titulo}</h1><small>${org}</small></div></header>${libre||`<div class="cont">${sub?`<div class="portada"><p>${sub}</p>${der?`<div class="der">${der}</div>`:""}</div>`:""}${cuerpo}</div>`}${pie?`<footer class="pie">${pie}</footer>`:""}${nav}</div>`
    const migas=enPanel||on==="Usuarios"?`Inicio&nbsp; / &nbsp;<b>${titulo}</b>`:`<b>${titulo}</b>`
    return `<div class="app${enPanel?" conpanel":""}" ${pinta(m)}>${lateral(enPanel?"Administración":on,marcaLogo,org)}${enPanel?panel(enPanel):""}<div class="obra">${barra(migas,org)}${libre||`<main class="cont">${cover(titulo,sub,icono,der)}${cuerpo}</main>`}${pie?`<footer class="pie">${pie}</footer>`:""}</div></div>`
  }

  // Vista previa
  const mini=(m,marcaLogo="")=>`<div class="mini app" ${pinta(m)} role="img" aria-label="Cómo se ve la aplicación"><div class="side"><div class="tope">${marcaLogo||PORTAL}</div><div class="org"><b>Grupo Delta</b><small>Organización</small></div>${men("Home","Inicio")}${men("Users","Usuarios",true)}${men("Chat","WhatsApp",false,"2","","ult")}</div><div class="obra"><div class="barra"><div class="migas">Inicio / <b>Usuarios</b></div>${ic("Bell")}<span class="ava">L</span></div><div class="in"><div class="portada"><span class="ic">${ic("Users")}</span><div><h1>Usuarios</h1><p>Grupo Delta · 11 usuarios</p></div></div>
    <div class="tab"><div><span>Usuario ↑</span><span>Estado</span><span></span></div>${[["Tomás Acosta","Activo"],["Lucía Fernández","Activo",1],["Julieta Sosa","Activo"],["Martín Paz","Activo"],["Carolina Vega","Activo"]].map(([n,e,x])=>`<div class="${x?"eleg":""}"><a>${n}</a><span><i class="pt"></i>${e}</span>${ic("Dots")}</div>`).join("")}</div><div class="acc"><span class="lnk">Ver todos</span><span class="btn">Exportar</span><span class="btn p">Invitar usuario</span></div></div></div></div>`
  const movil=m=>`<div class="cel" ${pinta(m)} role="img" aria-label="Cómo se ve en el celular"><h3>Inicio</h3><div class="portada"><div><b>Buen día, Lucía</b>Grupo Delta</div></div><ul>${[["Users","Invitación vencida","Reenviar"],["Globe","Dominio","Verificar"],["Chat","Un número","Cargar"]].map(([i,t,a])=>`<li><span class="r">${ic(i)}</span>${t}<a>${a}</a></li>`).join("")}</ul><nav><span class="on">${ic("Home")}Inicio</span><span>${ic("Sparkles")}Asistente</span><span>${ic("Chat")}Chats</span><span>${ic("Dots")}Más</span></nav></div>`
  const piezas=m=>`<div class="piezas" ${pinta(m)}><div class="rg"><span class="btn p">Un botón</span><span class="btn">Otro botón</span><span class="lnk">Un enlace</span></div><input type="text" value="Un campo en uso" readonly aria-label="Un campo en uso"><div class="rg"><span class="tilde">${ic("Check")}</span>Marcado <span class="llave"></span>Prendido</div><div class="seg" style="width:fit-content"><button type="button" aria-pressed="true">Activos</button><button type="button" aria-pressed="false">Todos</button></div></div>`
  /// Solo para aprobar la regla: qué pasaría si el color elegido se usara tal cual.
  const sinAjuste=m=>`<div class="sinaj"><small>Sin el ajuste se vería así. Es para comparar: no va en la pantalla.</small><span class="bt" style="background:${m.principal};color:#fff">Un botón</span><b style="color:${m.principal}">Un enlace</b>${m.acento?`<span class="bt" style="background:${m.menu};color:${m.acento}">Usuarios 2</span>`:""}${m.encabezados?`<span class="bt" style="background:${m.encabezados};color:${T2}">Encabezado</span>`:""}</div>`
  const quien=()=>!cambio()?(E.lectura?"Así la ven todos.":"Así la ven todos ahora."):cel&&E.cargada?`Cargaste ${E.cargada}. Todavía la ves solo vos.${E.previo?" "+lnk("Volver a lo que tenías"):""}`:"Todavía la ves solo vos, hasta que guardes."
  const previa=()=>{const x=E.actual?E.guardada:E.m;return `<div class="pre" id="previa"><p class="quienve">${quien()}</p>${mini(x,E.marcaLogo)}<div class="par${E.compara?" comp2":""}"${E.compara&&!cel?' style="grid-template-columns:1fr 1.25fr"':""}>${E.compara?sinAjuste(E.m):movil(x)}${piezas(x)}</div></div>`}

  // Editor
  const CAMPOS={principal:["Color principal","Botones, enlaces, lo marcado y la franja de cada pantalla."],menu:["Menú","El fondo del menú de la izquierda."],acento:["Acento del menú","Marca dónde estás y el contador."],barra:["Barra de arriba","La franja de arriba, con la campana y tu cuenta. En el celular no se ve."],encabezados:["Encabezados","Los títulos de las tablas y las cajas."],filas:["Filas alternadas","Una fila sí y una no, en las tablas."]}
  const E={m:{},guardada:{},actual:false,mas:false,error:"",cargada:"",aviso:"",lectura:false}
  const campo=k=>{const x=E.m[k],auto=!x&&!["principal","menu"].includes(k),c=x||usado(E.m,k),malo=E.error===k
    return `<div><span class="et" id="et-${k}">${CAMPOS[k][0]}${ib("Info",CAMPOS[k][1])}</span><div class="color${malo?" mal":""}"><input type="color" value="${c.toLowerCase()}" aria-labelledby="et-${k}" data-color="${k}"${E.lectura?" disabled":""}><input type="text" class="${auto?"auto":""}" value="${malo?"#12G":auto?"Automático":c}" aria-label="Código de ${CAMPOS[k][0]}" data-codigo="${k}" spellcheck="false" maxlength="10"${E.lectura?" readonly":""}>${x&&!E.lectura?`<button type="button" class="vol" aria-label="Volver ${CAMPOS[k][0]} a ${["principal","menu"].includes(k)?"la de fábrica":"automático"}" title="${["principal","menu"].includes(k)?"Volver al de fábrica":"Volver a automático"}" data-act="auto" data-k="${k}">${ic("Undo")}</button>`:""}</div>${malo?'<p class="err">Tocá el cuadradito para elegirlo, o escribí su código, como #1D5FBF.</p>':""}${cel?`<div data-avisos="${k}">${avisos(E.m,k)}</div>`:""}</div>`}
  const DICE={menu:u=>`El menú va en ${cod(u)}, apenas distinto, para que se lean sus textos.`,barra:u=>`La barra de arriba va en ${cod(u)}, apenas distinta, para que se lean sus textos.`,encabezados:u=>`Los encabezados llevan letra oscura: van en ${cod(u)}, el mismo tono más claro.`,filas:u=>`Las filas llevan texto: van en ${cod(u)}, el mismo tono más claro.`}
  /// En la compu van debajo de su fila de colores; en el celular, cada uno debajo del suyo.
  function avisos(m,solo){
    const {avisos:a}=derivar(m),x=(p,q)=>a.find(z=>z.pieza===p&&(!q||z.motivo===q)),out=[]
    const oscura=x("principal","letraOscura"),casi=x("principal","casiIgual"),enl=x("principal","enlaces")
    const va=k=>!solo||[].concat(solo).includes(k)
    if(!va("principal"));else if(oscura)out.push(`Los botones quedan ${cod(oscura.usado)}, con letra oscura.${enl?` Los enlaces y lo marcado van en ${cod(enl.usado)}, el mismo tono más oscuro: el tuyo no se lee sobre blanco. ¿No te convence? Poné un principal oscuro y este color en el acento del menú.`:""}`)
    else if(casi)out.push(`Los botones van en ${cod(casi.usado)}, apenas más oscuro, para que se lea la letra blanca.`)
    else if(enl)out.push(`En los enlaces va ${cod(enl.usado)}, apenas más oscuro, para que se lean sobre blanco.`)
    if(va("principal")&&x("principal","subrayados"))out.push("Tu color se parece al de los textos: los enlaces van subrayados, para que se noten.")
    const ac=x("acento");if(ac&&va("acento"))out.push(`El acento va en ${cod(ac.usado)}, el mismo tono más ${ac.motivo==="aclarado"?"claro":"oscuro"}, para que se vea sobre el menú.`)
    for(const k of ["menu","barra","encabezados","filas"])if(x(k)&&va(k))out.push(DICE[k](x(k).usado))
    return out.map(t=>`<div class="aj" role="status">${ic("Info")}<div>${t}</div></div>`).join("")
  }
  const cambio=()=>!igual(E.m,E.guardada)
  const igual=(a,b)=>[...Object.keys(FABRICA),"letra"].every(k=>(a[k]||"")===(b[k]||"")||(k==="letra"&&(a[k]||"Inter")===(b[k]||"Inter")))
  const FILA1=["principal","menu","acento"],FILA2=["barra","encabezados","filas"]
  const colores=()=>{const propios=FILA2.filter(k=>E.m[k]).length
    return caja("Colores","Palette",`<div class="pad">${E.lectura?"":`<span class="et">Empezar de un ejemplo</span><div class="ejs">${Object.entries(EJEMPLOS).map(([n,e])=>`<button type="button" class="ej" data-act="ejemplo" data-k="${n}" aria-pressed="${igual({...e,letra:E.m.letra},E.m)}"><i style="background:linear-gradient(110deg,${e.barra||e.menu||FABRICA.menu} 50%,${e.principal||"#24AD98"} 50%)"></i>${n}</button>`).join("")}</div>`}<div class="cols">${FILA1.map(campo).join("")}</div>${cel?"":`<div data-avisos="${FILA1}">${avisos(E.m,FILA1)}</div>`}<button type="button" class="mas" data-act="mas" aria-expanded="${E.mas}">${ic(E.mas?"Down":"Right")}Más colores <small>· ${propios?propios+(propios===1?" propio":" propios"):"3 en automático"}</small></button>${E.mas?`<div class="cols">${FILA2.map(campo).join("")}</div>`:""}${cel&&E.mas?"":`<div data-avisos="${FILA2}">${avisos(E.m,FILA2)}</div>`}</div>`)}
  const letra=()=>caja("Letra","Type",`<div class="pad" style="position:relative"><button type="button" class="sel" data-act="letra" aria-haspopup="listbox" aria-expanded="${at("Letra abierta")}" aria-label="Letra: ${E.m.letra||"Inter"}"${E.lectura?" disabled":""}><span>${E.m.letra||"Inter"}</span>${ic("Down")}</button><p class="muestra" id="muestra" style="font-family:'${E.m.letra||"Inter"}',Inter,sans-serif"><b>Presupuesto de noviembre</b><br>Ñandú, pingüino y camión · $ 1.250.300,50 · 26/12/2026</p></div>`)
  const VERS=[{n:7,f:"14/12/2026, 10:42",q:"Lucía Fernández",m:EJEMPLOS.Cielo},{n:6,f:"02/12/2026, 09:15",q:"Tomás Acosta",m:{principal:"#A4452C",menu:"#3B2A25",letra:"Public Sans"}}]
  const pal=m=>`<span class="pal" aria-hidden="true">${["menu","principal","acento"].map(k=>`<i style="background:${m[k]||usado(m,k)}"></i>`).join("")}</span>`
  /// La primera es la que está en uso; las demás se pueden volver a usar.
  const volver=(vers=VERS)=>caja("Volver atrás","History",`<div>${vers.map((x,i)=>`<div class="ver">${pal(x.m)}<div class="d">${x.f}<small>${x.q} · ${x.m.letra||"Inter"}</small></div>${i===0?"<em>En uso</em>":E.lectura?"":lnk("Usar","usar"+x.n)}</div>`).join("")}<div class="ver">${pal({})}<div class="d">La de fábrica<small>La que viene con la aplicación · Inter</small></div>${!vers.length?"<em>En uso</em>":E.lectura?"":lnk("Usar","usar0")}</div></div>`,`<small class="de">Colores y letra</small>`,"volver")
  const previaCaja=()=>caja("Vista previa","Panel",previa(),!cambio()?"":`<div class="seg" role="group" aria-label="Qué marca mostrar"><button type="button" data-act="nueva" aria-pressed="${!E.actual}">Nueva</button><button type="button" data-act="ahora" aria-pressed="${E.actual}">La de ahora</button></div>`,"","previa")
  const pieEditor=()=>E.lectura?"":btn("Descartar cambios","")+(cambio()?btn("Guardar cambios","p"):btn("Guardar cambios","p","","nada").replace("<button","<button aria-disabled=\"true\""))
  const banda=(t,acc="",inf=false)=>`<div class="banda${inf?" inf":""}" role="status">${ic(inf?"Info":"Alert")}<span>${t}</span>${acc}</div>`
  const cuadro=(t,d,no,si,mal=false)=>`<div class="velo"><div class="dlg" role="dialog" aria-modal="true" aria-label="${t}"><h2>${t}</h2><p>${d}</p><div>${btn(no,"")}${btn(si,mal?"mal":"p")}</div></div></div>`
  function editor(){
    const sub=`Grupo Delta · ${E.cambiada||"De fábrica"}`
    const arriba=(E.conflicto?banda("Otra persona cambió esto mientras lo editabas.",lnk("Ver lo nuevo")+"&nbsp;&nbsp;"+lnk("Seguir editando")):"")+(E.lectura?banda("La cambia quien tiene el permiso «Cambiar la configuración».","",true):"")+(E.cargada&&!(cel&&!E.previo)?banda(`Cargaste ${E.cargada}. Todavía no la ve nadie: guardá para aplicarla.`,E.previo?lnk("Volver a lo que tenías"):"",true):"")
    const izq=(E.imagenes?imagenes():"")+colores()+letra()+volver(E.vers??VERS)
    root.innerHTML=app({m:E.guardada,marcaLogo:E.marcaLogo,titulo:"Marca",sub:cel?sub.replace("Grupo Delta · ",""):sub,icono:"Palette",enPanel:"Marca",cuerpo:arriba+(cel?previaCaja()+izq:`<div class="dos"><div>${izq}</div><div>${previaCaja()}</div></div>`),pie:pieEditor()})+(E.aviso?`<div class="aviso" role="status">${ic("Check")}<span>${E.aviso}</span>${lnk("Deshacer")}</div>`:"")+(E.cuadro||"")
    if(at("Letra abierta"))luego(abrirLetras)
    luego(()=>{if(E.bajar)root.querySelector("#volver")?.scrollIntoView({block:"end"})
    // En el celular se ve lo que cada situación quiere mostrar, debajo de la vista previa fija.
    const z=root.querySelector(".tel .cont"),q=E.ver&&root.querySelector(E.ver);if(z&&q&&!E.visto)z.scrollTop+=q.getBoundingClientRect().top-(z.getBoundingClientRect().top+root.querySelector(".previa").offsetHeight+20)
    setTimeout(()=>E.visto=true,300)})
  }
  function abrirLetras(){
    root.querySelector(".hojal")?.remove()
    const b=root.querySelector(".sel"),p=b.parentElement;p.querySelector(".lista")?.remove()
    const x=document.createElement("div");x.className="lista";x.setAttribute("role","listbox");x.setAttribute("aria-label","Letra")
    const filas=LETRAS.map(l=>`<button type="button" role="option" aria-selected="${l===(E.m.letra||"Inter")}" data-act="poner-letra" data-k="${l}" style="font-family:'${l}',Inter,sans-serif">${l===(E.m.letra||"Inter")?ic("Check"):""}${l}${l==="Inter"?"<small>De fábrica</small>":""}</button>`).join("")
    // En el celular la lista ocupa la pantalla (262).
    if(cel){x.className="hojal lista-c";x.innerHTML=`<header>Letra${ib("X","Cerrar","cerrar-letras")}</header>${filas}`;return root.append(x)}
    x.style.cssText=`left:${b.offsetLeft}px;width:${b.offsetWidth}px;top:${b.offsetTop+b.offsetHeight+4}px`;x.innerHTML=filas;p.append(x);p.parentElement.style.overflow="visible"
  }
  /// Al mover un color cambian la vista previa y los avisos; el selector del sistema queda abierto.
  const refrescar=()=>{const p=root.querySelector("#previa");if(p)p.outerHTML=previa();const pie=root.querySelector(".pie");if(pie)pie.innerHTML=pieEditor();for(const x of root.querySelectorAll("[data-avisos]"))x.innerHTML=avisos(E.m,x.dataset.avisos.split(","))}
  // Logo e ícono (segunda entrega)
  function imagenes(){
    const I=E.imagenes,muestra=(k,placa,nombre)=>`<div class="lienzo" ${pinta(E.guardada)}>${k?logo(k,placa,nombre):PORTAL}</div>`
    const lg=I.logo,conLogo=!!lg
    const pestana=`<div class="pest" aria-hidden="true"><span>${I.icono?LOGO.deltaCuadrado:'<svg viewBox="0 0 32 32" fill="#00695e"><path d="M2 8 16 1l14 7-14 7Z"/><path d="M2 15l5-2.500 9 4.500 9-4.500 5 2.500-14 7Z" opacity=".72"/></svg>'}Usuarios · Grupo Delta</span><span class="o">Otra pestaña</span></div>`
    return caja("Logo e ícono","Image",`<div class="pad"><p class="quienve">Se guardan apenas los subís y los ven todos.</p><div class="img"><div><span class="et">Logo${ib("Info","Se ve arriba del menú, en la página pública y en lo que manda la organización.")}</span><div class="m">${I.subiendo?`<div class="lienzo" ${pinta(E.guardada)}><span class="gira"></span></div>${btn("Subiendo…","ch","","nada").replace("<button","<button aria-disabled=\"true\"")}`:`${muestra(lg,I.placa,I.nombre)}${btn(conLogo?"Subir otro":"Subir logo","ch","Upload","subir")}${conLogo?ib("Trash","Quitar el logo","quitar"):""}`}</div>${I.error?`<p class="err">${I.error}</p>`:`<p class="ayu">PNG, JPEG o WebP · Hasta 1 MB${I.anterior?` · ${lnk("Volver al anterior","anterior")} · ${lnk("Borrar el anterior","borrar-anterior")}`:""}</p>`}</div>
      <div><span class="et">Ícono${ib("Info","Se ve en la pestaña del navegador y en el menú contraído.")}</span><div class="m"><div class="lienzo c" ${pinta(E.guardada)}>${I.icono?`<span class="lg">${LOGO.deltaCuadrado}</span>`:PORTAL.replace("<span>Portal</span>","")}</div>${btn(I.icono?"Subir otro":"Subir ícono","ch","Upload","icono")}${I.icono?ib("Trash","Quitar el ícono","nada"):""}</div><p class="ayu">PNG cuadrado · Desde 64 píxeles, hasta 1 MB</p></div></div>
      ${I.placa?`<div class="aj" role="status">${ic("Info")}<div>Tu logo es oscuro y en el menú se perdía: va sobre un fondo blanco. Con un menú claro se ve sin fondo.</div></div>`:""}${I.nombre?`<div class="aj" role="status">${ic("Info")}<div>Es casi cuadrado: en el menú va con el nombre al lado.</div></div>`:""}${I.pestana?`<div style="margin-top:15px">${pestana}</div>`:""}</div>`)
  }

  // La misma aplicación con otra marca
  const GENTE=[["Tomás Acosta","TA","Activo","ok","Dueño"],["Lucía Fernández","LF","Activo","ok","Administradora"],["Julieta Sosa","JS","Activo","ok","Ventas"],["Diego Ríos","DR","Por borrar","alerta","Ventas"],["Paula Méndez","PM","Activo","ok","Depósito"],["Martín Paz","MP","Activo","ok","Ventas"],["Sofía Rojas","SR","Invitación","pendiente","Depósito"],["Carolina Vega","CV","Activo","ok","Compras"]]
  const usuarios=(m,org,k)=>{
    const lista=`<div class="lst"><div class="filtros"><span>${ic("Search")}${cel?"Buscar":"Buscar por nombre o correo"}</span><span>${cel?"Estado":"Todos los estados"} ${ic("Down")}</span><span>Todas las empresas ${ic("Down")}</span></div><div class="ren th"><span>Usuario ↑</span><span>Rol</span><span>Estado</span><span></span></div>${GENTE.map(([n,i,e,c,r],x)=>`<div class="ren${x===1?" eleg":""}"><span class="per"><span class="ava">${i}</span>${n}</span><span class="oc">${r}</span><span class="${cel?"":""}"><i class="pt" style="background:var(--punto-${c})"></i>${e}</span><span class="oc">${ic("Dots")}</span></div>`).join("")}<div class="pag"><span>1 a 8 de 11</span><div class="seg"><button type="button" aria-pressed="true">1</button><button type="button" aria-pressed="false">2</button></div></div></div>`
    const nav5=`<nav class="nav5">${[["Home","Inicio"],["Sparkles","Asistente"],["Chat","Chats"],["Contacts","Contactos"],["Dots","Más",1]].map(([i,t,o])=>`<span class="${o?"on":""}">${ic(i)}${t}</span>`).join("")}</nav>`
    return app({m,org,titulo:"Usuarios",sub:cel?"11 usuarios":`${org} · 11 usuarios`,icono:"Users",enPanel:"Usuarios",marcaLogo:k?logo(k):"",cuerpo:lista+`<div class="nota"><small>Muestra para comparar: los botones y un enlace de cualquier pantalla.</small>${btn("Un botón","p")}${btn("Otro botón")}${lnk("Un enlace")}</div>`,der:btn("Invitar usuario","","Plus"),nav:nav5})
  }

  // Página pública, correo y PDF (tercera entrega)
  const sitio=(m,k)=>`<div class="sitio" ${pinta(m).replace('style="',`style="--brillo:${mezcla(m.principal,BLANCO,.86)};`)}><header>${logo(k)}</header><div class="tarj"><div class="iz">${logo(k)}<h1>Panadería Aurora</h1><p>Pan de masa madre, todos los días desde las siete.</p></div><div class="de"><h2>Contacto</h2>${[["Pin","Dirección","San Martín 450, Rosario"],["Phone","Teléfono","0341 15-234-5678"],["Mail","Correo","hola@aurora.ejemplo.com"],["Globe","Sitio web","aurora.ejemplo.com"]].map(([i,a,b],x)=>`<div>${ic(i)}<span><small>${a}</small>${b}</span>${x?ic("Out"):""}</div>`).join("")}</div><div class="ab"><span class="btn p">Ingresá para continuar ${ic("Arrow")}</span></div></div><footer><span>© 2026 Panadería Aurora · en ArquitecturaBase</span><span>Términos&nbsp;&nbsp;&nbsp;&nbsp;Privacidad</span></footer></div>`
  const correo=(m,k,org,placa=false)=>`<div class="papel"><article class="mail" ${pinta(m)}><div class="cabz"><span>De</span><b>ArquitecturaBase</b><span>Asunto</span><b>Pedido de materiales · PED-000128</b></div><div class="enc">${logo(k,placa).replace('class="lg placa"',`class="lg placa" style="background:${m.menu}"`)}</div><div class="cu"><h1>Pedido de materiales · PED-000128</h1><p>Hola, Carla. Tu pedido quedó cargado el 26/12/2026, 10:42. Te avisamos cuando esté listo.</p><p>Va el comprobante en PDF.</p></div><div class="pi">Este correo lo envió ArquitecturaBase automáticamente. No lo respondas.</div><div class="adj">${ic("Clip")}PED-000128.pdf</div></article></div>`
  const pdf=(m,k)=>`<div class="papel"><article class="hoja" ${pinta(m)}><div class="arr">${logo(k)}<div>San Martín 450, Rosario<br>hola@aurora.ejemplo.com<br>0341 15-234-5678</div></div><h1>Pedido de materiales</h1>PED-000128 · 26/12/2026, 10:42<table>${[["Quién pide","Carla Bianchi"],["Local","Centro"],["Harina 000","25 kg"],["Levadura","2 kg"],["Entrega","28/12/2026"],["Observaciones","Dejar en el depósito de atrás."]].map(([a,b])=>`<tr><th>${a}</th><td>${b}</td></tr>`).join("")}</table></article></div>`
  const paginaOrg=sin=>app({m:AZUL,marcaLogo:logo("delta",true),titulo:"Página pública",sub:cel?"Publicada":"Grupo Delta · Publicada",icono:"Panel",enPanel:"Página pública",der:btn("Ver página"),cuerpo:caja("Página","Panel",`<div class="logofijo">${logo("delta")}<div class="d">Logo<small>${sin?"Es el de toda la aplicación: sale también en el menú y en lo que manda la organización. Lo cambia quien tiene el permiso «Cambiar la configuración».":"Es el de la marca de la organización."}</small></div>${sin?"":lnk("Cambiar en Marca","ir-marca","Arrow")}</div><div class="pad" style="display:grid;gap:13px">${[["Dirección de la página","grupo-delta"],["Nombre de la página","Grupo Delta"],["Descripción","Grupo Delta y sus empresas, en un solo lugar."]].map(([a,b])=>`<div><span class="et">${a}</span><span class="sel">${b}</span></div>`).join("")}</div>`),pie:btn("Descartar cambios")+btn("Guardar cambios","p","","nada").replace("<button","<button aria-disabled=\"true\"")})

  // Canales
  const TIENE=[["Color principal",cod("#00695E")+" De fábrica"],["Menú",cod("#232A32")+" De fábrica"],["Acento del menú",cod("#A3C9C5")+" Automático"],["Letra","Inter"]]
  const dat=f=>`<div class="dat">${f.map(([a,b])=>`<div><span>${a}</span><span>${b}</span></div>`).join("")}</div>`
  const CAMBIO=[["Color principal",`${cod("#00695E")} → ${cod("#1D5FBF")}`]]
  const el=(...x)=>`<div class="el"><span class="n">${ic("Sparkles")}Asistente</span>${x.join("")}</div>`,vos=t=>`<div class="vos">${t}</div>`
  function asistente(){
    const hecho=at("Asistente, ya aplicado"),sin=at("Sin permiso")
    const hilo=sin?[vos("Cambiá el color principal a azul"),el("<div>No podés cambiar la marca: te falta el permiso «Cambiar la configuración». Pedíselo a quien administra la organización.</div>"),vos("¿Y qué colores tenemos?"),el("<div>Grupo Delta usa la marca de fábrica: petróleo en los botones y grafito en el menú, con la letra Inter.</div>")]
      :[vos("¿Qué colores tenemos?"),el("<div>Grupo Delta usa la marca de fábrica:</div>",dat(TIENE)),vos("Cambiá el color principal a azul y mostrame cómo queda"),el("<div>Así quedaría. La van a ver todos los que entran a Grupo Delta.</div>",`<div class="prop"><h3>${ic("Palette")}Cambiar la marca · Grupo Delta</h3>${dat(CAMBIO)}${mini(AZUL)}<div class="ac">${hecho?`<div class="aj bien" style="margin:0;flex:1">${ic("Check")}<div>Cambié la marca de Grupo Delta. Los demás la ven en unos minutos.</div>${lnk("Ver","ir-marca")}</div>`:btn("Guardar para todos","p","","aplicar")+btn("Cambiar algo","","","algo")+btn("Abrir en la pantalla","","","ir-marca")}</div></div>`),vos("¿Cómo cambio el logo?"),el("<div>Entrá a <b>Administración › Página pública</b>, tocá «Subir imagen» y después «Guardar cambios». Tiene que ser PNG, JPEG o WebP de hasta 512 KiB.</div>",lnk("Abrir Página pública","ir-pagina","Arrow"))]
    const chat=`<section class="caja hilo"><header><h2>Asistente</h2>${ic("Dots")}</header><div class="msj">${hilo.join("")}</div><div class="comp">${ic("Clip")}Pedí un cambio o hacé otra consulta…${`<span class="btn p">${ic("Up")}</span>`}</div></section>`
    const m=hecho?AZUL:{}
    root.innerHTML=app({m,on:"Inicio",titulo:cel?"Asistente":"Inicio",sub:"",icono:"Home",libre:cel?`<div class="hilo"><div class="msj">${hilo.join("")}</div><div class="comp">${ic("Clip")}Pedí un cambio…<span class="btn p">${ic("Up")}</span></div></div>`:`<div class="chatw"><div class="conv"><div class="portada">Conversaciones<div class="der">${btn("Nueva conversación","ch","Plus")}</div></div><section class="caja"><ul>${[["La marca de Delta","10:41",1],["Usuarios sin actividad","24/12/2026"],["Pedido de materiales","22/12/2026"]].map(([a,b,c])=>`<li class="${c?"on":""}">${ic("Sparkles")}${a}<small>${b}</small></li>`).join("")}</ul></section></div>${chat}</div>`})
    // La conversación se lee desde la propuesta, que es lo que hay que aprobar.
    luego(()=>{const z=root.querySelector(".msj"),p=z.querySelector(".prop");z.scrollTop=!p||hecho?z.scrollHeight:p.getBoundingClientRect().bottom-z.getBoundingClientRect().bottom+z.scrollTop+16})
  }
  const gl=(t,h,y=false,foto="")=>`<div class="gl${y?" y":""}">${foto?`<div class="fo">${foto}</div>`:""}${t}<time>${h}</time></div>`
  function whatsapp(){
    root.innerHTML=`<div class="fondo"><div class="wa"><header><span class="av">GD</span><div>Grupo Delta<small>Cuenta de empresa</small></div></header><div class="z">${gl("¿Qué colores tenemos?","10:40",true)}${gl("Grupo Delta usa la marca de fábrica: principal #00695E (petróleo), menú #232A32 (grafito) y letra Inter.","10:40")}${gl("Cambiá el color principal a azul y mostrame cómo queda","10:41",true)}${gl("<b>Color principal:</b> de petróleo (#00695E) a azul (#1D5FBF).\nLa van a ver todos los que entran a Grupo Delta.","10:41",false,mini(AZUL))}<div class="wb"><button type="button">Guardar para todos</button><button type="button">Cambiar algo</button></div>${gl("Guardar para todos","10:42",true)}${gl("Cambié la marca de Grupo Delta. Los demás la ven en unos minutos. Si querés volver a la de antes, pedímelo.","10:42")}${gl("¿Cómo cambio el logo?","10:43",true)}${gl("Eso se hace en la app: Administración › Página pública, «Subir imagen». Acá la foto pierde calidad y el fondo transparente.\napp.ejemplo.com/org/pagina","10:43")}</div><footer><span>Mensaje</span></footer></div></div>`
    luego(()=>{const z=root.querySelector(".z");z.scrollTop=z.scrollHeight})
  }
  function externo(){
    root.innerHTML=`<div class="fondo"><div class="ext"><header>${ic("Terminal")}<b>Tu propio programa de IA</b> · conectado a Grupo Delta con la credencial «Diseño»</header><div class="z"><div class="p">¿Qué colores tenemos en Grupo Delta?</div><div class="h">${ic("Check")}Consultó la marca</div><div>Usa la de fábrica: principal ${cod("#00695E")}, menú ${cod("#232A32")} y letra Inter.</div><div class="p">Poné el principal en azul y mostrame cómo queda</div><div class="h">${ic("Check")}Pidió la vista previa · todavía no guardó nada</div>${mini(AZUL)}<div class="p">Dale, guardalo</div><div class="h">${ic("Check")}Cambió la marca · versión 8</div><div>Listo: el principal quedó en ${cod("#1D5FBF")}. En la auditoría de Grupo Delta figura como «Integración · Diseño».</div></div></div></div>`
    luego(()=>{const z=root.querySelector(".z");z.scrollTop=z.scrollHeight})
  }

  function dibujar(){
    if(P==="Editor"||P==="Contraste"||P==="Volver"||P==="Imagenes"){
      if(at("Sin permiso"))return root.innerHTML=app({titulo:"Marca",sub:"",icono:"Palette",enPanel:"",on:"Administración",libre:`<main class="cont"><div class="vacio">${ic("Lock")}<h2>No tenés permiso</h2><p>No tenés el permiso necesario para ver esta pantalla.</p>${btn("Volver al inicio")}</div></main>`})
      if(at("No se pudo leer"))return root.innerHTML=app({titulo:"Marca",sub:"",icono:"Palette",enPanel:"Marca",libre:`<main class="cont"><div class="vacio">${ic("Alert")}<h2>No pudimos cargar la marca</h2><p>La aplicación sigue con los colores de siempre.</p>${btn("Reintentar","p")}</div></main>`})
      if(at("Cargando")){const h=(...w)=>w.map(x=>`<div class="hueso" style="width:${x}%"></div>`).join(""),c=(t,i,...w)=>caja(t,i,`<div class="pad" style="display:grid;gap:13px">${h(...w)}</div>`)
        return root.innerHTML=app({titulo:"Marca",sub:cel?"":"Grupo Delta",icono:"Palette",enPanel:"Marca",cuerpo:cel?c("Vista previa","Panel",100,90,95,60)+c("Colores","Palette",40,100,100,100):`<div class="dos"><div>${c("Colores","Palette",30,100,100,45)}${c("Letra","Type",100,60)}</div><div>${c("Vista previa","Panel",100,90,100,80,100,70,95)}</div></div>`})}
      return editor()
    }
    if(P==="DosMarcas"){
      const cu={Aurora:[AURORA,"Panadería Aurora","aurora"],Andina:[ANDINA,"Logística Andina","andina"],"De fábrica":[{},"Grupo Delta",""],Cielo:[EJEMPLOS.Cielo,"Estudio Sur",""]}
      if(at("Cuatro a la vez"))return root.innerHTML=`<div class="cuatro">${["De fábrica","Aurora","Andina","Cielo"].map(k=>`<div><div class="esc">${usuarios(...cu[k])}</div></div>`).join("")}</div>`
      return root.innerHTML=usuarios(...cu[V])
    }
    if(P==="Publico")return root.innerHTML=at("El logo en la app","El logo en la app, sin permiso")?paginaOrg(at("El logo en la app, sin permiso")):at("Correo con logo claro")?correo(ANDINA,"andina","Logística Andina",true):(at("Correo")?correo:at("PDF")?pdf:sitio)(AURORA,"aurora","Panadería Aurora")
    if(at("WhatsApp"))return whatsapp()
    if(at("Programa conectado"))return externo()
    asistente()
  }

  // Punto de partida de cada situación
  const LISTO="Guardamos la marca. Los demás la ven al recargar o en unos minutos."
  const POR={"Eligiendo":{m:EJEMPLOS.Terracota},"Más colores":{m:{...EJEMPLOS.Cielo},mas:true},"Letra abierta":{m:{letra:"Public Sans"}},"Guardada":{m:EJEMPLOS.Terracota,guardada:EJEMPLOS.Terracota,cambiada:"Cambiada el 26/12/2026 por Lucía Fernández",aviso:LISTO},
    "Solo lectura":{lectura:true,m:EJEMPLOS.Cielo,guardada:EJEMPLOS.Cielo,cambiada:"Cambiada el 14/12/2026 por Lucía Fernández"},"Otra persona la cambió":{conflicto:true,m:EJEMPLOS.Terracota},"Código que no es un color":{m:EJEMPLOS.Terracota,error:"acento"},
    "Amarillo en los botones":{m:{principal:"#FFD400"}},"Azul con letra blanca":{m:{principal:"#2F80ED"}},"Acento que no se ve":{m:{principal:"#1B3A7A",menu:"#122256",acento:"#2A3F8F"}},"Menú claro":{m:{principal:"#A3CE31",menu:"#F3F5EF",acento:"#A3CE31"}},"Encabezados oscuros":{m:{principal:"#7A1F2B",menu:"#3A1016",encabezados:"#7A1F2B",filas:"#F2C9CF"},mas:true},
    "Versiones":{bajar:true},"De fábrica, sin guardar":{m:{},cargada:"la de fábrica"},"Una anterior, sin guardar":{m:VERS[1].m,cargada:"la del 02/12/2026"},"Deshacer al guardar":{vers:[{n:8,f:"26/12/2026, 10:42",q:"Lucía Fernández",m:VERS[1].m},...VERS],m:VERS[1].m,guardada:VERS[1].m,aviso:LISTO,cambiada:"Cambiada el 26/12/2026 por Lucía Fernández"},"Un ejemplo sobre lo mío":{m:EJEMPLOS.Terracota,cargada:"Terracota",previo:{principal:"#FFD400"}},"Salir sin guardar":{m:EJEMPLOS.Terracota,cuadro:cuadro("¿Salir sin guardar?","Se pierde lo que cambiaste acá.","Seguir editando","Salir sin guardar",true)},
    "Sin logo":{imagenes:{}},"Subiendo":{imagenes:{subiendo:true}},"Con logo":{m:{principal:"#12355B",menu:"#FFFFFF",acento:"#C2571A"},guardada:{principal:"#12355B",menu:"#FFFFFF",acento:"#C2571A"},marcaLogo:logo("delta"),imagenes:{logo:"delta",icono:true,pestana:true},aviso:"Guardamos el logo. Los demás lo ven al recargar o en unos minutos."},
    "Logo oscuro en menú oscuro":{m:AZUL,guardada:AZUL,marcaLogo:logo("delta",true),imagenes:{logo:"delta",placa:true,icono:true}},"Logo cuadrado":{m:AZUL,guardada:AZUL,marcaLogo:logo("deltaCuadrado",false,"Grupo Delta"),imagenes:{logo:"deltaCuadrado",nombre:"Grupo Delta",icono:true}},"Archivo que no sirve":{imagenes:{error:"«logo.svg» no sirve: tiene que ser PNG, JPEG o WebP de hasta 1 MB."}},
    "Quitar el logo":{m:AZUL,guardada:AZUL,marcaLogo:logo("delta",true),imagenes:{logo:"delta",placa:true,icono:true},cuadro:cuadro("¿Quitar el logo?","En el menú vuelve a verse el nombre de la aplicación. Afuera, el de tu organización. Lo podés recuperar con «Volver al anterior».","Cancelar","Quitar logo",true)},"Volver al anterior":{m:AZUL,guardada:AZUL,imagenes:{icono:true,anterior:true}},"Borrar el anterior":{m:AZUL,guardada:AZUL,imagenes:{icono:true,anterior:true},cuadro:cuadro("¿Borrar el logo anterior?","Se borra para siempre y no se puede recuperar.","Cancelar","Borrar logo",true)}}
  const CIELO={guardada:EJEMPLOS.Cielo,cambiada:"Cambiada el 14/12/2026 por Lucía Fernández"}
  Object.assign(E,P==="Volver"?CIELO:{},["Editor","Contraste"].includes(P)&&V!=="Solo lectura"?{vers:[]}:{},POR[V]||{})
  if(P==="Volver"&&at("Versiones"))E.m={...E.guardada}
  if(P==="Editor"&&at("Guardada"))E.vers=[{n:7,f:"26/12/2026, 10:42",q:"Lucía Fernández",m:EJEMPLOS.Terracota}]
  if(P==="Contraste"){E.compara=true;E.ver="#et-principal"}
  if(at("Acento que no se ve","Menú claro"))E.ver="#et-menu"
  if(at("Encabezados oscuros"))E.ver="#et-encabezados"
  if(at("Más colores"))E.ver=".mas"
  if(at("Letra abierta"))E.ver=".sel"
  if(P==="Volver")E.ver="#volver"
  if(P==="Imagenes"){E.ver=".img";E.cambiada=igual(E.guardada,{})?"De fábrica":"Cambiada el 14/12/2026 por Lucía Fernández"}
  if(at("Código que no es un color"))E.ver="#et-menu"
  E.m={...E.m};dibujar()

  // En «Probar» el editor funciona: se elige, se ve y se puede volver. Nada se guarda.
  root.addEventListener("input",e=>{const k=e.target.dataset.color;if(!k)return;E.m[k]=e.target.value.toUpperCase();E.actual=false;const t=root.querySelector(`[data-codigo="${k}"]`);t.value=E.m[k];t.classList.remove("auto");refrescar()})
  root.addEventListener("change",e=>{const k=e.target.dataset.codigo;if(e.target.dataset.color)return editor();if(!k)return;let c=e.target.value.trim().toUpperCase();if(c&&c[0]!=="#")c="#"+c;if(/^#[0-9A-F]{6}$/.test(c)){E.error="";E.m[k]=c}else E.error=k;editor()})
  root.addEventListener("click",e=>{const b=e.target.closest("[data-act]");if(!b)return;const a=b.dataset.act,k=b.dataset.k
    const mio=()=>cambio()&&!Object.values(EJEMPLOS).some(x=>igual({...x,letra:E.m.letra},E.m))?{...E.m}:E.previo
    if(a==="ejemplo"){E.previo=mio();E.m={...EJEMPLOS[k],letra:E.m.letra};E.cargada=k;E.error="";return editor()}
    if(a==="Volver a lo que tenías"){E.m={...E.previo};E.previo=undefined;E.cargada="";return editor()}
    if(a==="mas"){E.mas=!E.mas;return editor()}
    if(a==="auto"){delete E.m[k];return editor()}
    if(a==="nueva"||a==="ahora"){E.actual=a==="ahora";return editor()}
    if(a==="cerrar-letras")return root.querySelector(".hojal")?.remove()
    if(a==="letra")return root.querySelector(".lista")?root.querySelector(".lista").remove():abrirLetras()
    if(a==="poner-letra"){E.m.letra=k==="Inter"?undefined:k;return editor()}
    if(a.startsWith("usar")){E.previo=mio();const x=(E.vers??VERS).find(z=>"usar"+z.n===a);E.m={...(x?.m||{})};E.cargada=x?"la del "+x.f.slice(0,10):"la de fábrica";E.actual=false;return editor()}
    if(a==="Descartar cambios"){E.m={...E.guardada};E.cargada="";E.previo=undefined;E.conflicto=false;return editor()}
    if(a==="Guardar cambios"){E.antes=E.guardada;E.guardada={...E.m};E.cargada="";E.previo=undefined;E.aviso=LISTO;E.cambiada="Cambiada el 26/12/2026 por Lucía Fernández";E.vers=[{n:90+(E.vers??VERS).length,f:"26/12/2026, 10:42",q:"Lucía Fernández",m:{...E.m}},...(E.vers??VERS)];return editor()}
    if(a==="Deshacer"){E.guardada=E.antes||{};E.m={...E.guardada};E.aviso="";return editor()}
    if(["Cancelar","Seguir editando"].includes(a)&&E.cuadro){E.cuadro="";return editor()}
  })
}
