// Bloquea el desplazamiento de la pantalla de fondo mientras haya un modal abierto.
// Lleva un contador para que varios modales abiertos a la vez no se liberen entre sí.
const CLASE = 'scroll-bloqueado'
let abiertos = 0

export function bloquearScroll() {
  abiertos++
  if (abiertos === 1 && typeof document !== 'undefined') document.documentElement.classList.add(CLASE)
}

export function liberarScroll() {
  if (abiertos === 0) return
  abiertos--
  if (abiertos === 0 && typeof document !== 'undefined') document.documentElement.classList.remove(CLASE)
}

export function scrollBloqueado() { return abiertos > 0 }

// v-bloquear-scroll            -> bloquea mientras el elemento exista (para modales con v-if)
// v-bloquear-scroll="abierto"  -> bloquea solo mientras el valor sea verdadero (modales siempre montados)
function activo(binding) { return binding.value === undefined ? true : !!binding.value }
function sincronizar(el, binding) {
  const quiere = activo(binding)
  if (quiere && !el.__scrollBloqueado) { el.__scrollBloqueado = true; bloquearScroll() }
  else if (!quiere && el.__scrollBloqueado) { el.__scrollBloqueado = false; liberarScroll() }
}
export const vBloquearScroll = {
  mounted: sincronizar,
  updated: sincronizar,
  unmounted(el) { if (el.__scrollBloqueado) { el.__scrollBloqueado = false; liberarScroll() } }
}
