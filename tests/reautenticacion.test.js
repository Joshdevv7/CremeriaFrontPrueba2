import test from 'node:test'
import assert from 'node:assert/strict'
import { reautenticacion, solicitarReautenticacion, terminarReautenticacion } from '../src/services/reautenticacion.js'

test('varias peticiones con 401 esperan un solo diálogo y reciben la misma respuesta', async () => {
  const a = solicitarReautenticacion('vendedora@cremeria.mx')
  const b = solicitarReautenticacion('vendedora@cremeria.mx')
  assert.equal(a, b)
  assert.equal(reautenticacion.visible, true)
  assert.equal(reautenticacion.email, 'vendedora@cremeria.mx')
  terminarReautenticacion(true)
  assert.deepEqual(await Promise.all([a, b]), [true, true])
  assert.equal(reautenticacion.visible, false)
  const c = solicitarReautenticacion('x@y.mx')
  assert.notEqual(c, a)
  terminarReautenticacion(false)
  assert.equal(await c, false)
})
