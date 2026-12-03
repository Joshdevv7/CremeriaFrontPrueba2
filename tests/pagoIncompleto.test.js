import test from 'node:test'
import assert from 'node:assert/strict'
import { analizarPago, preguntarPagoIncompleto } from '../src/utils/pagoIncompleto.js'

test('detecta pago incompleto y calcula el faltante', () => {
  assert.deepEqual(analizarPago(1700, 700), { total: 1700, recibido: 700, faltante: 1000, incompleto: true })
  assert.equal(analizarPago(1700, 1700).incompleto, false)
  assert.equal(analizarPago(1700, 2000).incompleto, false)
  assert.equal(analizarPago(0.3, 0.1 + 0.2).incompleto, false)
})

test('pregunta antes de registrar y bloquea clientes ocasionales', async () => {
  let opciones
  const ok = await preguntarPagoIncompleto(async (o) => { opciones = o; return true }, { total: 1700, recibido: 700, cliente: 'Tienda Lupita' })
  assert.equal(ok, true)
  assert.equal(opciones.titulo, 'Pago incompleto')
  assert.match(opciones.mensaje, /\$1,000\.00 quedarán como deuda de Tienda Lupita/)
  await assert.rejects(() => preguntarPagoIncompleto(async () => true, { total: 1700, recibido: 700, ocasional: true }), /cliente registrado/)
})
