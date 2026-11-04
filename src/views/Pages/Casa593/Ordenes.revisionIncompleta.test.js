import React from "react"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

jest.mock("utils/Casa593AdminQuery")
const q = require("utils/Casa593AdminQuery")
jest.setTimeout(25000)
const { default: Ordenes, estadoVisible } = require("./Ordenes")

const RANGO = { desde: "2026-10-01", hasta: "2026-10-27" }
// Transferencias por revisar: una con el comprobante de $1.00 de $1.60 (incompleta) y otra con el monto completo
const INCOMPLETA = { orden_id: "o-inc", estado: "EN_REVISION", metodo_pago: "TRANSFERENCIA", comprobante_url: "https://x/a.jpg", nombre: "Laura", telefono: "+593994123456",
    monto: 1, total_a_cobrar: 1.6, ocr_monto_centavos: 100, fecha_creacion: "2026-10-27T15:00:00Z" }
const COMPLETA = { orden_id: "o-ok", estado: "EN_REVISION", metodo_pago: "TRANSFERENCIA", comprobante_url: "https://x/b.jpg", nombre: "Luis", telefono: "+593992111222",
    monto: 1, total_a_cobrar: 1.6, ocr_monto_centavos: 160, fecha_creacion: "2026-10-27T15:00:00Z" }
const RESP = { success: true, total: 2, data: [INCOMPLETA, COMPLETA], paquetes: [], porMetodo: { TRANSFERENCIA: 2, EN_REVISION: 2 },
    porRevision: { NORMAL: 1, INCOMPLETA: 1 }, metodosActivos: true, totalesActivos: true }

let notificar
beforeEach(() => {
    jest.clearAllMocks()
    notificar = jest.fn()
    q.OrdenesCasa593.mockResolvedValue(RESP)
})
const fila = async (id) => { await waitFor(() => expect(screen.getByText(id).closest("tr")).toBeTruthy()); return screen.getByText(id).closest("tr") }

test("estadoVisible: solo una transferencia por revisar con el comprobante por debajo de lo pedido es incompleta", () => {
    expect(estadoVisible(INCOMPLETA)).toBe("REVISAR_INCOMPLETO")
    expect(estadoVisible(COMPLETA)).toBe("EN_REVISION")
    expect(estadoVisible({ ...INCOMPLETA, ocr_monto_centavos: null })).toBe("EN_REVISION")
    expect(estadoVisible({ ...INCOMPLETA, estado: "ACREDITADO" })).toBe("ACREDITADO")
    expect(estadoVisible(null)).toBe(null)
})

test("la lista los muestra con estados distintos", async () => {
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    expect(within(await fila("o-inc")).getByText("Por revisar: pago incompleto")).toBeInTheDocument()
    expect(within(await fila("o-inc")).queryByText("Transferencia por revisar")).not.toBeInTheDocument()
    expect(within(await fila("o-ok")).getByText("Transferencia por revisar")).toBeInTheDocument()
})

test("hay una pestana aparte para las incompletas, cada una con su cuenta", async () => {
    const u = userEvent.setup()
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    await fila("o-inc")
    expect(screen.getByRole("tab", { name: "Por revisar (1)" })).toBeInTheDocument()
    await u.click(screen.getByRole("tab", { name: "Por revisar: incompletas (1)" }))
    await waitFor(() => expect(q.OrdenesCasa593).toHaveBeenLastCalledWith(expect.objectContaining({ estado: "REVISAR_INCOMPLETO", metodo: "" })))
    await u.click(screen.getByRole("tab", { name: "Por revisar (1)" }))
    await waitFor(() => expect(q.OrdenesCasa593).toHaveBeenLastCalledWith(expect.objectContaining({ estado: "EN_REVISION", metodo: "" })))
})

test("si el servidor no separa (sin porRevision) no aparece la pestana de incompletas", async () => {
    q.OrdenesCasa593.mockResolvedValue({ ...RESP, porRevision: null })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    await fila("o-inc")
    expect(screen.queryByRole("tab", { name: /incompletas/ })).not.toBeInTheDocument()
    expect(screen.getByRole("tab", { name: "Por revisar (2)" })).toBeInTheDocument()
})
