import { redondearMoneda } from './dinero.js'

// Pago incompleto: el cliente pagó menos que el total de la venta en el momento.
// La venta se registra con pago pendiente y lo recibido entra como abono, de modo
// que el faltante queda como deuda del cliente (Deudas de clientes).
export function analizarPago(total, recibido) {
  const t = redondearMoneda(Number(total) || 0)
  const r = redondearMoneda(Math.max(0, Number(recibido) || 0))
  return { total: t, recibido: r, faltante: redondearMoneda(Math.max(0, t - r)), incompleto: t > 0 && r < t }
}

const pesos = (n) => '$' + Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// Pregunta si se registra como pago incompleto. Devuelve true (registrar), false (corregir)
// o lanza un mensaje de error si el cliente es ocasional (no puede quedar a deber).
export async function preguntarPagoIncompleto(confirmar, { total, recibido, cliente, ocasional }) {
  const p = analizarPago(total, recibido)
  if (ocasional) {
    throw new Error(`Pago incompleto: recibiste ${pesos(p.recibido)} de ${pesos(p.total)}. Para dejar ${pesos(p.faltante)} como deuda selecciona un cliente registrado, o corrige el monto.`)
  }
  return confirmar({
    titulo: 'Pago incompleto',
    mensaje: `Recibiste ${pesos(p.recibido)} de ${pesos(p.total)}. Faltan ${pesos(p.faltante)}. ` +
      `¿Registrar la venta como pago incompleto? Los ${pesos(p.faltante)} quedarán como deuda de ${cliente || 'el cliente'} en Deudas de clientes.`,
    textoConfirmar: 'Registrar pago incompleto',
    textoCancelar: 'Corregir monto'
  })
}
