import test from 'node:test'
import assert from 'node:assert/strict'
import { lineasCorte, ventaDePagoIncompleto, ANCHO_TICKET } from '../src/utils/corteTicket.js'

const venta = (pedidoId, clienteNombre, total, metodoPago, estadoPago = 'Pagado') => ({ pedidoId, clienteNombre, total, metodoPago, estadoPago })
const corte = {
  totalVentas: 2740, efectivoEsperado: 750, efectivoEntregado: 750, diferencia: 0,
  valorDevuelto: 457, valorMerma: 0,
  devueltos: [{ productoNombre: 'MAYONESA WILSEY GALON', cantidad: 1 }],
  ventas: [
    venta(1, 'Jose Rivera', 200, 'Credito'), venta(2, 'Taqueria Cuate', 190, 'Credito'),
    venta(3, 'Cremeria', 500, 'Transferencia'), venta(4, 'Pedro', 300, 'Transferencia', 'Pendiente'),
    venta(5, 'Tienda Sol', 1000, 'Transferencia', 'Pendiente'),
    venta(6, 'Clientes varios', 120, 'Efectivo'), venta(7, 'Abarrotes Lupita', 350, 'Efectivo'), venta(8, 'Maria Lopez', 80, 'Efectivo')
  ],
  abonos: [
    { clienteNombre: 'Tienda Sol', monto: 700, metodoPago: 'Transferencia', nota: 'Pago incompleto de la venta #5', saldoCliente: 300 },
    { clienteNombre: 'Jose Taquero', monto: 200, metodoPago: 'Efectivo', nota: null, saldoCliente: 300 },
    { clienteNombre: 'Marco', monto: 190, metodoPago: 'Transferencia', saldoCliente: 0 }
  ]
}
const texto = (c) => lineasCorte(c).map(l => l.texto)

test('arma los bloques del ejemplo con sus totales', () => {
  const t = texto(corte)
  for (const l of t) assert.ok(l.length <= ANCHO_TICKET, `desborda: "${l}"`)
  const bloque = (titulo) => {
    const ini = t.indexOf(titulo)
    const fin = t.findIndex((l, i) => i > ini && /^[-=]+$/.test(l))
    return t.slice(ini, fin)
  }
  assert.deepEqual(bloque('CREDITOS (2)'), ['CREDITOS (2)', 'Jose Rivera           $200.00', 'Taqueria Cuate        $190.00', 'TOTAL CREDITOS        $390.00'])
  assert.deepEqual(bloque('TRANSFERENCIAS (3)'), ['TRANSFERENCIAS (3)', 'Cremeria              $500.00', 'Pedro               PENDIENTE', 'Tienda Sol (abono)    $700.00', 'TOTAL TRANSF.       $1,200.00'])
  assert.ok(t.includes('TOTAL EFECTIVO        $550.00'))
  assert.deepEqual(bloque('PAGOS PENDIENTES (2)'), ['PAGOS PENDIENTES (2)', 'Pedro                 $300.00', 'Tienda Sol          $1,000.00', '  Abono $700       Resta $300', 'TOTAL PENDIENTE       $600.00'])
  assert.deepEqual(bloque('ABONOS A DEUDA (2)'), ['ABONOS A DEUDA (2)', 'Jose Taquero (efvo)   $200.00', '  Debe aun            $300.00', 'Marco (transf)        $190.00', '  Debe aun              $0.00', 'TOTAL ABONOS          $390.00'])
  assert.ok(t.includes('Efectivo ventas       $550.00'))
  assert.ok(t.includes('+ Abonos efectivo     $200.00'))
  assert.ok(t.includes('EFECTIVO A ENTREGAR   $750.00'))
  assert.ok(t.includes('PRODUCTO DEVUELTO (1)'))
})

test('sin ventas de un método no imprime ese bloque y marca el faltante', () => {
  const t = texto({ ...corte, ventas: [venta(9, 'Ana', 100, 'Efectivo')], abonos: [], efectivoEsperado: 100, efectivoEntregado: 80, diferencia: -20, devueltos: [], valorDevuelto: 0 })
  assert.ok(!t.some(l => l.startsWith('CREDITOS')))
  assert.ok(!t.some(l => l.startsWith('PRODUCTO DEVUELTO')))
  assert.ok(t.includes('Diferencia            -$20.00'))
  assert.ok(!t.some((l, i) => l.startsWith('=') && t[i - 1]?.startsWith('-')), 'sin separadores dobles seguidos')
  assert.ok(t.some(l => l.includes('** FALTANTE **')))
})

test('reconoce solo el folio exacto del pago incompleto', () => {
  assert.equal(ventaDePagoIncompleto('Pago incompleto de la venta #12'), 12)
  assert.equal(ventaDePagoIncompleto('Pago incompleto de la venta #12 (resto en efectivo)'), 12)
  assert.equal(ventaDePagoIncompleto('Abono a cuenta'), null)
  assert.equal(ventaDePagoIncompleto(null), null)
})

// El total del bloque EFECTIVO debe ser igual a "Efectivo ventas" del resumen
// (que sale del efectivo esperado que calcula el servidor menos los abonos a deuda en efectivo).
function cuadraEfectivo(c) {
  const t = lineasCorte(c).map(l => l.texto)
  const valor = (pref) => { const l = t.find(x => x.startsWith(pref)); return l ? Number(l.slice(pref.length).trim().replace(/[$,]/g, '')) : 0 }
  return { bloque: valor('TOTAL EFECTIVO'), resumen: valor('Efectivo ventas'), t }
}

test('corte real de mostrador #4: venta que quedó a deber y se pagó con abonos no se cuenta dos veces', () => {
  const c = {
    totalVentas: 2237, efectivoEsperado: 960, efectivoEntregado: 960, diferencia: 0, valorDevuelto: 0, valorMerma: 0,
    ventas: [
      { pedidoId: 11, clienteNombre: 'Cliente A', total: 902, metodoPago: 'Credito', estadoPago: 'Pagado', pendienteEnCorte: false, pagoIncompleto: 0 },
      { pedidoId: 12, clienteNombre: 'Cliente B', total: 375, metodoPago: 'Credito', estadoPago: 'Pagado', pendienteEnCorte: false, pagoIncompleto: 0 },
      { pedidoId: 13, clienteNombre: 'Cliente C', total: 960, metodoPago: 'Efectivo', estadoPago: 'Pagado', pendienteEnCorte: true, pagoIncompleto: 0 }
    ],
    abonos: [
      { clienteNombre: 'Cliente B', monto: 400, metodoPago: 'Efectivo', nota: 'Abono recibido en mostrador', saldoCliente: 0 },
      { clienteNombre: 'Cliente B', monto: 502, metodoPago: 'Transferencia', nota: 'Abono recibido en mostrador', saldoCliente: 0 },
      { clienteNombre: 'Cliente C', monto: 400, metodoPago: 'Transferencia', nota: 'Abono recibido en mostrador', saldoCliente: 0 },
      { clienteNombre: 'Cliente C', monto: 560, metodoPago: 'Efectivo', nota: 'Abono recibido en mostrador', saldoCliente: 0 }
    ]
  }
  const { bloque, resumen, t } = cuadraEfectivo(c)
  assert.equal(bloque, 0)
  assert.equal(resumen, 0)
  assert.ok(t.includes('Cliente C           PENDIENTE'))
  assert.ok(t.includes('+ Abonos efectivo     $960.00'))
  assert.ok(t.includes('EFECTIVO A ENTREGAR   $960.00'))
})

test('venta con pago incompleto que después se liquidó: el bloque solo cuenta lo que faltaba', () => {
  // Servidor: efectivo pagado 1000 - parcial 700 + abonos efectivo 700 = 1000
  const c = {
    totalVentas: 1000, efectivoEsperado: 1000, valorDevuelto: 0, valorMerma: 0,
    ventas: [{ pedidoId: 20, clienteNombre: 'Tienda Sol', total: 1000, metodoPago: 'Efectivo', estadoPago: 'Pagado', pendienteEnCorte: false, pagoIncompleto: 700 }],
    abonos: [{ clienteNombre: 'Tienda Sol', monto: 700, metodoPago: 'Efectivo', nota: 'Pago incompleto de la venta #20' }]
  }
  const { bloque, resumen, t } = cuadraEfectivo(c)
  assert.equal(bloque, 1000)
  assert.equal(resumen, 1000)
  assert.ok(t.includes('Tienda Sol            $300.00'))
  assert.ok(t.includes('Tienda Sol (abono)    $700.00'))
  assert.ok(!t.some(l => l.startsWith('PAGOS PENDIENTES')))
})

test('venta pendiente con pago incompleto en efectivo: suma solo el abono y el resto queda pendiente', () => {
  // Servidor: efectivo pagado 0 + abonos efectivo 400 = 400
  const c = {
    totalVentas: 1000, efectivoEsperado: 400, valorDevuelto: 0, valorMerma: 0,
    ventas: [{ pedidoId: 21, clienteNombre: 'Pedro', total: 1000, metodoPago: 'Transferencia', estadoPago: 'Pendiente', pendienteEnCorte: true, pagoIncompleto: 400 }],
    abonos: [{ clienteNombre: 'Pedro', monto: 400, metodoPago: 'Efectivo', nota: 'Pago incompleto de la venta #21' }]
  }
  const { bloque, resumen, t } = cuadraEfectivo(c)
  assert.equal(bloque, 400)
  assert.equal(resumen, 400)
  assert.ok(t.includes('Pedro               PENDIENTE'))
  assert.ok(t.includes('  Abono $400       Resta $600'))
  assert.ok(t.includes('TOTAL PENDIENTE       $600.00'))
  assert.ok(!t.some(l => l.startsWith('ABONOS A DEUDA')))
})
