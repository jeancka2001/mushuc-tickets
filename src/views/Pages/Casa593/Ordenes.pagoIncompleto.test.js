import React from "react"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

jest.mock("utils/Casa593AdminQuery")
const q = require("utils/Casa593AdminQuery")
// El detalle de la orden es una ventana MUI pesada: con toda la bateria corriendo en paralelo 5 s no alcanzan
jest.setTimeout(20000)
const { default: Ordenes, pagoIncompleto } = require("./Ordenes")
const { textoPedirDiferencia, linkPedirDiferenciaWhatsApp, linkPedirDiferenciaCorreo, tieneTelefono } = require("./comunes")

const RANGO = { desde: "2026-10-01", hasta: "2026-10-27" }
// Transferencia por revisar: el paquete cuesta $1.00, el cliente debia transferir $1.60 y el comprobante muestra $1.00
const INCOMPLETA = {
    orden_id: "o-inc", estado: "EN_REVISION", metodo_pago: "TRANSFERENCIA", comprobante_url: "https://inbox.send.ec/x.jpg", nombre: "Laura Carrera",
    telefono: "+593994123456", monto: 1, total_a_cobrar: 1.6, cargos: 0.6, ocr_monto_centavos: 100, fecha_creacion: "2026-10-27T15:00:00Z",
    comentario_ultimo: { id: 9, tipo: "RECHAZO", texto: "Foto borrosa, que la envíe de nuevo", usuario: "Ana", creado_ec: "2026-10-26 18:30" }, comentarios_total: 3,
}
const OTRA = { orden_id: "o-ok", estado: "ACREDITADO", metodo_pago: "PAGOPLUX", link_pago: "https://pagoplux/x", referencia_pago: "PPX-1", nombre: "Luis", telefono: "+593992111222", monto: 2, cobrado: 2, fecha_creacion: "2026-10-27T15:00:00Z" }
const POR_METODO = { PAGOPLUX: 1, TRANSFERENCIA: 1, EN_REVISION: 1 }

const detalle = (extra = {}, orden = {}) => ({
    success: true, links: [], cliente: null, duplicado: null, comentarios: [], ocr_monto_centavos: 100, esperado_centavos: 160,
    orden: { orden_id: "o-inc", estado: "EN_REVISION", metodo_pago: "TRANSFERENCIA", telefono: "+593994123456", cliente_nombre: "Laura Carrera", cliente_correo: "laura@x.com",
        monto: 1, votos: 10, total_a_cobrar: 1.6, cargos: 0.6, respuesta_pago: { ocr: { monto: "1.00", numero: "123456" }, validacion: { valido: false, motivo: "Monto 1.00 distinto al de la orden" } }, ...orden },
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

let notificar
beforeEach(() => {
    jest.clearAllMocks()
    notificar = jest.fn()
    q.OrdenesCasa593.mockResolvedValue({ success: true, total: 2, data: [INCOMPLETA, OTRA], paquetes: [], porMetodo: POR_METODO, metodosActivos: true, totalesActivos: true })
    q.OrdenCasa593.mockResolvedValue(detalle())
})

describe("funciones de apoyo", () => {
    test("pagoIncompleto: solo una transferencia sin acreditar cuyo comprobante muestra menos de lo pedido", () => {
        expect(pagoIncompleto(INCOMPLETA)).toEqual({ recibidoCentavos: 100, esperadoCentavos: 160, faltaCentavos: 60 })
        expect(pagoIncompleto({ ...INCOMPLETA, ocr_monto_centavos: 160 })).toBeNull()
        expect(pagoIncompleto({ ...INCOMPLETA, ocr_monto_centavos: 200 })).toBeNull()
        expect(pagoIncompleto({ ...INCOMPLETA, ocr_monto_centavos: null })).toBeNull()
        expect(pagoIncompleto({ ...INCOMPLETA, estado: "ACREDITADO" })).toBeNull()
        expect(pagoIncompleto({ ...INCOMPLETA, metodo_pago: "DEUNA" })).toBeNull()
    })
    test("mensaje para pedir lo que falta: nombre de pila, montos y orden", () => {
        const t = textoPedirDiferencia({ nombre: "Laura Carrera", ordenId: "o-inc", recibidoCentavos: 100, esperadoCentavos: 160 })
        expect(t).toContain("Hola Laura 👋")
        expect(t).toContain("orden o-inc")
        expect(t).toContain("por $1.00")
        expect(t).toContain("el total era $1.60: faltan $0.60")
        const wa = linkPedirDiferenciaWhatsApp({ nombre: "Laura", ordenId: "o-inc", recibidoCentavos: 100, esperadoCentavos: 160 }, "+593 99 412 3456")
        expect(wa.startsWith("https://wa.me/593994123456?text=")).toBe(true)
        expect(decodeURIComponent(wa)).toContain("faltan $0.60")
        expect(linkPedirDiferenciaCorreo({ ordenId: "o-inc", recibidoCentavos: 100, esperadoCentavos: 160 }, " laura@x.com ").startsWith("mailto:laura@x.com?subject=")).toBe(true)
        expect(tieneTelefono("+593994123456")).toBe(true)
        expect(tieneTelefono("")).toBe(false)
    })
})

describe("lista", () => {
    test("marca cuanto falta, ofrece pedirlo por WhatsApp y muestra el ultimo comentario con cuantos mas hay", async () => {
        render(<Ordenes rango={RANGO} notificar={notificar} />)
        const fila = await filaLista("o-inc")
        expect(within(fila).getByText("Faltan $ 0.60")).toBeInTheDocument()
        expect(within(fila).getByText("Foto borrosa, que la envíe de nuevo")).toBeInTheDocument()
        expect(within(fila).getByText("+2 más")).toBeInTheDocument()
        const wa = within(fila).getByRole("link", { name: /Pedir los \$ 0\.60 que faltan por WhatsApp/ }).getAttribute("href")
        expect(wa).toContain("https://wa.me/593994123456?text=")
        expect(decodeURIComponent(wa)).toContain("faltan $0.60")
        // una orden normal: sin aviso, sin comentario y con el boton de WhatsApp comun
        const normal = await filaLista("o-ok")
        expect(within(normal).queryByText(/Faltan/)).not.toBeInTheDocument()
        expect(within(normal).getByRole("link", { name: "Escribir por WhatsApp" }).getAttribute("href")).toBe("https://wa.me/593992111222")
    })
})

describe("detalle: pago incompleto", () => {
    test("muestra los montos, el aviso de lo que falta y los botones para contactar al cliente (WhatsApp y correo)", async () => {
        const u = userEvent.setup()
        render(<Ordenes rango={RANGO} notificar={notificar} />)
        const dialogo = await abrirDetalle(u)
        expect(await within(dialogo).findByText(/El comprobante muestra/)).toHaveTextContent("El comprobante muestra $ 1.00 y se pidieron $ 1.60: faltan $ 0.60.")
        expect(within(dialogo).getByLabelText("Monto que llegó (USD)")).toHaveValue("1.00")
        const wa = within(dialogo).getAllByRole("link", { name: /Pedir los \$ 0\.60 por WhatsApp/, hidden: true })[0]
        expect(decodeURIComponent(wa.getAttribute("href"))).toContain("Hola Laura")
        // el correo ya no abre tu programa de correo (mailto): sale desde el sistema, con el boton de abajo
        expect(within(dialogo).getAllByRole("button", { name: /Pedir lo que falta por correo/, hidden: true }).length).toBeGreaterThan(0)
        expect(within(dialogo).queryAllByRole("link", { name: /Pedir lo que falta por correo/, hidden: true })).toHaveLength(0)
        expect(within(dialogo).getByRole("link", { name: "Escribir por WhatsApp", hidden: true }).getAttribute("href")).toBe("https://wa.me/593994123456")
    })

    test("aprobar con menos de lo pedido NO llama al servidor: pide el comentario y recien ahi acepta (cubre el precio)", async () => {
        const u = userEvent.setup()
        jest.spyOn(window, "confirm")
        q.AprobarTransferenciaConAviso.mockResolvedValue({ success: true, votosAcreditados: 10, message: "Transferencia aprobada y votos acreditados", aviso: { ok: true } })
        render(<Ordenes rango={RANGO} notificar={notificar} />)
        const dialogo = await abrirDetalle(u)
        await u.click(await within(dialogo).findByRole("button", { name: "Aprobar y acreditar", hidden: true }))
        expect(q.AprobarTransferenciaConAviso).not.toHaveBeenCalled()
        expect(within(dialogo).getByText("Pago incompleto: llegaron $ 1.00 de $ 1.60 (faltan $ 0.60)")).toBeInTheDocument()
        expect(within(dialogo).getByText(/cubre el precio del paquete/)).toBeInTheDocument()
        const aceptar = await within(dialogo).findByRole("button", { name: "Aceptar pago incompleto y acreditar", hidden: true })
        expect(aceptar).toBeDisabled() // sin comentario no se puede
        await u.type(within(dialogo).getByLabelText("Comentario obligatorio (queda guardado en la orden)"), "Avisó que faltó el cargo")
        await u.click(aceptar)
        await waitFor(() => expect(q.AprobarTransferenciaConAviso).toHaveBeenCalledWith("o-inc", "123456", { montoRecibidoCentavos: 100, aceptarDiferencia: true, comentario: "Avisó que faltó el cargo" }))
        expect(window.confirm).not.toHaveBeenCalled() // el formulario ya era la confirmacion
        await waitFor(() => expect(notificar).toHaveBeenCalledWith(expect.stringContaining("Transferencia aprobada y votos acreditados"), "success"))
        window.confirm.mockRestore()
    })

    test("si lo recibido no cubre ni el precio del paquete lo dice claro", async () => {
        const u = userEvent.setup()
        q.OrdenCasa593.mockResolvedValue(detalle({ ocr_monto_centavos: 100 }, { monto: 1.5 }))
        render(<Ordenes rango={RANGO} notificar={notificar} />)
        const dialogo = await abrirDetalle(u)
        await u.click(await within(dialogo).findByRole("button", { name: "Aprobar y acreditar", hidden: true }))
        expect(await within(dialogo).findByText(/no cubre ni el precio del paquete/)).toBeInTheDocument()
        expect(within(dialogo).getByText(/solo un administrador puede aceptarlo/)).toBeInTheDocument()
    })

    test("el revisor corrige el monto con el estado de cuenta: si coincide con lo pedido se aprueba como siempre", async () => {
        const u = userEvent.setup()
        jest.spyOn(window, "confirm").mockReturnValue(true)
        q.AprobarTransferenciaConAviso.mockResolvedValue({ success: true, votosAcreditados: 10, message: "ok" })
        render(<Ordenes rango={RANGO} notificar={notificar} />)
        const dialogo = await abrirDetalle(u)
        const campo = await within(dialogo).findByLabelText("Monto que llegó (USD)")
        await u.clear(campo)
        await u.type(campo, "1,60")
        await u.click(within(dialogo).getByRole("button", { name: "Aprobar y acreditar", hidden: true }))
        await waitFor(() => expect(q.AprobarTransferenciaConAviso).toHaveBeenCalledWith("o-inc", "123456"))
        expect(window.confirm).toHaveBeenCalled()
        window.confirm.mockRestore()
    })

    test("si el servidor no lo acepta (p. ej. falta permiso) avisa y la orden queda abierta para corregir", async () => {
        const u = userEvent.setup()
        q.AprobarTransferenciaConAviso.mockResolvedValue({ success: false, codigo: "NO_AUTORIZADO_DIFERENCIA", message: "Lo recibido no cubre ni el precio del paquete ($1.00): solo un administrador puede aceptarlo" })
        render(<Ordenes rango={RANGO} notificar={notificar} />)
        const dialogo = await abrirDetalle(u)
        await u.click(await within(dialogo).findByRole("button", { name: "Aprobar y acreditar", hidden: true }))
        await u.type(within(dialogo).getByLabelText("Comentario obligatorio (queda guardado en la orden)"), "Se perdona")
        await u.click(await within(dialogo).findByRole("button", { name: "Aceptar pago incompleto y acreditar", hidden: true }))
        await waitFor(() => expect(notificar).toHaveBeenCalledWith(expect.stringContaining("solo un administrador puede aceptarlo"), "warning"))
        expect(screen.getByRole("dialog", { hidden: true })).toBeInTheDocument() // sigue abierta
        expect(q.OrdenesCasa593).toHaveBeenCalledTimes(2) // no recargo la lista como si se hubiera aprobado
    })
})

describe("detalle: comentarios", () => {
    const COMENTARIOS = [
        { id: 3, tipo: "ANULACION", texto: "Cliente no respondió", usuario: "Ana", creado_ec: "2026-10-27 10:00" },
        { id: 2, tipo: "DIFERENCIA", texto: "Pago incompleto aceptado: llegaron $1.00 de $1.60", usuario: "Luis", creado_ec: "2026-10-26 12:00" },
        { id: 1, tipo: "RECHAZO", texto: "Foto borrosa", usuario: null, creado_ec: null },
    ]

    test("lista todos (rechazos y anulaciones incluidos, el mas nuevo primero) y avisa que no se pueden borrar", async () => {
        const u = userEvent.setup()
        q.OrdenCasa593.mockResolvedValue(detalle({ comentarios: COMENTARIOS }))
        render(<Ordenes rango={RANGO} notificar={notificar} />)
        const dialogo = await abrirDetalle(u)
        expect(await within(dialogo).findByText("Comentarios (3)")).toBeInTheDocument()
        for (const t of ["Cliente no respondió", "Pago incompleto aceptado: llegaron $1.00 de $1.60", "Foto borrosa"]) expect(within(dialogo).getByText(t)).toBeInTheDocument()
        expect(within(dialogo).getByText("Ana · 2026-10-27 10:00")).toBeInTheDocument()
        expect(within(dialogo).getByText("Registro anterior de la orden")).toBeInTheDocument() // el motivo viejo no tiene autor ni fecha
        // ningun boton para borrar ni editar
        expect(within(dialogo).queryByRole("button", { name: /^(borrar|eliminar|editar)/i, hidden: true })).not.toBeInTheDocument()
    })

    test("agregar un comentario lo guarda, limpia la caja y recarga el detalle y la lista", async () => {
        const u = userEvent.setup()
        q.ComentarOrdenCasa593.mockResolvedValue({ success: true, message: "Comentario guardado" })
        render(<Ordenes rango={RANGO} notificar={notificar} />)
        const dialogo = await abrirDetalle(u)
        const boton = await within(dialogo).findByRole("button", { name: "Guardar comentario", hidden: true })
        expect(boton).toBeDisabled()
        const caja = within(dialogo).getByLabelText("Agregar un comentario")
        await u.type(caja, "Le escribí por WhatsApp y transfiere hoy")
        await u.click(boton)
        await waitFor(() => expect(q.ComentarOrdenCasa593).toHaveBeenCalledWith("o-inc", "Le escribí por WhatsApp y transfiere hoy"))
        await waitFor(() => expect(caja).toHaveValue(""))
        expect(notificar).toHaveBeenCalledWith("Orden o-inc: comentario guardado", "success")
        await waitFor(() => expect(q.OrdenCasa593).toHaveBeenCalledTimes(2)) // detalle recargado
        await waitFor(() => expect(q.OrdenesCasa593).toHaveBeenCalledTimes(3)) // lista recargada
    })

    test("si no se pudo guardar (p. ej. falta la migracion) avisa y conserva lo escrito", async () => {
        const u = userEvent.setup()
        q.ComentarOrdenCasa593.mockResolvedValue({ success: false, message: "Falta aplicar la actualización 2026-10-27-casa593-comentarios en la base de datos" })
        render(<Ordenes rango={RANGO} notificar={notificar} />)
        const dialogo = await abrirDetalle(u)
        const caja = await within(dialogo).findByLabelText("Agregar un comentario")
        await u.type(caja, "Nota importante")
        await u.click(within(dialogo).getByRole("button", { name: "Guardar comentario", hidden: true }))
        await waitFor(() => expect(notificar).toHaveBeenCalledWith(expect.stringContaining("Falta aplicar la actualización"), "warning"))
        expect(caja).toHaveValue("Nota importante")
    })
})
