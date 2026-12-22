import React from "react"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

jest.mock("utils/Casa593AdminQuery")
const q = require("utils/Casa593AdminQuery")
const { default: Comisiones } = require("./Comisiones")

const DEFECTO = {
    PAGOPLUX: { cargoPlan: true, porcentaje: 0, fijoCentavos: 0 },
    DEUNA: { cargoPlan: true, porcentaje: 0, fijoCentavos: 0 },
    RECAUDACION: { cargoPlan: true, porcentaje: 0, fijoCentavos: 0 },
    TRANSFERENCIA: { cargoPlan: false, porcentaje: 0, fijoCentavos: 0 },
}
const fila = (texto) => screen.getByText(texto).closest("tr")

test("muestra los cargos por metodo, calcula el ejemplo y guarda % y valor fijo", async () => {
    q.ComisionesCasa593.mockResolvedValue({ success: true, migracion: true, metodos: DEFECTO })
    q.GuardarComisionesCasa593.mockImplementation(async (metodos) => ({ success: true, metodos }))
    const notificar = jest.fn()
    const u = userEvent.setup()
    render(<Comisiones notificar={notificar} />)
    await screen.findByText("Banco Pichincha (Deuna)")
    // Ejemplo: paquete de $10 con cargo de plan $0.43; transferencia sin cargo
    expect(within(fila("Banco Pichincha (Deuna)")).getByText("$ 10.43")).toBeInTheDocument()
    expect(within(fila("Transferencia bancaria")).getByText("$ 10.00")).toBeInTheDocument()

    const deuna = within(fila("Banco Pichincha (Deuna)"))
    const [pct, fijo] = deuna.getAllByRole("textbox")
    await u.clear(pct); await u.type(pct, "2")
    await u.clear(fijo); await u.type(fijo, "0.10")
    await u.click(deuna.getByRole("checkbox")) // deja de cobrar el cargo del plan
    expect(deuna.getByText("$ 10.30")).toBeInTheDocument() // 10 + 2% (0.20) + 0.10

    await u.click(screen.getByRole("button", { name: "Guardar comisiones" }))
    await waitFor(() => expect(q.GuardarComisionesCasa593).toHaveBeenCalled())
    expect(q.GuardarComisionesCasa593.mock.calls[0][0].DEUNA).toEqual({ cargoPlan: false, porcentaje: 2, fijoCentavos: 10 })
    expect(notificar).toHaveBeenCalledWith("Comisiones guardadas", "success")
})

test("valores fuera de rango no se pueden guardar; sin migracion avisa y no deja editar", async () => {
    q.ComisionesCasa593.mockResolvedValue({ success: true, migracion: true, metodos: DEFECTO })
    const u = userEvent.setup()
    const { unmount } = render(<Comisiones notificar={jest.fn()} />)
    await screen.findByText("Tarjeta (link PagoPlux)")
    const [pct] = within(fila("Tarjeta (link PagoPlux)")).getAllByRole("textbox")
    await u.clear(pct); await u.type(pct, "45")
    expect(screen.getByRole("button", { name: "Guardar comisiones" })).toBeDisabled()
    unmount()

    q.ComisionesCasa593.mockResolvedValue({ success: true, migracion: false, metodos: DEFECTO })
    render(<Comisiones notificar={jest.fn()} />)
    expect(await screen.findByText(/2026-10-16-casa593-comisiones.sql/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Guardar comisiones" })).toBeDisabled()
})
