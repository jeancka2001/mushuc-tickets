jest.mock("./index", () => ({ AxioBoleteria: { get: jest.fn() } }))
jest.mock("./DatosUsuarioLocalStorag", () => ({ clienteInfo: jest.fn(() => null) }))

const { AxioBoleteria } = require("./index")
const { clienteInfo } = require("./DatosUsuarioLocalStorag")

const CONSENTIMIENTO = "tickets_cookies_consent"
const GENERAL = "123456789012345"
const ANUEL_META = "999188486531738"
const ANUEL_TIKTOK = "DBCJ7GRC77U0O9VIJ5N0"
const aceptar = (si = true) => localStorage.setItem(CONSENTIMIENTO, JSON.stringify({ analitica: si }))
const TIKTOK_GENERAL = "CGENERAL1234567890AB"
const config = ({ general = GENERAL, tiktokGeneral = null, eventos = {} } = {}) =>
  AxioBoleteria.get.mockResolvedValue({ data: { success: true, activo: !!general, pixelId: general, tiktokPixelId: tiktokGeneral, eventos } })
const conAnuel = (general = GENERAL) => config({ general, eventos: { ANUEL1: { meta: [ANUEL_META], tiktok: [ANUEL_TIKTOK] } } })

// El modulo guarda estado (pixeles ya cargados): cada test lo carga de nuevo
let meta
beforeEach(() => {
  jest.clearAllMocks()
  localStorage.clear()
  sessionStorage.clear()
  delete window.fbq
  delete window._fbq
  delete window.ttq
  document.head.innerHTML = "<script></script>"
  window.history.pushState({}, "", "/")
  clienteInfo.mockReturnValue(null)
  jest.isolateModules(() => { meta = require("./metaPixel") })
})

const fbq = () => (window.fbq && window.fbq.queue ? window.fbq.queue.map((a) => Array.from(a)) : [])
const enviadosA = (id) => fbq().filter((a) => a[0] === "trackSingle" && a[1] === id).map((a) => a[2])
const tiktok = (id) => (window.ttq && window.ttq._i && window.ttq._i[id] ? window.ttq._i[id].map((a) => Array.from(a)) : [])
const esperar = () => new Promise((r) => setTimeout(r, 0))

test("sin permiso de cookies no pide la config ni carga nada", async () => {
  conAnuel()
  expect(await meta.iniciarMetaPixel()).toBe(false)
  meta.metaVerEvento({ codigoEvento: "ANUEL1", nombreConcierto: "ANUEL AA" })
  await esperar()
  expect(AxioBoleteria.get).not.toHaveBeenCalled()
  expect(window.fbq).toBeUndefined()
  expect(window.ttq).toBeUndefined()
  expect(await meta.datosCompraMeta("ANUEL1")).toBeNull()
})

test("con permiso pero sin ningun pixel configurado (como queda al desplegar): no carga nada", async () => {
  aceptar()
  config({ general: null })
  expect(await meta.iniciarMetaPixel()).toBe(false)
  expect(window.fbq).toBeUndefined()
  expect(await meta.datosCompraMeta("ANUEL1")).toBeNull()
})

test("pixel general: script de Meta, sin eventos automaticos (antes del init) y PageView solo a ese pixel", async () => {
  aceptar()
  config()
  expect(await meta.iniciarMetaPixel()).toBe(true)
  expect(document.querySelector("script[src*='connect.facebook.net']")).toBeTruthy()
  const q = fbq()
  const iAuto = q.findIndex((a) => a[0] === "set" && a[1] === "autoConfig")
  expect(q[iAuto]).toEqual(["set", "autoConfig", false, GENERAL])
  expect(iAuto).toBeLessThan(q.findIndex((a) => a[0] === "init"))
  expect(enviadosA(GENERAL)).toEqual(["PageView"])
  expect(window.ttq).toBeUndefined() // TikTok no se carga si no hay pixel de TikTok para esa pagina
})

test("pixel del concierto: abrir Anuel le llega a su Meta y su TikTok; abrir otro concierto no", async () => {
  aceptar()
  conAnuel()
  await meta.iniciarMetaPixel()
  meta.metaVerEvento({ codigoEvento: "OTRO", nombreConcierto: "Otro" })
  await esperar()
  expect(enviadosA(ANUEL_META)).toEqual([])
  meta.metaVerEvento({ codigoEvento: "anuel1", nombreConcierto: "ANUEL AA" })
  await esperar()
  expect(enviadosA(ANUEL_META)).toEqual(["PageView", "ViewContent"])
  expect(enviadosA(GENERAL)).toEqual(["PageView", "ViewContent", "ViewContent"]) // el general recibe todo
  expect(tiktok(ANUEL_TIKTOK).map((a) => a[0])).toEqual(["page", "track"])
  expect(tiktok(ANUEL_TIKTOK)[1]).toEqual(["track", "ViewContent", expect.objectContaining({ content_type: "product", currency: "USD" })])
})

test("llega desde un anuncio de Anuel (?evento=ANUEL1): PageView tambien a sus pixeles", async () => {
  window.history.pushState({}, "", "/?evento=ANUEL1")
  aceptar()
  conAnuel(null) // sin pixel general
  expect(await meta.iniciarMetaPixel()).toBe(true)
  expect(enviadosA(ANUEL_META)).toEqual(["PageView"])
  expect(tiktok(ANUEL_TIKTOK).map((a) => a[0])).toEqual(["page"])
})

test("pasar a pagar, metodo de pago y orden registrada van al concierto; el Purchase de Meta no sale del navegador", async () => {
  aceptar()
  conAnuel()
  const evento = { codigoEvento: "ANUEL1", nombreConcierto: "ANUEL AA" }
  meta.metaIniciarCompra(evento, [{ localidad: "VIP", cantidad: 2, valor: "25" }])
  meta.metaInfoPago("Transferencia", 52.5, evento)
  meta.metaOrdenRegistrada(evento, 52.5, 501)
  await esperar()
  expect(enviadosA(ANUEL_META)).toEqual(["AddToCart", "InitiateCheckout", "AddPaymentInfo"])
  const addToCart = fbq().find((a) => a[0] === "trackSingle" && a[1] === ANUEL_META && a[2] === "AddToCart")
  expect(addToCart[3]).toMatchObject({ num_items: 2, value: 50, contents: [{ id: "ANUEL1-VIP", quantity: 2 }] })
  const tt = tiktok(ANUEL_TIKTOK).filter((a) => a[0] === "track")
  expect(tt.map((a) => a[1])).toEqual(["AddToCart", "InitiateCheckout", "AddPaymentInfo", "PlaceAnOrder"])
  expect(tt[3][3]).toEqual({ event_id: "compra-501" })
  expect(fbq().some((a) => a.includes("Purchase"))).toBe(false)
})

test("nunca en el panel: ni con sesion de admin/vendedor ni en rutas /admin", async () => {
  aceptar()
  conAnuel()
  clienteInfo.mockReturnValue({ id: 3, perfil: "vendedores" })
  expect(await meta.iniciarMetaPixel()).toBe(false)
  clienteInfo.mockReturnValue(null)
  window.history.pushState({}, "", "/admin/Reporte/1")
  expect(await meta.iniciarMetaPixel()).toBe(false)
  expect(window.fbq).toBeUndefined()
})

test("datos para la compra: con pixel solo del concierto tambien; incluye fbp, fbc del anuncio y la cookie de TikTok", async () => {
  window.history.pushState({}, "", "/?fbclid=ABC123")
  jest.isolateModules(() => { meta = require("./metaPixel") }) // al cargar recuerda el fbclid
  window.history.pushState({}, "", "/")
  aceptar()
  conAnuel(null)
  document.cookie = "_fbp=fb.1.111.222"
  document.cookie = "_ttp=ttp123"
  expect(await meta.datosCompraMeta("OTRO")).toBeNull()
  const datos = await meta.datosCompraMeta("ANUEL1")
  expect(datos).toMatchObject({ fbp: "fb.1.111.222", ttp: "ttp123", url: "http://localhost/" })
  expect(datos.fbc).toMatch(/^fb\.1\.\d+\.ABC123$/)
  document.cookie = "_fbp=; expires=Thu, 01 Jan 1970 00:00:00 GMT"
  document.cookie = "_ttp=; expires=Thu, 01 Jan 1970 00:00:00 GMT"
})

test("si el cliente rechaza las cookies despues, se revoca en Meta y TikTok y no se envia mas", async () => {
  aceptar()
  conAnuel()
  meta.metaVerEvento({ codigoEvento: "ANUEL1", nombreConcierto: "ANUEL AA" })
  await esperar()
  aceptar(false)
  meta.actualizarConsentimientoMeta(false)
  expect(fbq()).toContainEqual(["consent", "revoke"])
  expect(window.ttq.map((a) => Array.from(a))).toContainEqual(["revokeConsent"])
  const antes = fbq().length
  meta.metaVerEvento({ codigoEvento: "ANUEL1", nombreConcierto: "ANUEL AA" })
  await esperar()
  expect(fbq().length).toBe(antes)
})

test("pixel general de TikTok: recibe la visita y los eventos de TODOS los conciertos; el de Anuel solo los suyos", async () => {
  aceptar()
  config({ general: null, tiktokGeneral: TIKTOK_GENERAL, eventos: { ANUEL1: { meta: [], tiktok: [ANUEL_TIKTOK] } } })
  expect(await meta.iniciarMetaPixel()).toBe(true)
  meta.metaVerEvento({ codigoEvento: "OTRO", nombreConcierto: "Otro" })
  meta.metaVerEvento({ codigoEvento: "ANUEL1", nombreConcierto: "ANUEL AA" })
  meta.metaRegistro()
  await esperar()
  const general = tiktok(TIKTOK_GENERAL).map((a) => (a[0] === "track" ? a[1] : a[0]))
  expect(general).toEqual(["page", "ViewContent", "ViewContent", "CompleteRegistration"])
  expect(tiktok(ANUEL_TIKTOK).map((a) => (a[0] === "track" ? a[1] : a[0]))).toEqual(["page", "ViewContent"])
  expect(window.fbq).toBeUndefined() // sin pixel de Meta configurado no se carga Meta
  expect(await meta.datosCompraMeta("OTRO")).toMatchObject({ url: "http://localhost/" })
})
