import { act } from "react-dom/test-utils"
import { createRoot } from "react-dom/client"
import AvisoRespuestas from "./AvisoRespuestas"
import { estadoAvisos, suscribirPush } from "utils/pushNotificaciones"

jest.mock("utils/pushNotificaciones", () => ({ estadoAvisos: jest.fn(), suscribirPush: jest.fn() }))

const sesion = { cedula: "0912345678", email: "ana@correo.com", telefono: "0991234567" }
let caja, raiz
const montar = async (props) => {
    caja = document.createElement("div")
    raiz = createRoot(caja)
    await act(async () => { raiz.render(<AvisoRespuestas sesion={sesion} mensajesCliente={1} {...props} />) })
}
const boton = (texto) => [...caja.querySelectorAll("button")].find((b) => b.textContent === texto)

beforeAll(() => { global.IS_REACT_ACT_ENVIRONMENT = true })
beforeEach(() => { estadoAvisos.mockReset(); suscribirPush.mockReset().mockResolvedValue({ ok: true }) })
afterEach(async () => { await act(async () => raiz.unmount()) })

test("sin permiso lo pide al tocar el boton, ligado a la cuenta", async () => {
    estadoAvisos.mockResolvedValue("preguntar")
    await montar()
    expect(suscribirPush).not.toHaveBeenCalled()
    await act(async () => { boton("Activar notificaciones").click() })
    expect(suscribirPush).toHaveBeenCalledWith({ ...sesion, pedirPermiso: true })
    expect(caja.textContent).toContain("te avisaremos")
})

test("si ya acepto no muestra nada y liga el navegador", async () => {
    estadoAvisos.mockResolvedValue("activo")
    await montar()
    expect(caja.textContent).toBe("")
    expect(suscribirPush).toHaveBeenCalledWith(sesion)
})

test("antes de escribir no molesta", async () => {
    estadoAvisos.mockResolvedValue("preguntar")
    await montar({ mensajesCliente: 0 })
    expect(caja.textContent).toBe("")
})

test("bloqueadas: explica como activarlas, sin boton", async () => {
    estadoAvisos.mockResolvedValue("bloqueado")
    await montar()
    expect(caja.textContent).toContain("bloqueadas")
    expect(boton("Activar notificaciones")).toBeUndefined()
})
