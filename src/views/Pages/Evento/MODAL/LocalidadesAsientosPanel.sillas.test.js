import React from "react"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

// Permiso "Agregar o quitar sillas y mesas" (evento_sillas) sin Localidades y asientos completo
jest.mock("react-redux", () => ({ useDispatch: () => () => {} }))
jest.mock("StoreRedux/Slice/ToastSlice", () => ({ setToastes: (x) => x }))
jest.mock("utils/LocalidadesEventoQuery")
let mockPaginas = ["evento_sillas"]
jest.mock("utils/permisosPaginas", () => ({ puedoVer: (c) => mockPaginas.includes(c) }))
const q = require("utils/LocalidadesEventoQuery")
const { default: Panel } = require("./LocalidadesAsientosPanel")

const LISTA = [{ id_localidades: 8, localidad: "PALCO", tipo: "fila", asientos: 4, ocupados: 1,
    diseno: { tipo: "fila", filas: [{ fila: "A", sillas: 2, ocupados: 1 }, { fila: "B", sillas: 2, ocupados: 0 }] } }]

beforeEach(() => {
    jest.clearAllMocks()
    mockPaginas = ["evento_sillas"]
    q.LocalidadesDelEvento.mockResolvedValue({ success: true, data: LISTA })
})

test("solo sillas: ve 'Agregar o quitar sillas', no ve opciones de compra, nueva localidad ni Ventas y asientos", async () => {
    render(<Panel codigoEvento="EV1" />)
    const fila = (await screen.findByText("PALCO")).closest("tr")
    expect(within(fila).getByRole("button", { name: "Agregar o quitar sillas" })).toBeInTheDocument()
    expect(within(fila).queryByRole("button", { name: /Opciones de compra/ })).toBeNull()
    expect(within(fila).queryByRole("button", { name: "Ventas y asientos" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Nueva localidad" })).toBeNull()
})

test("solo sillas: en el editor el tipo y los boletos por precio no se pueden cambiar", async () => {
    const u = userEvent.setup()
    render(<Panel codigoEvento="EV1" />)
    await u.click(within((await screen.findByText("PALCO")).closest("tr")).getByRole("button", { name: "Agregar o quitar sillas" }))
    const [tipo, factor] = screen.getAllByRole("combobox")
    expect(tipo).toBeDisabled()
    expect(factor).toBeDisabled()
    expect(screen.getByText(/puede agregar o quitar sillas, mesas o filas libres/)).toBeInTheDocument()
})

test("con Ventas y asientos tambien ve ese boton", async () => {
    mockPaginas = ["evento_sillas", "evento_ventas_asientos"]
    render(<Panel codigoEvento="EV1" />)
    const fila = (await screen.findByText("PALCO")).closest("tr")
    expect(within(fila).getByRole("button", { name: "Ventas y asientos" })).toBeInTheDocument()
    expect(within(fila).getByRole("button", { name: "Agregar o quitar sillas" })).toBeInTheDocument()
})

test("con Localidades y asientos completo: todo como siempre", async () => {
    mockPaginas = ["evento_localidades"]
    render(<Panel codigoEvento="EV1" />)
    const fila = (await screen.findByText("PALCO")).closest("tr")
    expect(within(fila).getByRole("button", { name: "Editar asientos" })).toBeInTheDocument()
    expect(within(fila).getByRole("button", { name: /Opciones de compra/ })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Nueva localidad" })).toBeInTheDocument()
})
