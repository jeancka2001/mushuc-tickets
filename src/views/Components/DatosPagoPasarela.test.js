import React from "react"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

jest.mock("utils/pagos/Queripagos", () => ({ datosPagoCompra: jest.fn() }))
const { datosPagoCompra } = require("utils/pagos/Queripagos")
const { default: DatosPagoPasarela, compararNombres } = require("./DatosPagoPasarela")

const avisoPlux = {
    origen: "aviso", estado: "PAGADO", monto: 43.6, pagador: "JUAN CARLOS PEREZ", identificacion: "1724623903", tarjeta: "4111 •••• 1111",
    emisor: "Banco Pichincha", tipoTarjeta: "VISA", tipoPago: "CREDITO", fecha: "2026-12-29 13:58:00", coincide: { cedula: true, monto: true },
}

beforeEach(() => jest.clearAllMocks())

test("compara el nombre de quien pago con el del cliente", () => {
    expect(compararNombres("JUAN CARLOS PEREZ", "Juan Carlos Pérez López")).toEqual({ clase: "success", texto: "Mismo nombre del cliente" })
    expect(compararNombres("JUAN MORA", "Juan Carlos Pérez")).toEqual({ clase: "warning", texto: "Solo coincide un nombre" })
    expect(compararNombres("ANA TORRES", "Juan Carlos Pérez")).toEqual({ clase: "danger", texto: "Pagó otra persona" })
    expect(compararNombres("", "Juan")).toBeNull()
})

test("PagoPlux: muestra los datos de la tarjeta del aviso", async () => {
    datosPagoCompra.mockResolvedValue({ success: true, proveedor: "PagoPlux", guardados: [avisoPlux], consulta: null })
    render(<DatosPagoPasarela compra={{ id: 74394 }} nombreCliente="Juan Carlos Perez" />)
    expect(await screen.findByText("Datos del pago · PagoPlux")).toBeInTheDocument()
    expect(datosPagoCompra).toHaveBeenCalledWith(74394, false)
    expect(screen.getByText("VISA · 4111 •••• 1111")).toBeInTheDocument()
    expect(screen.getByText("Banco Pichincha")).toBeInTheDocument()
    expect(screen.getByText("Mismo nombre del cliente")).toBeInTheDocument()
    expect(screen.getByText("Es la del cliente")).toBeInTheDocument()
    expect(screen.getByText("Cubre el total")).toBeInTheDocument()
})

test("Deuna sin aviso: consultar muestra la respuesta de Deuna", async () => {
    datosPagoCompra.mockResolvedValueOnce({ success: true, proveedor: "Deuna", guardados: [], consulta: null })
    datosPagoCompra.mockResolvedValueOnce({
        success: true, proveedor: "Deuna", guardados: [],
        consulta: { consultado: true, estado: "APPROVED", monto: 254.4, comprobante: "459637351026", pagador: "ANA TORRES", identificacion: "0102030405",
            coincide: { cedula: false, monto: true } },
    })
    render(<DatosPagoPasarela compra={{ id: 74416 }} nombreCliente="Maria Lopez" />)
    expect(await screen.findByText(/Deuna no envió el aviso/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: /Consultar a Deuna/ }))
    expect(datosPagoCompra).toHaveBeenLastCalledWith(74416, true)
    expect(await screen.findByText("459637351026")).toBeInTheDocument()
    expect(screen.getByText("Pagó otra persona")).toBeInTheDocument()
    expect(screen.getByText("Otra cédula")).toBeInTheDocument()
})

test("limite de Deuna y error de la consulta conservan el aviso", async () => {
    const aviso = { origen: "aviso", estado: "SUCCESS", monto: 10, comprobante: "111", coincide: {} }
    datosPagoCompra.mockResolvedValueOnce({ success: true, proveedor: "Deuna", guardados: [aviso], consulta: null })
    datosPagoCompra.mockResolvedValueOnce({ success: true, proveedor: "Deuna", guardados: [aviso], consulta: { consultado: false, limitado: true, esperar: 30 } })
    datosPagoCompra.mockResolvedValueOnce({ success: false, message: "Sin conexion" })
    render(<DatosPagoPasarela compra={{ id: 1 }} nombreCliente="" />)
    expect(await screen.findByText("111")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: /Consultar a Deuna/ }))
    expect(await screen.findByText(/intenta en 30 segundos/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: /Consultar a Deuna/ }))
    expect(await screen.findByText("Sin conexion")).toBeInTheDocument()
    expect(screen.getByText("111")).toBeInTheDocument()
})
