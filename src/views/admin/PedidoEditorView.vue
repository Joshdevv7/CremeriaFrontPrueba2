<template>
  <div class="editor">
    <p v-if="cargando" class="muted">Cargando…</p>
    <template v-else>
      <div class="form" v-show="!exito">
        <div class="col selects">
          <div class="field"><div class="fl">Cliente *</div>
            <BuscadorSelect v-model="clienteId" :opciones="clientes" nombre="cliente" placeholder="Selecciona un cliente" :incluir-todos="false" :limpiable="false" @update:modelValue="autoRepartidor" />
          </div>
          <div class="field"><div class="fl">Repartidor *</div>
            <BuscadorSelect v-model="repartidorId" :opciones="repartidores" nombre="repartidor" placeholder="Selecciona un repartidor" :incluir-todos="false" :limpiable="false" />
          </div>
          <div class="totcard">
            <div class="k">Total del pedido<b>{{ totalLineas }} productos</b></div>
            <div class="v">{{ money(total) }}</div>
            <button class="cta" :disabled="enviando || !puedeCrear" @click="guardar()">{{ enviando ? 'Guardando…' : (esNuevo ? 'Crear pedido' : 'Guardar cambios') }}</button>
            <p v-if="hayExceso" class="err">Hay productos que superan el stock disponible. Ajusta las cantidades en rojo.</p>
            <p v-if="error" class="err">{{ error }}</p>
          </div>
        </div>
        <div class="col">
          <div class="eyebrow">
            <span>Productos</span>
            <button class="scan-b" type="button" @click="mostrarScan = true"><svg viewBox="0 0 24 24"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M3 12h18"/></svg>Escanear</button>
          </div>
          <label class="buscar-producto">
            Buscar producto
            <input v-model="buscar" type="search" class="inp" placeholder="Nombre, categoría o código (mínimo 3 caracteres)">
          </label>
          <p v-if="!productosFiltrados.length" class="muted">No hay productos que coincidan con la búsqueda.</p>
          <div v-for="p in productosFiltrados" :key="p.id" class="prod" :class="{ flash: resaltado === p.id, excede: excede(p) }" :ref="(el) => setProdRef(p.id, el)">
            <div class="top">
              <div class="emoji"><svg class="pkg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.5l9-4.5 9 4.5v9l-9 4.5-9-4.5v-9z"/><path d="M3 7.5l9 4.5 9-4.5"/><path d="M12 12v9"/></svg></div>
              <div class="meta">
                <div class="nm">{{ p.nombre }}</div>
                <div class="pr">
                  <template v-if="unidad[p.id] === 'caja'">{{ money(precioUnidad(p.id)) }} / caja · {{ (cant[p.id]||0) * factor(p) }} pzas · almacén {{ fmt(p.stockAlmacen) }}</template>
                  <template v-else>{{ money(precioUnidad(p.id)) }} / pza · almacén {{ fmt(p.stockAlmacen) }}</template>
                </div>
              </div>
              <div class="stepper">
                <button @click="dec(p.id)" :disabled="(cant[p.id]||0)<=0">−</button>
                <input class="q" type="number" min="0" inputmode="numeric" :value="cant[p.id] || 0" @input="setCant(p.id, $event.target.value)" @focus="$event.target.select()">
                <button @click="inc(p.id)">+</button>
              </div>
            </div>
            <div v-if="p.vendePorCaja || factoresOriginales[p.id]" class="uni">
              <button :class="{ on: unidad[p.id] !== 'caja' }" @click="setUnidad(p.id, 'pza')">Pieza</button>
              <button :class="{ on: unidad[p.id] === 'caja' }" @click="setUnidad(p.id, 'caja')">Caja ({{ factor(p) }})</button>
            </div>
            <PrecioEspecial v-if="(cant[p.id] || 0) > 0" v-model="preciosEspeciales[p.id]"
              :original="precioCatalogo(p.id)" :producto="p.nombre" :unidad="unidad[p.id] === 'caja' ? 'caja' : 'pieza'" :disabled="enviando" />
            <div v-if="excede(p)" class="warn">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>
              <span v-if="unidad[p.id] === 'caja'">Solo caben {{ maxCajas(p) }} caja(s) ({{ fmt(p.stockAlmacen) }} pzas en almacén)</span>
              <span v-else>Solo hay {{ fmt(p.stockAlmacen) }} en almacén</span>
            </div>
          </div>
        </div>
      </div>
    </template>

    <transition name="fadem"><div v-if="scanMsg" class="scanmsg">{{ scanMsg }}</div></transition>
    <BarcodeScanner :show="mostrarScan" continuo @scan="onScan" @close="mostrarScan = false" />

    <ExitoOverlay :show="exito" :titulo="exitoTit" :subtitulo="exitoSub" :chips="exitoChips" :detalle="exitoDetalle" cta-texto="Ver pedidos" @done="salir" />
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import http from '@/api/http'
import { listarPaginas } from '@/api/listarPaginas'
import ExitoOverlay from '@/components/ExitoOverlay.vue'
import BarcodeScanner from '@/components/BarcodeScanner.vue'
import BuscadorSelect from '@/components/BuscadorSelect.vue'
import PrecioEspecial from '@/components/PrecioEspecial.vue'
import { precioAplicado, precioEspecialValido, datosPrecioEspecial, cargarPrecioEspecial } from '@/utils/precioEspecial'
import { importeLinea, sumarImportes } from '@/utils/dinero'
import { useBusqueda, coincideBusqueda } from '@/composables/useBusqueda'

const emit = defineEmits(['ctx'])
const route = useRoute()
const router = useRouter()
const esNuevo = computed(() => route.name === 'pedido-nuevo')
const clientes = ref([]), repartidores = ref([]), productos = ref([])
const { buscar, termino } = useBusqueda()
const productosFiltrados = computed(() => productos.value.filter(p =>
  coincideBusqueda(termino.value, p.nombre, p.codigoBarras, p.categoria, p.proveedorNombre)))
const clienteId = ref(null), repartidorId = ref(null)
const cant = reactive({})
const preciosEspeciales = reactive({})
const preciosOriginales = reactive({})
const lineasExistentes = reactive({})
const presentacionesOriginales = reactive({})
const factoresOriginales = reactive({})
const unidad = reactive({})  // productoId -> 'pza' | 'caja'
const cargando = ref(true), enviando = ref(false), error = ref('')
const exito = ref(false), exitoChips = ref([]), exitoDetalle = ref([]), exitoSub = ref(''), exitoTit = ref('')
const mostrarScan = ref(false)
const scanMsg = ref('')
const resaltado = ref(null)
const prodRefs = {}

const money = (n) => '$' + Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 0 })
const fmt = (n) => Number(n || 0).toLocaleString('es-MX')
const productoMap = computed(() => Object.fromEntries(productos.value.map((p) => [p.id, p])))
function precioCatalogo(id) {
  const p = productoMap.value[id]
  if (!p) return 0
  return presentacionesOriginales[id] === (unidad[id] || 'pza') && preciosOriginales[id] != null
    ? preciosOriginales[id]
    : (unidad[id] === 'caja' ? p.precioCaja : p.precioVenta)
}
function precioUnidad(id) { return precioAplicado(precioCatalogo(id), preciosEspeciales[id]) }
const total = computed(() => sumarImportes(Object.entries(cant).map(([id, q]) => importeLinea(q || 0, precioUnidad(id)))))
const totalLineas = computed(() => Object.values(cant).reduce((s, q) => s + (q || 0), 0))

// ---- stock / exceso ----
function factor(p) { return factoresOriginales[p.id] ?? ((p.vendePorCaja && p.piezasPorCaja > 0) ? p.piezasPorCaja : 1) }
// piezas requeridas de un producto según su unidad actual
function piezasReq(p) { const q = cant[p.id] || 0; return unidad[p.id] === 'caja' ? q * factor(p) : q }
function maxCajas(p) { return Math.floor((p.stockAlmacen || 0) / factor(p)) }
function excede(p) { return piezasReq(p) > (p.stockAlmacen || 0) }
const hayExceso = computed(() => productos.value.some((p) => excede(p)))

const puedeCrear = computed(() => clienteId.value && repartidorId.value && totalLineas.value > 0 && !hayExceso.value &&
  Object.entries(cant).filter(([, q]) => q > 0).every(([id]) => precioEspecialValido(preciosEspeciales[id])))

function inc(id) { cant[id] = (cant[id] || 0) + 1 }
function dec(id) { if (cant[id] > 0) cant[id]-- }
function setCant(id, val) {
  let n = parseInt(String(val).replace(/[^\d]/g, ''), 10)
  if (isNaN(n) || n < 0) n = 0
  cant[id] = n
}
function autoRepartidor() { const c = clientes.value.find((x) => x.id === clienteId.value); if (c?.repartidorId) repartidorId.value = c.repartidorId }
function salir() { router.replace('/panel/pedidos') }
function setProdRef(id, el) { if (el) prodRefs[id] = el }
function setUnidad(id, u) {
  if ((unidad[id] || 'pza') === u) return
  unidad[id] = u
  delete preciosEspeciales[id]
}

function normCod(x) { return String(x || '').replace(/\s/g, '') }
async function onScan(code) {
  const p = productos.value.find((x) => x.codigoBarras && normCod(x.codigoBarras) === normCod(code))
  if (!p) { scanMsg.value = `Código ${code} no está en el catálogo`; setTimeout(() => { scanMsg.value = '' }, 2500); return }
  buscar.value = ''
  if (!cant[p.id]) cant[p.id] = 1            // lo agrega en 1; tú ajustas la cantidad
  scanMsg.value = `Agregado: ${p.nombre} — ajusta la cantidad`
  setTimeout(() => { scanMsg.value = '' }, 2500)
  resaltado.value = p.id
  setTimeout(() => { if (resaltado.value === p.id) resaltado.value = null }, 1500)
  await nextTick()
  prodRefs[p.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

async function guardar() {
  if (!puedeCrear.value) return
  enviando.value = true; error.value = ''
  const lineas = Object.entries(cant).filter(([, q]) => q > 0).map(([productoId, cantidad]) => ({
    productoId: Number(productoId), cantidad, esCaja: unidad[productoId] === 'caja',
    ...datosPrecioEspecial(preciosEspeciales[productoId]),
    ...(!esNuevo.value ? {
      pedidoLineaId: presentacionesOriginales[productoId] === (unidad[productoId] || 'pza') ? lineasExistentes[productoId] : undefined,
      precioEspecial: !!preciosEspeciales[productoId]
    } : {})
  }))
  try {
    const body = { clienteId: clienteId.value, repartidorId: repartidorId.value, esVentaLibre: false, lineas }
    if (esNuevo.value) await http.post('/pedidos', body)
    else await http.put(`/pedidos/${route.params.id}`, body)
    const cli = clientes.value.find((c) => c.id === clienteId.value)
    const rep = repartidores.value.find((r) => r.id === repartidorId.value)
    exitoChips.value = lineas.map((l) => `${l.cantidad} ${l.esCaja ? 'caja(s) ' : ''}${productoMap.value[l.productoId]?.nombre || ''}`)
    exitoDetalle.value = [{ k: 'Cliente', v: cli?.nombre || '' }, { k: 'Repartidor', v: rep?.nombre || '' }, { k: 'Total', v: money(total.value) }]
    exitoTit.value = esNuevo.value ? 'Pedido creado' : 'Pedido actualizado'
    exitoSub.value = esNuevo.value ? 'Listo para entregar' : (cli?.nombre || '')
    exito.value = true
  } catch (e) { error.value = e.response?.data?.mensaje || 'No se pudo guardar el pedido.' }
  finally { enviando.value = false }
}
async function cargar() {
  cargando.value = true
  try {
    const [cl, rp, pr] = await Promise.all([listarPaginas('/clientes'), http.get('/usuarios/repartidores'), listarPaginas('/productos')])
    clientes.value = cl; repartidores.value = rp.data; productos.value = pr
    if (!esNuevo.value) {
      const { data } = await http.get(`/pedidos/${route.params.id}`)
      clienteId.value = data.clienteId; repartidorId.value = data.repartidorId
      // Si la línea se vendió por caja, se vuelve a mostrar en cajas (no en las piezas
      // sueltas en las que vive guardada), igual que como se capturó originalmente.
      data.lineas.forEach((l) => {
        if (l.esCaja && l.piezasPorCaja > 0) { unidad[l.productoId] = 'caja'; cant[l.productoId] = l.cantidadPedida / l.piezasPorCaja }
        else cant[l.productoId] = l.cantidadPedida
        if (l.precioOriginal != null) preciosOriginales[l.productoId] = l.precioOriginal
        preciosEspeciales[l.productoId] = cargarPrecioEspecial(l)
        lineasExistentes[l.productoId] = l.id
        presentacionesOriginales[l.productoId] = l.esCaja ? 'caja' : 'pza'
        if (l.esCaja && l.piezasPorCaja > 0) factoresOriginales[l.productoId] = l.piezasPorCaja
      })
    } else if (route.query.clienteId) {
      const qCliId = Number(route.query.clienteId)
      if (qCliId) {
        let cli = clientes.value.find((c) => c.id === qCliId)
        if (!cli) {
          try {
            const { data } = await http.get(`/clientes/${qCliId}`)
            if (data) {
              clientes.value.unshift(data)
              cli = data
            }
          } catch { /* continuar */ }
        }
        if (cli) {
          clienteId.value = cli.id
          if (cli.repartidorId) {
            repartidorId.value = cli.repartidorId
          }
        }
      }
    }
  } catch (e) { error.value = 'No se pudieron cargar los datos.' }
  finally { cargando.value = false }
}
onMounted(() => { emit('ctx', { titulo: esNuevo.value ? 'Nuevo pedido' : 'Editar pedido', sub: '', back: '/panel/pedidos' }); cargar() })
</script>

<style scoped>
.muted { color: var(--muted); margin-top: 24px; }
.buscar-producto { display: grid; gap: 8px; font-size: 13px; font-weight: 700; }
.err { color: var(--clay); font-size: 13px; font-weight: 600; margin-top: 10px; }
.form { display: grid; grid-template-columns: 1fr 1.2fr; gap: 16px; align-items: start; }
.col { display: flex; flex-direction: column; gap: 11px; }
.eyebrow { font-family: "Bricolage Grotesque"; font-weight: 700; font-size: 11.5px; letter-spacing: .13em; text-transform: uppercase; color: var(--muted); margin: 4px 2px 4px; display: flex; align-items: center; justify-content: space-between; }
.scan-b { display: flex; align-items: center; gap: 7px; border: 1px solid var(--line); background: var(--pine-tint); color: var(--pine-deep); border-radius: 10px; padding: 7px 12px; font-family: "Bricolage Grotesque"; font-weight: 700; font-size: 12px; letter-spacing: 0; text-transform: none; cursor: pointer; }
.scan-b svg { width: 17px; height: 17px; stroke: var(--pine); fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.field { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 14px; box-shadow: var(--shadow); }
/* El BuscadorSelect ocupa todo el ancho del campo en el editor */
.field :deep(.ss) { width: 100%; }
.field :deep(.ss-btn) { width: 100%; min-width: 0; }
.field :deep(.ss-pop) { width: 100%; }
.fl { font-size: 11.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); margin-bottom: 9px; }
.inp { width: 100%; border: 1px solid var(--line); background: var(--paper); border-radius: 11px; padding: 12px 13px; font-family: "Hanken Grotesk"; font-size: 15px; font-weight: 600; color: var(--ink); }
.sel { appearance: none; -webkit-appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%237C8A82' stroke-width='2.4' stroke-linecap='round'%3E%3Cpath d='M4 6l4 4 4-4'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 14px center; }
.totcard { background: var(--surface); border: 1px solid var(--line); border-radius: 18px; padding: 16px; box-shadow: var(--shadow); position: sticky; top: 0; }
.totcard .k { font-size: 12.5px; color: var(--muted); font-weight: 600; }
.totcard .k b { display: block; color: var(--ink); font-size: 11px; font-weight: 600; margin-top: 1px; }
.totcard .v { font-family: "Bricolage Grotesque"; font-weight: 700; font-size: 30px; letter-spacing: -.02em; font-variant-numeric: tabular-nums; margin: 6px 0 12px; }
.cta { width: 100%; background: var(--pine); color: #fff; border: none; border-radius: 14px; padding: 15px; font-family: "Bricolage Grotesque"; font-weight: 700; font-size: 15px; cursor: pointer; box-shadow: 0 12px 22px -12px rgba(14,92,74,.8); }
.cta:disabled { opacity: .5; }
.prod { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 12px 14px; box-shadow: var(--shadow); transition: background .3s, border-color .3s; }
.prod .top { display: flex; align-items: center; gap: 12px; }
.uni { display: flex; gap: 6px; margin-top: 10px; }
.uni button { flex: 1; border: 1px solid var(--line); background: var(--paper); color: var(--muted); border-radius: 9px; padding: 7px; font-family: "Bricolage Grotesque"; font-weight: 700; font-size: 12px; cursor: pointer; }
.uni button.on { background: var(--pine); color: #fff; border-color: var(--pine); }
.prod.flash { background: var(--pine-tint); border-color: var(--pine); }
.prod.excede { border-color: var(--clay); }
.warn { display: flex; align-items: center; gap: 7px; margin-top: 10px; padding-top: 10px; border-top: 1px dashed var(--clay-soft); color: var(--clay); font-size: 12px; font-weight: 700; }
.warn svg { width: 15px; height: 15px; stroke: var(--clay); fill: none; flex: 0 0 auto; }
.emoji { width: 42px; height: 42px; border-radius: 12px; background: var(--paper-2); display: grid; place-items: center; flex: 0 0 auto; color: var(--ink-soft); }
.emoji svg { width: 22px; height: 22px; }
.meta { flex: 1; min-width: 0; }
.meta .nm { font-weight: 700; font-size: 14.5px; }
.meta .pr { font-size: 12.5px; color: var(--muted); font-weight: 600; margin-top: 1px; }
.stepper { display: flex; align-items: center; background: var(--paper); border: 1px solid var(--line); border-radius: 12px; overflow: hidden; flex: 0 0 auto; }
.stepper button { width: 32px; height: 34px; border: none; background: transparent; font-size: 19px; color: var(--pine); cursor: pointer; font-weight: 600; display: grid; place-items: center; }
.stepper button:disabled { color: #C7CFC9; }
.stepper .q { width: 50px; height: 34px; min-width: 50px; text-align: center; border: none; background: transparent; outline: none; font-family: "Bricolage Grotesque"; font-weight: 700; font-size: 15px; color: var(--ink); -moz-appearance: textfield; }
.stepper .q::-webkit-outer-spin-button, .stepper .q::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.scanmsg { position: fixed; left: 50%; transform: translateX(-50%); bottom: 30px; z-index: 4500; background: var(--ink); color: #fff; border-radius: 12px; padding: 10px 16px; font-family: "Bricolage Grotesque"; font-weight: 700; font-size: 13.5px; box-shadow: 0 12px 24px -10px rgba(0,0,0,.5); }
.fadem-enter-active, .fadem-leave-active { transition: opacity .2s; } .fadem-enter-from, .fadem-leave-to { opacity: 0; }
@media (max-width: 860px) { .form { grid-template-columns: 1fr; } .totcard { position: static; } }
</style>
