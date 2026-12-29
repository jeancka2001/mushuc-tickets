import React from "react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import "@testing-library/jest-dom"

jest.mock("utils/index", () => ({ AxioBoleteria: { get: jest.fn(), put: jest.fn() } }))
jest.mock("utils/DatosUsuarioLocalStorag", () => ({ getUsuario: () => "jwt-de-prueba" }))

const { AxioBoleteria } = require("utils/index")
const ModalVentaMesas = require("./ModalVentaMesas").default
const { filasDeDiseno } = require("./ModalVentaMesas")
const { borrarCacheVentaMesas, cargarVentaMesas, mesaSoloCompleta, normalizarVentaMesas } = require("utils/VentaMesasQuery")

const DISENO = JSON.stringify({
    Typo: "mesa",
    datos: [
        { fila: "A", Mesas: [{ mesa: "A1", sillas: 4 }, { mesa: "A2", sillas: 4 }] },
        { fila: "B", Mesas: [{ mesa: "B1", sillas: 6 }] },
    ],
})

function respuestas(config = null) {
    AxioBoleteria.get.mockImplementation(async (url) => {
        if (url.startsWith("api/v1/listar_localidades/")) return { data: { success: true, data: [{ id: 786, mesas_array: DISENO }] } }
        if (url.startsWith("api/v1/venta_mesas/")) return { data: { success: true, data: config } }
        throw new Error("url no esperada " + url)
    })
}

beforeEach(() => {
    jest.clearAllMocks()
    borrarCacheVentaMesas()
    document.elementFromPoint = jest.fn()
})

describe("VentaMesasQuery", () => {
    test("normaliza y decide que mesas son solo completas", () => {
        expect(normalizarVentaMesas({ modo: "mixto", mesas: [" a1", "A1"] })).toEqual({ modo: "mixto", mesas: ["A1"] })
        expect(normalizarVentaMesas({ modo: "mixto", mesas: [] })).toEqual({ modo: "individual", mesas: [] })
        expect(mesaSoloCompleta({ modo: "completa", mesas: [] }, "X")).toBe(true)
        expect(mesaSoloCompleta({ modo: "mixto", mesas: ["A1"] }, "A2")).toBe(false)
        expect(mesaSoloCompleta(null, "A1")).toBe(false)
    })

    test("la pagina pide el metodo una sola vez por localidad (cache)", async () => {
        respuestas({ modo: "completa", mesas: [] })
        await Promise.all([cargarVentaMesas(786), cargarVentaMesas(786), cargarVentaMesas("786")])
        expect(AxioBoleteria.get).toHaveBeenCalledTimes(1)
    })

    test("si el servidor falla, la localidad queda como individual", async () => {
        AxioBoleteria.get.mockRejectedValue(new Error("caido"))
        await expect(cargarVentaMesas(5)).resolves.toEqual({ modo: "individual", mesas: [] })
    })
})

describe("filasDeDiseno", () => {
    test("lee filas y mesas del diseno de la localidad", () => {
        expect(filasDeDiseno(DISENO)).toEqual([
            { fila: "A", mesas: [{ mesa: "A1", sillas: 4 }, { mesa: "A2", sillas: 4 }] },
            { fila: "B", mesas: [{ mesa: "B1", sillas: 6 }] },
        ])
        expect(filasDeDiseno("no es json")).toEqual([])
    })
})

describe("ModalVentaMesas", () => {
    const abrir = () => render(<ModalVentaMesas localidad="MESAS BLOQUE A" idLocalidad={786} onClose={jest.fn()} />)

    test("carga el metodo guardado y en mixto muestra las mesas marcadas", async () => {
        respuestas({ modo: "mixto", mesas: ["A2"] })
        abrir()
        await screen.findByText("A1")
        expect(screen.getByLabelText(/Mixto/)).toBeChecked()
        expect(screen.getByText("A2")).toHaveAttribute("aria-pressed", "true")
        expect(screen.getByText("A1")).toHaveAttribute("aria-pressed", "false")
    })

    test("arrastrando sobre varias mesas las marca todas y se guardan", async () => {
        respuestas(null)
        AxioBoleteria.put.mockResolvedValue({ data: { success: true } })
        abrir()
        fireEvent.click(await screen.findByLabelText(/Mixto/))
        const a1 = screen.getByText("A1")
        const b1 = screen.getByText("B1")
        fireEvent.pointerDown(a1, { pointerId: 1 })
        document.elementFromPoint.mockReturnValue(b1)
        fireEvent.pointerMove(a1.closest(".vm-mapa"), { clientX: 10, clientY: 10 })
        fireEvent.pointerUp(window)
        expect(a1).toHaveAttribute("aria-pressed", "true")
        expect(b1).toHaveAttribute("aria-pressed", "true")
        expect(screen.getByText("A2")).toHaveAttribute("aria-pressed", "false")

        fireEvent.click(screen.getByText("Guardar"))
        await waitFor(() => expect(AxioBoleteria.put).toHaveBeenCalled())
        const [url, cuerpo, opciones] = AxioBoleteria.put.mock.calls[0]
        expect(url).toBe("api/v1/guardar_venta_mesas/786")
        expect(cuerpo).toEqual({ modo: "mixto", mesas: ["A1", "B1"] })
        expect(opciones.headers.Authorization).toBe("Bearer jwt-de-prueba")
        expect(await screen.findByText(/Guardado/)).toBeInTheDocument()
    })

    test("la letra de la fila marca y quita la fila entera", async () => {
        respuestas({ modo: "mixto", mesas: ["B1"] })
        abrir()
        fireEvent.click(await screen.findByTitle("Marcar o quitar la fila A"))
        expect(screen.getByText("A1")).toHaveAttribute("aria-pressed", "true")
        expect(screen.getByText("A2")).toHaveAttribute("aria-pressed", "true")
        fireEvent.click(screen.getByTitle("Marcar o quitar la fila A"))
        expect(screen.getByText("A1")).toHaveAttribute("aria-pressed", "false")
    })

    test("mixto sin mesas no se guarda y avisa", async () => {
        respuestas(null)
        abrir()
        fireEvent.click(await screen.findByLabelText(/Mixto/))
        fireEvent.click(screen.getByText("Guardar"))
        expect(await screen.findByText(/Marca al menos una mesa/)).toBeInTheDocument()
        expect(AxioBoleteria.put).not.toHaveBeenCalled()
    })

    test("solo mesa completa se guarda sin lista de mesas", async () => {
        respuestas(null)
        AxioBoleteria.put.mockResolvedValue({ data: { success: true } })
        abrir()
        fireEvent.click(await screen.findByLabelText(/Solo mesa completa/))
        expect(screen.queryByText("A1")).not.toBeInTheDocument()
        fireEvent.click(screen.getByText("Guardar"))
        await waitFor(() => expect(AxioBoleteria.put).toHaveBeenCalledWith("api/v1/guardar_venta_mesas/786", { modo: "completa", mesas: [] }, expect.anything()))
    })

    test("sillas extra por mesa: carga lo guardado y se guarda con cualquier modo", async () => {
        respuestas({ modo: "individual", mesas: [], sillas_extra: 1 })
        AxioBoleteria.put.mockResolvedValue({ data: { success: true } })
        abrir()
        const selector = await screen.findByLabelText("Sillas extra por mesa")
        expect(selector).toHaveValue("1")
        fireEvent.change(selector, { target: { value: "2" } })
        fireEvent.click(screen.getByText("Guardar"))
        await waitFor(() => expect(AxioBoleteria.put).toHaveBeenCalledWith("api/v1/guardar_venta_mesas/786",
            { modo: "individual", mesas: [], sillas_extra: 2 }, expect.anything()))
    })

    test("normaliza sillas_extra: entero de 0 a 10; con 0 no se manda", () => {
        expect(normalizarVentaMesas({ modo: "completa", sillas_extra: "3" })).toEqual({ modo: "completa", mesas: [], sillas_extra: 3 })
        expect(normalizarVentaMesas({ modo: "completa", sillas_extra: 40 })).toEqual({ modo: "completa", mesas: [], sillas_extra: 10 })
        expect(normalizarVentaMesas({ modo: "completa", sillas_extra: 0 })).toEqual({ modo: "completa", mesas: [] })
    })
})
