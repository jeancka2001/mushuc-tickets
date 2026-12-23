import React from "react"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import "@testing-library/jest-dom"
import PreciosViews from "./ModalPrecios"
import { actualizarPrecios } from "utils/userQuery"
import { GuardarLocalidadGratis } from "utils/LocalidadGratisQuery"

/* Evento > Precios > Editar: casilla "Localidad gratis" y maximo por persona */
const mockDispatch = jest.fn()
let mockModal = {}
jest.mock("react-redux", () => ({ useDispatch: () => mockDispatch, useSelector: (fn) => fn({ SuscritorSlice: { modal: mockModal } }) }))
jest.mock("utils/userQuery", () => ({ actualizarPrecios: jest.fn() }))
jest.mock("utils/LocalidadGratisQuery", () => ({ GuardarLocalidadGratis: jest.fn() }))

const fila = (extra = {}) => ({
    id: 77, codigoEvento: "EV1", localidad: "GENERAL", precio_normal: "0.01", precio_discapacidad: "0.01", precio_tarjeta: "0.01",
    precio_descuento: "0.01", habilitar_cortesia: "1", comision_boleto: "0.5", mensaje_promocion: "", gratis: 0, max_gratis_por_persona: 2, ...extra,
})
const toasts = () => mockDispatch.mock.calls.map(([a]) => a && a.payload).filter((p) => p && p.estado)

beforeEach(() => { jest.clearAllMocks(); actualizarPrecios.mockResolvedValue({ success: true, message: "ok" }) })

it("al marcar gratis pone los precios en 0, los bloquea y guarda la marca con el maximo", async () => {
    mockModal = { nombre: "precios", estado: fila() }
    render(<PreciosViews />)
    fireEvent.click(screen.getByLabelText("Localidad gratis"))
    fireEvent.change(screen.getByLabelText("Máximo de boletos gratis por persona"), { target: { value: "4" } })
    GuardarLocalidadGratis.mockResolvedValue({ success: true })
    fireEvent.click(screen.getByRole("button", { name: "Actualizar" }))
    await waitFor(() => expect(GuardarLocalidadGratis).toHaveBeenCalledWith(77, { codigoEvento: "EV1", gratis: true, max_por_persona: 4 }))
    const enviados = actualizarPrecios.mock.calls[0][0]
    expect(enviados).toMatchObject({ precio_normal: "0", precio_discapacidad: "0", precio_tarjeta: "0", precio_descuento: "0", comision_boleto: "0" })
    expect(toasts().some((t) => t.estado === "Guardado")).toBe(true)
})

it("un 0 que viene de la base no cuenta como campo vacio y sin cambios no llama a gratis", async () => {
    mockModal = { nombre: "precios", estado: fila({ precio_normal: 0, precio_discapacidad: 0, precio_tarjeta: 0, precio_descuento: 0, comision_boleto: 0 }) }
    render(<PreciosViews />)
    fireEvent.click(screen.getByRole("button", { name: "Actualizar" }))
    await waitFor(() => expect(actualizarPrecios).toHaveBeenCalled())
    expect(GuardarLocalidadGratis).not.toHaveBeenCalled()
})

it("si falta la migracion avisa que la opcion gratis no se guardo", async () => {
    mockModal = { nombre: "precios", estado: fila() }
    render(<PreciosViews />)
    fireEvent.click(screen.getByLabelText("Localidad gratis"))
    GuardarLocalidadGratis.mockResolvedValue({ success: false, message: "Falta correr la migración" })
    fireEvent.click(screen.getByRole("button", { name: "Actualizar" }))
    await waitFor(() => expect(toasts().some((t) => /no la opción de localidad gratis: Falta correr la migración/.test(t.message))).toBe(true))
})

it("una localidad ya gratis muestra la casilla marcada con su maximo", () => {
    mockModal = { nombre: "precios", estado: fila({ gratis: 1, max_gratis_por_persona: 6 }) }
    render(<PreciosViews />)
    expect(screen.getByLabelText("Localidad gratis")).toBeChecked()
    expect(screen.getByLabelText("Máximo de boletos gratis por persona")).toHaveValue(6)
})
