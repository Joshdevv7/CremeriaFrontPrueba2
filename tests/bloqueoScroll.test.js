import test from 'node:test'
import assert from 'node:assert/strict'
import { bloquearScroll, liberarScroll, scrollBloqueado, vBloquearScroll } from '../src/utils/bloqueoScroll.js'

test('el fondo sigue bloqueado hasta que se cierra el último modal', () => {
  bloquearScroll(); bloquearScroll()
  liberarScroll()
  assert.equal(scrollBloqueado(), true)
  liberarScroll()
  assert.equal(scrollBloqueado(), false)
  liberarScroll()
  assert.equal(scrollBloqueado(), false)
})

test('la directiva sigue el valor y libera al desmontarse', () => {
  const el = {}
  vBloquearScroll.mounted(el, { value: false })
  assert.equal(scrollBloqueado(), false)
  vBloquearScroll.updated(el, { value: true })
  vBloquearScroll.updated(el, { value: true })
  assert.equal(scrollBloqueado(), true)
  vBloquearScroll.unmounted(el)
  assert.equal(scrollBloqueado(), false)
  vBloquearScroll.mounted(el, { value: undefined })
  assert.equal(scrollBloqueado(), true)
  vBloquearScroll.unmounted(el)
  assert.equal(scrollBloqueado(), false)
})
