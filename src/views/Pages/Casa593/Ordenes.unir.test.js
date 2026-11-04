import React from "react"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

jest.mock("utils/Casa593AdminQuery")
const q = require("utils/Casa593AdminQuery")
jest.setTimeout(25000)
const { default: Ordenes } = require("./Ordenes")

const RANGO = { desde: "2026-10-01", hasta: "2026-10-27" }
// A: paquete $1.00, total $1.60, el comprobante muestra $1.00. B: otra transferencia del mismo cliente por $0.60
const A = { orden_id: "A", estado: "EN_REVISION", metodo_pago: "TRANSFERENCIA", comprobante_url: "https://x/a.jpg", nombre: "Laura", telefono: "+593994123456",
    monto: 1, total_a_cobrar: 1.6, ocr_monto_centavos: 100, fecha_creacion: "2026-10-27T15:00:00Z" }
const detalle = (extra = {}, orden = {}) => ({
    success: true, links: [], cliente: null, duplicado: null, comentarios: [], ocr_monto_centavos: 100, esperado_centavos: 160, unidos_centavos: 0, pagos_unidos: [], unida_a: null,
    candidatas_union: [{ orden_id: "B", paquete_nombre: "Paquete 10", votos: 10, monto_centavos: 60, numero: "222" }],
    orden: { ...A, cliente_nombre: "Laura", respuesta_pago: { ocr: { monto: "1.00", numero: "111" } }, votos: 10, ...orden }, ...extra,
})
const PLAN = { esperadoCentavos: 160, actualCentavos: 100, aportaCentavos: 60, nuevoCentavos: 160, resultado: "COMPLETO", faltaCentavos: 0, sobraCentavos: 0, ordenUnida: "B", ordenPrincipal: "A", coincidencia: ["correo", "nombre"] }

let notificar
beforeEach(() => {
    jest.clearAllMocks()
    notificar = jest.fn()
    q.OrdenesCasa593.mockResolvedValue({ success: true, total: 1, data: [A], paquetes: [], porMetodo: { TRANSFERENCIA: 1, EN_REVISION: 1 }, porRevision: { NORMAL: 0, INCOMPLETA: 1 }, metodosActivos: true, totalesActivos: true })
    q.OrdenCasa593.mockResolvedValue(detalle())
})
const abrir = async (u) => {
    await waitFor(() => expect(screen.getByText("A").closest("tr")).toBeTruthy())
    await u.click(within(screen.getByText("A").closest("tr")).getByRole("button", { name: "Ver detalle" }))
    return screen.findByRole("dialog", { hidden: true }, { timeout: 12000 })
}

test("tambien se puede escribir el numero de la otra orden, y un error del servidor se muestra", async () => {
    const u = userEvent.setup()
    q.OrdenCasa593.mockResolvedValue(detalle({ candidatas_union: [] }))
    q.UnirOrdenesCasa593.mockResolvedValue({ success: false, codigo: "OTRO_CLIENTE", message: "Las dos órdenes tienen que ser del mismo cliente (mismo WhatsApp)" })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    const dialogo = await abrir(u)
    await u.type(await within(dialogo).findByLabelText("o escribe el N° de la otra orden"), "X9")
    await u.click(within(dialogo).getByRole("button", { name: "Revisar unión", hidden: true }))
    expect(q.UnirOrdenesCasa593).toHaveBeenLastCalledWith("A", { otraOrden: "X9", aplicar: false })
    expect(await within(dialogo).findByText(/tienen que ser del mismo cliente/)).toBeInTheDocument()
    expect(within(dialogo).getByRole("button", { name: "Unir órdenes", hidden: true })).toBeDisabled()
})

test("una orden ya unida muestra a cual y no ofrece unir otra vez", async () => {
    const u = userEvent.setup()
    q.OrdenCasa593.mockResolvedValue(detalle({ unida_a: { orden: "A2", montoCentavos: 60 } }))
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    const dialogo = await abrir(u)
    expect(await within(dialogo).findByText(/Esta orden se unió a la orden/)).toBeInTheDocument()
    expect(within(dialogo).queryByText("Unir con otra orden del cliente")).not.toBeInTheDocument()
})

test("la principal ya unida muestra lo unido y, como llego el total, no ofrece unir mas", async () => {
    const u = userEvent.setup()
    q.OrdenCasa593.mockResolvedValue(detalle({ ocr_monto_centavos: 160, unidos_centavos: 60, pagos_unidos: [{ orden: "B", montoCentavos: 60, numero: "222" }], candidatas_union: [] }))
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    const dialogo = await abrir(u)
    expect(await within(dialogo).findByText(/Pagos unidos a esta orden: B \(\$ 0\.60, comprobante 222\)/)).toBeInTheDocument()
    expect(within(dialogo).queryByText("Unir con otra orden del cliente")).not.toBeInTheDocument()
})

test("une dos ordenes: revisa $1.00 + $0.60 = $1.60 (completo) y despues une", async () => {
    const u = userEvent.setup()
    jest.spyOn(window, "confirm").mockReturnValue(true)
    q.UnirOrdenesCasa593
        .mockResolvedValueOnce({ success: true, aplicado: false, resumen: PLAN })
        .mockResolvedValueOnce({ success: true, aplicado: true, resumen: PLAN, message: "Órdenes unidas: pago completo" })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    const dialogo = await abrir(u)
    expect(await within(dialogo).findByText("Unir con otra orden del cliente")).toBeInTheDocument()
    const unir = within(dialogo).getByRole("button", { name: "Unir órdenes", hidden: true })
    expect(unir).toBeDisabled() // primero se revisa
    await u.click(within(dialogo).getByLabelText("Otra orden del cliente"))
    await u.click(await screen.findByRole("option", { name: /B · Paquete 10 · \$ 0\.60 · comp\. 222/ }))
    await u.click(within(dialogo).getByRole("button", { name: "Revisar unión", hidden: true }))
    expect(q.UnirOrdenesCasa593).toHaveBeenLastCalledWith("A", { otraOrden: "B", aplicar: false })
    expect(await within(dialogo).findByText(/Queda como pago completo/)).toBeInTheDocument()
    expect(within(dialogo).getByText(/llegaron \$ 1\.00 \+ \$ 0\.60 de la orden B/)).toBeInTheDocument()
    await u.click(within(dialogo).getByRole("button", { name: "Unir órdenes", hidden: true }))
    expect(window.confirm).toHaveBeenCalled()
    expect(q.UnirOrdenesCasa593).toHaveBeenLastCalledWith("A", { otraOrden: "B", aplicar: true, nota: "" })
    await waitFor(() => expect(notificar).toHaveBeenCalledWith("Orden A: Órdenes unidas: pago completo", "success"))
    // al unir se recarga la lista y el detalle: se espera a que terminen antes de seguir
    await waitFor(() => expect(q.OrdenesCasa593).toHaveBeenCalledTimes(3))
    await waitFor(() => expect(q.OrdenCasa593).toHaveBeenCalledTimes(2))
    window.confirm.mockRestore()
})
