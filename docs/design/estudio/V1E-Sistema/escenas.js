// Navegación local de la guía del Estudio, sin guardar decisiones.
function abrirGuia() {
  const root = document.querySelector('#dc-root .vguide')
  if (!root || root.dataset.start.includes('{')) return requestAnimationFrame(abrirGuia)
  const menu = root.querySelector('.mobileNav')
  const hojas = Array.from(root.querySelectorAll('.chapter'))
  let actual = 0
  const nombres = { generico: 'Genérico', nexobyte: 'Nexobyte', 'tower-travel': 'Tower Travel', 'del-sud': 'Del Sud' }
  root.querySelector('.brandname').textContent = nombres[document.documentElement.dataset.brand] || 'Original'
  function ver(indice, darFoco) {
    actual = Math.max(0, Math.min(hojas.length - 1, indice))
    menu.open = false
    hojas.forEach((hoja, i) => hoja.hidden = i !== actual)
    root.querySelectorAll('[data-go]').forEach(opcion => {
      const activa = Number(opcion.dataset.go) === actual
      opcion.setAttribute('aria-current', String(activa))
      if (activa) menu.querySelector('b').textContent = opcion.textContent
    })
    root.querySelector('footer span').textContent = (actual + 1) + ' de ' + hojas.length
    root.querySelector('[data-move="-1"]').disabled = actual === 0
    root.querySelector('[data-move="1"]').disabled = actual === hojas.length - 1
    root.querySelector('.scroll').scrollTop = 0
    if (darFoco) hojas[actual].querySelector('h1').focus({preventScroll:true})
  }
  root.addEventListener('click', e => {
    const boton = e.target.closest('button')
    if (!boton) return
    if (boton.dataset.go) ver(Number(boton.dataset.go), true)
    if (boton.dataset.move) ver(actual + Number(boton.dataset.move), true)
  })
  root.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !menu.open) return
    menu.open = false
    menu.querySelector('summary').focus()
  })
  ver(Number(root.dataset.start), false)
}
abrirGuia()
