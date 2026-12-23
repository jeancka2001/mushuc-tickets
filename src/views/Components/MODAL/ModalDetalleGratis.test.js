import React from "react"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import "@testing-library/jest-dom"
import ModalDetalle from "./ModalDetalle"
import { GuardarDatosdelComprador, ValidarWhatsapp, Authsucrito } from "utils/Query"

/* Resumen de compra con el metodo "Gratis": antes no tenia ningun boton y no se podian pedir los boletos gratis */
const mockDispatch = jest.fn()
jest.mock("react-redux", () => ({
    useDispatch: () => mockDispatch,
    useSelector: (fn) => fn({ SuscritorSlice: { modal: { nombre: "ModalDetalle", estado: "" }, login: true } }),
}))
let mockMetodo = "Gratis"
const ceros = { total: 0, subtotal: "0.00", comision: "0.00", iva: "0.00", desc: 0, desctc: 0, comision_bancaria: "0.00", comision_extra: "0.00" }
jest.mock("utils/CarritoLocalStorang", () => ({
    GetMetodo: () => mockMetodo,
    GetValores: () => ceros,
    getVerTienda: () => [{ cantidad: 2, localidad: "GENERAL _", nombreConcierto: "Show", valor: 0, localidaEspacio: { gratis: 1 } }],
    GetEstadousu: () => ({ discapacidad: "No" }),
}))
jest.mock("utils/Query", () => ({ ValidarWhatsapp: jest.fn(), GuardarDatosdelComprador: jest.fn(), EnviarmensajeWhastapp: jest.fn(), Authsucrito: jest.fn() }))
jest.mock("utils/DatosUsuarioLocalStorag", () => ({
    getDatosUsuariosLocalStorag: () => ({ cedula: "0102030405", email: "a@b.com", name: "Ana", whatsapp: "593999999999", direccion: "Ambato" }),
    DatosUsuariosLocalStorag: jest.fn(), getCliente: () => null, getCedula: () => "0102030405", clienteInfo: () => null,
}))
jest.mock("views/Components/CodigoDescuento", () => () => <div>Código de descuento</div>)
jest.mock("utils/index", () => ({ Consultar_codigos: jest.fn() }))

beforeAll(() => { global.$ = () => ({ on: () => {}, off: () => {} }); window.gtag = () => {} })
beforeEach(() => { jest.clearAllMocks(); mockMetodo = "Gratis" })

const nombres = () => mockDispatch.mock.calls.map(([a]) => a && a.payload && a.payload.nombre)

it("muestra Obtener boletos gratis, sin codigo de descuento, guarda al comprador y abre el paso final", async () => {
    ValidarWhatsapp.mockResolvedValue("593999999999")
    GuardarDatosdelComprador.mockResolvedValue({ success: true })
    Authsucrito.mockResolvedValue({ data: { cedula: "0102030405", email: "a@b.com", nombreCompleto: "Ana", movil: "593999999999", ciudad: "Ambato", id: 1 } })
    render(<ModalDetalle listarCarritoDetalle={[{ nombreConcierto: "Show" }]} setListarCarritoDetalle={jest.fn()} setDatoToas={jest.fn()} />)
    const boton = await screen.findByRole("button", { name: /OBTENER BOLETOS GRATIS/ })
    expect(screen.queryByText("Código de descuento")).toBeNull()
    expect(screen.queryByRole("button", { name: /PAGAR/ })).toBeNull()
    fireEvent.click(boton)
    await waitFor(() => expect(nombres()).toContain("ModalPago"))
    expect(GuardarDatosdelComprador).toHaveBeenCalled()
})

it("con otro metodo no aparece el boton de gratis", async () => {
    mockMetodo = "Tarjeta"
    render(<ModalDetalle listarCarritoDetalle={[{ nombreConcierto: "Show" }]} setListarCarritoDetalle={jest.fn()} setDatoToas={jest.fn()} />)
    expect(await screen.findByRole("button", { name: /PAGAR/ })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /OBTENER BOLETOS GRATIS/ })).toBeNull()
    expect(screen.getByText("Código de descuento")).toBeInTheDocument()
})
