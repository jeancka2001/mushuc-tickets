jest.mock("utils/index", () => ({ AxioBoleteria: { post: jest.fn(), get: jest.fn() } }))

const { AxioBoleteria } = require("utils/index")
const { GenerarLinkAsignacion } = require("./index")

beforeEach(() => {
    jest.clearAllMocks()
})

test("GenerarLinkAsignacion: llama al endpoint con el id_registraCompra y devuelve el body de la respuesta", async () => {
    AxioBoleteria.post.mockResolvedValue({
        data: { success: true, link: "https://tickets.com.ec/asignar-asiento/0999999999/tok123", cantidad_total: 2 },
    })

    const resultado = await GenerarLinkAsignacion(70134)

    expect(AxioBoleteria.post).toHaveBeenCalledWith("api/v1/generar_link_asignacion", { id_registraCompra: 70134 })
    expect(resultado).toEqual({ success: true, link: "https://tickets.com.ec/asignar-asiento/0999999999/tok123", cantidad_total: 2 })
})

test("GenerarLinkAsignacion: si la llamada falla, devuelve success:false en vez de lanzar", async () => {
    AxioBoleteria.post.mockRejectedValue(new Error("network error"))

    const resultado = await GenerarLinkAsignacion(70134)

    expect(resultado.success).toBe(false)
})
