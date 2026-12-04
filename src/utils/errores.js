// Texto de error para mostrar al usuario a partir de una respuesta de axios.
// Sin respuesta del servidor casi siempre es falta de internet o el servidor despertando.
export function mensajeError(e, porDefecto = 'No se pudo completar la operación.') {
  const msg = e?.response?.data?.mensaje
  if (msg) return msg
  if (e && !e.response) return 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.'
  return porDefecto
}
