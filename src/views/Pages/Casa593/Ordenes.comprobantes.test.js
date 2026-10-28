import React from "react"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

jest.mock("utils/Casa593AdminQuery")
const q = require("utils/Casa593AdminQuery")
jest.setTimeout(20000)
const { default: Ordenes } = require("./Ordenes")

const RANGO = { desde: "2026-10-01", hasta: "2026-10-27" }
const ORDEN = {
    orden_id: "o-inc", estado: "EN_REVISION", metodo_pago: "TRANSFERENCIA", comprobante_url: "https://inbox.send.ec/x.jpg", nombre: "Laura Carrera",
    telefono: "+593994123456", monto: 1, total_a_cobrar: 1.6, cargos: 0.6, ocr_monto_centavos: 100, fecha_creacion: "2026-10-27T15:00:00Z",
}
const detalle = (extra = {}, orden = {}) => ({
    success: true, links: [], cliente: null, duplicado: null, comentarios: [], ocr_monto_centavos: 100, esperado_centavos: 160,
    orden: { orden_id: "o-inc", estado: "EN_REVISION", metodo_pago: "TRANSFERENCIA", telefono: "+593994123456", cliente_nombre: "Laura Carrera", cliente_correo: "laura@x.com",
        monto: 1, votos: 10, total_a_cobrar: 1.6, cargos: 0.6, respuesta_pago: { ocr: { monto: "1.00", numero: "123456" }, validacion: { valido: false, motivo: "Monto distinto" } }, ...orden },
    ...extra,
})

const filaLista = async (ordenId) => {
    await waitFor(() => expect(q.OrdenesCasa593).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(screen.getByText(ordenId).closest("tr")).toBeTruthy())
    return screen.getByText(ordenId).closest("tr")
}
const abrirDetalle = async (u, ordenId = "o-inc") => {
    await u.click(within(await filaLista(ordenId)).getByRole("button", { name: "Ver detalle" }))
    return screen.findByRole("dialog", { hidden: true }, { timeout: 4000 })
}
const ventanaDe = async (texto, selector = "*") => within((await screen.findByText(texto, { selector })).closest('[role="dialog"]'))

let notificar
beforeEach(() => {
    jest.clearAllMocks()
    notificar = jest.fn()
    q.OrdenesCasa593.mockResolvedValue({ success: true, total: 1, data: [ORDEN], paquetes: [], porMetodo: { TRANSFERENCIA: 1, EN_REVISION: 1 }, metodosActivos: true, totalesActivos: true })
    q.OrdenCasa593.mockResolvedValue(detalle())
})

describe("correo al cliente (sale desde el sistema y dice si salio)", () => {
    const abrirCorreo = async (u) => {
        const dialogo = await abrirDetalle(u)
        await u.click((await within(dialogo).findAllByRole("button", { name: /Escribir por correo/, hidden: true }))[0])
        return ventanaDe("Enviar correo al cliente")
    }

    test("envia con el asunto y el mensaje, muestra que salio y refresca el detalle (queda un comentario)", async () => {
        const u = userEvent.setup()
        q.EnviarCorreoCasa593.mockResolvedValue({ success: true, destino: "laura@x.com", message: "Correo enviado a laura@x.com" })
        render(<Ordenes rango={RANGO} notificar={notificar} />)
        const correo = await abrirCorreo(u)
        expect(correo.getByText("laura@x.com")).toBeInTheDocument()
        await u.type(correo.getByLabelText("Mensaje", { selector: "textarea" }), "Necesitamos tu comprobante, gracias")
        const detallesAntes = q.OrdenCasa593.mock.calls.length
        await u.click(correo.getByRole("button", { name: "Enviar correo" }))
        expect(await correo.findByText("✓ Correo enviado a laura@x.com")).toBeInTheDocument()
        expect(q.EnviarCorreoCasa593).toHaveBeenCalledWith("o-inc", "Tu orden o-inc de La Casa 593", expect.stringContaining("Necesitamos tu comprobante, gracias"))
        await waitFor(() => expect(q.OrdenCasa593.mock.calls.length).toBeGreaterThan(detallesAntes))
    })

    test("si el servidor no lo pudo enviar, lo dice con el motivo (ya no se queda sin respuesta)", async () => {
        const u = userEvent.setup()
        q.EnviarCorreoCasa593.mockResolvedValue({ success: false, message: "No se pudo enviar el correo a laura@x.com: El servidor no tiene configurado el correo de envío" })
        render(<Ordenes rango={RANGO} notificar={notificar} />)
        const correo = await abrirCorreo(u)
        await u.type(correo.getByLabelText("Mensaje", { selector: "textarea" }), "Necesitamos tu comprobante, gracias")
        await u.click(correo.getByRole("button", { name: "Enviar correo" }))
        expect(await correo.findByText(/El servidor no tiene configurado el correo de envío/)).toBeInTheDocument()
        expect(correo.getByRole("button", { name: "Enviar correo" })).toBeEnabled()
        q.EnviarCorreoCasa593.mockRejectedValue(new Error("red"))
        await u.click(correo.getByRole("button", { name: "Enviar correo" }))
        expect(await correo.findByText(/no hay conexión con el servidor/)).toBeInTheDocument()
    })
})

describe("comprobante repetido: todas las coincidencias y el analisis", () => {
    const USOS = [
        { tipo: "votos", id: "o-2", estado: "ACREDITADO", pagado: true, anulado: false, nombre: "Pedro Pagado", telefono: "+593990000002", correo: "", monto: 5, fecha: "2026-10-20 10:00", detalle: "Pack 10 · 10 votos" },
        { tipo: "tickets", id: "71902", estado: "Comprobar", pagado: false, anulado: false, nombre: "Sofia Tickets", telefono: "0991112233", correo: "s@x.com", monto: 15, fecha: "2026-10-21 09:00", detalle: "Compra de tickets" },
        { tipo: "votos", id: "o-3", estado: "ANULADA", pagado: false, anulado: true, nombre: "Ana Anulada", telefono: "+593990000003", correo: "", monto: 5, fecha: "2026-10-22 11:00", detalle: "Pack 10 · 10 votos" },
    ]
    const conRepetidos = (extra = {}) => detalle({ duplicados: USOS, duplicado: { tipo: "votos", id: "o-2", texto: "la orden de votos o-2 (ACREDITADO)" }, ...extra })

    test("el aviso lista TODAS las compras con ese numero (no solo una), con cliente y estado", async () => {
        const u = userEvent.setup()
        q.OrdenCasa593.mockResolvedValue(conRepetidos())
        render(<Ordenes rango={RANGO} notificar={notificar} />)
        const dialogo = await abrirDetalle(u)
        expect(await within(dialogo).findByText(/aparece en 3 otras compras/)).toBeInTheDocument()
        for (const nombre of ["Pedro Pagado", "Sofia Tickets", "Ana Anulada"]) expect(within(dialogo).getByText(nombre)).toBeInTheDocument()
        expect(within(dialogo).getByText("Pagado · ACREDITADO")).toBeInTheDocument()
        expect(within(dialogo).getByText("Sin pagar · Comprobar")).toBeInTheDocument()
        expect(within(dialogo).getByText("Anulado · ANULADA")).toBeInTheDocument()
        // con la lista completa ya no sale el aviso viejo de una sola coincidencia
        expect(within(dialogo).queryByText(/que leyó el OCR/)).not.toBeInTheDocument()
    })

    test("Analizar comprobante: muestra el veredicto, la recomendacion y el resumen de pagados / no pagados / otros clientes", async () => {
        const u = userEvent.setup()
        q.OrdenCasa593.mockResolvedValue(conRepetidos())
        q.AnalizarComprobanteCasa593.mockResolvedValue({ success: true, veredicto: "USADO_Y_PAGADO", gravedad: "alta",
            conclusion: "Este número de comprobante ya fue usado y APROBADO por otro cliente.", recomendacion: "No lo apruebes: una sola transferencia no puede pagar dos compras.",
            resumen: { total: 3, pagadas: 1, noPagadas: 1, anuladas: 1, mismoCliente: 0, otrosClientes: 2 }, coincidencias: USOS })
        render(<Ordenes rango={RANGO} notificar={notificar} />)
        const dialogo = await abrirDetalle(u)
        await u.click(await within(dialogo).findByRole("button", { name: "Analizar comprobante", hidden: true }))
        expect(q.AnalizarComprobanteCasa593).toHaveBeenCalledWith("o-inc")
        expect(await within(dialogo).findByText(/Grave: Este número de comprobante ya fue usado y APROBADO por otro cliente/)).toBeInTheDocument()
        expect(within(dialogo).getByText(/No lo apruebes/)).toBeInTheDocument()
        expect(within(dialogo).getByText(/1 pagada\(s\) · 1 sin pagar · 1 anulada\(s\)/)).toBeInTheDocument()
    })

    test("pedir su comprobante por correo usa la plantilla del comprobante repetido", async () => {
        const u = userEvent.setup()
        q.OrdenCasa593.mockResolvedValue(conRepetidos())
        render(<Ordenes rango={RANGO} notificar={notificar} />)
        const dialogo = await abrirDetalle(u)
        await u.click(await within(dialogo).findByRole("button", { name: "Pedir su comprobante por correo", hidden: true }))
        const correo = await ventanaDe("Enviar correo al cliente")
        expect(correo.getByLabelText("Mensaje", { selector: "textarea" }).value).toContain("ya fue usado en otra compra")
    })

    test("cuenta de otra empresa (Speed): avisa que no se aprueba sola y hay que verificar en el banco", async () => {
        const u = userEvent.setup()
        q.OrdenCasa593.mockResolvedValue(detalle({ cuenta_externa: true }))
        render(<Ordenes rango={RANGO} notificar={notificar} />)
        const dialogo = await abrirDetalle(u)
        expect(await within(dialogo).findByText(/COMPUTECNICSNET S\.A\. \(Speed, otra empresa\)/)).toBeInTheDocument()
        expect(within(dialogo).getByText(/no se aprueban\s+solos/)).toBeInTheDocument()
    })
})

describe("lista: boton Comprobantes repetidos", () => {
    test("abre el analisis global con los grupos del mas grave al menos y deja abrir la orden", async () => {
        const u = userEvent.setup()
        const uso = (id, nombre, extra = {}) => ({ tipo: "votos", id, estado: "EN_REVISION", pagado: false, anulado: false, nombre, telefono: "+593990000001", monto: 5, fecha: "2026-10-20 10:00", detalle: "Pack", ...extra })
        q.ComprobantesRepetidosCasa593.mockResolvedValue({ success: true, total: 2, altas: 1, medias: 0, bajas: 1, grupos: [
            { numero: "AAA111", gravedad: "alta", clientes: 2, pagadas: 1, noPagadas: 1, anuladas: 0, usos: [uso("o-77", "Uno"), uso("o-78", "Dos", { estado: "ACREDITADO", pagado: true })] },
            { numero: "BBB222", gravedad: "baja", clientes: 1, pagadas: 0, noPagadas: 2, anuladas: 0, usos: [uso("o-80", "Tres"), uso("o-81", "Tres")] },
        ] })
        render(<Ordenes rango={RANGO} notificar={notificar} />)
        await filaLista("o-inc")
        await u.click(screen.getByRole("button", { name: "Comprobantes repetidos" }))
        const ventana = await ventanaDe("Comprobantes repetidos", "span")
        expect(await ventana.findByText("1 graves")).toBeInTheDocument()
        expect(ventana.getByText("AAA111")).toBeInTheDocument()
        expect(ventana.getByText("BBB222")).toBeInTheDocument()
        await u.click(ventana.getByRole("button", { name: "Votos · o-77" }))
        await waitFor(() => expect(q.OrdenCasa593).toHaveBeenCalledWith("o-77"))
    })
})
