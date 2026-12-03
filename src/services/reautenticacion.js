import { reactive } from 'vue'

// Cuando el servidor responde 401 a media captura, en vez de mandar a login (y perder
// lo capturado) se muestra un diálogo para volver a escribir la contraseña. Todas las
// peticiones que fallen mientras tanto esperan la misma respuesta y luego se reintentan.
export const reautenticacion = reactive({ visible: false, email: '' })
let pendiente = null
let resolver = null

export function solicitarReautenticacion(email) {
  if (!pendiente) {
    reautenticacion.email = email || ''
    reautenticacion.visible = true
    pendiente = new Promise((resolve) => { resolver = resolve })
  }
  return pendiente
}

export function terminarReautenticacion(ok) {
  reautenticacion.visible = false
  const r = resolver
  pendiente = null
  resolver = null
  if (r) r(ok)
}
