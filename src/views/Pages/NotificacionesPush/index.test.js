import React from "react"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

jest.mock("react-redux", () => ({ useDispatch: () => mockDispatch }))
jest.mock("StoreRedux/Slice/ToastSlice", () => ({ setToastes: (x) => x }))
jest.mock("utils/PushQuery")
jest.mock("utils/pushNotificaciones", () => ({ pushSoportado: jest.fn(), suscribirPush: jest.fn() }))
const mockDispatch = jest.fn()
const q = require("utils/PushQuery")
const P = require("utils/pushNotificaciones")
const { default: Vista, armarFiltro, describirFiltro, normalizarEnlace } = require("./index")

const RESUMEN = (extra = {}) => ({
    success: true, tabla: true, claves: { configuradas: true, origen: "ajustes" }, activas: 120, conCompra: 30,
    porEvento: [{ codigoEvento: "4K93VK", total: 80 }],
    envios: [{ id: 1, titulo: "Anuel", cuerpo: "Ultimas", codigoEvento: null, filtros: JSON.stringify({ compra: { codigoEvento: "4K93VK", estados: ["pagado"] } }), prueba: 0, total: 100, enviados: 98, fallidos: 2, fecha_ec: "2026-10-26 09:30" }],
    ...extra,
})
const avisos = () => mockDispatch.mock.calls.map(([a]) => a.message)
const escribirAviso = async (u) => {
    await u.type(await screen.findByLabelText("Título"), "Anuel en Guayaquil")
    await u.type(screen.getByLabelText("Mensaje"), "Quedan pocas entradas")
}
const elegirDestino = async (u, texto) => {
    await u.click(screen.getByRole("button", { name: /Destinatarios|Todos los suscriptores/ }))
    await u.click(await screen.findByRole("option", { name: texto }))
}

beforeEach(() => {
    jest.clearAllMocks()
    q.ResumenPush.mockResolvedValue(RESUMEN())
})

describe("enlace del aviso", () => {
    test("solo el codigo del concierto se convierte en el enlace que abre el concierto", () => {
        expect(normalizarEnlace("/4K93VK")).toBe("/?evento=4K93VK")
        expect(normalizarEnlace("4k93vk")).toBe("/?evento=4K93VK")
        expect(normalizarEnlace("/?evento=4K93VK")).toBe("/?evento=4K93VK")
        expect(normalizarEnlace("/#4K93VK")).toBe("/#4K93VK")
        expect(normalizarEnlace("https://tickets.com.ec/?desc=ABC")).toBe("https://tickets.com.ec/?desc=ABC")
        expect(normalizarEnlace("")).toBe("/")
        expect(normalizarEnlace("/")).toBe("/")
        expect(normalizarEnlace("/admin")).toBe("/admin") // rutas del sitio: no son codigos
    })
})

describe("armar el filtro", () => {
    const base = { destino: "todos", codigoEvento: "", sinCompra: false, compraEvento: "", estados: [], desde: "", hasta: "", cedulas: "" }
    test("cada destino manda solo lo que se lleno", () => {
        expect(armarFiltro(base)).toEqual({})
        expect(armarFiltro({ ...base, destino: "miraron", codigoEvento: "4K93VK", sinCompra: true })).toEqual({ codigoEvento: "4K93VK", sinCompra: true })
        expect(armarFiltro({ ...base, destino: "compradores" })).toEqual({ compra: {} }) // cualquier orden, sin importar el estado
        expect(armarFiltro({ ...base, destino: "compradores", compraEvento: "4K93VK", estados: ["pagado", "pendiente"], desde: "2026-10-01", hasta: "2026-10-31" }))
            .toEqual({ compra: { codigoEvento: "4K93VK", estados: ["pagado", "pendiente"], desde: "2026-10-01", hasta: "2026-10-31" } })
        expect(armarFiltro({ ...base, destino: "cedulas", cedulas: "0502922180" })).toEqual({ cedulas: "0502922180" })
    })
    test("describir para el historial", () => {
        expect(describirFiltro(JSON.stringify({ compra: { codigoEvento: "4K93VK", estados: ["pagado"], desde: "2026-10-01" } }))).toBe("Órdenes de 4K93VK (pagado) desde 2026-10-01")
        expect(describirFiltro(JSON.stringify({ codigoEvento: "X", sinCompra: true }))).toBe("Miraron y no compraron X")
        expect(describirFiltro("{}")).toBe("Todos")
        expect(describirFiltro(JSON.stringify({ endpoint: "https://x" }))).toBe("Prueba")
    })
})

test("muestra suscriptores, los de cada concierto y los ultimos envios (hora ya en Ecuador y a quien se envio)", async () => {
    render(<Vista />)
    expect(await screen.findByText("120 suscriptores activos")).toBeInTheDocument()
    expect(screen.getByText("Funcionando")).toBeInTheDocument()
    expect(screen.getByText("4K93VK: 80")).toBeInTheDocument()
    expect(screen.getByText("2026-10-26 09:30")).toBeInTheDocument()
    expect(screen.getByText("Órdenes de 4K93VK (pagado)")).toBeInTheDocument()
    expect(screen.getByText("98 / 100 (2 fallidos)")).toBeInTheDocument()
})

test("sin claves ofrece generarlas y no muestra el envio; sin migracion lo dice", async () => {
    const u = userEvent.setup()
    q.ResumenPush.mockResolvedValue(RESUMEN({ claves: { configuradas: false }, activas: 0, porEvento: [], envios: [] }))
    q.GenerarClavesPush.mockResolvedValue({ success: true })
    const { unmount } = render(<Vista />)
    expect(await screen.findByText("Apagado")).toBeInTheDocument()
    expect(screen.queryByText("1. El aviso")).not.toBeInTheDocument()
    await u.click(screen.getByRole("button", { name: "Generar claves" }))
    await waitFor(() => expect(q.GenerarClavesPush).toHaveBeenCalledWith(false))
    unmount()
    q.ResumenPush.mockResolvedValue(RESUMEN({ tabla: false, claves: { configuradas: false }, activas: 0, porEvento: [], envios: [] }))
    render(<Vista />)
    expect(await screen.findByText(/2026-10-26-push-notificaciones/)).toBeInTheDocument()
})

test("no se puede enviar sin ver antes a quien llegaria; la vista vale solo para el filtro actual", async () => {
    const u = userEvent.setup()
    jest.spyOn(window, "confirm").mockReturnValue(true)
    q.DestinatariosPush.mockResolvedValue({ success: true, suscripciones: 120, conCedula: 30, clientes: null, muestra: [{ cedula: "050***180", eventos: [] }, { cedula: null, eventos: [] }] })
    q.EnviarPush.mockResolvedValue({ success: true, message: "Enviado a 118 de 120" })
    render(<Vista />)
    await escribirAviso(u)
    expect(screen.getByRole("button", { name: "Enviar" })).toBeDisabled() // sin vista previa
    await u.click(screen.getByRole("button", { name: "Ver a quién llegaría" }))
    expect(await screen.findByText(/Llegaría a/)).toHaveTextContent("Llegaría a 120 navegador(es)")
    expect(q.DestinatariosPush).toHaveBeenCalledWith({})
    expect(screen.getByText("050***180")).toBeInTheDocument()
    const enviar = screen.getByRole("button", { name: "Enviar a 120" })
    expect(enviar).toBeEnabled()

    // cambiar el filtro invalida la vista previa
    await elegirDestino(u, "Los que miraron un concierto")
    await u.type(screen.getByLabelText("Código del concierto"), "4k93vk")
    expect(screen.queryByText(/Llegaría a/)).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Enviar" })).toBeDisabled()
    window.confirm.mockRestore()
})

test("compradores de un concierto, pagados, con fechas: ve a cuantos llega y envia con ese filtro", async () => {
    const u = userEvent.setup()
    jest.spyOn(window, "confirm").mockReturnValue(true)
    q.DestinatariosPush.mockResolvedValue({ success: true, suscripciones: 40, conCedula: 40, clientes: 150, muestra: [] })
    q.EnviarPush.mockResolvedValue({ success: true, message: "Enviado a 39 de 40" })
    render(<Vista />)
    await escribirAviso(u)
    await elegirDestino(u, "Clientes que generaron una orden (filtros)")
    await u.type(screen.getByLabelText("Concierto (código, opcional)"), "4k93vk")
    await u.click(screen.getByLabelText("Pagado"))
    await u.type(screen.getByLabelText("Desde"), "2026-10-01")
    await u.click(screen.getByRole("button", { name: "Ver a quién llegaría" }))
    const filtro = { compra: { codigoEvento: "4K93VK", estados: ["pagado"], desde: "2026-10-01" } }
    await waitFor(() => expect(q.DestinatariosPush).toHaveBeenCalledWith(filtro))
    expect(await screen.findByText(/Llegaría a/)).toHaveTextContent("hay 150 clientes con ese tipo de orden")
    await u.click(screen.getByRole("button", { name: "Enviar a 40" }))
    expect(window.confirm.mock.calls[0][0]).toContain("Órdenes de 4K93VK (pagado) desde 2026-10-01")
    await waitFor(() => expect(q.EnviarPush).toHaveBeenCalledWith({ titulo: "Anuel en Guayaquil", cuerpo: "Quedan pocas entradas", url: "/", filtro }))
    window.confirm.mockRestore()
})

test("probar con una persona (cedula): se ve si le llegaria antes de enviarle", async () => {
    const u = userEvent.setup()
    q.DestinatariosPush.mockResolvedValue({ success: true, suscripciones: 0, conCedula: 0, clientes: null, muestra: [] })
    render(<Vista />)
    await escribirAviso(u)
    await elegirDestino(u, "Personas específicas (por cédula)")
    expect(screen.getByRole("button", { name: "Ver a quién llegaría" })).toBeDisabled() // sin cedulas
    await u.type(screen.getByLabelText(/Cédulas/), "0502922180")
    await u.click(screen.getByRole("button", { name: "Ver a quién llegaría" }))
    expect(await screen.findByText(/Llegaría a/)).toHaveTextContent("Llegaría a 0 navegador(es)")
    expect(q.DestinatariosPush).toHaveBeenCalledWith({ cedulas: "0502922180" })
    expect(screen.getByRole("button", { name: "Enviar a 0" })).toBeDisabled() // a nadie: no se envia
})

test("prueba: se suscribe este navegador y el aviso va solo a el (nunca a todos)", async () => {
    const u = userEvent.setup()
    P.pushSoportado.mockReturnValue(true)
    P.suscribirPush.mockResolvedValue({ ok: true, endpoint: "https://fcm/admin" })
    q.EnviarPush.mockResolvedValue({ success: true, enviados: 1 })
    render(<Vista />)
    await u.type(await screen.findByLabelText("Título"), "Prueba")
    await u.type(screen.getByLabelText("Mensaje"), "Hola")
    await u.click(screen.getByRole("button", { name: "Enviarme una prueba a este navegador" }))
    await waitFor(() => expect(q.EnviarPush).toHaveBeenCalledWith({ titulo: "Prueba", cuerpo: "Hola", url: "/", endpointPrueba: "https://fcm/admin" }))
    expect(P.suscribirPush).toHaveBeenCalledWith({ pedirPermiso: true, permitirPanel: true })
    expect(avisos()).toContain("Prueba enviada: debería aparecer en unos segundos")
})

test("sin permiso de la pagina: lo dice", async () => {
    q.ResumenPush.mockRejectedValue({ response: { status: 403 } })
    render(<Vista />)
    expect(await screen.findByText("No tienes permiso para esta página")).toBeInTheDocument()
})
