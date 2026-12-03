<template>
  <CrmDialog :open="estado.visible" :dismissible="false" labelledby="relogin-titulo" describedby="relogin-desc">
    <form class="relogin" novalidate @submit.prevent="continuar">
      <h2 id="relogin-titulo">Tu sesión expiró</h2>
      <p id="relogin-desc">Escribe tu contraseña para continuar. Lo que estabas capturando se conserva y se enviará al entrar.</p>
      <label class="fl" for="relogin-email">Usuario</label>
      <input id="relogin-email" class="in" :value="estado.email" readonly>
      <label class="fl" for="relogin-pass">Contraseña</label>
      <input id="relogin-pass" ref="passRef" class="in" v-model="password" type="password" autocomplete="current-password" :disabled="cargando" data-initial-focus>
      <p v-if="error" class="err" role="alert">{{ error }}</p>
      <div class="crm-dialog-actions">
        <button type="button" class="crm-button" :disabled="cargando" @click="salir">Salir</button>
        <button type="submit" class="crm-button primary" :disabled="cargando || !password">{{ cargando ? 'Entrando…' : 'Continuar' }}</button>
      </div>
    </form>
  </CrmDialog>
</template>

<script setup>
import { ref, watch } from 'vue'
import CrmDialog from '@/components/CrmDialog.vue'
import { useAuthStore } from '@/stores/auth'
import { reautenticacion as estado, terminarReautenticacion } from '@/services/reautenticacion'

const auth = useAuthStore()
const password = ref('')
const cargando = ref(false)
const error = ref('')

watch(() => estado.visible, (v) => { if (v) { password.value = ''; error.value = '' } })

async function continuar() {
  if (!password.value || cargando.value) return
  cargando.value = true
  error.value = ''
  try {
    await auth.login(estado.email, password.value)
    terminarReautenticacion(true)
  } catch (e) {
    error.value = e.response?.status === 401 ? 'Contraseña incorrecta.' : 'No se pudo conectar. Revisa tu internet e inténtalo de nuevo.'
  } finally {
    cargando.value = false
  }
}

function salir() { terminarReautenticacion(false) }
</script>

<style scoped>
.relogin h2 { font-family: "Bricolage Grotesque"; font-size: 21px; font-weight: 800; margin: 0 0 6px; color: var(--ink); }
.relogin p { font-size: 13.5px; line-height: 1.5; color: var(--ink-soft); margin: 0 0 16px; }
.fl { display: block; font-size: 11.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); margin: 10px 0 6px; }
.in { width: 100%; border: 1px solid var(--line); background: var(--paper); border-radius: 11px; padding: 12px 13px; font-size: 15px; font-weight: 600; color: var(--ink); }
.in[readonly] { color: var(--muted); }
.err { color: var(--clay); font-size: 13px; font-weight: 600; margin: 10px 0 0; }
</style>
