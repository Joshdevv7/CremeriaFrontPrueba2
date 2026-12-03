import axios from 'axios'
import router from '@/router'
import { session } from '@/services/session'
import { useAuthStore, expiraToken } from '@/stores/auth'
import { solicitarReautenticacion } from '@/services/reautenticacion'

const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'https://localhost:58226/api'
})

const RENOVAR_ANTES_MS = 60 * 60 * 1000 // renueva cuando falta menos de 1 hora
const esAuth = (url = '') => url.includes('/auth/login') || url.includes('/auth/renovar')

// Agrega el token JWT en cada petición y lo renueva en segundo plano si está por vencer
http.interceptors.request.use((config) => {
  const token = session.read().token
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
    const restante = expiraToken(token) - Date.now()
    if (!esAuth(config.url) && restante > 0 && restante < RENOVAR_ANTES_MS) useAuthStore().renovar()
  }
  return config
})

function salirALogin() {
  useAuthStore().logout()
  if (router.currentRoute?.value?.path !== '/login') router.replace('/login')
}

// 401: la sesión venció. Se pide la contraseña en un diálogo y se reintenta la misma
// petición, así la venta (o lo que se estaba capturando) no se pierde.
http.interceptors.response.use(
  (res) => res,
  async (error) => {
    const config = error.config || {}
    if (error.response?.status !== 401 || esAuth(config.url)) return Promise.reject(error)
    const auth = useAuthStore()
    if (!auth.usuario?.email || config._reintento) {
      salirALogin()
      return Promise.reject(error)
    }
    const ok = await solicitarReautenticacion(auth.usuario.email)
    if (!ok) {
      salirALogin()
      return Promise.reject(error)
    }
    config._reintento = true
    config.headers = { ...config.headers, Authorization: `Bearer ${session.read().token}` }
    return http(config)
  }
)

export default http
