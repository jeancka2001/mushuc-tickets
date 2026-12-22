import React from "react"
import { render, screen } from "@testing-library/react"
import "@testing-library/jest-dom"

// Quien entra a La Casa 593 sale de Ajustes > Permisos de paginas (clave "casa593"); sin configuracion, admin y super_admin
let mockUsuario = { id: 1, perfil: "admin" }
jest.mock("utils/DatosUsuarioLocalStorag", () => ({ clienteInfo: () => mockUsuario, getUsuario: () => "token" }))
jest.mock("utils/Casa593AdminQuery")
const q = require("utils/Casa593AdminQuery")
const { puedoVer, filtrarRutas } = require("utils/permisosPaginas")
const Casa593View = require("./index").default

const conPaginas = (paginas) => sessionStorage.setItem("misPaginas", JSON.stringify({ id: mockUsuario.id, paginas }))
const RUTA = [{ path: "/Casa593", name: "Casa 593", layout: "/admin", permiso: ["admin", "super_admin"] }]

beforeEach(() => {
    sessionStorage.clear()
    q.ResumenCasa593.mockResolvedValue({ success: true, totales: {}, porEstado: [], porPaquete: [], porDia: [], topCompradores: [], altas: [] })
})

test("sin configuracion: admin y super_admin si, vendedores no (como antes)", () => {
    for (const [perfil, ve] of [["admin", true], ["super_admin", true], ["vendedores", false], ["suscriptores", false]]) {
        mockUsuario = { id: 5, perfil }
        expect([perfil, puedoVer("casa593")]).toEqual([perfil, ve])
        expect([perfil, filtrarRutas(RUTA, perfil, null).length]).toEqual([perfil, ve ? 1 : 0])
    }
})

test("con Permisos de paginas: un vendedor con 'casa593' la ve en el menu y entra; un admin sin ella no", () => {
    mockUsuario = { id: 30, perfil: "vendedores" }
    conPaginas(["vender", "casa593"])
    expect(puedoVer("casa593")).toBe(true)
    expect(filtrarRutas(RUTA, "vendedores", ["vender", "casa593"]).map((r) => r.path)).toEqual(["/Casa593"])
    mockUsuario = { id: 1, perfil: "admin" }
    conPaginas(["inicio", "tickets"])
    expect(puedoVer("casa593")).toBe(false)
    expect(filtrarRutas(RUTA, "admin", ["inicio", "tickets"])).toEqual([])
})

test("la pagina: con permiso muestra el panel; sin permiso, el aviso de pedir acceso", async () => {
    mockUsuario = { id: 30, perfil: "vendedores" }
    conPaginas(["casa593"])
    const { unmount } = render(<Casa593View />)
    expect(await screen.findByText("La Casa 593")).toBeInTheDocument()
    expect(screen.getByRole("tab", { name: "Vender votos" })).toBeInTheDocument()
    unmount()

    sessionStorage.clear()
    render(<Casa593View />)
    expect(screen.getByText(/No tienes acceso a La Casa 593/)).toBeInTheDocument()
    expect(screen.getByText(/Permisos de páginas/)).toBeInTheDocument()
})
