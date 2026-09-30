import React from "react"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

jest.mock("utils/index", () => ({ AxioBoleteria: { get: jest.fn() } }))
jest.mock("utils/LiberarAsientosAdminQuery")

const { AxioBoleteria } = require("utils/index")
const { LiberarAsientosAdmin } = require("utils/LiberarAsientosAdminQuery")

const ModalLiberarAsientos = require("./ModalLiberarAsientos").default

const MAPA_BASE = [
    { id: 111, silla: "1-A-1", fila: "A", estado: "Disponible", cedula: "", id_localidades: 5, id_registraCompra: null },
    { id: 112, silla: "1-A-2", fila: "A", estado: "Ocupado", cedula: "0999999999", id_localidades: 5, id_registraCompra: 70134 },
    { id: 113, silla: "1-A-3", fila: "A", estado: "Reservado", cedula: "0988888888", id_localidades: 5, id_registraCompra: null },
    // De otra localidad -- no debe aparecer en el mapa de esta modal.
    { id: 999, silla: "1-B-1", fila: "B", estado: "Ocupado", cedula: "0977777777", id_localidades: 6, id_registraCompra: 1 },
]

// Localidad tipo "mesa" (insertarLocalidades.js): varias mesas comparten la
// MISMA `fila` (es la zona, no la mesa) -- por eso agrupar solo por `fila`
// las mezclaba todas en un solo grupo gigante.
const MAPA_MESAS = [
    { id: 201, silla: "Z1-A1-s-1", fila: "Zona 1", mesa: "A1", estado: "Ocupado", cedula: "0911111111", id_localidades: 7, id_registraCompra: 500 },
    { id: 202, silla: "Z1-A1-s-2", fila: "Zona 1", mesa: "A1", estado: "Disponible", cedula: "", id_localidades: 7, id_registraCompra: null },
    { id: 203, silla: "Z1-A2-s-1", fila: "Zona 1", mesa: "A2", estado: "Reservado", cedula: "0922222222", id_localidades: 7, id_registraCompra: null },
]

function renderModal(props = {}) {
    return render(
        <ModalLiberarAsientos
            localidad="TRIBUNA"
            idLocalidad={5}
            idEspacio={200}
            onClose={jest.fn()}
            onSuccess={jest.fn()}
            {...props}
        />
    )
}

beforeEach(() => {
    jest.clearAllMocks()
    AxioBoleteria.get.mockResolvedValue({ data: { data: MAPA_BASE } })
})

test("pide contraseña antes de mostrar el mapa; con clave incorrecta no avanza", async () => {
    renderModal()

    expect(screen.getByText(/Ingresa la contraseña/)).toBeInTheDocument()
    expect(AxioBoleteria.get).not.toHaveBeenCalled()

    const input = document.querySelector('input[type="password"]')
    await userEvent.type(input, "clave-mala")
    await userEvent.click(screen.getByText("Ingresar"))

    expect(await screen.findByText("Contraseña incorrecta")).toBeInTheDocument()
    expect(AxioBoleteria.get).not.toHaveBeenCalled()
})

test("con la clave correcta carga el mapa de ESA localidad (filtra las sillas de otras localidades)", async () => {
    renderModal()

    const input = document.querySelector('input[type="password"]')
    await userEvent.type(input, "Tickets**123")
    await userEvent.click(screen.getByText("Ingresar"))

    expect(await screen.findByTitle(/1-A-1/)).toBeInTheDocument()
    expect(screen.getByTitle(/1-A-2/)).toBeInTheDocument()
    expect(screen.getByTitle(/1-A-3/)).toBeInTheDocument()
    expect(screen.queryByTitle(/1-B-1/)).not.toBeInTheDocument()
})

test("un asiento Disponible no se puede seleccionar; Ocupado/Reservado si, y el contador sube", async () => {
    renderModal()
    const input = document.querySelector('input[type="password"]')
    await userEvent.type(input, "Tickets**123")
    await userEvent.click(screen.getByText("Ingresar"))
    await screen.findByTitle(/1-A-1/)

    await userEvent.click(screen.getByTitle(/1-A-1/)) // Disponible -- no debe contar
    expect(screen.getByText("0 seleccionados")).toBeInTheDocument()

    await userEvent.click(screen.getByTitle(/1-A-2/)) // Ocupado
    await userEvent.click(screen.getByTitle(/1-A-3/)) // Reservado
    expect(screen.getByText("2 seleccionados")).toBeInTheDocument()
})

test("BUG CORREGIDO: los reservados usan la clase 'reservado' (amarillo, igual que los demas mapas del sitio) en vez de 'ocupado', y siguen siendo seleccionables", async () => {
    renderModal()
    const input = document.querySelector('input[type="password"]')
    await userEvent.type(input, "Tickets**123")
    await userEvent.click(screen.getByText("Ingresar"))
    await screen.findByTitle(/1-A-1/)

    const reservada = screen.getByTitle(/1-A-3/)
    expect(reservada.className).toEqual(expect.stringContaining("reservado"))
    expect(reservada.className).not.toEqual(expect.stringContaining("ocupado"))

    const ocupada = screen.getByTitle(/1-A-2/)
    expect(ocupada.className).toEqual(expect.stringContaining("ocupado"))

    await userEvent.click(reservada)
    expect(screen.getByText("1 seleccionados")).toBeInTheDocument()
})

test("BUG-GUARD: liberar seleccionados pide una confirmacion con el detalle antes de llamar al servicio", async () => {
    renderModal()
    const input = document.querySelector('input[type="password"]')
    await userEvent.type(input, "Tickets**123")
    await userEvent.click(screen.getByText("Ingresar"))
    await screen.findByTitle(/1-A-1/)

    await userEvent.click(screen.getByTitle(/1-A-2/))
    await userEvent.click(screen.getByText("Liberar seleccionados (1)"))

    expect(screen.getByText(/¿Liberar 1 asiento\(s\)\?/)).toBeInTheDocument()
    expect(screen.getByText(/0999999999/)).toBeInTheDocument()
    expect(screen.getByText(/70134/)).toBeInTheDocument()
    expect(LiberarAsientosAdmin).not.toHaveBeenCalled()
})

test("confirmar: llama al servicio con los ids seleccionados y muestra el resultado", async () => {
    LiberarAsientosAdmin.mockResolvedValue({ success: true, liberados: [112], omitidos: [] })
    const onSuccess = jest.fn()
    renderModal({ onSuccess })
    const input = document.querySelector('input[type="password"]')
    await userEvent.type(input, "Tickets**123")
    await userEvent.click(screen.getByText("Ingresar"))
    await screen.findByTitle(/1-A-1/)

    await userEvent.click(screen.getByTitle(/1-A-2/))
    await userEvent.click(screen.getByText("Liberar seleccionados (1)"))
    await userEvent.click(screen.getByText("Sí, liberar"))

    await waitFor(() => expect(LiberarAsientosAdmin).toHaveBeenCalledWith([112]))
    expect(await screen.findByText(/Se liberaron 1 asiento/)).toBeInTheDocument()
    expect(onSuccess).toHaveBeenCalled()
})

test("BUG CORREGIDO: localidad tipo mesa -- varias mesas de la misma zona salen como grupos separados, no mezcladas en una sola fila", async () => {
    AxioBoleteria.get.mockResolvedValue({ data: { data: MAPA_MESAS } })
    renderModal({ idLocalidad: 7 })

    const input = document.querySelector('input[type="password"]')
    await userEvent.type(input, "Tickets**123")
    await userEvent.click(screen.getByText("Ingresar"))

    // Cada mesa debe verse como su propio grupo ("Mesa A1", "Mesa A2"), no una
    // sola etiqueta "Zona 1" con las 3 sillas de ambas mesas juntas.
    expect(await screen.findByText("Mesa A1")).toBeInTheDocument()
    expect(screen.getByText("Mesa A2")).toBeInTheDocument()
    expect(screen.queryByText("Zona 1")).not.toBeInTheDocument()

    expect(screen.getByTitle(/Z1-A1-s-1/)).toBeInTheDocument()
    expect(screen.getByTitle(/Z1-A2-s-1/)).toBeInTheDocument()
})

test("volver desde la confirmacion regresa al mapa sin llamar al servicio", async () => {
    renderModal()
    const input = document.querySelector('input[type="password"]')
    await userEvent.type(input, "Tickets**123")
    await userEvent.click(screen.getByText("Ingresar"))
    await screen.findByTitle(/1-A-1/)

    await userEvent.click(screen.getByTitle(/1-A-2/))
    await userEvent.click(screen.getByText("Liberar seleccionados (1)"))
    await userEvent.click(screen.getByText("Volver"))

    expect(await screen.findByTitle(/1-A-1/)).toBeInTheDocument()
    expect(LiberarAsientosAdmin).not.toHaveBeenCalled()
})
