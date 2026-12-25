// Minimal DOM for local flight tests, without WebGL.
import { registerHooks } from 'node:module'
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'three')
      return { url: new URL('../three.module.js', import.meta.url).href, shortCircuit: true }
    return next(specifier, context)
  },
})
const element = () => ({
  addEventListener() {},
  getContext: () => ({}),
  style: { setProperty() {} },
  classList: { toggle() {}, remove() {}, add() {} },
  replaceChildren() {},
  append() {},
  setAttribute() {},
  firstElementChild: {},
})
const elements = {}
globalThis.document = {
  querySelectorAll: () => [],
  getElementById: (id) => (elements[id] ??= element()),
  createElement: element,
  createElementNS: element,
}
