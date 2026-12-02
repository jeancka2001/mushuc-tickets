import { act } from "react-dom/test-utils"
import { createRoot } from "react-dom/client"
import Nieve from "./index"
import { nieveEncendida } from "utils/DecoracionQuery"

let mockRuta = "/"
jest.mock("react-router-dom", () => ({ useLocation: () => ({ pathname: mockRuta }) }), { virtual: true })
jest.mock("utils/DecoracionQuery", () => ({ nieveEncendida: jest.fn() }))

let caja, raiz
const montar = async () => {
    caja = document.createElement("div")
    raiz = createRoot(caja)
    await act(async () => { raiz.render(<Nieve />) })
}

beforeAll(() => { global.IS_REACT_ACT_ENVIRONMENT = true })
beforeEach(() => { mockRuta = "/"; nieveEncendida.mockReset(); jest.useFakeTimers() })
afterEach(async () => { await act(async () => raiz.unmount()); jest.useRealTimers() })

test("apagada: no aparece nada", async () => {
    nieveEncendida.mockResolvedValue(false)
    await montar()
    expect(caja.innerHTML).toBe("")
})

test("encendida: aparece el muñeco; al tocarlo explota y vuelve a los 12 s", async () => {
    nieveEncendida.mockResolvedValue(true)
    await montar()
    expect(caja.querySelector(".nv-muneco")).not.toBeNull()
    expect(caja.querySelector("canvas").getAttribute("aria-hidden")).toBe("true")
    await act(async () => { caja.querySelector(".nv-muneco").dispatchEvent(new Event("pointerdown", { bubbles: true })) })
    await act(async () => { jest.advanceTimersByTime(200) })
    expect(caja.querySelector(".nv-muneco")).toBeNull()
    await act(async () => { jest.advanceTimersByTime(12100) })
    expect(caja.querySelector(".nv-muneco")).not.toBeNull()
})

test("en el panel de administracion nunca se muestra", async () => {
    mockRuta = "/admin/Decoracion"
    nieveEncendida.mockResolvedValue(true)
    await montar()
    expect(caja.innerHTML).toBe("")
})
