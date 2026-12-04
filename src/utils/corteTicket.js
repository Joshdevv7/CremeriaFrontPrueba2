// Arma el cuerpo del ticket de corte (58mm) por bloques: créditos, transferencias,
// efectivo, tarjeta, pagos pendientes, abonos a deuda, resumen y producto devuelto.
// Es una función pura (sin impresora) para poder probarla; printer.js solo la envía.

export const ANCHO_TICKET = 29

const METODOS = [
  ['Credito', 'CREDITOS', 'TOTAL CREDITOS'],
  ['Transferencia', 'TRANSFERENCIAS', 'TOTAL TRANSF.'],
  ['Efectivo', 'EFECTIVO', 'TOTAL EFECTIVO'],
  ['Tarjeta', 'TARJETA', 'TOTAL TARJETA']
]
const CORTO = { Efectivo: 'efvo', Transferencia: 'transf', Tarjeta: 'tarjeta', Credito: 'credito' }

// Centavos enteros para que las sumas no arrastren residuos binarios.
const cent = (n) => Math.round(Number(n || 0) * 100)
export const dinero = (c) => '$' + (c / 100).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const montoCorto = (c) => '$' + (c % 100 === 0 ? (c / 100).toLocaleString('es-MX') : (c / 100).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))

function corta(txt, max) {
  txt = String(txt ?? '')
  return txt.length > max ? txt.slice(0, max - 1) + '.' : txt
}
function fila(izq, der, ancho) {
  der = String(der ?? '')
  izq = corta(izq, Math.max(1, ancho - der.length - 1))
  return izq + ' '.repeat(Math.max(1, ancho - izq.length - der.length)) + der
}

// "Pago incompleto de la venta #12" -> 12 (el abono que dio el cliente al momento de la venta)
export function ventaDePagoIncompleto(nota) {
  const m = /^Pago incompleto de la venta #(\d+)(?:\s|$)/.exec(String(nota ?? ''))
  return m ? Number(m[1]) : null
}

// Normaliza ventas del corte guardado (ventas) o del resumen previo (pedidos).
function normalizarVentas(c) {
  return (c.ventas ?? c.pedidos ?? []).map((v) => ({
    id: v.pedidoId ?? v.id,
    cliente: v.clienteNombre || 'Cliente',
    total: cent(v.total),
    metodo: v.metodoPago || 'Otro',
    // El backend dice si la venta seguía sin cobrar al hacer el corte (pudo pagarse después).
    pendiente: v.pendienteEnCorte ?? v.estadoPago === 'Pendiente',
    parcial: v.pagoIncompleto == null ? null : cent(v.pagoIncompleto)
  }))
}

// Devuelve las líneas del ticket: [{ texto, negrita }]
export function lineasCorte(c, ancho = ANCHO_TICKET) {
  const out = []
  const add = (texto, negrita = false) => out.push({ texto, negrita })
  // Un separador doble reemplaza al sencillo que cierra el bloque anterior.
  const sep = (ch = '-') => {
    if (ch !== '-' && out.at(-1)?.texto === '-'.repeat(ancho)) out.pop()
    add(ch.repeat(ancho))
  }

  const ventas = normalizarVentas(c)
  const abonos = (c.abonos ?? []).map((a) => ({
    cliente: a.clienteNombre || 'Cliente',
    monto: cent(a.monto),
    metodo: a.metodoPago || 'Otro',
    venta: ventaDePagoIncompleto(a.nota),
    saldo: a.saldoCliente == null ? null : cent(a.saldoCliente)
  }))
  const parciales = abonos.filter((a) => a.venta != null)
  const abonosDeuda = abonos.filter((a) => a.venta == null)
  const parcialDe = (v) => Math.min(v.total, v.parcial ?? parciales.filter((a) => a.venta === v.id).reduce((s, a) => s + a.monto, 0))

  // ── Bloques por método de pago ──
  for (const [metodo, titulo, etiquetaTotal] of METODOS) {
    const filas = []
    let total = 0
    for (const v of ventas.filter((x) => x.metodo === metodo)) {
      if (metodo === 'Credito' || !v.pendiente) {
        // Si dio una parte al momento y el resto después, aquí solo va el resto (la parte va como abono).
        const monto = metodo === 'Credito' ? v.total : v.total - parcialDe(v)
        if (monto > 0) { filas.push(fila(v.cliente, dinero(monto), ancho)); total += monto }
      }
      else if (!parciales.some((a) => a.venta === v.id && a.metodo === metodo)) filas.push(fila(v.cliente, 'PENDIENTE', ancho))
    }
    // Lo que dieron al momento en ventas con pago incompleto, en el método con que lo dieron.
    for (const a of parciales.filter((x) => x.metodo === metodo)) {
      filas.push(fila(`${a.cliente} (abono)`, dinero(a.monto), ancho)); total += a.monto
    }
    if (!filas.length) continue
    add(`${titulo} (${filas.length})`, true)
    filas.forEach((f) => add(f))
    add(fila(etiquetaTotal, dinero(total), ancho), true)
    sep()
  }

  // ── Pagos pendientes: lo que falta cobrar de ventas de este corte ──
  const pendientes = ventas.filter((v) => v.pendiente && v.metodo !== 'Credito')
  if (pendientes.length) {
    let resta = 0
    add(`PAGOS PENDIENTES (${pendientes.length})`, true)
    for (const v of pendientes) {
      const abono = parcialDe(v)
      add(fila(v.cliente, dinero(v.total), ancho))
      if (abono > 0) add(fila(`  Abono ${montoCorto(abono)}`, `Resta ${montoCorto(v.total - abono)}`, ancho))
      resta += v.total - abono
    }
    add(fila('TOTAL PENDIENTE', dinero(resta), ancho), true)
    sep()
  }

  // ── Abonos a deudas anteriores ──
  if (abonosDeuda.length) {
    add(`ABONOS A DEUDA (${abonosDeuda.length})`, true)
    for (const a of abonosDeuda) {
      add(fila(`${a.cliente} (${CORTO[a.metodo] || a.metodo})`, dinero(a.monto), ancho))
      if (a.saldo != null) add(fila('  Debe aun', dinero(a.saldo), ancho))
    }
    add(fila('TOTAL ABONOS', dinero(abonosDeuda.reduce((s, a) => s + a.monto, 0)), ancho), true)
    sep()
  }

  // ── Resumen y efectivo a entregar ──
  const deudaEfectivo = abonosDeuda.filter((a) => a.metodo === 'Efectivo').reduce((s, a) => s + a.monto, 0)
  const esperado = cent(c.efectivoEsperado)
  sep('=')
  add('RESUMEN', true)
  add(fila('Ventas del dia', dinero(cent(c.totalVentas)), ancho))
  add(fila('Efectivo ventas', dinero(esperado - deudaEfectivo), ancho))
  if (deudaEfectivo > 0) add(fila('+ Abonos efectivo', dinero(deudaEfectivo), ancho))
  add(fila('EFECTIVO A ENTREGAR', dinero(esperado), ancho), true)
  if (c.efectivoEntregado != null) {
    add(fila('Efectivo entregado', dinero(cent(c.efectivoEntregado)), ancho))
    const dif = cent(c.diferencia)
    add(fila('Diferencia', (dif < 0 ? '-' : dif > 0 ? '+' : '') + dinero(Math.abs(dif)), ancho), true)
    if (dif < 0) add(corta('** FALTANTE **', ancho).padStart(Math.floor((ancho + 14) / 2)))
  }

  // ── Producto devuelto ──
  const devueltos = c.devueltos ?? []
  if (devueltos.length || cent(c.valorDevuelto) || cent(c.valorMerma)) {
    sep('=')
    if (devueltos.length) {
      add(`PRODUCTO DEVUELTO (${devueltos.length})`, true)
      for (const d of devueltos) add(fila(corta(d.productoNombre || d.nombre, ancho - 8), String(Number(d.cantidad || 0)), ancho))
    }
    add(fila('VALOR DEVUELTO', dinero(cent(c.valorDevuelto)), ancho), true)
    add(fila('Merma', dinero(cent(c.valorMerma)), ancho))
  }
  sep()
  return out
}
