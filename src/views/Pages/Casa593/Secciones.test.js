import React from "react"
import { render, screen } from "@testing-library/react"
import "@testing-library/jest-dom"

let mockUsuario = { id: 30, perfil: "vendedores" }
jest.mock("utils/DatosUsuarioLocalStorag", () => ({ clienteInfo: () => mockUsuario, getUsuario: () => "token" }))
jest.mock("utils/Casa593AdminQuery")
const q = require("utils/Casa593AdminQuery")
const { cambiarClave, seccionesCasa593De, puedoVerSeccionCasa593, SECCIONES_CASA593 } = require("utils/permisosPaginas")
const Casa593View = require("./index").default

const TODAS = SECCIONES_CASA593.map((s) => s.clave)
const conPaginas = (paginas) => sessionStorage.setItem("misPaginas", JSON.stringify({ id: mockUsuario.id, paginas }))

beforeEach(() => {
    sessionStorage.clear()
    mockUsuario = { id: 30, perfil: "vendedores" }
    q.ResumenCasa593.mockResolvedValue({ success: true, totales: {}, porEstado: [], porPaquete: [], porDia: [], topCompradores: [], altas: [] })
})

describe("ayudas de permisos de Casa 593", () => {
    test("marcar una pestana marca tambien la pagina; quitar la pagina quita sus pestanas", () => {
        expect(cambiarClave(["inicio"], "casa593_resumen", true)).toEqual(["inicio", "casa593", "casa593_resumen"])
        expect(cambiarClave(["inicio", "casa593", "casa593_resumen", "casa593_ordenes"], "casa593", false)).toEqual(["inicio"])
        expect(cambiarClave(["casa593", "casa593_resumen", "casa593_ordenes"], "casa593_resumen", false)).toEqual(["casa593", "casa593_ordenes"])
        expect(cambiarClave(["casa593"], "tickets", true)).toEqual(["casa593", "tickets"])
    })

    test("que pestanas ve una lista: sin ninguna marcada, todas; con marcadas, solo esas; sin la pagina, ninguna", () => {
        expect(seccionesCasa593De(null)).toEqual(TODAS)
        expect(seccionesCasa593De(["casa593"])).toEqual(TODAS)
        expect(seccionesCasa593De(["casa593", "casa593_resumen", "casa593_cuadre"])).toEqual(["casa593_resumen", "casa593_cuadre"])
        expect(seccionesCasa593De(["inicio", "casa593_resumen"])).toEqual([])
    })

    test("puedoVerSeccionCasa593 usa las paginas del usuario de la sesion", () => {
        conPaginas(["casa593", "casa593_ordenes"])
        expect(puedoVerSeccionCasa593("casa593_ordenes")).toBe(true)
        expect(puedoVerSeccionCasa593("casa593_resumen")).toBe(false)
        mockUsuario = { id: 1, perfil: "admin" }
        sessionStorage.clear()
        expect(puedoVerSeccionCasa593("casa593_integracion")).toBe(true) // admin sin configuracion: todo
    })
})

describe("pantalla de La Casa 593 por secciones", () => {
    test("un usuario que solo ve el Resumen: abre el Resumen y no hay pestanas de las demas", async () => {
        conPaginas(["casa593", "casa593_resumen"])
        render(<Casa593View />)
        expect(await screen.findByText("La Casa 593")).toBeInTheDocument()
        expect(screen.queryByRole("tab")).not.toBeInTheDocument() // una sola seccion: sin pestanas
        expect(q.ResumenCasa593).toHaveBeenCalled()
        expect(screen.queryByText("Vender votos")).not.toBeInTheDocument()
    })

    test("con varias secciones se ven solo esas pestanas", async () => {
        conPaginas(["casa593", "casa593_ordenes", "casa593_cuadre"])
        q.OrdenesCasa593.mockResolvedValue({ success: true, total: 0, data: [], paquetes: [], porMetodo: null, metodosActivos: true, totalesActivos: true })
        render(<Casa593View />)
        expect(await screen.findByRole("tab", { name: "Órdenes" })).toBeInTheDocument()
        expect(screen.getByRole("tab", { name: "Cuadre con La Casa 593" })).toBeInTheDocument()
        expect(screen.queryByRole("tab", { name: "Resumen" })).not.toBeInTheDocument()
        expect(screen.queryByRole("tab", { name: "Comisiones" })).not.toBeInTheDocument()
        // abre en la primera que le toca (Ordenes), no en el Resumen
        expect(q.ResumenCasa593).not.toHaveBeenCalled()
    })

    test("sin ninguna pestana marcada se ven todas (como siempre)", async () => {
        conPaginas(["casa593"])
        render(<Casa593View />)
        expect(await screen.findAllByRole("tab")).toHaveLength(8)
    })

    test("con la pagina pero sin acceso a ninguna pestana, el aviso de pedir acceso", () => {
        conPaginas(["inicio", "casa593_resumen"])
        render(<Casa593View />)
        expect(screen.getByText(/No tienes acceso a La Casa 593/)).toBeInTheDocument()
    })
})
