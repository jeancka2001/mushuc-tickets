import React from "react"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

jest.mock("utils/Casa593AdminQuery")
const q = require("utils/Casa593AdminQuery")
const { default: VenderVotos, erroresVenta, erroresCliente } = require("./VenderVotos")

const PAQUETES = [
    { id: "k10", nombre: "Pack 10", votos: 10, precioCentavos: 99 },
    { id: "k30", nombre: "Pack 30", votos: 30, precioCentavos: 249 },
    { id: "k150", nombre: "Pack 150", votos: 150, precioCentavos: 999, votosBonificados: 0 },
]
const ORDEN = (paquete) => ({ success: true, ordenId: "o-" + paquete.id, paqueteId: paquete.id, paquete: paquete.nombre, votos: paquete.votos,
    montoCentavos: paquete.precioCentavos })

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
    jest.spyOn(window, "confirm").mockReturnValue(true)
    q.EstadoCliente.mockResolvedValue({ success: true, vinculado: true, nombre: "Ana", correo: "an•••@gmail.com", saldoVotos: 0 })
    q.Paquetes.mockResolvedValue({ success: true, data: PAQUETES })
    q.OrdenesPendientes.mockResolvedValue({ success: true, data: [], tieneCedula: false })
    q.Votacion.mockResolvedValue({ success: true, abierta: true, jornadaId: "j1", titulo: "Gala", participantes: [{ id: "p1", nombre: "Luis" }, { id: "p2", nombre: "Mia" }] })
    q.CrearOrden.mockImplementation(async (_tel, paqueteId) => ORDEN(PAQUETES.find((p) => p.id === paqueteId)))
    q.BuscarClienteCasa593.mockResolvedValue({ success: true, data: [] })
})
afterEach(() => window.confirm.mockRestore())

const BUSCADOR = "Buscar cliente (WhatsApp, cédula, correo o nombre)"
async function abrirCliente() {
    const u = userEvent.setup()
    render(<VenderVotos notificar={notificar} />)
    await u.type(screen.getByLabelText(BUSCADOR), "0991234567")
    await u.click(screen.getByRole("button", { name: /^Buscar$/ }))
    await screen.findByText("Nueva venta (orden de compra)")
    await waitFor(() => expect(q.Paquetes).toHaveBeenCalled())
    return u
}

test("validacion del cliente", () => {
    const d = { telefono: "0991234567", correo: "ana@gmail.com", nombre: "", apellido: "", ciudad: "", cedula: "" }
    expect(erroresCliente(d)).toEqual({})
    expect(erroresCliente({ ...d, telefono: "099", correo: "ana@" })).toEqual({ telefono: expect.any(String), correo: expect.any(String) })
    expect(erroresCliente({ ...d, cedula: "123" })).toHaveProperty("cedula")
    expect(Object.keys(erroresCliente(d, { crearCuenta: true }))).toEqual(["nombre", "apellido", "ciudad", "acepto"])
    expect(erroresCliente({ ...d, nombre: "Ana", apellido: "Paz", ciudad: "Quito" }, { crearCuenta: true, acepto: true })).toEqual({})
})

test("buscar: muestra los clientes con su estado y al elegir uno vinculado aparece su ficha y la venta", async () => {
    q.BuscarClienteCasa593.mockResolvedValue({ success: true, data: [
        { telefono: "+593991234567", estado: "VINCULADO", nombre: "Ana", correo: "ana@gmail.com", cedula: "0912345678", compras: 2 },
        { telefono: "+593991234500", estado: "DESVINCULADO", nombre: "Leo", correo: "leo@x.com", motivo: "NO_EXISTE", compras: 1 },
    ] })
    const u = userEvent.setup()
    render(<VenderVotos notificar={notificar} />)
    await u.type(screen.getByLabelText(BUSCADOR), "09912")
    const ana = await screen.findByRole("option", { name: /Ana · \+593991234567/ })
    expect(ana).toHaveTextContent("ana@gmail.com · CI 0912345678 · 2 compras")
    expect(ana).toHaveTextContent("Vinculado")
    expect(screen.getByRole("option", { name: /Leo/ })).toHaveTextContent("Desvinculado")
    await waitFor(() => expect(q.BuscarClienteCasa593).toHaveBeenLastCalledWith("09912"))
    await u.click(ana)
    expect(await screen.findByText("Vinculado a La Casa 593")).toBeInTheDocument()
    expect(screen.getByText("0912345678")).toBeInTheDocument()
    expect(q.EstadoCliente).toHaveBeenCalledWith("593991234567")
    // La cedula del cliente ya viene puesta para pagar con tarjeta
    await waitFor(() => expect(q.Paquetes).toHaveBeenCalled())
    await elegir(u, "Método de pago", "Tarjeta")
    expect(screen.getByLabelText("Cédula o RUC del cliente")).toHaveValue("0912345678")
})

test("un numero que estuvo vinculado y La Casa 593 ya no reconoce: se precargan sus datos y se vincula con el codigo", async () => {
    q.BuscarClienteCasa593.mockResolvedValue({ success: true, data: [
        { telefono: "+593991234567", estado: "VINCULADO", nombre: "Ana", correo: "ana@gmail.com", cedula: "", compras: 2 }] })
    q.EstadoCliente.mockResolvedValueOnce({ success: true, vinculado: false, desvinculado: true })
        .mockResolvedValue({ success: true, vinculado: true, nombre: "Ana", saldoVotos: 0 })
    q.PedirCodigo.mockResolvedValue({ success: true })
    q.ConfirmarCodigo.mockResolvedValue({ success: true, faltaCrearCuenta: false, nombre: "Ana" })
    const u = userEvent.setup()
    render(<VenderVotos notificar={notificar} />)
    await u.type(screen.getByLabelText(BUSCADOR), "0991234567")
    await u.click(await screen.findByRole("option", { name: /Ana/ }))
    expect(await screen.findByText(/estuvo vinculado a ana@gmail.com, pero La Casa 593 ya no reconoce ese vínculo/)).toBeInTheDocument()
    expect(screen.getByLabelText("Correo *")).toHaveValue("ana@gmail.com")
    expect(screen.getByLabelText("WhatsApp del cliente *")).toHaveValue("+593991234567")

    await u.click(screen.getByRole("button", { name: "Enviar código al correo" }))
    expect(q.PedirCodigo).toHaveBeenCalledWith("593991234567", "ana@gmail.com")
    await u.type(await screen.findByLabelText("Código (6 dígitos)"), "12a3456")
    await u.click(screen.getByRole("button", { name: "Confirmar código" }))
    expect(q.ConfirmarCodigo).toHaveBeenCalledWith("593991234567", "123456", "ana@gmail.com")
    expect(await screen.findByText("Nueva venta (orden de compra)")).toBeInTheDocument()
    expect(q.CrearCuenta).not.toHaveBeenCalled()
})

test("cliente nuevo: con los datos y los terminos, confirmar el codigo crea la cuenta en el mismo clic y sigue a la venta", async () => {
    q.EstadoCliente.mockResolvedValue({ success: true, vinculado: true, nombre: "Mia", saldoVotos: 0 })
    q.PedirCodigo.mockResolvedValue({ success: true })
    q.ConfirmarCodigo.mockResolvedValue({ success: true, faltaCrearCuenta: true })
    q.CrearCuenta.mockResolvedValue({ success: true, nombre: "Mia" })
    const u = userEvent.setup()
    render(<VenderVotos notificar={notificar} />)
    await u.type(screen.getByLabelText(BUSCADOR), "0987654321")
    await u.click(screen.getByRole("button", { name: /Cliente nuevo/ }))
    expect(screen.getByLabelText("WhatsApp del cliente *")).toHaveValue("0987654321")

    await u.click(screen.getByRole("button", { name: "Enviar código al correo" }))
    expect(await screen.findByText("Correo válido (ahí llega el código)")).toBeInTheDocument()
    expect(q.PedirCodigo).not.toHaveBeenCalled()

    await u.type(screen.getByLabelText("Correo *"), "mia@gmail.com")
    await u.type(screen.getByLabelText("Cédula o RUC"), "1712345678")
    await u.type(screen.getByLabelText("Nombre"), "Mia")
    await u.type(screen.getByLabelText("Apellido"), "Paz")
    await u.type(screen.getByLabelText("Ciudad"), "Quito")
    await u.click(screen.getByRole("checkbox"))
    await u.click(screen.getByRole("button", { name: "Enviar código al correo" }))
    await u.type(await screen.findByLabelText("Código (6 dígitos)"), "654321")
    await u.click(screen.getByRole("button", { name: "Confirmar código" }))
    expect(await screen.findByText("Nueva venta (orden de compra)")).toBeInTheDocument()
    expect(q.CrearCuenta).toHaveBeenCalledWith({ telefono: "0987654321", nombre: "Mia", apellido: "Paz", ciudad: "Quito" })
    expect(screen.getByText("1712345678")).toBeInTheDocument()
})

test("cliente nuevo sin nombre: confirmar el codigo pide los datos y luego crea la cuenta", async () => {
    q.EstadoCliente.mockResolvedValueOnce({ success: true, vinculado: false })
        .mockResolvedValue({ success: true, vinculado: true, nombre: "Mia", saldoVotos: 0 })
    q.PedirCodigo.mockResolvedValue({ success: true })
    q.ConfirmarCodigo.mockResolvedValue({ success: true, faltaCrearCuenta: true })
    q.CrearCuenta.mockResolvedValue({ success: true, nombre: "Mia" })
    const u = userEvent.setup()
    render(<VenderVotos notificar={notificar} />)
    // Un numero escrito que no salio en la busqueda: se consulta igual y, si no esta vinculado, se registra
    await u.type(screen.getByLabelText(BUSCADOR), "0987654321")
    await u.click(screen.getByRole("button", { name: /^Buscar$/ }))
    expect(await screen.findByText(/Cliente nuevo: completa los datos/)).toBeInTheDocument()
    await u.type(screen.getByLabelText("Correo *"), "mia@gmail.com")
    await u.click(screen.getByRole("button", { name: "Enviar código al correo" }))
    await u.type(await screen.findByLabelText("Código (6 dígitos)"), "654321")
    await u.click(screen.getByRole("button", { name: "Confirmar código" }))
    expect(await screen.findByText(/no tiene cuenta en La Casa 593: con estos datos se crea/)).toBeInTheDocument()
    expect(q.CrearCuenta).not.toHaveBeenCalled()

    await u.click(screen.getByRole("button", { name: "Crear cuenta y vincular" }))
    expect(await screen.findAllByText("Obligatorio para crear la cuenta")).toHaveLength(3)
    expect(q.CrearCuenta).not.toHaveBeenCalled()
    await u.type(screen.getByLabelText("Nombre *"), "Mia")
    await u.type(screen.getByLabelText("Apellido *"), "Paz")
    await u.type(screen.getByLabelText("Ciudad *"), "Quito")
    await u.click(screen.getByRole("checkbox"))
    await u.click(screen.getByRole("button", { name: "Crear cuenta y vincular" }))
    expect(await screen.findByText("Nueva venta (orden de compra)")).toBeInTheDocument()
    expect(q.CrearCuenta).toHaveBeenCalledWith({ telefono: "0987654321", nombre: "Mia", apellido: "Paz", ciudad: "Quito" })
})

test("si La Casa 593 no responde se muestra el error, no 'no vinculado'", async () => {
    q.EstadoCliente.mockResolvedValue({ success: false, codigo: "SERVICIO_NO_DISPONIBLE", mensaje: "caido" })
    const u = userEvent.setup()
    render(<VenderVotos notificar={notificar} />)
    await u.type(screen.getByLabelText(BUSCADOR), "0991234567")
    await u.click(screen.getByRole("button", { name: /^Buscar$/ }))
    await waitFor(() => expect(notificar).toHaveBeenCalledWith(expect.stringMatching(/No se pudo consultar el cliente en La Casa 593/), "error"))
    expect(screen.queryByText(/no está vinculado/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText("Correo *")).not.toBeInTheDocument()
})
const elegir = async (u, campo, opcion) => {
    await u.click(screen.getByRole("button", { name: new RegExp(campo) }))
    await u.click(await screen.findByRole("option", { name: new RegExp(opcion) }))
}

test("validacion del formulario", () => {
    const vacio = { paqueteId: "", metodo: "", cedula: "", transferenciaLlego: "no", referencia: "", participanteId: "" }
    expect(erroresVenta(vacio, { tieneCedula: false })).toEqual({ paqueteId: "Elige el paquete", metodo: "Elige cómo paga el cliente" })
    expect(erroresVenta({ ...vacio, paqueteId: "k10", metodo: "pagoplux", cedula: "123" }, { tieneCedula: false })).toHaveProperty("cedula")
    expect(erroresVenta({ ...vacio, paqueteId: "k10", metodo: "pagoplux" }, { tieneCedula: true })).toEqual({})
    expect(erroresVenta({ ...vacio, paqueteId: "k10", metodo: "pagoplux", cedula: "0912345678001" }, { tieneCedula: false })).toEqual({})
    expect(erroresVenta({ ...vacio, paqueteId: "k10", metodo: "deuna" }, { tieneCedula: false })).toEqual({})
    expect(erroresVenta({ ...vacio, paqueteId: "k10", metodo: "transferencia", transferenciaLlego: "si", referencia: " 1 " }, {})).toHaveProperty("referencia")
})

test("sin paquete ni metodo no genera la orden y marca los campos", async () => {
    const u = await abrirCliente()
    await u.click(screen.getByRole("button", { name: /Generar orden/ }))
    expect(await screen.findByText("Elige el paquete")).toBeInTheDocument()
    expect(screen.getByText("Elige cómo paga el cliente")).toBeInTheDocument()
    expect(q.CrearOrden).not.toHaveBeenCalled()
})

test("tarjeta: pide la cedula, genera la orden y el link con el cargo del plan", async () => {
    q.GenerarLink.mockResolvedValue({ success: true, link: "https://pagoplux.com/x", metodo: "PAGOPLUX" })
    const u = await abrirCliente()
    await elegir(u, "Paquete de votos", "Pack 30")
    await elegir(u, "Método de pago", "Tarjeta")
    expect(screen.getByText(/Precio \$ 2.49/)).toHaveTextContent("Total $ 2.92")
    await u.click(screen.getByRole("button", { name: /Generar orden y link de pago/ }))
    expect(await screen.findByText("Cédula (10 dígitos) o RUC (13 dígitos)")).toBeInTheDocument()
    expect(q.CrearOrden).not.toHaveBeenCalled()

    await u.type(screen.getByLabelText("Cédula o RUC del cliente"), "09a12345678")
    expect(screen.getByLabelText("Cédula o RUC del cliente")).toHaveValue("0912345678")
    await u.click(screen.getByRole("button", { name: /Generar orden y link de pago/ }))
    expect(await screen.findByDisplayValue("https://pagoplux.com/x")).toBeInTheDocument()
    expect(q.CrearOrden).toHaveBeenCalledWith("0991234567", "k30")
    expect(q.GenerarLink).toHaveBeenCalledWith({ telefono: "0991234567", ordenId: "o-k30", cedula: "0912345678", comision: 0,
        comisionTicketera: 0.43, metodo: "pagoplux" })
    expect(screen.getByRole("link", { name: /Enviar por WhatsApp/ })).toHaveAttribute("href", expect.stringContaining("https://wa.me/593991234567?text="))
})

test("deuna con participante: al verificar el pago le da todos los votos", async () => {
    q.GenerarLink.mockResolvedValue({ success: true, link: "https://pay.deuna.app/x", metodo: "DEUNA" })
    q.VerificarPago.mockResolvedValueOnce({ success: false, codigo: "PAGO_PENDIENTE" })
        .mockResolvedValueOnce({ success: true, votosAcreditados: 30, saldoVotos: 30, jornadaAbierta: true })
    q.DarVotos.mockImplementation(async ({ cantidad }) => ({ success: true, cantidad }))
    const u = await abrirCliente()
    await elegir(u, "Paquete de votos", "Pack 30")
    await elegir(u, "Método de pago", "Banco Pichincha")
    expect(screen.queryByLabelText(/Cédula o RUC/)).not.toBeInTheDocument()
    await u.type(screen.getByLabelText("Dar los votos a (opcional)"), "Lu")
    await u.click(await screen.findByRole("option", { name: "Luis" }))
    await u.click(screen.getByRole("button", { name: /Generar orden y link de pago/ }))
    await screen.findByDisplayValue("https://pay.deuna.app/x")
    expect(q.GenerarLink.mock.calls[0][0]).toMatchObject({ metodo: "deuna", cedula: undefined })

    await u.click(screen.getByRole("button", { name: /Ya pagó: verificar pago/ }))
    await waitFor(() => expect(notificar).toHaveBeenCalledWith(expect.stringMatching(/Todavía no se registra el pago/), "info"))
    expect(q.DarVotos).not.toHaveBeenCalled()
    await u.click(screen.getByRole("button", { name: /Ya pagó: verificar pago/ }))
    expect(await screen.findByText(/Pago confirmado/)).toHaveTextContent("+30 votos. Se dieron 30 a Luis. Saldo del cliente: 0.")
    expect(q.DarVotos).toHaveBeenCalledWith({ telefono: "0991234567", jornadaId: "j1", participanteId: "p1", cantidad: 30 })
})

test("banco guayaquil: pide la cedula y muestra codigo, cedula y total para pagar a COMNET - SPEED", async () => {
    q.GenerarLink.mockResolvedValue({ success: true, link: "9001", metodo: "RECAUDACION", codigo: "9001", cedula: "0912345678", totalCentavos: 1192 })
    const u = await abrirCliente()
    await elegir(u, "Paquete de votos", "Pack 30")
    await elegir(u, "Método de pago", "Banco Guayaquil")
    await u.type(screen.getByLabelText("Cédula o RUC del cliente"), "0912345678")
    await u.click(screen.getByRole("button", { name: /Generar orden y link de pago/ }))
    expect(await screen.findByText("COMNET - SPEED")).toBeInTheDocument()
    expect(q.GenerarLink.mock.calls[0][0]).toMatchObject({ metodo: "banco", cedula: "0912345678" })
    expect(screen.getByText("9001")).toBeInTheDocument()
    expect(screen.getByText("$ 11.92")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /Enviar por WhatsApp/ })).toHaveAttribute("href", expect.stringContaining(encodeURIComponent("COMNET - SPEED")))
})

test("transferencia que ya llego: pide el comprobante, acredita y da los votos de a 100", async () => {
    q.AprobarTransferenciaCasa593.mockResolvedValue({ success: true, votosAcreditados: 150, saldoVotos: 150 })
    q.DarVotos.mockImplementation(async ({ cantidad }) => ({ success: true, cantidad }))
    const u = await abrirCliente()
    await elegir(u, "Paquete de votos", "Pack 150")
    await elegir(u, "Método de pago", "Transferencia")
    expect(screen.getByText(/sin cargo por servicio/)).toHaveTextContent("Total $ 9.99")
    await elegir(u, "¿La transferencia ya llegó\\?", "Sí: ya veo el dinero")
    await u.click(screen.getByRole("button", { name: /Generar orden y acreditar votos/ }))
    expect(await screen.findByText("Escribe el N° de comprobante del banco")).toBeInTheDocument()
    expect(window.confirm).not.toHaveBeenCalled()

    await u.type(screen.getByLabelText("N° de comprobante del banco"), "00123456")
    await u.type(screen.getByLabelText("Dar los votos a (opcional)"), "Mi")
    await u.click(await screen.findByRole("option", { name: "Mia" }))
    await u.click(screen.getByRole("button", { name: /Generar orden y acreditar votos/ }))
    expect(await screen.findByText(/Pago confirmado/)).toHaveTextContent("Se dieron 150 a Mia")
    expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining("$ 9.99"))
    expect(q.AprobarTransferenciaCasa593).toHaveBeenCalledWith("o-k150", "00123456")
    expect(q.DarVotos.mock.calls.map((c) => c[0].cantidad)).toEqual([100, 50])
})

test("transferencia: si cancela la confirmacion no se crea ninguna orden", async () => {
    window.confirm.mockReturnValue(false)
    const u = await abrirCliente()
    await elegir(u, "Paquete de votos", "Pack 10")
    await elegir(u, "Método de pago", "Transferencia")
    await elegir(u, "¿La transferencia ya llegó\\?", "Sí: ya veo el dinero")
    await u.type(screen.getByLabelText("N° de comprobante del banco"), "777888")
    await u.click(screen.getByRole("button", { name: /Generar orden y acreditar votos/ }))
    expect(window.confirm).toHaveBeenCalled()
    expect(q.CrearOrden).not.toHaveBeenCalled()
    expect(q.AprobarTransferenciaCasa593).not.toHaveBeenCalled()
})

test("transferencia que aun no llega: muestra las cuentas, el mensaje de WhatsApp y se acredita despues", async () => {
    q.DatosTransferencia.mockResolvedValue({ success: true, titular: "TICKETSECUADOR S.A.", ruc: "0993377293001", montoCentavos: 249,
        cuentas: [{ banco: "Banco Pichincha", tipo: "Corriente", numero: "2100298093" }] })
    q.AprobarTransferenciaCasa593.mockResolvedValue({ success: true, votosAcreditados: 30, saldoVotos: 30 })
    const u = await abrirCliente()
    await elegir(u, "Paquete de votos", "Pack 30")
    await elegir(u, "Método de pago", "Transferencia")
    await u.click(screen.getByRole("button", { name: /Generar orden y datos de transferencia/ }))
    expect(await screen.findByText("2100298093")).toBeInTheDocument()
    const wa = decodeURIComponent(screen.getByRole("link", { name: /Enviar datos por WhatsApp/ }).getAttribute("href"))
    expect(wa).toContain("transfiere *$ 2.49* a *TICKETSECUADOR S.A.* (RUC 0993377293001)")
    expect(wa).toContain("• Banco Pichincha Cta. Corriente 2100298093")
    expect(q.AprobarTransferenciaCasa593).not.toHaveBeenCalled()

    await u.type(screen.getByLabelText("N° de comprobante del banco"), "555666")
    await u.click(screen.getByRole("button", { name: /Ya llegó: acreditar votos/ }))
    expect(await screen.findByText(/Pago confirmado/)).toHaveTextContent("+30 votos")
    expect(q.AprobarTransferenciaCasa593).toHaveBeenCalledWith("o-k30", "555666")
})

test("el mismo paquete sin pagar se retoma (no se crea otra orden) y se puede anular", async () => {
    q.OrdenesPendientes.mockResolvedValue({ success: true, tieneCedula: true,
        data: [{ ordenId: "o-vieja", paqueteId: "k10", paquete: "Pack 10", votos: 10, montoCentavos: 99 }] })
    q.GenerarLink.mockResolvedValue({ success: true, link: "https://pagoplux.com/y" })
    q.AnularOrden.mockResolvedValue({ success: true })
    const u = await abrirCliente()
    const pendientes = await screen.findByText("Compras sin pagar de este cliente")
    await u.click(within(pendientes.parentElement).getByRole("button", { name: "Retomar" }))
    await elegir(u, "Método de pago", "Tarjeta")
    expect(screen.getByLabelText("Cédula o RUC (ya registrada, opcional)")).toBeInTheDocument()
    await u.click(screen.getByRole("button", { name: /Generar orden y link de pago/ }))
    await screen.findByDisplayValue("https://pagoplux.com/y")
    expect(q.CrearOrden).not.toHaveBeenCalled()
    expect(q.GenerarLink.mock.calls[0][0]).toMatchObject({ ordenId: "o-vieja", cedula: undefined })

    await u.click(screen.getByRole("button", { name: "Nueva venta" }))
    await u.click(within((await screen.findByText("Compras sin pagar de este cliente")).parentElement).getByRole("button", { name: "Anular" }))
    await waitFor(() => expect(q.AnularOrden).toHaveBeenCalledWith("0991234567", "o-vieja"))
})

test("si La Casa 593 no deja crear la orden se avisa y no se genera link", async () => {
    q.CrearOrden.mockResolvedValue({ success: false, codigo: "DEMASIADAS_ORDENES_PENDIENTES" })
    const u = await abrirCliente()
    await elegir(u, "Paquete de votos", "Pack 10")
    await elegir(u, "Método de pago", "Banco Pichincha")
    await u.click(screen.getByRole("button", { name: /Generar orden y link de pago/ }))
    await waitFor(() => expect(notificar).toHaveBeenCalledWith("El cliente ya tiene 3 compras sin pagar. Paga o anula una.", "warning"))
    expect(q.GenerarLink).not.toHaveBeenCalled()
})

test("transferencia que ya llego con un comprobante ya usado: si no confirma, no acredita y deja la orden pendiente con las cuentas", async () => {
    window.confirm.mockReturnValueOnce(true).mockReturnValueOnce(false)
    q.AprobarTransferenciaCasa593.mockResolvedValue({ success: false, codigo: "COMPROBANTE_DUPLICADO", mensaje: "El comprobante 777888 ya se usó en la orden de votos o-9 (ACREDITADO)" })
    q.DatosTransferencia.mockResolvedValue({ success: true, titular: "TICKETSECUADOR S.A.", ruc: "0993377293001", montoCentavos: 99,
        cuentas: [{ banco: "Banco Pichincha", tipo: "Corriente", numero: "2100298093" }] })
    const u = await abrirCliente()
    await elegir(u, "Paquete de votos", "Pack 10")
    await elegir(u, "Método de pago", "Transferencia")
    await elegir(u, "¿La transferencia ya llegó\?", "Sí: ya veo el dinero")
    await u.type(screen.getByLabelText("N° de comprobante del banco"), "777888")
    await u.click(screen.getByRole("button", { name: /Generar orden y acreditar votos/ }))
    expect(await screen.findByText("2100298093")).toBeInTheDocument()
    expect(notificar).toHaveBeenCalledWith("No se acreditó: el comprobante ya se había usado. La orden quedó pendiente.", "warning")
    expect(q.AprobarTransferenciaCasa593).toHaveBeenCalledTimes(1)
    expect(screen.queryByText(/Pago confirmado/)).not.toBeInTheDocument()
})

test("transferencia con comprobante ya usado y el admin confirma que es otro pago: se acredita", async () => {
    window.confirm.mockReturnValue(true)
    q.AprobarTransferenciaCasa593.mockResolvedValueOnce({ success: false, codigo: "COMPROBANTE_DUPLICADO", mensaje: "El comprobante 777888 ya se usó en la orden de votos o-9 (ACREDITADO)" })
        .mockResolvedValueOnce({ success: true, votosAcreditados: 10, saldoVotos: 10 })
    const u = await abrirCliente()
    await elegir(u, "Paquete de votos", "Pack 10")
    await elegir(u, "Método de pago", "Transferencia")
    await elegir(u, "¿La transferencia ya llegó\?", "Sí: ya veo el dinero")
    await u.type(screen.getByLabelText("N° de comprobante del banco"), "777888")
    await u.click(screen.getByRole("button", { name: /Generar orden y acreditar votos/ }))
    expect(await screen.findByText(/Pago confirmado/)).toHaveTextContent("+10 votos")
    expect(q.AprobarTransferenciaCasa593.mock.calls).toEqual([["o-k10", "777888"], ["o-k10", "777888", true]])
})

