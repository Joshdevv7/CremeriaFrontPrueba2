import { fraccionDecimal, redondearMitadArriba } from './dinero.js'

export function cantidadCompra(valor) {
  const cantidad = Number(valor)
  return Number.isFinite(cantidad) ? Math.max(0, cantidad) : 0
}

export function factorCompra(producto, unidad) {
  const factor = Number(producto?.piezasPorCaja)
  return unidad === 'caja' && producto?.vendePorCaja && Number.isInteger(factor) && factor >= 2 ? factor : 1
}

export function unidadBaseCompra(producto) {
  if (producto?.unidad === 'Peso' || producto?.unidad === 1) return { singular: 'kg', plural: 'kg' }
  if (producto?.unidad === 'Caja' || producto?.unidad === 2) return { singular: 'caja', plural: 'cajas' }
  return { singular: 'pieza', plural: 'piezas' }
}

export function costoCompraValido(valor) {
  const costo = Number(valor)
  return Number.isFinite(costo) && costo > 0 && Number(costo.toFixed(8)) === costo
}

export function convertirCostoCompra(valor, factorOrigen, factorDestino) {
  if (valor === '' || valor == null || !Number.isFinite(Number(valor))) return valor ?? ''
  // The API accepts eight decimal places. Keep the original captured cost in
  // the editor so repeated presentation changes never accumulate rounding.
  return Number((Number(valor) * factorDestino / factorOrigen).toFixed(8))
}

export function subtotalCompraCentavos(cantidad, costo) {
  if (!(Number(cantidad) > 0) || !(Number(costo) > 0)) return 0n
  const [cantidadN, cantidadD] = fraccionDecimal(cantidad)
  const [costoN, costoD] = fraccionDecimal(costo)
  // CompraManager rounds each line to cents with MidpointRounding.AwayFromZero.
  // Decimal fractions avoid binary rounding before that contractual step.
  return redondearMitadArriba(cantidadN * costoN * 100n, cantidadD * costoD)
}

export function costoPromedioCompra(stockActual, costoActual, cantidad, costo, factor = 1) {
  const [cantidadN, cantidadD] = fraccionDecimal(cantidad)
  const cantidadBaseN = cantidadN * BigInt(factor)
  if (cantidadBaseN <= 0n) return Number(costoActual) || 0
  const centavos = subtotalCompraCentavos(cantidad, costo)
  const [stockN, stockD] = fraccionDecimal(stockActual)
  let importeN = centavos
  let importeD = 100n
  let stockNuevoN = cantidadBaseN
  let stockNuevoD = cantidadD
  if (stockN > 0n) {
    const [costoN, costoD] = fraccionDecimal(costoActual)
    importeN = stockN * costoN * 100n + centavos * stockD * costoD
    importeD = stockD * costoD * 100n
    stockNuevoN = stockN * cantidadD + cantidadBaseN * stockD
    stockNuevoD = stockD * cantidadD
  }
  // CompraDao uses the rounded invoice line amount, then rounds CPP to four
  // decimals, including when there was no previous stock.
  return Number(redondearMitadArriba(importeN * stockNuevoD * 10000n, importeD * stockNuevoN)) / 10000
}

export function limitesFechaCompra(desde, hasta) {
  return {
    desde: desde ? new Date(`${desde}T00:00:00.000`).toISOString() : undefined,
    hasta: hasta ? new Date(`${hasta}T23:59:59.999`).toISOString() : undefined
  }
}
