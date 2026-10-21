import React from "react"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

jest.mock("utils/Casa593AdminQuery")
const q = require("utils/Casa593AdminQuery")
const { default: Ordenes, aprobadaPorOcr, textoDesglose } = require("./Ordenes")

const RANGO = { desde: "2026-10-01", hasta: "2026-10-15" }
const FILAS = [
    { orden_id: "o-ppx", estado: "ACREDITADO", metodo_pago: "PAGOPLUX", link_pago: "https://pagoplux/x", referencia_pago: "PPX-1", nombre: "Ana", telefono: "+593991", monto: 2.49, cobrado: 2.92, fecha_creacion: "2026-10-15T15:00:00Z" },
    { orden_id: "o-deuna", estado: "ACREDITADO", metodo_pago: "DEUNA", link_pago: "https://deuna/x", referencia_pago: "DEUNA-77", nombre: "Luis", telefono: "+593992", monto: 2.49, cobrado: 2.92, fecha_creacion: "2026-10-15T15:00:00Z" },
    { orden_id: "o-trf-auto", estado: "ACREDITADO", metodo_pago: "TRANSFERENCIA", referencia_pago: "TRF-COMP123456", revisado_por: null, nombre: "Mia", telefono: "+593993", monto: 5, cobrado: 5, fecha_creacion: "2026-10-15T15:00:00Z" },
    { orden_id: "o-trf-rev", estado: "EN_REVISION", metodo_pago: "TRANSFERENCIA", comprobante_url: "https://inbox.send.ec/x.jpg", ocr_motivo: "Banco emisor BdP no habilitado para aprobacion automatica", nombre: "Leo", telefono: "+593994", monto: 5, fecha_creacion: "2026-10-15T15:00:00Z" },
]
const POR_METODO = { PAGOPLUX: 7, DEUNA: 2, TRANSFERENCIA: 3, SIN_METODO: 1, EN_REVISION: 2 }

// La tabla vuelve a cargar a los 400 ms (debounce del buscador): se espera esa carga antes de hacer clic en una fila
const filaLista = async (ordenId) => {
    await waitFor(() => expect(q.OrdenesCasa593).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(screen.getByText(ordenId).closest("tr")).toBeTruthy())
    return screen.getByText(ordenId).closest("tr")
}

// Misma logica que AprobarTransferenciaConAviso (probada en utils/Casa593AdminQuery/index.test.js), sobre el mock
const conAvisoSobreMock = (q) => q.AprobarTransferenciaConAviso.mockImplementation(async (id, ref) => {
    const r = await q.AprobarTransferenciaCasa593(id, ref)
    if (r?.codigo !== "COMPROBANTE_DUPLICADO") return r
    return window.confirm(r.mensaje) ? q.AprobarTransferenciaCasa593(id, ref, true) : { ...r, cancelado: true }
})

let notificar
beforeEach(() => {
    jest.clearAllMocks()
    conAvisoSobreMock(q)
    notificar = jest.fn()
    q.OrdenesCasa593.mockResolvedValue({ success: true, total: FILAS.length, data: FILAS, paquetes: ["Pack 30"], porMetodo: POR_METODO, metodosActivos: true })
})

test("aprobadaPorOcr: solo transferencias acreditadas sin un admin que las revisara", () => {
    expect(aprobadaPorOcr(FILAS[2])).toBe(true)
    expect(aprobadaPorOcr({ ...FILAS[2], revisado_por: 4 })).toBe(false)
    expect(aprobadaPorOcr(FILAS[3])).toBe(false)
    expect(aprobadaPorOcr(FILAS[1])).toBe(false)
})

test("pestanas por metodo con sus conteos; cada una filtra la consulta", async () => {
    const u = userEvent.setup()
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    expect(await screen.findByRole("tab", { name: "Todas (13)" })).toHaveAttribute("aria-selected", "true")
    for (const nombre of ["Tarjeta (link) (7)", "Banco Pichincha (2)", "Transferencia (3)", "Por revisar (2)", "Sin pagar aún (1)"]) {
        expect(screen.getByRole("tab", { name: nombre })).toBeInTheDocument()
    }

    await u.click(screen.getByRole("tab", { name: "Banco Pichincha (2)" }))
    await waitFor(() => expect(q.OrdenesCasa593).toHaveBeenLastCalledWith(expect.objectContaining({ metodo: "DEUNA", estado: "", page: 1 })))

    await u.click(screen.getByRole("tab", { name: "Por revisar (2)" }))
    await waitFor(() => expect(q.OrdenesCasa593).toHaveBeenLastCalledWith(expect.objectContaining({ metodo: "", estado: "EN_REVISION" })))
    expect(screen.getByRole("tab", { name: "Por revisar (2)" })).toHaveAttribute("aria-selected", "true")

    // Al salir de "Por revisar" se quita el filtro de estado que puso esa pestana
    await u.click(screen.getByRole("tab", { name: "Transferencia (3)" }))
    await waitFor(() => expect(q.OrdenesCasa593).toHaveBeenLastCalledWith(expect.objectContaining({ metodo: "TRANSFERENCIA", estado: "" })))
})

test("en la lista se ve el metodo, la aprobacion automatica y por que una transferencia quedo para revision", async () => {
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    const auto = (await screen.findByText("o-trf-auto")).closest("tr")
    expect(within(auto).getByText("Transferencia")).toBeInTheDocument()
    expect(within(auto).getByText("auto")).toBeInTheDocument()
    const rev = screen.getByText("o-trf-rev").closest("tr")
    expect(within(rev).getByText(/Banco emisor BdP no habilitado/)).toBeInTheDocument()
    expect(within(screen.getByText("o-deuna").closest("tr")).getByText("Banco Pichincha")).toBeInTheDocument()
    expect(within(screen.getByText("o-ppx").closest("tr")).queryByText("auto")).not.toBeInTheDocument()
})

test("sin la migracion de metodos avisa y no muestra las pestanas de metodo", async () => {
    q.OrdenesCasa593.mockResolvedValue({ success: true, total: 0, data: [], paquetes: [], porMetodo: null, metodosActivos: false })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    expect(await screen.findByText(/Banco Pichincha, Banco Guayaquil y transferencia no están activos/)).toBeInTheDocument()
    expect(screen.getByRole("tab", { name: "Todas" })).toBeInTheDocument()
    expect(screen.queryByRole("tab", { name: /Banco Pichincha/ })).not.toBeInTheDocument()
})

test("detalle de una transferencia en revision: lectura del OCR, motivo y numero sugerido para aprobar", async () => {
    const u = userEvent.setup()
    jest.spyOn(window, "confirm").mockReturnValue(true)
    q.OrdenCasa593.mockResolvedValue({
        success: true, links: [], cliente: { nombre: "Leo", correo: "l@x.com", cedula: "" },
        orden: { orden_id: "o-trf-rev", estado: "EN_REVISION", metodo_pago: "TRANSFERENCIA", telefono: "+593994", monto: 5, votos: 30,
            comprobante_url: "https://inbox.send.ec/x.jpg",
            respuesta_pago: {
                ocr: { monto: "5.00", receptor: "TICKETSECUADOR S.A.", cuenta: "****8093", bancoEmisor: "BdP", bancoReceptor: "Banco Pichincha",
                    tipo: "Transferencia", fecha: "15/10/2026", numero: "123456", resultado: "pendiente", sospecha: "bajo", motivo: "emisor no habilitado" },
                validacion: { valido: false, motivo: "Banco emisor BdP no habilitado para aprobacion automatica", automatica: false, confiable: true },
            } },
    })
    q.AprobarTransferenciaCasa593.mockResolvedValue({ success: true, message: "Transferencia aprobada y votos acreditados" })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    const fila = await filaLista("o-trf-rev")
    await u.click(within(fila).getByRole("button", { name: "Ver detalle" }))

    const dialogo = await screen.findByRole("dialog", { hidden: true }, { timeout: 4000 })
    expect(await within(dialogo).findByText("Lectura del comprobante (OCR del bot)")).toBeInTheDocument()
    expect(within(dialogo).getByText(/Quedó para revisión manual/)).toHaveTextContent("Banco emisor BdP no habilitado")
    expect(within(dialogo).getByText("BdP")).toBeInTheDocument()
    expect(within(dialogo).getByText("(orden: $ 5.00)", { exact: false })).toBeInTheDocument()
    expect(within(dialogo).getByLabelText("N° de comprobante del banco")).toHaveValue("123456")

    await u.click(within(dialogo).getByRole("button", { name: "Aprobar y acreditar", hidden: true }))
    await waitFor(() => expect(q.AprobarTransferenciaCasa593).toHaveBeenCalledWith("o-trf-rev", "123456"))
    window.confirm.mockRestore()
})

test("detalle de una transferencia aprobada sola: lo dice en 'Revisado por'", async () => {
    const u = userEvent.setup()
    q.OrdenCasa593.mockResolvedValue({
        success: true, links: [], cliente: null,
        orden: { ...FILAS[2], votos: 30, respuesta_pago: { ocr: { monto: "5.00" }, validacion: { valido: true, motivo: "Comprobante validado", automatica: true, confiable: true } } },
    })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    await u.click(within(await filaLista("o-trf-auto")).getByRole("button", { name: "Ver detalle" }))
    const dialogo = await screen.findByRole("dialog", { hidden: true }, { timeout: 4000 })
    expect(await within(dialogo).findByText("Automático (validación del comprobante)")).toBeInTheDocument()
    expect(within(dialogo).getByText(/Aprobada automáticamente/)).toHaveTextContent("Comprobante validado")
})

test("transferencia por revisar con un comprobante ya usado: lo avisa en el detalle y no aprueba si el admin no confirma", async () => {
    const u = userEvent.setup()
    jest.spyOn(window, "confirm").mockReturnValueOnce(true).mockReturnValueOnce(false)
    q.OrdenCasa593.mockResolvedValue({
        success: true, links: [], cliente: null,
        duplicado: { tipo: "tickets", id: 501, texto: "la compra de tickets #501 (Pagado)" },
        orden: { orden_id: "o-trf-rev", estado: "EN_REVISION", metodo_pago: "TRANSFERENCIA", telefono: "+593994", monto: 5, votos: 30,
            respuesta_pago: { ocr: { numero: "123456" }, validacion: { valido: false, motivo: "Comprobante 123456 ya usado en la compra de tickets #501 (Pagado)" } } },
    })
    q.AprobarTransferenciaCasa593.mockResolvedValue({ success: false, codigo: "COMPROBANTE_DUPLICADO", mensaje: "El comprobante 123456 ya se usó en la compra de tickets #501 (Pagado)" })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    await u.click(within(await filaLista("o-trf-rev")).getByRole("button", { name: "Ver detalle" }))
    const dialogo = await screen.findByRole("dialog", { hidden: true }, { timeout: 4000 })
    expect(await within(dialogo).findByText(/ya se usó en/)).toHaveTextContent("El N° de comprobante que leyó el OCR (123456) ya se usó en la compra de tickets #501 (Pagado)")

    await u.click(within(dialogo).getByRole("button", { name: "Aprobar y acreditar", hidden: true }))
    await waitFor(() => expect(notificar).toHaveBeenCalledWith("Orden o-trf-rev: no se aprobó (comprobante ya usado)", "info"))
    expect(window.confirm.mock.calls[1][0]).toBe("El comprobante 123456 ya se usó en la compra de tickets #501 (Pagado)")
    expect(q.AprobarTransferenciaCasa593).toHaveBeenCalledTimes(1) // no se reintento con forzar
    window.confirm.mockRestore()
})

test("al aprobar una transferencia ofrece avisarle al cliente por WhatsApp con el link al bot", async () => {
    const u = userEvent.setup()
    jest.spyOn(window, "confirm").mockReturnValue(true)
    q.OrdenCasa593.mockResolvedValue({ success: true, links: [], cliente: null,
        orden: { orden_id: "o-trf-rev", estado: "EN_REVISION", metodo_pago: "TRANSFERENCIA", telefono: "+593994", monto: 5, votos: 30, respuesta_pago: null } })
    q.AprobarTransferenciaCasa593.mockResolvedValue({ success: true, votosAcreditados: 30, message: "Transferencia aprobada y votos acreditados" })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    await u.click(within(await filaLista("o-trf-rev")).getByRole("button", { name: "Ver detalle" }))
    const dialogo = await screen.findByRole("dialog", { hidden: true }, { timeout: 4000 })
    await u.type(within(dialogo).getByLabelText("N° de comprobante del banco"), "123456")
    await u.click(within(dialogo).getByRole("button", { name: "Aprobar y acreditar", hidden: true }))
    const aviso = await screen.findByText(/aprobada:/)
    expect(aviso).toHaveTextContent("Orden o-trf-rev aprobada: +30 votos para +593994")
    const link = screen.getAllByRole("link", { name: /Avisar por WhatsApp/, hidden: true })[0].getAttribute("href")
    expect(link.startsWith("https://wa.me/593994?text=")).toBe(true)
    expect(decodeURIComponent(link)).toContain("+30 votos* ya están en tu cuenta")
    expect(decodeURIComponent(link)).toContain("https://wa.me/593980009000")
    window.confirm.mockRestore()
})

test("transferencia acreditada: boton de WhatsApp en la fila; links de intentos anteriores marcados", async () => {
    const u = userEvent.setup()
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    const fila = await filaLista("o-trf-auto")
    expect(within(fila).getByRole("link", { name: "Avisar al cliente por WhatsApp" }).getAttribute("href")).toContain("https://wa.me/593993?text=")
    expect(within(await filaLista("o-ppx")).queryByRole("link", { name: "Avisar al cliente por WhatsApp" })).not.toBeInTheDocument()

    q.OrdenCasa593.mockResolvedValue({ success: true, cliente: null,
        links: [{ token_pago: "dn-1", link_pago: "https://pay.deuna.app/x", metodo: "DEUNA", estado_pasarela: null, fecha_creacion: "2026-10-15T15:00:00Z" }],
        orden: { ...FILAS[2], votos: 30, respuesta_pago: null } })
    await u.click(within(fila).getByRole("button", { name: "Ver detalle" }))
    const dialogo = await screen.findByRole("dialog", { hidden: true }, { timeout: 4000 })
    expect(await within(dialogo).findByText("Links de pago de intentos anteriores (1)")).toBeInTheDocument()
    expect(within(dialogo).getByText("Banco Pichincha: intento anterior, sin pago")).toBeInTheDocument()
})

test("si el aviso automatico por WhatsApp salio, no muestra el boton manual", async () => {
    const u = userEvent.setup()
    jest.spyOn(window, "confirm").mockReturnValue(true)
    q.OrdenCasa593.mockResolvedValue({ success: true, links: [], cliente: null,
        orden: { orden_id: "o-trf-rev", estado: "EN_REVISION", metodo_pago: "TRANSFERENCIA", telefono: "+593994", monto: 5, votos: 30, respuesta_pago: null } })
    q.AprobarTransferenciaCasa593.mockResolvedValue({ success: true, votosAcreditados: 30, message: "Transferencia aprobada y votos acreditados", aviso: { ok: true } })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    await u.click(within(await filaLista("o-trf-rev")).getByRole("button", { name: "Ver detalle" }))
    const dialogo = await screen.findByRole("dialog", { hidden: true }, { timeout: 4000 })
    await u.type(within(dialogo).getByLabelText("N° de comprobante del banco"), "123456")
    await u.click(within(dialogo).getByRole("button", { name: "Aprobar y acreditar", hidden: true }))
    await waitFor(() => expect(notificar).toHaveBeenCalledWith("Orden o-trf-rev: Transferencia aprobada y votos acreditados · Se le avisó al cliente por WhatsApp ✅", "success"))
    expect(screen.queryByText(/aprobada: \+30 votos para/)).not.toBeInTheDocument()
    window.confirm.mockRestore()
})

test("textoDesglose: arma el detalle de los cargos que se le pidieron al cliente", () => {
    expect(textoDesglose({ planCentavos: 100, porcentajeCentavos: 0, fijoCentavos: 0, pasarelaCentavos: 20, pasarelaPorcentaje: 4 }))
        .toBe("cargo del plan $ 1.00 + comisión pasarela 4% $ 0.20")
    expect(textoDesglose({ cargosMetodoCentavos: 43, recargoBancoCentavos: 50 })).toBe("cargos del método $ 0.43 + recargo del banco $ 0.50")
    expect(textoDesglose(null)).toBe("")
})

test("lista y detalle muestran precio, cargos, total a cobrar y lo cobrado (en rojo si es menos)", async () => {
    const u = userEvent.setup()
    const conTotal = { ...FILAS[0], cargos: 0.43, total_a_cobrar: 2.92, cobrado: 2.5 }
    q.OrdenesCasa593.mockResolvedValue({ success: true, total: 1, data: [conTotal], paquetes: [], porMetodo: POR_METODO, metodosActivos: true, totalesActivos: true })
    q.OrdenCasa593.mockResolvedValue({ success: true, cliente: null,
        links: [{ token_pago: "ppx-1", link_pago: "https://pagoplux/x", metodo: "PAGOPLUX", estado_pasarela: "PAGADO", monto_pedido: 2.92, monto_pasarela: "2.50", fecha_creacion: "2026-10-15T15:00:00Z" }],
        orden: { ...conTotal, votos: 10, desglose_cobro: { planCentavos: 43, porcentajeCentavos: 0, fijoCentavos: 0 } } })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    const fila = await filaLista("o-ppx")
    expect(within(fila).getByText("$ 2.92")).toBeInTheDocument()
    expect(within(fila).getByText("$ 0.43")).toBeInTheDocument()
    await u.click(within(fila).getByRole("button", { name: "Ver detalle" }))
    const dialogo = await screen.findByRole("dialog", { hidden: true }, { timeout: 4000 })
    expect(await within(dialogo).findByText("(cargo del plan $ 0.43)", { exact: false })).toBeInTheDocument()
    expect(within(dialogo).getByText("(menos de lo que se pidió)", { exact: false })).toBeInTheDocument()
    expect(within(dialogo).getAllByText("$ 2.92").length).toBeGreaterThanOrEqual(2) // total a cobrar y lo que pedia el link
})

test("sin la migracion de totales avisa que falta para ver el total a cobrar", async () => {
    q.OrdenesCasa593.mockResolvedValue({ success: true, total: 0, data: [], paquetes: [], porMetodo: POR_METODO, metodosActivos: true, totalesActivos: false })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    expect(await screen.findByText(/2026-10-21-casa593-totales/)).toBeInTheDocument()
})
