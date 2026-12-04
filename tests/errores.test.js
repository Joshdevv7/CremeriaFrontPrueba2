import test from 'node:test'
import assert from 'node:assert/strict'
import { mensajeError } from '../src/utils/errores.js'

test('usa el mensaje del servidor cuando viene', () => {
  const e = { response: { status: 400, data: { mensaje: 'Tienes una carga cerrada sin corte.' } } }
  assert.equal(mensajeError(e, 'x'), 'Tienes una carga cerrada sin corte.')
})

test('sin respuesta del servidor avisa de la conexión', () => {
  assert.match(mensajeError(new Error('Network Error'), 'x'), /conexión/)
})

test('con respuesta sin mensaje usa el texto por defecto', () => {
  assert.equal(mensajeError({ response: { status: 500, data: {} } }, 'No se pudo enviar.'), 'No se pudo enviar.')
})
