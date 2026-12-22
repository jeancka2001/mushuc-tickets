jest.mock("axios", () => ({ post: jest.fn(), get: jest.fn() }))
jest.mock("utils/DatosUsuarioLocalStorag", () => ({ getUsuario: () => "token-sesion" }))

const { TodasLasPaginas, TodasLasPaginasInfo, MAX_EXPORTAR } = require("./index")

// Servidor falso: `total` ordenes entregadas de a 500 por pagina
const servidor = (total) => jest.fn(async ({ page, limit }) => {
  const desde = (page - 1) * limit
  const n = Math.max(0, Math.min(limit, total - desde))
  return { success: true, total, data: Array.from({ length: n }, (_x, i) => ({ orden_id: `o-${desde + i}` })) }
})

describe("exportar todas las paginas a Excel", () => {
  test("mas de 9 mil ordenes se bajan completas (antes se cortaba en 5 mil)", async () => {
    const consulta = servidor(9300)
    const { filas, total, completo } = await TodasLasPaginasInfo(consulta, { estado: "ACREDITADO" })
    expect(filas).toHaveLength(9300)
    expect(total).toBe(9300)
    expect(completo).toBe(true)
    expect(filas[0].orden_id).toBe("o-0")
    expect(filas[9299].orden_id).toBe("o-9299")
    expect(consulta).toHaveBeenCalledTimes(19)
    // los filtros viajan en cada pagina y se pide sin los conteos de las pestanas
    expect(consulta).toHaveBeenLastCalledWith(expect.objectContaining({ estado: "ACREDITADO", page: 19, limit: 500, sin_conteos: 1 }))
  })

  test("si hay mas que el tope avisa que quedo incompleto", async () => {
    const { filas, total, completo } = await TodasLasPaginasInfo(servidor(1800), {}, 1000)
    expect(filas).toHaveLength(1000)
    expect(total).toBe(1800)
    expect(completo).toBe(false)
  })

  test("una pagina exacta de 500 o menos no pide otra", async () => {
    const consulta = servidor(500)
    expect((await TodasLasPaginasInfo(consulta)).filas).toHaveLength(500)
    expect(consulta).toHaveBeenCalledTimes(1)
    const vacia = servidor(0)
    expect(await TodasLasPaginasInfo(vacia)).toEqual({ filas: [], total: 0, completo: true })
  })

  test("TodasLasPaginas sigue devolviendo solo las filas, con un tope muy por encima de 5 mil", async () => {
    expect(MAX_EXPORTAR).toBeGreaterThanOrEqual(50000)
    expect(await TodasLasPaginas(servidor(5200))).toHaveLength(5200)
  })
})
