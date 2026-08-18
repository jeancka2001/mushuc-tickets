import React from "react"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

jest.mock("utils/Querypanel")

const { ActualizarOrdenEventos } = require("utils/Querypanel")
const ModalOrdenarEventos = require("./ModalOrdenarEventos").default

const EVENTOS = [
    { codigoEvento: "EVT1", nombreConcierto: "Concierto Uno", estado: "ACTIVO" },
    { codigoEvento: "EVT2", nombreConcierto: "Concierto Dos", estado: "ACTIVO" },
    { codigoEvento: "EVT3", nombreConcierto: "Concierto Tres", estado: "ACTIVO" },
    { codigoEvento: "EVT4", nombreConcierto: "Concierto Cuatro (proximo)", estado: "PROXIMO" },
]

function renderModal(props = {}) {
    return render(<ModalOrdenarEventos eventos={EVENTOS} onClose={jest.fn()} onSuccess={jest.fn()} {...props} />)
}

beforeEach(() => {
    jest.clearAllMocks()
})

test("muestra solo los eventos del estado seleccionado (pestaña 'pagina', filtro ACTIVO por defecto)", () => {
    renderModal()

    expect(screen.getByText("Concierto Uno")).toBeInTheDocument()
    expect(screen.getByText("Concierto Dos")).toBeInTheDocument()
    expect(screen.getByText("Concierto Tres")).toBeInTheDocument()
    expect(screen.queryByText("Concierto Cuatro (proximo)")).not.toBeInTheDocument()
})

test("cambiar al filtro PROXIMO muestra solo los eventos proximos", async () => {
    renderModal()

    await userEvent.click(screen.getByText("PROXIMO"))

    expect(screen.getByText("Concierto Cuatro (proximo)")).toBeInTheDocument()
    expect(screen.queryByText("Concierto Uno")).not.toBeInTheDocument()
})

test("en la pestaña 'bot' se muestran TODOS los eventos, sin filtrar por estado", async () => {
    renderModal()

    await userEvent.click(screen.getByText("Orden en el bot"))

    expect(screen.getByText("Concierto Uno")).toBeInTheDocument()
    expect(screen.getByText("Concierto Cuatro (proximo)")).toBeInTheDocument()
})

test("BUG-GUARD: mover al inicio el tercer evento lo deja primero y guardar envia el orden actualizado", async () => {
    ActualizarOrdenEventos.mockResolvedValue({ success: true, message: "Orden actualizado correctamente" })
    renderModal()

    const botonesAlInicio = screen.getAllByTitle("Subir hasta arriba")
    await userEvent.click(botonesAlInicio[2]) // "Concierto Tres" -> al inicio

    await userEvent.click(screen.getByText("Guardar orden"))

    expect(ActualizarOrdenEventos).toHaveBeenCalledWith("pagina", ["EVT3", "EVT1", "EVT2"])
    expect(await screen.findByText("Orden guardado correctamente")).toBeInTheDocument()
})

test("el boton 'subir una posicion' del primer evento esta deshabilitado (no hay a donde subir)", () => {
    renderModal()

    const botonesArriba = screen.getAllByTitle("Subir una posición")
    expect(botonesArriba[0]).toBeDisabled()
})
