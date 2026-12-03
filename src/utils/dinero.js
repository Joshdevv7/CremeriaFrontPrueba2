// Redondeo de dinero compartido por toda la app. Igual que el backend
// (decimal + MidpointRounding.AwayFromZero), Excel y las facturas: el medio
// centavo siempre sube. Se calcula con fracciones decimales exactas para que
// valores como 1.245 × 165 = 205.425 no se conviertan en 205.42499… en binario.

export function fraccionDecimal(valor) {
  const numero = Number(valor)
  if (!Number.isFinite(numero)) return [0n, 1n]
  const [coeficiente, exponente = '0'] = String(numero).split('e')
  const [entero, decimales = ''] = coeficiente.split('.')
  const numerador = BigInt(entero + decimales)
  const escala = decimales.length - Number(exponente)
  return escala < 0
    ? [numerador * 10n ** BigInt(-escala), 1n]
    : [numerador, 10n ** BigInt(escala)]
}

export function redondearMitadArriba(numerador, denominador) {
  const signo = (numerador < 0n) !== (denominador < 0n) ? -1n : 1n
  const absN = numerador < 0n ? -numerador : numerador
  const absD = denominador < 0n ? -denominador : denominador
  const entero = absN / absD
  const subir = (absN % absD) * 2n >= absD
  return signo * (entero + (subir ? 1n : 0n))
}

// Importe de una línea en centavos: round(cantidad × precio / divisor, 2).
// Es exactamente PedidoLinea.Importe del backend.
export function importeCentavos(cantidad, precio, divisor = 1) {
  if (!Number(cantidad) || !Number(precio)) return 0n
  const [cN, cD] = fraccionDecimal(cantidad)
  const [pN, pD] = fraccionDecimal(precio)
  const [dN, dD] = fraccionDecimal(divisor || 1)
  return redondearMitadArriba(cN * pN * dD * 100n, cD * pD * dN)
}

export function importeLinea(cantidad, precio, divisor = 1) {
  return Number(importeCentavos(cantidad, precio, divisor)) / 100
}

// Suma líneas ya redondeadas, en centavos para no acumular error binario.
export function sumarImportes(importes) {
  const centavos = importes.reduce((s, n) => {
    const [num, den] = fraccionDecimal(n)
    return s + redondearMitadArriba(num * 100n, den)
  }, 0n)
  return Number(centavos) / 100
}

export function redondearMoneda(valor) {
  const [n, d] = fraccionDecimal(valor)
  return Number(redondearMitadArriba(n * 100n, d)) / 100
}
