import test from 'node:test'
import assert from 'node:assert/strict'
import { importeLinea, sumarImportes, redondearMoneda } from '../src/utils/dinero.js'

test('el medio centavo siempre sube, igual que el backend y Excel', () => {
  assert.equal(importeLinea(1.245, 165), 205.43)
  assert.equal(importeLinea(1, 0.005), 0.01)
  assert.equal(importeLinea(1, 1.025), 1.03)
  assert.equal(importeLinea(3, 0.335), 1.01)
  assert.equal(redondearMoneda(1.005), 1.01)
  assert.equal(redondearMoneda(-1.005), -1.01)
})

test('venta por caja: piezas × precio de caja ÷ piezas por caja', () => {
  assert.equal(importeLinea(24, 455.5, 24), 455.5)
  assert.equal(importeLinea(5, 100, 3), 166.67)
})

test('el total suma las líneas ya redondeadas, como el servidor', () => {
  const lineas = [importeLinea(1.245, 165), importeLinea(10, 70), importeLinea(0.333, 10.5)]
  assert.deepEqual(lineas, [205.43, 700, 3.5])
  assert.equal(sumarImportes(lineas), 908.93)
  assert.equal(sumarImportes([0.1, 0.2]), 0.3)
})
