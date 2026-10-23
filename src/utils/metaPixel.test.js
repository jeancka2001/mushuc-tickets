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

describe("compra pagada mientras el cliente sigue en la pagina", () => {
  afterEach(() => { jest.useRealTimers() })
  // Jest 27 (CRA) no tiene advanceTimersByTimeAsync: se avanza de a 1 s dejando correr las promesas entre pasos
  const avanzar = async (ms) => {
    for (let t = 0; t < ms; t += 1000) {
      jest.advanceTimersByTime(Math.min(1000, ms - t))
      for (let i = 0; i < 20; i++) await Promise.resolve()
    }
  }
  const conEstado = (respuestas) => {
    // la primera llamada GET es la configuracion; las demas, el estado de la compra
    AxioBoleteria.get.mockImplementation(async (url) => {
      if (url === "api/v1/meta/config") return { data: { success: true, activo: true, pixelId: GENERAL, tiktokPixelId: null, eventos: { ANUEL1: { meta: [ANUEL_META], tiktok: [ANUEL_TIKTOK] } } } }
      return { data: respuestas.length > 1 ? respuestas.shift() : respuestas[0] }
    })
  }
  const evento = { codigoEvento: "ANUEL1", nombreConcierto: "ANUEL AA" }

  test("consulta cada 15 s; cuando queda pagada avisa Purchase (Meta) y CompletePayment (TikTok) con el id de la compra, una sola vez", async () => {
    jest.useFakeTimers()
    aceptar()
    conEstado([{ success: true, encontrada: true, pagado: false }, { success: true, encontrada: true, pagado: true }])
    meta.vigilarPagoCompra({ idCompra: 72313, cedula: "0912345678", total: 434.7, evento })
    await avanzar(15000) // 1a consulta: pendiente
    expect(fbq().some((a) => a.includes("Purchase"))).toBe(false)
    await avanzar(15000) // 2a consulta: pagada
    const compras = fbq().filter((a) => a[0] === "trackSingle" && a[2] === "Purchase")
    expect(compras.map((a) => a[1]).sort()).toEqual([ANUEL_META, GENERAL].sort())
    expect(compras[0][4]).toEqual({ eventID: "compra-72313" })
    expect(compras[0][3]).toMatchObject({ value: 434.7, currency: "USD", order_id: "72313" })
    expect(tiktok(ANUEL_TIKTOK).find((a) => a[1] === "CompletePayment")[3]).toEqual({ event_id: "compra-72313" })
    const consultas = AxioBoleteria.get.mock.calls.filter(([url]) => url.includes("estado_compra")).length
    await avanzar(5 * 60 * 1000)
    expect(AxioBoleteria.get.mock.calls.filter(([url]) => url.includes("estado_compra")).length).toBe(consultas) // ya no consulta mas
    expect(AxioBoleteria.get.mock.calls.find(([url]) => url.includes("estado_compra"))[1]).toEqual({ params: { cedula: "0912345678" } })
  })

  test("comprobante aprobado al instante (OCR): la primera consulta es a los 2 s", async () => {
    jest.useFakeTimers()
    aceptar()
    conEstado([{ success: true, encontrada: true, pagado: true }])
    meta.vigilarPagoCompra({ idCompra: 9, cedula: "1", total: 10, evento, inmediato: true })
    await avanzar(2000)
    expect(fbq().some((a) => a[2] === "Purchase")).toBe(true)
  })

  test("despues de 5 minutos consulta cada 60 s, y a los 30 minutos deja de vigilar", async () => {
    jest.useFakeTimers()
    aceptar()
    conEstado([{ success: true, encontrada: true, pagado: false }])
    meta.vigilarPagoCompra({ idCompra: 9, cedula: "1", total: 10, evento })
    const consultas = () => AxioBoleteria.get.mock.calls.filter(([url]) => url.includes("estado_compra")).length
    await avanzar(5 * 60 * 1000)
    expect(consultas()).toBe(20) // cada 15 s
    await avanzar(5 * 60 * 1000)
    expect(consultas()).toBe(25) // cada 60 s
    await avanzar(30 * 60 * 1000)
    const final = consultas()
    await avanzar(10 * 60 * 1000)
    expect(consultas()).toBe(final)
    expect(final).toBeLessThanOrEqual(46)
  })

  test("compra anulada o de otra cedula: deja de vigilar sin avisar nada; sin permiso de cookies no vigila", async () => {
    jest.useFakeTimers()
    aceptar()
    conEstado([{ success: true, encontrada: false }])
    meta.vigilarPagoCompra({ idCompra: 9, cedula: "1", total: 10, evento })
    await avanzar(60000)
    expect(AxioBoleteria.get.mock.calls.filter(([url]) => url.includes("estado_compra"))).toHaveLength(1)
    expect(fbq().some((a) => a[2] === "Purchase")).toBe(false)
    aceptar(false)
    meta.vigilarPagoCompra({ idCompra: 10, cedula: "1", total: 10, evento })
    await avanzar(60000)
    expect(AxioBoleteria.get.mock.calls.filter(([url]) => url.includes("estado_compra/10"))).toHaveLength(0)
  })

  test("pestana en segundo plano: no consulta hasta que vuelve a estar visible", async () => {
    jest.useFakeTimers()
    aceptar()
    conEstado([{ success: true, encontrada: true, pagado: false }])
    const vis = jest.spyOn(document, "visibilityState", "get").mockReturnValue("hidden")
    meta.vigilarPagoCompra({ idCompra: 9, cedula: "1", total: 10, evento })
    await avanzar(60000)
    expect(AxioBoleteria.get.mock.calls.filter(([url]) => url.includes("estado_compra"))).toHaveLength(0)
    vis.mockReturnValue("visible")
    await avanzar(15000)
    expect(AxioBoleteria.get.mock.calls.filter(([url]) => url.includes("estado_compra"))).toHaveLength(1)
    vis.mockRestore()
  })
})
