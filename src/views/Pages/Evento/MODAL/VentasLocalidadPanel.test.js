import React from "react"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

jest.mock("utils/LocalidadesEventoQuery")
const q = require("utils/LocalidadesEventoQuery")
const { default: VentasLocalidadPanel, agruparAsientos } = require("./VentasLocalidadPanel")

const silla = (id, fila, mesa, n, extra = {}) => ({ id, typo: "mesa", fila, mesa, silla: `${mesa}-s-${n}`, current: null, etiqueta: `Mesa ${mesa} silla ${n}`, ocupado: false, compra: null, ...extra })
const DATOS = {
    success: true, localidad: "VIP", tipo: "mesa", factor: 1, otrosEventos: [],
    asientos: [
        silla(1, "A", "A1", 1, { ocupado: true, compra: 9 }), silla(2, "A", "A1", 2, { ocupado: true, compra: 9 }),
        silla(3, "B", "B1", 1), silla(4, "B", "B1", 2), silla(5, "B", "B2", 1, { ocupado: true, compra: 8 }),
    ],
    compras: [
        { id: 9, nombre: "Ana Pérez", cedula: "0911", estado_pago: "Pagado", asientos: [1, 2] },
        { id: 8, nombre: "Luis", cedula: "0922", estado_pago: "Pagado", asientos: [5] },
    ],
}
const LOC = { id_localidades: 7, localidad: "VIP" }

beforeEach(() => {
    jest.clearAllMocks()
    q.VentasDeLocalidad.mockResolvedValue(DATOS)
    jest.spyOn(window, "confirm").mockReturnValue(true)
    window.scrollTo = jest.fn()
})
afterEach(() => window.confirm.mockRestore())

test("agrupa por fila y mesa en orden", () => {
    const g = agruparAsientos(DATOS.asientos, "mesa")
    expect(g.map((f) => [f.titulo, f.grupos.map((x) => x.titulo)])).toEqual([["Fila A", ["Mesa A1"]], ["Fila B", ["Mesa B1", "Mesa B2"]]])
})

test("cambiar los asientos de una compra: elige otros libres y guarda (reenvia con el mismo QR)", async () => {
    q.AsignarAsientosCompra.mockResolvedValue({ success: true, movidos: 2, reenviado: true })
    const toast = jest.fn()
    const u = userEvent.setup()
    render(<VentasLocalidadPanel codigoEvento="EV1" loc={LOC} toast={toast} onVolver={() => {}} />)
    expect(await screen.findByText("Ana Pérez")).toBeInTheDocument()
    expect(screen.getByText("Mesa A1 silla 1, Mesa A1 silla 2")).toBeInTheDocument()
    await u.click(screen.getAllByRole("button", { name: "Cambiar asientos" })[0])
    const guardar = screen.getByRole("button", { name: "Guardar y reenviar boletos" })
    expect(guardar).toBeEnabled() // ya tiene sus 2 asientos elegidos
    await u.click(screen.getByRole("button", { name: "Quitar todos" }))
    expect(guardar).toBeDisabled()
    expect(screen.getByTitle("Mesa B2 silla 1")).toBeDisabled() // de otra compra
    await u.click(screen.getByTitle("Mesa B1 silla 1"))
    await u.click(screen.getByTitle("Mesa B1 silla 2"))
    await u.click(guardar)
    await waitFor(() => expect(q.AsignarAsientosCompra).toHaveBeenCalledWith("EV1", 7, 9, [3, 4]))
    expect(toast).toHaveBeenCalledWith(expect.stringMatching(/mismo QR/))
})

test("numerar las mesas seguidas: revisa, muestra los cambios y aplica", async () => {
    q.RenumerarMesas.mockResolvedValueOnce({ success: true, revision: true, mesas: 3, renombradas: 2, asientos: 3, compras: 1, otrosEventos: [],
        nombres: [{ de: "A1", a: "A1" }, { de: "B1", a: "A2" }, { de: "B2", a: "A3" }] })
        .mockResolvedValueOnce({ success: true, aplicado: true, renombradas: 2, reenviados: 1 })
    const toast = jest.fn()
    const u = userEvent.setup()
    render(<VentasLocalidadPanel codigoEvento="EV1" loc={LOC} toast={toast} onVolver={() => {}} />)
    await u.click(await screen.findByRole("button", { name: "Revisar" }))
    expect(q.RenumerarMesas).toHaveBeenCalledWith("EV1", 7, { letra: "A", inicio: 1 }, false)
    expect(await screen.findByText(/B1 → A2 · B2 → A3/)).toBeInTheDocument()
    await u.click(screen.getByRole("button", { name: "Aplicar y reenviar boletos" }))
    await waitFor(() => expect(q.RenumerarMesas).toHaveBeenLastCalledWith("EV1", 7, { letra: "A", inicio: 1 }, true))
    expect(toast).toHaveBeenCalledWith("Mesas renumeradas: 2 mesas, 1 compra(s) reenviadas al correo")
})
