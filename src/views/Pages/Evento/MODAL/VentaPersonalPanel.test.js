import React from "react"
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react"
import VentaPersonalPanel from "./VentaPersonalPanel"
import { GuardarUsuarioSinComisiones, GuardarUsuariosLocalidad, ObtenerVentaPersonalEvento } from "utils/VentaPersonalQuery"

jest.mock("react-redux", () => ({ useDispatch: () => () => {} }))
jest.mock("StoreRedux/Slice/ToastSlice", () => ({ setToastes: (x) => x }))
jest.mock("utilsstile.js/style", () => ({ logWithCallback: () => {} }))
jest.mock("utils/VentaPersonalQuery", () => ({
    ObtenerVentaPersonalEvento: jest.fn(), GuardarUsuariosLocalidad: jest.fn(), GuardarUsuarioSinComisiones: jest.fn(),
    GuardarCanalLocalidad: jest.fn(), GuardarVentaPersonalEvento: jest.fn(),
}))

const PERSONAL = [{ id: 1, nombre: "Admin", usuario: "admin", perfil: "admin" }, { id: 9, nombre: "Ana Vendedora", usuario: "ana", perfil: "vendedores" },
    { id: 10, nombre: "Luis", usuario: "luis", perfil: "vendedores" }]
const respuesta = (extra = {}) => ({
    success: true, migracion: true, migracion_usuarios: true, personal: PERSONAL, sin_comisiones: [], puede_marcar_usuarios: true,
    config: { sin_comision_boleto: true, sin_comision_metodo: false, sin_iva: false },
    localidades: [{ localidad: "PALCO", precio_normal: "50", habilitar_cortesia: true, venta_publica: true, venta_personal: true, usuarios: [9] },
        { localidad: "GENERAL", precio_normal: "10", habilitar_cortesia: true, venta_publica: true, venta_personal: true, usuarios: [] }],
    ...extra,
})

it("localidad solo para algunos usuarios: muestra y edita la lista", async () => {
    ObtenerVentaPersonalEvento.mockImplementation(async () => respuesta())
    GuardarUsuariosLocalidad.mockImplementation(async (c, l, ids) => ({ success: true, usuarios: ids }))
    render(<VentaPersonalPanel codigoEvento="EV1" />)
    await screen.findByText("Solo para")
    expect(screen.getByText("1 usuario(s)")).toBeTruthy()
    fireEvent.click(screen.getByText("Todos"))
    await screen.findByText(/Solo para algunos usuarios · GENERAL/)
    fireEvent.click(within(screen.getByRole("dialog")).getByText("Luis"))
    fireEvent.click(screen.getByText("Guardar", { selector: ".modal-footer button" }))
    await waitFor(() => expect(GuardarUsuariosLocalidad).toHaveBeenCalledWith("EV1", "GENERAL", [10]))
})

it("avisa si el evento quita cargos pero ningun vendedor esta marcado, y deja marcarlo ahi mismo", async () => {
    ObtenerVentaPersonalEvento.mockImplementation(async () => respuesta())
    GuardarUsuarioSinComisiones.mockImplementation(async () => ({ success: true }))
    render(<VentaPersonalPanel codigoEvento="EV1" />)
    expect(await screen.findByText(/Ningún vendedor está marcado/)).toBeTruthy()
    // los admin no se listan (siempre venden con todos los cargos)
    expect(screen.queryByText(/admin · admin/)).toBeNull()
    const ana = screen.getAllByText("Ana Vendedora").find((el) => el.closest("label"))
    fireEvent.click(ana.closest("label").querySelector("input"))
    await waitFor(() => expect(GuardarUsuarioSinComisiones).toHaveBeenCalledWith(9, true))
    expect(await screen.findByText(/En este evento venden sin esos cargos/)).toBeTruthy()
})

it("un usuario que no es admin ve la lista pero no puede marcar", async () => {
    ObtenerVentaPersonalEvento.mockImplementation(async () => respuesta({ puede_marcar_usuarios: false, sin_comisiones: [9] }))
    render(<VentaPersonalPanel codigoEvento="EV1" />)
    expect(await screen.findByText(/Solo un administrador puede marcar/)).toBeTruthy()
    expect(screen.getByText(/En este evento venden sin esos cargos/).textContent).toContain("Ana Vendedora")
})
