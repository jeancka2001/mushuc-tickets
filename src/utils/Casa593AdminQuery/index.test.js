jest.mock("axios", () => ({ post: jest.fn(), get: jest.fn() }))
jest.mock("utils/DatosUsuarioLocalStorag", () => ({ getUsuario: () => "token-sesion" }))

const axios = require("axios")
const { AprobarTransferenciaCasa593, AprobarTransferenciaConAviso } = require("./index")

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
