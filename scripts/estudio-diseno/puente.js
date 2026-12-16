export function conectar({brand, changes, logo}) {
  window.__resources={};
  const send = payload => {
    if (parent !== window) parent.postMessage({studio:true, ...payload},"*");
  };
  const themed = brand !== "original";
  if (themed) document.documentElement.dataset.brand=brand;
  let mode="browse";
  addEventListener("keydown",e=>{if(e.key==="Escape"&&!document.querySelector("dialog[open],#popover:not([hidden])"))send({escape:true});});
  addEventListener("message",e=>{
    if (e.source===parent && e.data?.mode) mode=e.data.mode;
  });
  addEventListener("click",e=>{
    const link=e.target.closest("a");
    if (mode==="edit" || mode==="pin") {
      e.preventDefault();
      e.stopImmediatePropagation();
      const range = document.caretRangeFromPoint?.(e.clientX,e.clientY);
      const node = range?.startContainer;
      const text = (node?.nodeType===3 ? node.textContent : e.target.innerText)?.trim();
      send({mode,text,x:e.clientX,y:e.clientY});
    } else if (link) {
      e.preventDefault();
      const id=link.getAttribute("href")?.match(/(?:^|\/)([\w-]+)\.dc\.html(?:$|[?#])/i)?.[1];
      if (id) send({link:id});
    }
  },true);
  const original = new WeakMap();
  function decorate(root) {
    if (themed) {
      for(const el of root.querySelectorAll(".w-mk,.ab-sidebar__head,.auth-top,.app>.sb .mk,.lat>.sb .marca2")) {
        if(el.dataset.portal) continue;
        el.dataset.portal="1";
        if(brand==="del-sud"&&!el.matches(".auth-top"))el.style.setProperty("background","var(--cabecera-fondo)","important");
        const mark=document.createElement("span");
        mark.className="studio-logo";
        mark.innerHTML=logo;
        const img=mark.querySelector("img");
        if(img&&el.matches(".auth-top"))mark.style.setProperty("--estudio-logo",'url("'+img.src+'")');
        el.replaceChildren(mark);
      }
    }
    if (!changes.length) return;
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node=walker.currentNode;
      if (node.parentElement.closest("style,script,.studio-logo")) continue;
      const raw=original.get(node)??node.data.trim();
      const pair=changes.find(([from])=>raw===from);
      if(pair && node.data.trim()!==pair[1]){
        original.set(node,raw);
        node.data=node.data.replace(node.data.trim(),()=>pair[1]);
      }
    }
  }
  addEventListener("DOMContentLoaded",()=>{
    let waiting=false;
    const run=()=>{
      waiting=false;
      const root=document.querySelector("#dc-root");
      if(root) decorate(root);
    };
    run();
    if(themed || changes.length) new MutationObserver(()=>{
      if(!waiting){waiting=true;requestAnimationFrame(run);}
    }).observe(document.body,{childList:true,subtree:true});
  });
}
