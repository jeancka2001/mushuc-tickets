jest.mock("./index", () => ({ AxioBoleteria: { get: jest.fn(), post: jest.fn() } }))
jest.mock("./DatosUsuarioLocalStorag", () => ({ clienteInfo: jest.fn(() => null) }))

let AxioBoleteria, clienteInfo, P

// Recarga los modulos (la utilidad guarda la clave en memoria) y deja los mocks listos
function cargar() {
  jest.resetModules()
  ;({ AxioBoleteria } = require("./index"))
  ;({ clienteInfo } = require("./DatosUsuarioLocalStorag"))
  clienteInfo.mockReturnValue(null)
  AxioBoleteria.get.mockResolvedValue({ data: { success: true, habilitado: true, publicKey: "QUJD" } })
  AxioBoleteria.post.mockResolvedValue({ data: { success: true, vinculadaCompra: false } })
  P = require("./pushNotificaciones")
}

// Navegador con push: Notification, PushManager y service worker simulados
function navegador({ permiso = "default", suscripcionPrevia = null, pedir = "granted" } = {}) {
  const suscripcion = { endpoint: "https://fcm/abc", toJSON: () => ({ endpoint: "https://fcm/abc", keys: { p256dh: "k", auth: "a" } }) }
  const pushManager = { getSubscription: jest.fn(async () => suscripcionPrevia), subscribe: jest.fn(async () => suscripcion) }
  const registro = { pushManager }
  window.PushManager = function PushManager() {}
  window.Notification = { permission: permiso, requestPermission: jest.fn(async () => { window.Notification.permission = pedir; return pedir }) }
  Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { register: jest.fn(async () => registro), ready: Promise.resolve(registro), getRegistration: jest.fn(async () => registro) } })
  return { pushManager, registro }
}

beforeEach(() => {
  localStorage.clear()
  window.history.pushState({}, "", "/")
  cargar()
})

test("sin soporte del navegador no se ofrece nada", () => {
  delete window.PushManager
  expect(P.pushSoportado()).toBe(false)
  expect(P.puedeOfrecerPush()).toBe(false)
})

test("nunca en el panel: con sesion de admin/vendedor ni en /admin; permitirPanel solo para la prueba del admin", () => {
  navegador()
  expect(P.puedeOfrecerPush()).toBe(true)
  clienteInfo.mockReturnValue({ id: 1 })
  expect(P.puedeOfrecerPush()).toBe(false)
  expect(P.puedeOfrecerPush({ permitirPanel: true })).toBe(true)
  clienteInfo.mockReturnValue(null)
  window.history.pushState({}, "", "/admin/Notificaciones-Push")
  expect(P.puedeOfrecerPush()).toBe(false)
})

test("si el cliente ya bloqueo las notificaciones en su navegador, no se le vuelve a ofrecer", () => {
  navegador({ permiso: "denied" })
  expect(P.puedeOfrecerPush()).toBe(false)
})

test("descartar: la espera crece (2, 7 y 30 dias) y tras la cuarta negativa no se insiste", () => {
  const dias = (n) => Date.now() - n * 86400000
  const guardar = (n, hace) => localStorage.setItem("push_descartado", JSON.stringify({ n, t: dias(hace) }))
  expect(P.descartadoReciente()).toBe(false) // nunca dijo que no
  P.descartarOferta() // 1.a negativa
  expect(P.descartadoReciente()).toBe(true)
  guardar(1, 1); expect(P.descartadoReciente()).toBe(true)
  guardar(1, 3); expect(P.descartadoReciente()).toBe(false) // pasaron los 2 dias
  P.descartarOferta()
  expect(JSON.parse(localStorage.getItem("push_descartado")).n).toBe(2)
  guardar(2, 5); expect(P.descartadoReciente()).toBe(true)
  guardar(2, 8); expect(P.descartadoReciente()).toBe(false) // 7 dias
  guardar(3, 20); expect(P.descartadoReciente()).toBe(true)
  guardar(3, 31); expect(P.descartadoReciente()).toBe(false) // 30 dias
  guardar(4, 400); expect(P.descartadoReciente()).toBe(true) // 4.a negativa: nunca mas
})

test("formato anterior (solo la fecha) se entiende como una negativa", () => {
  localStorage.setItem("push_descartado", String(Date.now() - 86400000))
  expect(P.descartadoReciente()).toBe(true)
  localStorage.setItem("push_descartado", String(Date.now() - 3 * 86400000))
  expect(P.descartadoReciente()).toBe(false)
})

test("la clave publica se convierte al formato del navegador", () => {
  expect(Array.from(P.claveEnBytes("QUJD"))).toEqual([65, 66, 67]) // "ABC"
})

test("sin permiso concedido y sin que el cliente lo pida, NO sale el cuadro del navegador", async () => {
  const { registro } = navegador({ permiso: "default" })
  expect(await P.suscribirPush({ codigoEvento: "4K93VK" })).toMatchObject({ ok: false, motivo: "sin_permiso" })
  expect(window.Notification.requestPermission).not.toHaveBeenCalled()
  expect(registro.pushManager.subscribe).not.toHaveBeenCalled()
  expect(AxioBoleteria.post).not.toHaveBeenCalled()
})

test("el cliente acepta: pide permiso, se suscribe y manda la suscripcion con el concierto al servidor", async () => {
  const { pushManager } = navegador({ permiso: "default" })
  const r = await P.suscribirPush({ codigoEvento: "4K93VK", pedirPermiso: true })
  expect(r).toMatchObject({ ok: true, endpoint: "https://fcm/abc" })
  expect(window.Notification.requestPermission).toHaveBeenCalledTimes(1)
  expect(pushManager.subscribe).toHaveBeenCalledWith(expect.objectContaining({ userVisibleOnly: true }))
  expect(AxioBoleteria.post).toHaveBeenCalledWith("api/v1/push/suscribir", { subscription: expect.objectContaining({ endpoint: "https://fcm/abc" }), codigoEvento: "4K93VK" })
})

test("compra: manda idCompra y cedula para ligar los boletos listos; ya aceptado antes se liga sin preguntar y reutiliza la suscripcion", async () => {
  const previa = { endpoint: "https://fcm/previa", toJSON: () => ({ endpoint: "https://fcm/previa", keys: { p256dh: "k", auth: "a" } }) }
  const { pushManager } = navegador({ permiso: "granted", suscripcionPrevia: previa })
  await P.suscribirPush({ idCompra: 72464, cedula: "0502922180" })
  expect(window.Notification.requestPermission).not.toHaveBeenCalled()
  expect(pushManager.subscribe).not.toHaveBeenCalled()
  expect(AxioBoleteria.post.mock.calls[0][1]).toMatchObject({ idCompra: 72464, cedula: "0502922180", subscription: { endpoint: "https://fcm/previa" } })
})

test("rechaza el cuadro del navegador, servidor apagado o error: devuelve el motivo y no rompe nada", async () => {
  navegador({ permiso: "default", pedir: "denied" })
  expect(await P.suscribirPush({ pedirPermiso: true })).toMatchObject({ ok: false, motivo: "rechazado" })
  cargar()
  navegador({ permiso: "granted" })
  AxioBoleteria.get.mockResolvedValueOnce({ data: { success: true, habilitado: false } })
  expect(await P.suscribirPush({})).toMatchObject({ ok: false, motivo: "servidor_apagado" })
  cargar()
  navegador({ permiso: "granted" })
  AxioBoleteria.post.mockRejectedValueOnce(new Error("red"))
  expect(await P.suscribirPush({})).toMatchObject({ ok: false, motivo: "error" })
})

test("darse de baja: avisa al servidor y cancela la suscripcion del navegador", async () => {
  const unsubscribe = jest.fn()
  const previa = { endpoint: "https://fcm/previa", unsubscribe }
  navegador({ permiso: "granted", suscripcionPrevia: previa })
  expect(await P.darseDeBajaPush()).toEqual({ ok: true })
  expect(AxioBoleteria.post).toHaveBeenCalledWith("api/v1/push/baja", { endpoint: "https://fcm/previa" })
  expect(unsubscribe).toHaveBeenCalled()
})
