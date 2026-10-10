import axios from "axios"
import { AsignarFisicosDeVenta, asientosDeLaVenta, resumenResultados } from "./index"

jest.mock("axios")
jest.mock("utils/DatosUsuarioLocalStorag", () => ({ getUsuario: () => "token", clienteInfo: () => ({ perfil: "vendedores" }) }))

describe("Boletos fisicos de una venta", () => {
  beforeEach(() => { jest.clearAllMocks(); sessionStorage.clear() })

  it("cuenta los boletos de la venta: numerados + correlativos", () => {
    sessionStorage.setItem("asientosList", JSON.stringify([{ ids: 11 }, { idsilla: 12 }]))
    sessionStorage.setItem("sillascorre", JSON.stringify([13, 14, 15]))
    expect(asientosDeLaVenta()).toEqual([11, 12, 13, 14, 15])
  })

  it("manda cada codigo con su asiento (codigo i -> asiento i), su seccion y el token de sesion", async () => {
    axios.post.mockResolvedValueOnce({ data: { success: true, asignados: 2, resultados: [{ codigo_barras: "A", ok: true }, { codigo_barras: "B", ok: true }] } })
    const r = await AsignarFisicosDeVenta(100, ["A", "B"], { A: "PALCO" }, [11, 12])
    expect(r.asignados).toBe(2)
    const [url, body, cfg] = axios.post.mock.calls[0]
    expect(url).toMatch(/\/boletos_fisicos\/asignar_compra$/)
    expect(body).toEqual({ id_registraCompra: 100, codigos: [{ codigo_barras: "A", seccion: "PALCO", id_localidades_items: 11 }, { codigo_barras: "B", id_localidades_items: 12 }] })
    expect(cfg.headers.Authorization).toBe("Bearer token")
  })

  it("si un asiento no es de la compra, ese codigo se reintenta en el siguiente boleto libre", async () => {
    axios.post
      .mockResolvedValueOnce({ data: { success: true, resultados: [{ codigo_barras: "A", ok: true }, { codigo_barras: "B", ok: false, message: "Ese boleto no pertenece a esta compra." }] } })
      .mockResolvedValueOnce({ data: { success: true, resultados: [{ codigo_barras: "B", ok: true }] } })
    const r = await AsignarFisicosDeVenta(100, ["A", "B"], {}, [11, 999])
    expect(axios.post.mock.calls[1][1]).toEqual({ id_registraCompra: 100, codigos: [{ codigo_barras: "B" }] })
    expect(r).toMatchObject({ success: true, asignados: 2 })
    expect(resumenResultados(r)).toBe("")
  })

  it("resume lo que no se pudo asignar para el aviso", () => {
    expect(resumenResultados({ resultados: [{ codigo_barras: "A", ok: true }, { codigo_barras: "C", ok: false, message: "ya vendido" }] })).toBe("C: ya vendido")
  })

  it("sin codigos no llama al servicio", async () => {
    expect(await AsignarFisicosDeVenta(100, [])).toBeNull()
    expect(axios.post).not.toHaveBeenCalled()
  })
})
