import React from "react"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

jest.mock("utils/MetaPixelQuery")
const mockDispatch = jest.fn()
jest.mock("react-redux", () => ({ useDispatch: () => mockDispatch }))
const q = require("utils/MetaPixelQuery")
const { default: MetaPixelView } = require("./index")

const CONFIG = {
    success: true, migracion: true, activo: true, pixelFuncionando: true, capiFuncionando: true,
    pixelId: "123456789", pixelOrigen: "ajustes", tieneToken: true, tokenFinal: "ABCD", tokenOrigen: "ajustes",
    testEventCode: "", testEventOrigen: null, actualizado: "2026-10-21 10:00",
    estado: { comprasWeb: 5, enviadas: 3, porEnviar: 1, descartadas: 0, ultimoError: { compra: 77, error: "Invalid token" } },
}

beforeEach(() => {
    jest.clearAllMocks()
    q.VerConfigMeta.mockResolvedValue(CONFIG)
    q.GuardarConfigMeta.mockResolvedValue({ success: true, message: "Pixel de Meta guardado y activado" })
    q.ProbarConexionMeta.mockResolvedValue({ success: true, message: "Meta recibió el evento de prueba." })
    q.ListarPixelesEvento.mockResolvedValue({ success: true, migracion: true, data: [] })
    q.ListarConciertosParaPixel.mockResolvedValue([{ codigoEvento: "ANUEL1", nombre: "ANUEL AA", fecha: "2026-11-14" }])
    q.CrearPixelEvento.mockResolvedValue({ success: true, message: "Pixel agregado al concierto" })
    q.EditarPixelEvento.mockResolvedValue({ success: true, message: "Pixel actualizado" })
    q.ProbarPixelEvento.mockResolvedValue({ success: true, message: "Meta recibió el evento de prueba." })
})

test("muestra el estado, el ID y el resumen; el token no se muestra, solo su final", async () => {
    render(<MetaPixelView />)
    expect(await screen.findByText("Pixel: funcionando")).toBeInTheDocument()
    expect(screen.getByLabelText("ID del pixel")).toHaveValue("123456789")
    expect(screen.getByLabelText("Token de la API de Conversiones")).toHaveValue("")
    expect(screen.getByLabelText("Token de la API de Conversiones")).toHaveAttribute("placeholder", expect.stringContaining("…ABCD"))
    expect(screen.getByText(/Último error \(compra #77\)/)).toBeInTheDocument()
})

test("guardar manda el ID, el token nuevo y el codigo de prueba (con aviso de modo prueba)", async () => {
    const u = userEvent.setup()
    render(<MetaPixelView />)
    await screen.findByText("Pixel: funcionando")
    await u.type(screen.getByLabelText("Token de la API de Conversiones"), "EAAB_NUEVO_TOKEN_1234567890")
    await u.type(screen.getByLabelText("Código de prueba (opcional)"), "TEST55")
    expect(screen.getByText(/se envían a Meta como/)).toBeInTheDocument()
    await u.click(screen.getByRole("button", { name: "Guardar" }))
    await waitFor(() => expect(q.GuardarConfigMeta).toHaveBeenCalledWith({
        activo: true, pixelId: "123456789", capiToken: "EAAB_NUEVO_TOKEN_1234567890", borrarToken: false, testEventCode: "TEST55",
    }))
    expect(q.VerConfigMeta).toHaveBeenCalledTimes(2) // recarga despues de guardar
})

test("el ID solo acepta numeros; probar conexion muestra la respuesta", async () => {
    const u = userEvent.setup()
    render(<MetaPixelView />)
    const id = await screen.findByLabelText("ID del pixel")
    await u.clear(id)
    await u.type(id, "12ab34")
    expect(id).toHaveValue("1234")
    await u.click(screen.getByRole("button", { name: "Probar conexión" }))
    expect(await screen.findByText("Meta recibió el evento de prueba.")).toBeInTheDocument()
})

test("sin la tabla en la base de datos avisa que falta la actualizacion", async () => {
    q.VerConfigMeta.mockResolvedValue({ ...CONFIG, migracion: false, pixelId: "", pixelOrigen: null, tieneToken: false, estado: null, pixelFuncionando: false, capiFuncionando: false })
    render(<MetaPixelView />)
    expect(await screen.findByText(/2026-10-21-meta-configuracion/)).toBeInTheDocument()
    expect(screen.getByText("Pixel: apagado")).toBeInTheDocument()
})

test("pixeles por concierto: lista sin mostrar tokens y agrega el de TikTok de Anuel", async () => {
    const u = userEvent.setup()
    q.ListarPixelesEvento.mockResolvedValue({ success: true, migracion: true, data: [
        { id: 1, codigoEvento: "ANUEL1", plataforma: "META", nombre: "Promotor Anuel", pixelId: "999188486531738", activo: true, tieneToken: true, tokenFinal: "XYZ9", testEventCode: "" },
    ] })
    render(<MetaPixelView />)
    expect(await screen.findByText("999188486531738")).toBeInTheDocument()
    expect(screen.getByText("Sí (…XYZ9)")).toBeInTheDocument()
    expect(screen.getAllByText("ANUEL AA").length).toBeGreaterThan(0)

    await u.click(screen.getByLabelText("Plataforma"))
    await u.click(await screen.findByRole("option", { name: "TikTok" }))
    await u.click(screen.getByLabelText("Concierto"))
    await u.click(await screen.findByRole("option", { name: "ANUEL AA (ANUEL1)" }))
    await u.type(screen.getByLabelText("ID del pixel del concierto"), "dbcj7grc77u0o9vij5n0")
    await u.click(screen.getByRole("button", { name: "Agregar pixel" }))
    await waitFor(() => expect(q.CrearPixelEvento).toHaveBeenCalledWith(expect.objectContaining({
        codigoEvento: "ANUEL1", plataforma: "TIKTOK", pixelId: "DBCJ7GRC77U0O9VIJ5N0", capiToken: "", activo: true,
    })))
})

test("pixeles por concierto: probar un pixel de Meta muestra la respuesta", async () => {
    const u = userEvent.setup()
    q.ListarPixelesEvento.mockResolvedValue({ success: true, migracion: true, data: [
        { id: 1, codigoEvento: "ANUEL1", plataforma: "META", nombre: "", pixelId: "999188486531738", activo: true, tieneToken: true, tokenFinal: "XYZ9", testEventCode: "TEST7" },
    ] })
    render(<MetaPixelView />)
    await screen.findByText("999188486531738")
    await u.click(screen.getByRole("button", { name: "Probar 999188486531738" }))
    expect(await screen.findByText("Meta recibió el evento de prueba.")).toBeInTheDocument()
    expect(q.ProbarPixelEvento).toHaveBeenCalledWith(1)
})

test("pixel general de TikTok: guarda el ID (en mayusculas) y el interruptor", async () => {
    const u = userEvent.setup()
    q.GuardarTiktokGeneral.mockResolvedValue({ success: true, message: "Pixel general de TikTok guardado y activado" })
    q.VerConfigMeta.mockResolvedValue({ ...CONFIG, tiktok: { migracion: true, activo: false, pixelId: "", origen: null, funcionando: false } })
    render(<MetaPixelView />)
    expect(await screen.findByText("TikTok general: apagado")).toBeInTheDocument()
    await u.type(screen.getByLabelText("ID del pixel general de TikTok"), "dbcj7grc77u0o9vij5n0")
    const interruptores = screen.getAllByRole("checkbox")
    await u.click(interruptores.find((c) => c.closest("label")?.textContent.includes("el pixel general de TikTok no se carga")))
    await u.click(screen.getByRole("button", { name: "Guardar TikTok" }))
    await waitFor(() => expect(q.GuardarTiktokGeneral).toHaveBeenCalledWith({ activo: true, pixelId: "DBCJ7GRC77U0O9VIJ5N0" }))
})

test("pixel general de TikTok con token: lo manda solo si se pego uno (vacio = se mantiene) y se puede probar", async () => {
    const u = userEvent.setup()
    q.GuardarTiktokGeneral.mockResolvedValue({ success: true, message: "Pixel general de TikTok guardado y activado" })
    q.ProbarTiktokGeneral.mockResolvedValue({ success: true, message: "TikTok recibió el evento de prueba." })
    q.VerConfigMeta.mockResolvedValue({ ...CONFIG, tiktok: { migracion: true, migracionToken: true, activo: true, pixelId: "DBDN2GRC77UFSQ3BRQM0",
        origen: "ajustes", funcionando: true, tieneToken: true, tokenFinal: "WXYZ", tokenOrigen: "ajustes", testEventCode: "", comprasFuncionando: true } })
    render(<MetaPixelView />)
    expect(await screen.findByText("Compras pagadas a TikTok: funcionando")).toBeInTheDocument()
    expect(screen.getByLabelText("Token de la Events API de TikTok (opcional)")).toHaveAttribute("placeholder", expect.stringContaining("…WXYZ"))
    await u.type(screen.getByLabelText("Código de prueba de TikTok (opcional)"), "TEST99")
    await u.click(screen.getByRole("button", { name: "Guardar TikTok" }))
    await waitFor(() => expect(q.GuardarTiktokGeneral).toHaveBeenCalledWith({
        activo: true, pixelId: "DBDN2GRC77UFSQ3BRQM0", token: "", borrarToken: false, testEventCode: "TEST99",
    }))
    await u.click(screen.getByRole("button", { name: "Probar TikTok" }))
    expect(await screen.findByText("TikTok recibió el evento de prueba.")).toBeInTheDocument()
})
