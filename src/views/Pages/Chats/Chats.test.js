import React from "react"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

let mockParams = new URLSearchParams()
jest.mock("react-router-dom", () => ({ useNavigate: () => () => {}, useSearchParams: () => [mockParams, () => {}] }), { virtual: true })

jest.mock("utils/permisosPaginas", () => ({ puedoVer: () => true }))
jest.mock("utils/DatosUsuarioLocalStorag", () => ({ clienteInfo: () => ({ username: "ana", perfil: "admin" }) }))
jest.mock("utils/SoporteQuery", () => ({ CambiarEstadoSoporte: jest.fn(), TomarSoporte: jest.fn() }))
jest.mock("utils/ChatsQuery", () => ({
    ListaChats: jest.fn(), MensajesChat: jest.fn(), ResponderChat: jest.fn(), BuscarClientesChat: jest.fn(), IniciarChatEquipo: jest.fn(),
    mensajeChats: (e, d) => d,
}))
const { ListaChats, MensajesChat } = require("utils/ChatsQuery")
const { default: Chats } = require("./index")

const chat = (id, plataforma, ticketera, marca) => ({ id, codigo: `TS000${id}`, nombre: `Cliente ${id}`, plataforma, ticketera, marca, estado: "Abierto", ultimo_texto: "hola", ultimo_de: "cliente", ultimo_en: "2026-12-30 10:00:00" })
const LISTA_GLOBAL = {
    success: true, puede_elegir_ticketera: true,
    ticketeras: [{ id: "tickets", nombre: "Tickets Ecuador", activos: 4, sin_responder: 2 }, { id: "mushuc", nombre: "Mushuc Ticket", activos: 3, sin_responder: 1 }],
    conteos: { activos: 3 }, chats: [chat(12, "mushuc", "Mushuc Ticket", "Mushuc Ticket")],
}
const pagina = (consulta = "") => { mockParams = new URLSearchParams(consulta); return render(<Chats />) }

beforeEach(() => { jest.clearAllMocks(); localStorage.clear(); window.HTMLElement.prototype.scrollIntoView = jest.fn() })

describe("Chats separados por ticketera", () => {
    test("el admin global elige la ticketera y la lista se pide solo de esa", async () => {
        ListaChats.mockResolvedValue(LISTA_GLOBAL)
        pagina()
        const tabs = await screen.findByRole("tablist", { name: "Ticketera" })
        expect(ListaChats).toHaveBeenLastCalledWith(expect.objectContaining({ ticketera: "tickets" }))
        await userEvent.click(within(tabs).getByRole("tab", { name: /Mushuc/ }))
        await waitFor(() => expect(ListaChats).toHaveBeenLastCalledWith(expect.objectContaining({ ticketera: "mushuc" })))
        expect(localStorage.getItem("tk-chats-ticketera")).toBe("mushuc")
        await userEvent.click(within(tabs).getByRole("tab", { name: /Todas/ }))
        await waitFor(() => expect(ListaChats).toHaveBeenLastCalledWith(expect.objectContaining({ ticketera: "todas" })))
        // En "Todas" cada chat lleva su marca
        await waitFor(() => expect(within(screen.getByText("Cliente 12").closest("[role=button]")).getByText("Mushuc")).toBeInTheDocument())
    })

    test("quien no puede elegir no ve el selector", async () => {
        ListaChats.mockResolvedValue({ ...LISTA_GLOBAL, puede_elegir_ticketera: false, ticketeras: undefined })
        pagina()
        await screen.findByText("Cliente 12")
        expect(screen.queryByRole("tablist", { name: "Ticketera" })).not.toBeInTheDocument()
    })

    test("un chat de Mushuc se responde como Soporte Mushuc Ticket (firma y respuesta rapida)", async () => {
        ListaChats.mockResolvedValue(LISTA_GLOBAL)
        MensajesChat.mockResolvedValue({ success: true, ticket: { ...chat(12, "mushuc", "Mushuc Ticket", "Mushuc Ticket"), categoria_texto: "Pago" }, cliente: null, mensajes: [] })
        pagina("chat=12")
        expect(await screen.findByText("Soporte Mushuc Ticket")).toBeInTheDocument()
        expect(screen.getByTitle("Hola, soy del equipo de soporte de Mushuc Ticket. ¿En qué te puedo ayudar?")).toBeInTheDocument()
    })

    test("un chat de Tickets se responde como Soporte T-ickets", async () => {
        ListaChats.mockResolvedValue(LISTA_GLOBAL)
        MensajesChat.mockResolvedValue({ success: true, ticket: { ...chat(13, "tickets", "Tickets Ecuador", "T-ickets"), categoria_texto: "Pago" }, cliente: null, mensajes: [] })
        pagina("chat=13")
        expect(await screen.findByText("Soporte T-ickets")).toBeInTheDocument()
        expect(screen.getByTitle("Hola, soy del equipo de soporte de T-ickets. ¿En qué te puedo ayudar?")).toBeInTheDocument()
    })
})
