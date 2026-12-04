<template>
  <CrmDialog :open="!!modelValue" labelledby="error-aviso-t" describedby="error-aviso-m" @close="cerrar">
    <div class="error-aviso">
      <div class="ea-ic"><CrmIcon name="alert" /></div>
      <h2 id="error-aviso-t">{{ titulo }}</h2>
      <p id="error-aviso-m">{{ modelValue }}</p>
      <div class="crm-dialog-actions">
        <button class="crm-button primary" data-initial-focus @click="cerrar">Entendido</button>
      </div>
    </div>
  </CrmDialog>
</template>
<script setup>
// Muestra en un modal el error de la pantalla para que no quede escondido al final de una lista.
// Uso: <ErrorAviso v-model="error" />  (al cerrarlo limpia el error)
import CrmDialog from '@/components/CrmDialog.vue'
import CrmIcon from '@/components/CrmIcon.vue'
defineProps({ modelValue: { type: String, default: '' }, titulo: { type: String, default: 'No se pudo completar' } })
const emit = defineEmits(['update:modelValue'])
function cerrar() { emit('update:modelValue', '') }
</script>
<style scoped>
.error-aviso { text-align: center; }
.ea-ic { width: 56px; height: 56px; border-radius: 16px; display: grid; place-items: center; margin: 0 auto 18px; background: var(--clay-soft); color: var(--clay); }
.ea-ic :deep(svg) { width: 28px; height: 28px; }
h2 { font-size: 21px; margin: 0; font-weight: 700; }
p { font-size: 14px; color: var(--ink-soft); line-height: 1.65; margin: 9px 0 0; }
.crm-dialog-actions { justify-content: stretch; }
.crm-dialog-actions button { flex: 1; }
</style>
