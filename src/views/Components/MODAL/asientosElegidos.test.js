import "@testing-library/jest-dom"
import React from "react"
import { render, screen, waitFor } from "@testing-library/react"
import { elegidosPorElCliente } from "./asientosElegidos"

const mockItems = [
    { id: 101, id_localidades: 138, fila: "A", silla: "A-1", current: "A-1", estado: "Disponible", id_registraCompra: null },
    { id: 102, id_localidades: 138, fila: "A", silla: "A-2", current: "A-2", estado: "Ocupado", id_registraCompra: 71000 },
    { id: 103, id_localidades: 138, fila: "A", silla: "A-3", current: "A-3", estado: "Disponible", id_registraCompra: null },
]
jest.mock("utils/index", () => ({ AxioBoleteria: { get: jest.fn() } }))
jest.mock("utils/Querypanelsigui", () => ({ AsignarAsientosManualAPI: jest.fn() }))
jest.mock("views/Pages/Evento/SillasView", () => ({ SillasView: () => null }))
jest.mock("views/Pages/Mesas/Plantillas/Mesados", () => () => null)
jest.mock("views/Pages/Mesas/Plantillas/Mesacuatro", () => () => null)
jest.mock("views/Pages/Mesas/Plantillas/Mesaseis", () => () => null)
jest.mock("views/Pages/Mesas/Plantillas/Mesasocho", () => () => null)
jest.mock("views/Pages/Mesas/Plantillas/Mesasdies", () => () => null)
const { AxioBoleteria } = require("utils/index")
const Modal = require("./ModalAsignarAsientos").default

const item = (id, extra = {}) => ({ id, current: `A-${id}`, silla: `A-${id}`, estado: "Disponible", id_registraCompra: null, ...extra })

describe("elegidosPorElCliente", () => {
    test("los asientos del cliente que siguen libres se preseleccionan", () => {
        const r = elegidosPorElCliente({ items: [item(1), item(2), item(3)], idSillas: [1, 2], compraId: 10, cantidad: 2 })
        expect(r.aSeleccionar.map((a) => a.id)).toEqual([1, 2])
        expect(r.tomados).toEqual([])
    })
    test("uno tomado por otra compra: no se selecciona y se dice cual y de que compra; el libre si", () => {
        const r = elegidosPorElCliente({ items: [item(1), item(2, { estado: "Ocupado", id_registraCompra: 71000 })], idSillas: [1, 2], compraId: 10, cantidad: 2 })
        expect(r.aSeleccionar.map((a) => a.id)).toEqual([1])
        expect(r.tomados).toEqual([{ id: 2, nombre: "A-2", estado: "Ocupado", compra: 71000 }])
    })
    test("ocupado o reservado sin compra (otro cliente) tambien cuenta como tomado", () => {
        const r = elegidosPorElCliente({ items: [item(1, { estado: "Reservado" }), item(2, { estado: "Vendido" })], idSillas: [1, 2], compraId: 10, cantidad: 2 })
        expect(r.aSeleccionar).toEqual([])
        expect(r.tomados.map((t) => t.id)).toEqual([1, 2])
    })
    test("los que ya son de esta compra no se repiten, y nunca se pasa de la cantidad pedida", () => {
        const r = elegidosPorElCliente({ items: [item(1, { estado: "Ocupado", id_registraCompra: 10 }), item(2), item(3)], idSillas: [1, 2, 3],
            yaSeleccionados: new Set([1]), compraId: 10, cantidad: 2 })
        expect(r.aSeleccionar.map((a) => a.id)).toEqual([2]) // cabe solo 1 mas
        expect(r.tomados).toEqual([])
    })
    test("ids que no estan en el mapa, ids repetidos o sin ids: sin errores", () => {
        expect(elegidosPorElCliente({ items: [item(1)], idSillas: [1, 1, 99], compraId: 10, cantidad: 3 }))
            .toMatchObject({ aSeleccionar: [{ id: 1 }], faltantes: [99] })
        expect(elegidosPorElCliente({ items: [item(1)], idSillas: undefined, compraId: 10, cantidad: 1 })).toMatchObject({ aSeleccionar: [], tomados: [], elegidos: 0 })
    })
})

describe("mapa de asignacion manual", () => {
    beforeEach(() => {
        AxioBoleteria.get.mockImplementation(async (url) => (url.includes("listar_localidades_id_espacio_descripcion")
            ? { data: { success: true, data: mockItems } }
            : { data: { typo: "fila", data: [{ id_espacio: 5, mesas_array: "{}" }] } }))
    })
    test("abre con los asientos del cliente marcados y avisa cuales ya los tiene otra compra", async () => {
        const compra = { id: 72464, cedula: "0502922180", info_concierto: [{ id_localidad: 138, cantidad: 2, id_sillas: [101, 102] }] }
        render(<Modal compra={compra} onClose={() => {}} onSuccess={() => {}} />)
        expect((await screen.findByText(/ya no están libres/)).closest(".alert")).toHaveTextContent("A-2 (compra #71000)")
        expect(screen.getByText(/siguen libres/).closest(".alert")).toHaveTextContent("A-1")
        await waitFor(() => expect(screen.getByText("Seleccionados:").parentElement).toHaveTextContent("1 / 2 requeridos"))
    })
})
