jest.mock("axios")
jest.mock("utils/DatosUsuarioLocalStorag", () => ({
    clienteInfo: () => ({ id: 5, perfil: "admin" }),
    getDatosUsuariosLocalStorag: () => ({}),
    // Los headers del panel mandan el JWT (getHeadersWithUserContext)
    getUsuario: () => "jwt-de-prueba",
}))

const axios = require("axios")
const { ActualizarOrdenEventos } = require("./Querypanel")

beforeEach(() => {
    jest.clearAllMocks()
})

test("ActualizarOrdenEventos: llama al endpoint con el tipo y la lista de codigos en orden", async () => {
    axios.post.mockResolvedValue({ data: { success: true, message: "Orden actualizado correctamente" } })

    const resultado = await ActualizarOrdenEventos("pagina", ["EVT3", "EVT1", "EVT2"])

    expect(axios.post).toHaveBeenCalledWith(
        "https://api.t-ickets.com/ms_login/api/v1/actualizar_orden_eventos",
        { tipo: "pagina", codigosEventoEnOrden: ["EVT3", "EVT1", "EVT2"] },
        expect.objectContaining({ headers: expect.any(Object) })
    )
    expect(resultado).toEqual({ success: true, message: "Orden actualizado correctamente" })
})

test("ActualizarOrdenEventos: si la llamada falla, devuelve success:false en vez de lanzar", async () => {
    axios.post.mockRejectedValue(new Error("network error"))

    const resultado = await ActualizarOrdenEventos("bot", ["EVT1"])

    expect(resultado.success).toBe(false)
})
