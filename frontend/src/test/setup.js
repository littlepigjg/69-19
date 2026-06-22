import '@testing-library/jest-dom'

globalThis.matchMedia = globalThis.matchMedia || function () {
  return {
    matches: false,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }
}

globalThis.ResizeObserver = globalThis.ResizeObserver || class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || function (cb) {
  return setTimeout(cb, 16)
}
globalThis.cancelAnimationFrame = globalThis.cancelAnimationFrame || function (id) {
  return clearTimeout(id)
}
