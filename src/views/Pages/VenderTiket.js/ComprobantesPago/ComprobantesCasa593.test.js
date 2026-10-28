import React from "react"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

jest.mock("utils/Casa593AdminQuery")
jest.mock("utils/pagos/Queripagos", () => ({ ListarComprobantesPago: jest.fn(), listarRegistroPorId: jest.fn() }))
jest.mock("utils/QueryUser/index", () => ({ GetEventosDisponiblesUsuario: jest.fn() }))
jest.mock("StoreRedux/Slice/ToastSlice", () => ({ setToastes: jest.fn() }))
jest.mock("utilsstile.js/style", () => ({ logWithCallback: jest.fn() }))
jest.mock("react-redux", () => ({ useDispatch: () => jest.fn() }))
jest.mock("react-photo-view", () => ({ PhotoProvider: ({ children }) => <>{children}</>, PhotoView: ({ children }) => <>{children}</> }))
jest.mock("react-photo-view/dist/react-photo-view.css", () => ({}), { virtual: true })
const mockNavegar = jest.fn()
jest.mock("react-router-dom", () => ({ useNavigate: () => mockNavegar }), { virtual: true })

const q = require("utils/Casa593AdminQuery")
const tickets = require("utils/pagos/Queripagos")
const eventos = require("utils/QueryUser/index")
const { default: ComprobantesPago } = require("./index")

const FILAS = [
    { orden_id: "o-1", estado: "EN_REVISION", comprobante_url: "https://f/1.jpg", numero_comprobante: "123456", monto: 1.6, paquete_nombre: "Pack 10", nombre: "Ana", telefono: "+593111",
        comprobante_repetido: "la compra de tickets #5 (Pagado)", foto_repetida: false, cuenta_externa: true, comprobante_ec: "2026-10-27 10:00" },
    { orden_id: "o-2", estado: "ACREDITADO", comprobante_url: "https://f/2.jpg", numero_comprobante: "777888", monto: 5, paquete_nombre: "Pack 50", nombre: "Leo", telefono: "+593222",
        comprobante_repetido: null, foto_repetida: false, cuenta_externa: false, comprobante_ec: "2026-10-26 09:00" },
]

beforeEach(() => {
    jest.clearAllMocks()
    sessionStorage.clear()
    tickets.ListarComprobantesPago.mockResolvedValue({ success: true, data: [] })
    eventos.GetEventosDisponiblesUsuario.mockResolvedValue({ data: [] })
    q.ComprobantesCasa593.mockResolvedValue({ success: true, total: 2, data: FILAS })
})

test("por defecto muestra Tickets (como siempre) y el boton Casa 593 cambia a las ordenes de La Casa 593", async () => {
    const u = userEvent.setup()
    render(<ComprobantesPago />)
    expect(screen.getByRole("button", { name: "Tickets" })).toHaveAttribute("aria-pressed", "true")
    await waitFor(() => expect(tickets.ListarComprobantesPago).toHaveBeenCalled())
    expect(q.ComprobantesCasa593).not.toHaveBeenCalled()
    await u.click(screen.getByRole("button", { name: "Casa 593" }))
    expect(await screen.findByText("Ana")).toBeInTheDocument()
    expect(q.ComprobantesCasa593).toHaveBeenCalledWith(expect.objectContaining({ estado: "" }))
    expect(screen.getByText("2 comprobantes en el rango seleccionado.")).toBeInTheDocument()
})

test("cada comprobante muestra su estado, el N° y las marcas de repetido y de cuenta de otra empresa", async () => {
    const u = userEvent.setup()
    render(<ComprobantesPago />)
    await u.click(screen.getByRole("button", { name: "Casa 593" }))
    await screen.findByText("Ana")
    // el estado sale como etiqueta de la tarjeta (el mismo texto tambien esta en el filtro de estados)
    const etiquetas = Array.from(document.querySelectorAll(".badge")).map((b) => b.textContent)
    expect(etiquetas).toEqual(expect.arrayContaining(["Transferencia por revisar", "Acreditado"]))
    expect(screen.getByText("N° comprobante: 123456")).toBeInTheDocument()
    expect(screen.getAllByText("⚠ Repetido")).toHaveLength(1)
    expect(screen.getByText("Ya está en la compra de tickets #5 (Pagado)")).toBeInTheDocument()
    expect(screen.getAllByText("Cuenta Speed")).toHaveLength(1)
})

test("Solo repetidos filtra, y el estado se manda al servidor", async () => {
    const u = userEvent.setup()
    render(<ComprobantesPago />)
    await u.click(screen.getByRole("button", { name: "Casa 593" }))
    await screen.findByText("Ana")
    await u.click(screen.getByLabelText("Solo repetidos"))
    expect(screen.queryByText("Leo")).not.toBeInTheDocument()
    expect(screen.getByText("1 comprobante repetidos en el rango seleccionado.")).toBeInTheDocument()
    await u.selectOptions(screen.getByLabelText("Estado"), "ACREDITADO")
    await u.click(screen.getByRole("button", { name: "Buscar" }))
    await waitFor(() => expect(q.ComprobantesCasa593).toHaveBeenLastCalledWith(expect.objectContaining({ estado: "ACREDITADO" })))
})

test("Ver orden abre esa orden en el panel de La Casa 593", async () => {
    const u = userEvent.setup()
    render(<ComprobantesPago />)
    await u.click(screen.getByRole("button", { name: "Casa 593" }))
    await screen.findByText("Ana")
    await u.click(screen.getByRole("button", { name: "Ver orden o-1" }))
    expect(sessionStorage.getItem("casa593_abrir_orden")).toBe("o-1")
    expect(mockNavegar).toHaveBeenCalledWith("/admin/Casa593")
})

test("sin acceso a La Casa 593 (403) lo dice en vez de quedarse en blanco", async () => {
    const u = userEvent.setup()
    q.ComprobantesCasa593.mockRejectedValue({ response: { status: 403 } })
    render(<ComprobantesPago />)
    await u.click(screen.getByRole("button", { name: "Casa 593" }))
    expect(await screen.findByText(/No tienes acceso a La Casa 593/)).toBeInTheDocument()
    expect(within(document.body).queryByText("Ana")).not.toBeInTheDocument()
})
