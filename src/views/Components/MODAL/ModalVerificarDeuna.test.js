import React from "react"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

jest.mock("utils/pagos/Queripagos", () => ({ verificarPagoDeuna: jest.fn(), aceptarPagoDeuna: jest.fn() }))
const { verificarPagoDeuna, aceptarPagoDeuna } = require("utils/pagos/Queripagos")
const ModalVerificarDeuna = require("./ModalVerificarDeuna").default

const pago = { estado: "APPROVED", monto: 20, moneda: "USD", transferNumber: "459637351026", pagador: "CLIENTE", consultadoPor: "token" }
const localidad = (extra = {}) => ({
    indice: 0, nombre: "MESAS BLOQUE A", cantidad: 2, numerada: true, faltan: 0, conflictos: [], bloqueos: [], disponibles: [],
    sillas: [{ id: 1, mesa: "41", silla: "41-1", clase: "propia" }, { id: 2, mesa: "41", silla: "41-2", clase: "propia" }], ...extra,
})
const verificado = (extra = {}) => ({
    success: true, compra: { id: 500, estado_pago: "Pendiente", total_pago: "20.00" }, pago, evaluacion: { ok: true }, webhooks: [],
    plan: { localidades: [localidad()], completo: true, necesitaElegir: false }, puedeAceptar: true, ...extra,
})

beforeEach(() => jest.clearAllMocks())

test("muestra lo que dice Deuna y acepta el pago", async () => {
    verificarPagoDeuna.mockResolvedValue(verificado())
    aceptarPagoDeuna.mockResolvedValue({ success: true, message: "Pago aceptado: la compra quedó Pagado con 2 entrada(s)." })
    const onAceptada = jest.fn()
    render(<ModalVerificarDeuna compra={{ id: 500 }} onClose={jest.fn()} onAceptada={onAceptada} />)
    expect(await screen.findByText(/Pago aprobado/)).toBeInTheDocument()
    expect(screen.getByText("459637351026")).toBeInTheDocument()
    expect(screen.getByText(/No llegó ningún aviso de Deuna/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Aceptar pago" }))
    expect(aceptarPagoDeuna).toHaveBeenCalledWith(500, {})
    expect(await screen.findByText(/quedó Pagado/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Cerrar" }))
    expect(onAceptada).toHaveBeenCalled()
})

test("Cancelar solo cierra", async () => {
    verificarPagoDeuna.mockResolvedValue(verificado())
    const onClose = jest.fn()
    render(<ModalVerificarDeuna compra={{ id: 500 }} onClose={onClose} onAceptada={jest.fn()} />)
    await screen.findByText(/Pago aprobado/)
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }))
    expect(onClose).toHaveBeenCalled()
    expect(aceptarPagoDeuna).not.toHaveBeenCalled()
})

test("sin pago en Deuna: no deja aceptar", async () => {
    verificarPagoDeuna.mockResolvedValue(verificado({ pago: null, plan: null, puedeAceptar: false, evaluacion: { ok: false, motivo: "Deuna no registra un pago aprobado para esta compra." } }))
    render(<ModalVerificarDeuna compra={{ id: 500 }} onClose={jest.fn()} onAceptada={jest.fn()} />)
    expect(await screen.findByText(/no registra un pago aprobado/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Aceptar pago" })).toBeDisabled()
})

test("localidad numerada con una silla vendida: hay que elegir la que la reemplaza", async () => {
    verificarPagoDeuna.mockResolvedValue(verificado({
        plan: {
            completo: false, necesitaElegir: true,
            localidades: [localidad({
                faltan: 1, sillas: [{ id: 1, mesa: "41", silla: "41-1", clase: "propia" }],
                conflictos: [{ id: 2, mesa: "41", silla: "41-2", motivo: "es de la compra #600" }],
                disponibles: [{ id: 7, mesa: "42", silla: "42-1", clase: "libre" }, { id: 8, mesa: "42", silla: "42-2", clase: "libre" }],
            })],
        },
    }))
    aceptarPagoDeuna.mockResolvedValue({ success: true, message: "Pago aceptado" })
    render(<ModalVerificarDeuna compra={{ id: 500 }} onClose={jest.fn()} onAceptada={jest.fn()} />)
    expect(await screen.findByText(/es de la compra #600/)).toBeInTheDocument()
    const aceptar = screen.getByRole("button", { name: "Aceptar pago" })
    expect(aceptar).toBeDisabled()
    await userEvent.click(screen.getByRole("button", { name: "42-2" }))
    expect(screen.getByRole("button", { name: "42-1" })).toBeDisabled() // ya completo lo que faltaba
    expect(aceptar).toBeEnabled()
    await userEvent.click(aceptar)
    expect(aceptarPagoDeuna).toHaveBeenCalledWith(500, { 0: [8] })
})

test("sin cupo de consultas: avisa cuanto esperar", async () => {
    verificarPagoDeuna.mockResolvedValue({ success: true, compra: { id: 500, estado_pago: "Pendiente" }, limitado: true, message: "Vuelve a verificar en 30 segundos.", puedeAceptar: false })
    render(<ModalVerificarDeuna compra={{ id: 500 }} onClose={jest.fn()} onAceptada={jest.fn()} />)
    expect(await screen.findByText(/30 segundos/)).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole("button", { name: "Aceptar pago" })).toBeDisabled())
})
