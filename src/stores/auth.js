import { defineStore } from 'pinia'
import http from '@/api/http'
import { session } from '@/services/session'

function parseJwt(token) {
  try {
    const base = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const jsonPayload = decodeURIComponent(
      atob(base)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    )
    return JSON.parse(jsonPayload)
  } catch { return {} }
}
// Momento (ms) en que vence el token, según su claim "exp".
export function expiraToken(token) {
  const exp = Number(parseJwt(token || '').exp)
  return Number.isFinite(exp) && exp > 0 ? exp * 1000 : 0
}
function idDesdeToken(token) {
  const p = parseJwt(token)
  return Number(p.sub || p.nameid || p.nameidentifier || 0) || null
}

let renovando = null

export const useAuthStore = defineStore('auth', {
  state: () => session.read(),
  getters: {
    autenticado: (s) => !!s.token,
    rol: (s) => s.usuario?.rol || null,
    usuarioId: (s) => s.usuario?.id || idDesdeToken(s.token),
    esAdmin: (s) => s.usuario?.rol === 'Admin',
    esRepartidor: (s) => s.usuario?.rol === 'Repartidor',
    esVendedor: (s) => s.usuario?.rol === 'Vendedor'
  },
  actions: {
    async login(email, password) {
      const { data } = await http.post('/auth/login', { email, password })
      this.token = data.token
      this.usuario = { id: idDesdeToken(data.token), nombre: data.nombre, rol: data.rol, email }
      session.save(data.token, this.usuario)
      return this.usuario
    },
    // Un token vencido no cuenta como sesión: así se pide entrar ANTES de empezar a capturar.
    // Es acción (no getter) porque depende de la hora actual y no debe quedar en caché.
    sesionVigente() {
      if (!this.token) return false
      if (expiraToken(this.token) > Date.now()) return true
      this.logout()
      return false
    },
    // Pide un token nuevo mientras la sesión sigue vigente (una sola petición a la vez).
    async renovar() {
      if (!this.token) return false
      if (!renovando) {
        renovando = http.post('/auth/renovar')
          .then(({ data }) => {
            this.token = data.token
            this.usuario = { ...this.usuario, nombre: data.nombre, rol: data.rol }
            session.save(data.token, this.usuario)
            return true
          })
          .catch(() => false)
          .finally(() => { renovando = null })
      }
      return renovando
    },
    logout() {
      this.token = null
      this.usuario = null
      session.clear()
    },
    rutaInicial() {
      if (this.esAdmin) return '/panel/resumen'
      if (this.esVendedor) return '/panel/ventas'
      return '/app/entregas'
    }
  }
})
