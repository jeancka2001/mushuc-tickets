jest.mock("axios", () => ({ post: jest.fn(), get: jest.fn() }))
jest.mock("utils/DatosUsuarioLocalStorag", () => ({ getUsuario: () => "token-sesion" }))

const axios = require("axios")
const { AprobarTransferenciaCasa593, AprobarTransferenciaConAviso, ComentarOrdenCasa593, EnviarCorreoCasa593, AnalizarComprobanteCasa593, ComprobantesRepetidosCasa593, ComprobantesCasa593 } = require("./index")

const DUPLICADO = { success: false, codigo: "COMPROBANTE_DUPLICADO", mensaje: "El comprobante 123456 ya se usó en la compra de tickets #501 (Pagado)" }
const URL = "https://api.t-ickets.com/ms_login/api/v1/casa593_admin/ordenes/o%2F1/aprobar_transferencia"

beforeEach(() => { jest.clearAllMocks(); jest.spyOn(window, "confirm") })
afterEach(() => window.confirm.mockRestore())

test("aprobar manda forzar solo cuando se pide", async () => {
    axios.post.mockResolvedValue({ data: { success: true } })
    await AprobarTransferenciaCasa593("o/1", "123456")
    await AprobarTransferenciaCasa593("o/1", "123456", true)
    expect(axios.post.mock.calls.map((c) => [c[0], c[1]])).toEqual([[URL, { referencia: "123456" }], [URL, { referencia: "123456", forzar: true }]])
})

test("sin duplicado aprueba directo y no pregunta", async () => {
    axios.post.mockResolvedValue({ data: { success: true, votosAcreditados: 30 } })
    expect(await AprobarTransferenciaConAviso("o/1", "123456")).toEqual({ success: true, votosAcreditados: 30 })
    expect(window.confirm).not.toHaveBeenCalled()
    expect(axios.post).toHaveBeenCalledTimes(1)
})

test("comprobante ya usado: avisa con el detalle y, si no confirma, no aprueba", async () => {
    window.confirm.mockReturnValue(false)
    axios.post.mockResolvedValue({ data: DUPLICADO })
    expect(await AprobarTransferenciaConAviso("o/1", "123456")).toEqual({ ...DUPLICADO, cancelado: true })
    expect(window.confirm.mock.calls[0][0]).toContain("ya se usó en la compra de tickets #501 (Pagado)")
    expect(axios.post).toHaveBeenCalledTimes(1)
})

test("comprobante ya usado y el admin confirma: se aprueba con forzar", async () => {
    window.confirm.mockReturnValue(true)
    axios.post.mockResolvedValueOnce({ data: DUPLICADO }).mockResolvedValueOnce({ data: { success: true, votosAcreditados: 30 } })
    expect(await AprobarTransferenciaConAviso("o/1", "123456")).toEqual({ success: true, votosAcreditados: 30 })
    expect(axios.post.mock.calls[1][1]).toEqual({ referencia: "123456", forzar: true })
})

test("pago incompleto: el monto, la confirmacion y el comentario viajan en la misma peticion (tambien al confirmar un comprobante repetido)", async () => {
    const extra = { montoRecibidoCentavos: 100, aceptarDiferencia: true, comentario: "Faltó el cargo" }
    axios.post.mockResolvedValue({ data: { success: true } })
    await AprobarTransferenciaConAviso("o/1", "123456", extra)
    expect(axios.post.mock.calls[0][1]).toEqual({ referencia: "123456", ...extra })
    axios.post.mockClear()
    window.confirm.mockReturnValue(true)
    axios.post.mockResolvedValueOnce({ data: DUPLICADO }).mockResolvedValueOnce({ data: { success: true } })
    await AprobarTransferenciaConAviso("o/1", "123456", extra)
    expect(axios.post.mock.calls[1][1]).toEqual({ referencia: "123456", forzar: true, ...extra })
})

test("comentar una orden manda solo el texto a su direccion", async () => {
    axios.post.mockResolvedValue({ data: { success: true } })
    await ComentarOrdenCasa593("o/1", "Le escribí por WhatsApp")
    expect(axios.post.mock.calls[0][0]).toBe("https://api.t-ickets.com/ms_login/api/v1/casa593_admin/ordenes/o%2F1/comentarios")
    expect(axios.post.mock.calls[0][1]).toEqual({ texto: "Le escribí por WhatsApp" })
})

test("correo al cliente: solo viajan asunto y mensaje (el destinatario lo pone el servidor desde la orden)", async () => {
    axios.post.mockResolvedValue({ data: { success: true } })
    await EnviarCorreoCasa593("o/1", "Asunto", "Mensaje de prueba")
    expect(axios.post.mock.calls[0][0]).toBe("https://api.t-ickets.com/ms_login/api/v1/casa593_admin/ordenes/o%2F1/enviar_correo")
    expect(axios.post.mock.calls[0][1]).toEqual({ asunto: "Asunto", mensaje: "Mensaje de prueba" })
})

test("analisis de comprobantes y galeria: direcciones y filtros (los vacios no se mandan)", async () => {
    axios.get.mockResolvedValue({ data: { success: true } })
    await AnalizarComprobanteCasa593("o/1")
    await ComprobantesRepetidosCasa593()
    await ComprobantesCasa593({ desde: "2026-10-01", hasta: "", estado: "" })
    const base = "https://api.t-ickets.com/ms_login/api/v1/casa593_admin"
    expect(axios.get.mock.calls.map((c) => c[0])).toEqual([`${base}/ordenes/o%2F1/analisis_comprobante`, `${base}/comprobantes/repetidos`, `${base}/comprobantes`])
    expect(axios.get.mock.calls[2][1].params).toEqual({ desde: "2026-10-01" })
})
