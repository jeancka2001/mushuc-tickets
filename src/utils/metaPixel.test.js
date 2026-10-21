jest.mock("./index", () => ({ AxioBoleteria: { get: jest.fn() } }))
jest.mock("./DatosUsuarioLocalStorag", () => ({ clienteInfo: jest.fn(() => null) }))

const { AxioBoleteria } = require("./index")
const { clienteInfo } = require("./DatosUsuarioLocalStorag")

const CONSENTIMIENTO = "tickets_cookies_consent"
const aceptar = (si = true) => localStorage.setItem(CONSENTIMIENTO, JSON.stringify({ analitica: si }))
const configActiva = () => AxioBoleteria.get.mockResolvedValue({ data: { success: true, activo: true, pixelId: "123456789012345" } })
const configApagada = () => AxioBoleteria.get.mockResolvedValue({ data: { success: true, activo: false, pixelId: null } })

// El modulo guarda estado (pixel ya cargado): cada test lo carga de nuevo
let meta
beforeEach(() => {
  jest.clearAllMocks()
  localStorage.clear()
  sessionStorage.clear()
  delete window.fbq
  delete window._fbq
  document.head.innerHTML = "<script></script>"
  window.history.pushState({}, "", "/")
  clienteInfo.mockReturnValue(null)
  jest.isolateModules(() => { meta = require("./metaPixel") })
})

const llamadasFbq = () => (window.fbq && window.fbq.queue ? window.fbq.queue.map((a) => Array.from(a)) : [])

test("sin permiso de cookies no pide la config ni carga nada", async () => {
  configActiva()
  expect(await meta.iniciarMetaPixel()).toBe(false)
  meta.eventoMeta("ViewContent", { content_ids: ["X"] })
  expect(AxioBoleteria.get).not.toHaveBeenCalled()
  expect(window.fbq).toBeUndefined()
  expect(await meta.datosCompraMeta()).toBeNull()
})

test("con permiso pero sin pixel configurado en el backend (como queda al desplegar): no carga nada", async () => {
  aceptar()
  configApagada()
  expect(await meta.iniciarMetaPixel()).toBe(false)
  expect(window.fbq).toBeUndefined()
  expect(await meta.datosCompraMeta()).toBeNull()
})

test("con permiso y pixel: carga el script de Meta, init + PageView, y luego los eventos", async () => {
  aceptar()
  configActiva()
  expect(await meta.iniciarMetaPixel()).toBe(true)
  expect(document.querySelector("script[src*='connect.facebook.net']")).toBeTruthy()
  meta.metaVerEvento({ codigoEvento: "ANUEL1", nombreConcierto: "ANUEL AA" })
  const q = llamadasFbq()
  // Sin eventos automaticos de Meta, y antes del init
  const iAuto = q.findIndex((a) => a[0] === "set" && a[1] === "autoConfig")
  expect(q[iAuto]).toEqual(["set", "autoConfig", false, "123456789012345"])
  expect(iAuto).toBeLessThan(q.findIndex((a) => a[0] === "init"))
  expect(q).toContainEqual(["init", "123456789012345"])
  expect(q).toContainEqual(["track", "PageView"])
  expect(q).toContainEqual(["track", "ViewContent", { content_ids: ["ANUEL1"], content_name: "ANUEL AA", content_type: "product", currency: "USD" }])
})

test("eventos antes de que termine de cargar quedan en cola y se envian al cargar", async () => {
  aceptar()
  configActiva()
  meta.metaIniciarCompra({ codigoEvento: "E1", nombreConcierto: "Evento" }, [{ localidad: "VIP", cantidad: 2, valor: "25" }])
  await meta.iniciarMetaPixel()
  const q = llamadasFbq()
  expect(q).toContainEqual(["track", "AddToCart", expect.objectContaining({ num_items: 2, value: 50, currency: "USD" })])
  expect(q).toContainEqual(["track", "InitiateCheckout", expect.objectContaining({ contents: [{ id: "E1-VIP", quantity: 2 }] })])
})

test("nunca en el panel: ni con sesion de admin/vendedor ni en rutas /admin", async () => {
  aceptar()
  configActiva()
  clienteInfo.mockReturnValue({ id: 3, perfil: "vendedores" })
  expect(await meta.iniciarMetaPixel()).toBe(false)
  clienteInfo.mockReturnValue(null)
  window.history.pushState({}, "", "/admin/Reporte/1")
  expect(await meta.iniciarMetaPixel()).toBe(false)
  expect(window.fbq).toBeUndefined()
})

test("datos para la compra: fbp/fbc de las cookies o el fbclid del anuncio guardado en la sesion", async () => {
  window.history.pushState({}, "", "/?fbclid=ABC123")
  jest.isolateModules(() => { meta = require("./metaPixel") }) // al cargar recuerda el fbclid
  window.history.pushState({}, "", "/")
  aceptar()
  configActiva()
  document.cookie = "_fbp=fb.1.111.222"
  const datos = await meta.datosCompraMeta()
  expect(datos.fbp).toBe("fb.1.111.222")
  expect(datos.fbc).toMatch(/^fb\.1\.\d+\.ABC123$/)
  expect(datos.url).toBe("http://localhost/")
  document.cookie = "_fbp=; expires=Thu, 01 Jan 1970 00:00:00 GMT"
})

test("si el cliente rechaza las cookies despues, se revoca el permiso en Meta", async () => {
  aceptar()
  configActiva()
  await meta.iniciarMetaPixel()
  aceptar(false)
  meta.actualizarConsentimientoMeta(false)
  expect(llamadasFbq()).toContainEqual(["consent", "revoke"])
  meta.eventoMeta("ViewContent", {})
  expect(llamadasFbq().filter(([, ev]) => ev === "ViewContent")).toHaveLength(0)
})
