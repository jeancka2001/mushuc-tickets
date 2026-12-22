import React from "react"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

jest.mock("utils/Casa593AdminQuery")
const q = require("utils/Casa593AdminQuery")
// El detalle de la orden es una ventana MUI pesada: con toda la bateria corriendo en paralelo 5 s no alcanzan
jest.setTimeout(20000)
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

test("comprobante repetido: el numero sale en rojo en la lista con a donde esta repetido; sin repetir sale normal", async () => {
    q.OrdenesCasa593.mockResolvedValue({ success: true, total: 2, paquetes: [], porMetodo: POR_METODO, metodosActivos: true, data: [
        { orden_id: "o-rep", estado: "EN_REVISION", metodo_pago: "TRANSFERENCIA", comprobante_url: "https://x/1.jpg", numero_comprobante: "113222845",
            comprobante_repetido: "la compra de tickets #71902 (Pagado)", nombre: "Ana", telefono: "+593991", monto: 5, fecha_creacion: "2026-10-15T15:00:00Z" },
        { orden_id: "o-ok", estado: "EN_REVISION", metodo_pago: "TRANSFERENCIA", comprobante_url: "https://x/2.jpg", numero_comprobante: "555666777",
            comprobante_repetido: null, nombre: "Leo", telefono: "+593992", monto: 5, fecha_creacion: "2026-10-15T15:00:00Z" },
    ] })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    const rep = within(await filaLista("o-rep")).getByText("113222845 · repetido")
    expect(rep.closest(".MuiChip-colorError")).toBeTruthy()
    const ok = within(await filaLista("o-ok")).getByText("555666777")
    expect(ok.closest(".MuiChip-colorError")).toBeNull()
})

test("una orden ANULADA se puede reacreditar (por si el pago llego despues)", async () => {
    const u = userEvent.setup()
    jest.spyOn(window, "confirm").mockReturnValue(true)
    q.OrdenesCasa593.mockResolvedValue({ success: true, total: 1, paquetes: [], porMetodo: POR_METODO, metodosActivos: true, data: [
        { orden_id: "o-anu", estado: "ANULADA", metodo_pago: "DEUNA", link_pago: "https://deuna/x", nombre: "Ana", telefono: "+593991", monto: 2.49, fecha_creacion: "2026-10-15T15:00:00Z" },
    ] })
    q.ReacreditarOrdenCasa593.mockResolvedValue({ success: true, message: "Votos acreditados" })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    await u.click(within(await filaLista("o-anu")).getByRole("button", { name: "Reacreditar" }))
    await waitFor(() => expect(q.ReacreditarOrdenCasa593).toHaveBeenCalledWith("o-anu"))
    window.confirm.mockRestore()
})

test("transferencia por revisar: guardar el numero sin aprobar, y anularla (con motivo) aunque no tenga numero", async () => {
    const u = userEvent.setup()
    jest.spyOn(window, "prompt").mockReturnValue("Comprobante falso")
    q.OrdenCasa593.mockResolvedValue({ success: true, links: [], cliente: null,
        orden: { orden_id: "o-trf-rev", estado: "EN_REVISION", metodo_pago: "TRANSFERENCIA", telefono: "+593994", monto: 5, votos: 30, respuesta_pago: { ocr: {} } } })
    q.GuardarComprobanteCasa593.mockResolvedValue({ success: true, duplicado: { id: "o9", texto: "la orden de votos o9 (ACREDITADO)" },
        message: "Numero guardado, pero el comprobante 998877 ya se uso en la orden de votos o9 (ACREDITADO)" })
    q.AnularOrdenCasa593.mockResolvedValue({ success: true, message: "Orden anulada" })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    await u.click(within(await filaLista("o-trf-rev")).getByRole("button", { name: "Ver detalle" }))
    const dialogo = await screen.findByRole("dialog", { hidden: true }, { timeout: 4000 })
    const campo = await within(dialogo).findByLabelText("N° de comprobante del banco")
    expect(within(dialogo).getByRole("button", { name: "Guardar número", hidden: true })).toBeDisabled() // sin numero no se puede guardar
    await u.type(campo, "998877")
    await u.click(within(dialogo).getByRole("button", { name: "Guardar número", hidden: true }))
    await waitFor(() => expect(q.GuardarComprobanteCasa593).toHaveBeenCalledWith("o-trf-rev", "998877"))
    // si ya esta repetido avisa como advertencia y NO aprueba nada
    expect(notificar).toHaveBeenCalledWith(expect.stringContaining("ya se uso en la orden de votos o9"), "warning")
    expect(q.AprobarTransferenciaCasa593).not.toHaveBeenCalled()

    await u.click(within(dialogo).getByRole("button", { name: "Anular orden", hidden: true }))
    await waitFor(() => expect(q.AnularOrdenCasa593).toHaveBeenCalledWith("o-trf-rev", "Comprobante falso"))
    window.prompt.mockRestore()
})

test("anular: si el admin cancela el motivo no se anula nada", async () => {
    const u = userEvent.setup()
    jest.spyOn(window, "prompt").mockReturnValue(null)
    q.OrdenCasa593.mockResolvedValue({ success: true, links: [], cliente: null,
        orden: { orden_id: "o-trf-rev", estado: "PENDIENTE", metodo_pago: "TRANSFERENCIA", telefono: "+593994", monto: 5, votos: 30 } })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    await u.click(within(await filaLista("o-trf-rev")).getByRole("button", { name: "Ver detalle" }))
    const dialogo = await screen.findByRole("dialog", { hidden: true }, { timeout: 4000 })
    await u.click(await within(dialogo).findByRole("button", { name: "Anular orden", hidden: true }))
    expect(q.AnularOrdenCasa593).not.toHaveBeenCalled()
    window.prompt.mockRestore()
})

test("comprobante: al hacer clic en la foto se abre ampliada", async () => {
    const u = userEvent.setup()
    q.OrdenCasa593.mockResolvedValue({ success: true, links: [], cliente: null,
        orden: { orden_id: "o-trf-rev", estado: "ACREDITADO", metodo_pago: "TRANSFERENCIA", telefono: "+593994", monto: 5, votos: 30, comprobante_url: "https://inbox.send.ec/x.jpg" } })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    await u.click(within(await filaLista("o-trf-rev")).getByRole("button", { name: "Ver detalle" }))
    const dialogo = await screen.findByRole("dialog", { hidden: true }, { timeout: 4000 })
    await u.click(await within(dialogo).findByAltText("Comprobante", { hidden: true }))
    expect(await screen.findByAltText("Comprobante ampliado", { hidden: true })).toBeInTheDocument()
})

test("botones del panel: leer comprobantes con OCR (no aprueba) y revisar pagos Deuna, cada uno pide confirmar y resume el resultado", async () => {
    const u = userEvent.setup()
    jest.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValue(true)
    q.LeerComprobantesOcrCasa593.mockResolvedValue({ success: true, leidos: 20, conNumero: 17, sinNumero: 1, noLeidos: 2, repetidos: [{ ordenId: "o1" }], quedan: 4 })
    q.RevisarPagosDeunaCasa593.mockResolvedValue({ success: true, revisadas: 12, acreditadas: ["o-a", "o-b"], conProblema: [] })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    await filaLista("o-ppx")
    await u.click(screen.getByRole("button", { name: "Leer comprobantes con OCR" }))
    expect(q.LeerComprobantesOcrCasa593).not.toHaveBeenCalled() // el admin no confirmo
    await u.click(screen.getByRole("button", { name: "Leer comprobantes con OCR" }))
    await waitFor(() => expect(q.LeerComprobantesOcrCasa593).toHaveBeenCalledWith(20))
    expect(notificar).toHaveBeenCalledWith("OCR: 20 leídos, 17 con número, 1 REPETIDOS (en rojo), 2 no se pudieron leer · Quedan 4: vuelve a pulsar", "warning")

    await u.click(screen.getByRole("button", { name: "Revisar pagos Deuna" }))
    await waitFor(() => expect(q.RevisarPagosDeunaCasa593).toHaveBeenCalledWith(3))
    expect(notificar).toHaveBeenCalledWith("Deuna: 12 revisadas, 2 estaban pagadas y se acreditaron (o-a, o-b)", "success")
    window.confirm.mockRestore()
})

test("la hora de creacion sale ya convertida a Ecuador (creada_ec); sin ella se convierte en el navegador", async () => {
    q.OrdenesCasa593.mockResolvedValue({ success: true, total: 1, paquetes: [], porMetodo: POR_METODO, metodosActivos: true, data: [
        { orden_id: "o-hora", estado: "PENDIENTE", metodo_pago: "DEUNA", link_pago: "https://deuna/x", nombre: "Ana Paz", telefono: "+593991", monto: 2.49,
            fecha_creacion: "2026-10-24T04:26:26.000Z", creada_ec: "2026-10-23 18:26" },
    ] })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    const fila = await filaLista("o-hora")
    expect(within(fila).getByText("2026-10-23 18:26")).toBeInTheDocument()
    expect(within(fila).getByText("Ana Paz")).toBeInTheDocument()
})

test("detalle de una orden de la pagina web: se ve el nombre del cliente (viene en la orden, no en los vinculos)", async () => {
    const u = userEvent.setup()
    q.OrdenCasa593.mockResolvedValue({ success: true, links: [], cliente: null,
        orden: { orden_id: "o-trf-rev", origen: "WEB", cliente_nombre: "Laura Carrera", cliente_correo: "laura@x.com", cliente_cedula: "0912345678",
            estado: "PENDIENTE", metodo_pago: "TRANSFERENCIA", telefono: "", monto: 5, votos: 30, creada_ec: "2026-10-23 18:26" } })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    await u.click(within(await filaLista("o-trf-rev")).getByRole("button", { name: "Ver detalle" }))
    const dialogo = await screen.findByRole("dialog", { hidden: true }, { timeout: 4000 })
    expect(await within(dialogo).findByText("Orden o-trf-rev · Laura Carrera", { exact: false })).toBeInTheDocument()
    expect(within(dialogo).getByText("laura@x.com · 0912345678")).toBeInTheDocument()
    expect(within(dialogo).getByText("2026-10-23 18:26", { exact: false })).toBeInTheDocument()
})

test("analizar pago: muestra lo que se envio a Deuna, lo que respondio y la conclusion; con pago confirmado ofrece Reacreditar", async () => {
    const u = userEvent.setup()
    jest.spyOn(window, "confirm").mockReturnValue(true)
    q.OrdenCasa593.mockResolvedValue({ success: true, links: [{ token_pago: "dn-1", link_pago: "https://deuna/1", metodo: "DEUNA", estado_pasarela: null }], cliente: null,
        orden: { orden_id: "o-anu", estado: "ANULADA", metodo_pago: "DEUNA", telefono: "+593991", monto: 0.99, votos: 5 } })
    q.OrdenesCasa593.mockResolvedValue({ success: true, total: 1, paquetes: [], porMetodo: POR_METODO, metodosActivos: true, data: [
        { orden_id: "o-anu", estado: "ANULADA", metodo_pago: "DEUNA", link_pago: "https://deuna/1", nombre: "Ana", telefono: "+593991", monto: 0.99, fecha_creacion: "2026-10-24T00:00:00Z" } ] })
    q.AnalizarPagoCasa593.mockResolvedValue({ success: true, conclusion: "La pasarela confirma el pago (DEUNA) y la orden esta ANULADA: pulsa Reacreditar para acreditarla.",
        resultados: [{ metodo: "DEUNA", token: "dn-1", estado: "SUCCESS", pagado: true, montoCentavos: 185, cubreElPrecio: true, referencia: "DEUNA-578868406154",
            enviado: { servicio: "Deuna", operacion: "POST /payment/info", cuerpo: { idTransacionReference: "dn-1", idType: "0" } },
            respuesta: { status: "SUCCESS", amount: 1.85 }, avisoDeuna: null }] })
    q.ReacreditarOrdenCasa593.mockResolvedValue({ success: true, message: "Votos acreditados" })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    await u.click(within(await filaLista("o-anu")).getByRole("button", { name: "Ver detalle" }))
    const dialogo = await screen.findByRole("dialog", { hidden: true }, { timeout: 4000 })
    await u.click(await within(dialogo).findByRole("button", { name: /Analizar pago/, hidden: true }))
    await waitFor(() => expect(q.AnalizarPagoCasa593).toHaveBeenCalledWith("o-anu"))
    expect(await within(dialogo).findByText(/La pasarela confirma el pago/)).toBeInTheDocument()
    expect(within(dialogo).getByText(/POST \/payment\/info/)).toBeInTheDocument()
    expect(within(dialogo).getByText("No llegó ningún aviso a nuestro servidor")).toBeInTheDocument()
    expect(within(dialogo).getByText(/cubre el precio de la orden/)).toBeInTheDocument()
    expect(q.ReacreditarOrdenCasa593).not.toHaveBeenCalled() // analizar nunca acredita por si solo
    await u.click(within(dialogo).getAllByRole("button", { name: "Reacreditar", hidden: true })[0])
    await waitFor(() => expect(q.ReacreditarOrdenCasa593).toHaveBeenCalledWith("o-anu"))
    window.confirm.mockRestore()
})
