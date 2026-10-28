import { quitarDescuentoDeLaDireccion, reiniciarDescuentoAlCargar } from "./descuentoAlCargar"

const almacen = (datos) => {
  const m = new Map(Object.entries(datos))
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), removeItem: (k) => m.delete(k), has: (k) => m.has(k) }
}

describe("reiniciar el descuento al cargar la pagina", () => {
  const DATOS = { descuentoLinkPublico: '{"codigo":"ABC"}', descuentoVentaSel: '{"codigo":"ABC"}' }

  test("sin ?desc= en la direccion se borra el descuento del link / codigo", () => {
    const s = almacen(DATOS)
    reiniciarDescuentoAlCargar({ search: "" }, s)
    expect(s.has("descuentoLinkPublico")).toBe(false)
    expect(s.has("descuentoVentaSel")).toBe(false)
  })

  test("con ?desc= se deja (el link lo vuelve a aplicar)", () => {
    const s = almacen(DATOS)
    reiniciarDescuentoAlCargar({ search: "?desc=ABC" }, s)
    expect(s.has("descuentoLinkPublico")).toBe(true)
  })

  test("el descuento que eligio un vendedor (con id) no se toca", () => {
    const s = almacen({ descuentoVentaSel: '{"id":4,"porcentaje":10}' })
    reiniciarDescuentoAlCargar({ search: "" }, s)
    expect(s.has("descuentoVentaSel")).toBe(true)
  })

  test("sin sessionStorage no falla", () => {
    expect(() => reiniciarDescuentoAlCargar({ search: "" }, { removeItem: () => { throw new Error("bloqueado") } })).not.toThrow()
  })
})

describe("quitar ?desc= de la direccion", () => {
  test("deja el resto de la direccion igual (otros parametros y #evento)", () => {
    const historial = { state: { a: 1 }, replaceState: jest.fn() }
    quitarDescuentoDeLaDireccion({ href: "https://t-ickets.com/?desc=ABC&utm=1#4K93VK" }, historial)
    expect(historial.replaceState).toHaveBeenCalledWith({ a: 1 }, "", "/?utm=1#4K93VK")
  })

  test("sin ?desc= no toca nada", () => {
    const historial = { state: null, replaceState: jest.fn() }
    quitarDescuentoDeLaDireccion({ href: "https://t-ickets.com/#4K93VK" }, historial)
    expect(historial.replaceState).not.toHaveBeenCalled()
  })
})
