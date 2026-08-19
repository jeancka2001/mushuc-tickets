jest.mock("utils/index", () => ({ AxioBoleteria: { post: jest.fn(), get: jest.fn() } }))

const { AxioBoleteria } = require("utils/index")
const { LiberarAsientosAdmin } = require("./index")

beforeEach(() => {
    jest.clearAllMocks()
})

test("LiberarAsientosAdmin: llama al endpoint con los ids de las sillas y devuelve el body de la respuesta", async () => {
    AxioBoleteria.post.mockResolvedValue({ data: { success: true, liberados: [111, 112], omitidos: [] } })

    const resultado = await LiberarAsientosAdmin([111, 112])

    expect(AxioBoleteria.post).toHaveBeenCalledWith("api/v1/liberar_asientos_admin", { id_sillas: [111, 112] })
    expect(resultado).toEqual({ success: true, liberados: [111, 112], omitidos: [] })
})

test("LiberarAsientosAdmin: si la llamada falla, devuelve success:false en vez de lanzar", async () => {
    AxioBoleteria.post.mockRejectedValue(new Error("network error"))

    const resultado = await LiberarAsientosAdmin([111])

    expect(resultado.success).toBe(false)
})
