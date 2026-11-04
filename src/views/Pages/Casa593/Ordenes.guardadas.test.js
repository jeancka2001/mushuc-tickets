import React from "react"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

jest.mock("utils/Casa593AdminQuery")
const q = require("utils/Casa593AdminQuery")
jest.setTimeout(25000)
const { default: Ordenes } = require("./Ordenes")

const RANGO = { desde: "2026-10-01", hasta: "2026-10-27" }
const A = { orden_id: "o-a", estado: "EN_REVISION", metodo_pago: "TRANSFERENCIA", comprobante_url: "https://x/a.jpg", nombre: "Laura", telefono: "+593994123456",
    monto: 1, total_a_cobrar: 1.6, ocr_monto_centavos: 160, fecha_creacion: "2026-10-27T15:00:00Z" }
const B = { ...A, orden_id: "o-b", nombre: "Luis", telefono: "+593992111222" }
const RESP = { success: true, total: 2, data: [A, B], paquetes: [], porMetodo: { TRANSFERENCIA: 2, EN_REVISION: 2 },
    porRevision: { NORMAL: 2, INCOMPLETA: 0 }, guardadas: 3, metodosActivos: true, totalesActivos: true }

let notificar
beforeEach(() => {
    jest.clearAllMocks()
    notificar = jest.fn()
    q.OrdenesCasa593.mockResolvedValue(RESP)
    q.GuardarOrdenesCasa593.mockResolvedValue({ success: true, aplicadas: 1, omitidas: [], message: "1 orden guardada" })
    jest.spyOn(window, "prompt").mockReturnValue("esperar al viernes")
})
afterEach(() => window.prompt.mockRestore())
const fila = async (id) => { await waitFor(() => expect(screen.getByText(id).closest("tr")).toBeTruthy()); return screen.getByText(id).closest("tr") }

test("la pestana Guardadas muestra cuantas hay; sin ese dato (no admin o sin migracion) no aparece", async () => {
    const { unmount } = render(<Ordenes rango={RANGO} notificar={notificar} />)
    await fila("o-a")
    expect(screen.getByRole("tab", { name: /Guardadas \(3\)/ })).toBeInTheDocument()
    unmount()
    q.OrdenesCasa593.mockResolvedValue({ ...RESP, guardadas: null })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    await fila("o-a")
    expect(screen.queryByRole("tab", { name: /Guardadas/ })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Guardar para después" })).not.toBeInTheDocument()
})

test("guardar una orden desde la fila pide la nota, llama al servidor y recarga", async () => {
    const u = userEvent.setup()
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    const antes = q.OrdenesCasa593.mock.calls.length
    await u.click(within(await fila("o-a")).getByRole("button", { name: "Guardar para después" }))
    expect(window.prompt).toHaveBeenCalled()
    expect(q.GuardarOrdenesCasa593).toHaveBeenCalledWith("guardar", ["o-a"], "esperar al viernes")
    await waitFor(() => expect(notificar).toHaveBeenCalledWith("1 orden guardada", "success"))
    await waitFor(() => expect(q.OrdenesCasa593.mock.calls.length).toBeGreaterThan(antes)) // se recarga la lista
})

test("si cancelas la nota no se guarda nada", async () => {
    const u = userEvent.setup()
    window.prompt.mockReturnValue(null)
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    await u.click(within(await fila("o-a")).getByRole("button", { name: "Guardar para después" }))
    expect(q.GuardarOrdenesCasa593).not.toHaveBeenCalled()
})

test("en la pestana Guardadas se piden solo las guardadas y se recuperan desde la fila", async () => {
    const u = userEvent.setup()
    q.OrdenesCasa593.mockImplementation(async (p) => (p.guardadas === "1" ? { ...RESP, total: 1, data: [B] } : RESP))
    q.GuardarOrdenesCasa593.mockResolvedValue({ success: true, aplicadas: 1, omitidas: [], message: "1 orden recuperada" })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    await fila("o-a")
    await u.click(screen.getByRole("tab", { name: /Guardadas \(3\)/ }))
    await waitFor(() => expect(q.OrdenesCasa593).toHaveBeenLastCalledWith(expect.objectContaining({ guardadas: "1", estado: "", metodo: "" })))
    await u.click(within(await fila("o-b")).getByRole("button", { name: "Recuperar orden" }))
    expect(q.GuardarOrdenesCasa593).toHaveBeenCalledWith("recuperar", ["o-b"], "esperar al viernes")
    // volver a una pestana normal deja de pedir las guardadas
    await u.click(screen.getByRole("tab", { name: "Por revisar (2)" }))
    await waitFor(() => expect(q.OrdenesCasa593).toHaveBeenLastCalledWith(expect.objectContaining({ guardadas: "", estado: "EN_REVISION" })))
})

test("marcar varias en 'Por revisar' y guardarlas juntas", async () => {
    const u = userEvent.setup()
    q.GuardarOrdenesCasa593.mockResolvedValue({ success: true, aplicadas: 2, omitidas: [], message: "2 órdenes guardadas" })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    await fila("o-a")
    await u.click(screen.getByRole("tab", { name: "Por revisar (2)" }))
    await waitFor(() => expect(q.OrdenesCasa593).toHaveBeenLastCalledWith(expect.objectContaining({ estado: "EN_REVISION" })))
    await fila("o-a")
    await u.click(within(await fila("o-a")).getByRole("checkbox"))
    await u.click(within(await fila("o-b")).getByRole("checkbox"))
    await u.click(await screen.findByRole("button", { name: "Guardar 2 para después" }))
    expect(q.GuardarOrdenesCasa593).toHaveBeenCalledWith("guardar", expect.arrayContaining(["o-a", "o-b"]), "esperar al viernes")
    await waitFor(() => expect(notificar).toHaveBeenCalledWith("2 órdenes guardadas", "success"))
})

test("si no se pudo cambiar ninguna orden se avisa como advertencia", async () => {
    const u = userEvent.setup()
    q.GuardarOrdenesCasa593.mockResolvedValue({ success: true, aplicadas: 0, omitidas: [{ orden_id: "o-a", motivo: "Ya estaba guardada" }], message: "No se cambió ninguna orden: Ya estaba guardada" })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    await u.click(within(await fila("o-a")).getByRole("button", { name: "Guardar para después" }))
    await waitFor(() => expect(notificar).toHaveBeenCalledWith("No se cambió ninguna orden: Ya estaba guardada", "warning"))
})
