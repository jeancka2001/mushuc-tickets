import "@testing-library/jest-dom"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import * as XLSX from "xlsx"
import { leerArchivoBoletos, traducirEstado, filasParaEnviar } from "./boletosFisicosArchivo"

jest.mock("utils/index", () => ({ AxioBoleteria: { get: jest.fn(), post: jest.fn() } }))
jest.mock("react-redux", () => ({ useDispatch: () => jest.fn() }))
jest.mock("StoreRedux/Slice/ToastSlice", () => ({ setToastes: (x) => x }))
jest.mock("utilsstile.js/style", () => ({ logWithCallback: jest.fn() }))

const { AxioBoleteria } = require("utils/index")
const BoletosFisicosPanel = require("./BoletosFisicosPanel").default

const libro = (aoa) => {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), "Hoja1")
  return wb
}

// Igual a la "Lista de codigos de barras" del programa de impresion (captura del usuario)
const LISTA = [
  ["Lista de códigos de barras"],
  ["Evento: ANUEL AA CORRELATIVO"],
  ["ANUEL AA CORRELATIVO"],
  [],
  ["Función: sáb, 14/11/2026, 20:00"],
  [],
  ["Leyenda"],
  ["(-) = no impreso"],
  ["(rg) = impreso como precio regular"],
  ["(es1) = impreso como CORTESIA"],
  ["(es2) = impreso como PATROCINADOR"],
  ["(r *) = Reserva impresa"],
  ["(res) = reservado"],
  ["(b) = bloqueado"],
  ["(ab res) = Abono reservado"],
  [],
  ["GENERAL [GENERAL]"],
  [7614459927, "Asiento 2844", "(r es1)", "ACTIVACIONES YANKE"],
  [3814103950, "Asiento 2845", "(-)", ""],
  ["5501095944", "Asiento 2846", "(res)", "JUAN PEREZ"],
  ["PALCO [P1]"],
  ["1671152531", "Fila A Asiento 1", "(ab res)", "MARIA"],
]

describe("leer el archivo", () => {
  test("lista de la impresora: codigo, seccion, como se imprimio (con la leyenda) y a quien se reservo", () => {
    const r = leerArchivoBoletos(libro(LISTA))
    expect(r.formato).toBe("lista")
    expect(r.evento).toBe("ANUEL AA CORRELATIVO")
    expect(r.filas).toEqual([
      { codigo_barras: "7614459927", seccion_referencia: "GENERAL [GENERAL]", asiento_archivo: "Asiento 2844", impreso_como: "Reserva impresa como CORTESIA", reservado_a: "ACTIVACIONES YANKE" },
      { codigo_barras: "3814103950", seccion_referencia: "GENERAL [GENERAL]", asiento_archivo: "Asiento 2845", impreso_como: "no impreso", reservado_a: "" },
      { codigo_barras: "5501095944", seccion_referencia: "GENERAL [GENERAL]", asiento_archivo: "Asiento 2846", impreso_como: "reservado", reservado_a: "JUAN PEREZ" },
      { codigo_barras: "1671152531", seccion_referencia: "PALCO [P1]", asiento_archivo: "Fila A Asiento 1", impreso_como: "Abono reservado", reservado_a: "MARIA" },
    ])
    // lo que solo se muestra no se manda al servidor
    expect(filasParaEnviar(r.filas)[0]).not.toHaveProperty("asiento_archivo")
  })

  test("estados sin leyenda conocida quedan tal cual", () => {
    expect(traducirEstado("r es9", { "r *": "Reserva impresa" })).toBe("Reserva impresa (es9)")
    expect(traducirEstado("zz", {})).toBe("(zz)")
  })

  test("archivo de la pagina: igual que antes; 'Reservado a' solo se manda si la columna existe", () => {
    const sin = leerArchivoBoletos(libro([["Código de barras", "Sección", "Fila/Asiento"], [7614459927, "GENERAL", "2844"], ["", "GENERAL", "1"]]))
    expect(sin.formato).toBe("pagina")
    expect(sin.filas).toEqual([{ codigo_barras: "7614459927", seccion: "GENERAL", fila_asiento: "2844" }])
    const con = leerArchivoBoletos(libro([["Codigo de barras", "Seccion", "Fila/Asiento", "Reservado a"], ["1", "GENERAL", "1", "ANA"]]))
    expect(con.filas).toEqual([{ codigo_barras: "1", seccion: "GENERAL", fila_asiento: "1", reservado_a: "ANA" }])
  })
})

describe("panel", () => {
  const subir = async (u, aoa, nombre = "anuel.xlsx") => {
    const buf = XLSX.write(libro(aoa), { type: "array", bookType: "xlsx" })
    const file = new File([buf], nombre)
    Object.defineProperty(file, "arrayBuffer", { value: async () => buf })
    await u.upload(screen.getByTestId("archivo-boletos"), file)
  }

  beforeEach(() => {
    jest.clearAllMocks()
    AxioBoleteria.get.mockImplementation(async (url) => (url.includes("detalle")
      ? { data: { success: true, total: 1, columnasDescripcion: true, data: [{ codigo_barras: "7614459927", seccion: "GENERAL", fila_asiento: "2844", estado: "Disponible", impreso_como: "Reserva impresa como CORTESIA", reservado_a: "ACTIVACIONES YANKE" }] } }
      : { data: { success: true, data: [{ seccion: "GENERAL", estado: "Disponible", total: 3 }] } }))
  })

  test("archivo actualizado con codigos ya cargados: sale 'Actualizar registros' con el antes y el despues y guarda nuevos + cambios", async () => {
    const u = userEvent.setup()
    AxioBoleteria.post.mockImplementation(async (url) => (url.includes("comparar")
      ? { data: { success: true, columnasDescripcion: true, data: { nuevos: 1, actualizar: 1, sin_cambios: 5, no_encontrados: 0, ambiguos: 0,
          lista_nuevos: [{ codigo_barras: "111", seccion: "GENERAL", fila_asiento: "9" }],
          cambios: [{ id: 2, codigo_barras: "3814103950", seccion: "GENERAL", estado: "Vendido", cambios: [{ campo: "fila_asiento", antes: "2845", despues: "Fila 1 Asiento 2845" }] }] } } }
      : { data: { success: true, data: { insertados: 1, actualizados: 1 } } }))
    render(<BoletosFisicosPanel codigoEvento="4K93VK" />)
    await subir(u, [["Codigo de barras", "Seccion", "Fila/Asiento"], ["3814103950", "GENERAL", "Fila 1 Asiento 2845"], ["111", "GENERAL", "9"]])

    expect(await screen.findByRole("tab", { name: "Actualizar registros (1)" })).toHaveAttribute("aria-selected", "true")
    expect(screen.getByText("2845")).toBeInTheDocument()
    expect(screen.getByText("Fila 1 Asiento 2845")).toBeInTheDocument()
    expect(AxioBoleteria.post).toHaveBeenCalledWith("api/v1/boletos_fisicos/comparar", expect.objectContaining({ codigoEvento: "4K93VK", solo_actualizar: false }), expect.objectContaining({ headers: expect.objectContaining({ Authorization: expect.stringMatching(/^Bearer /) }) }))

    await u.click(screen.getByRole("button", { name: "Guardar 1 nuevos y actualizar 1" }))
    await waitFor(() => expect(AxioBoleteria.post).toHaveBeenCalledWith("api/v1/boletos_fisicos/importar", expect.objectContaining({
      codigoEvento: "4K93VK", archivo_origen: "anuel.xlsx", actualizar: true,
    }), expect.objectContaining({ headers: expect.objectContaining({ Authorization: expect.stringMatching(/^Bearer /) }) })))
  })

  test("lista de la impresora: solo actualiza (no crea), y muestra los codigos que no estan cargados", async () => {
    const u = userEvent.setup()
    AxioBoleteria.post.mockImplementation(async (url) => (url.includes("comparar")
      ? { data: { success: true, columnasDescripcion: true, data: { nuevos: 0, actualizar: 3, sin_cambios: 0, no_encontrados: 1, ambiguos: 0,
          lista_no_encontrados: ["1671152531"], cambios: [] } } }
      : { data: { success: true, data: { actualizados: 3 } } }))
    render(<BoletosFisicosPanel codigoEvento="4K93VK" />)
    await subir(u, LISTA, "lista.xlsx")

    expect(await screen.findByText(/lista de códigos de la impresora/)).toBeInTheDocument()
    expect(screen.queryByRole("tab", { name: /Nuevos/ })).not.toBeInTheDocument()
    await u.click(screen.getByRole("tab", { name: "No encontrados (1)" }))
    expect(screen.getByText(/1671152531/)).toBeInTheDocument()
    await u.click(screen.getByRole("button", { name: "Actualizar 3 registros" }))
    await waitFor(() => expect(AxioBoleteria.post).toHaveBeenCalledWith("api/v1/boletos_fisicos/importar", expect.objectContaining({ solo_actualizar: true }), expect.objectContaining({ headers: expect.objectContaining({ Authorization: expect.stringMatching(/^Bearer /) }) })))
    const enviado = AxioBoleteria.post.mock.calls.find(([url]) => url.includes("importar"))[1]
    expect(enviado.filas[0]).toEqual({ codigo_barras: "7614459927", seccion_referencia: "GENERAL [GENERAL]", impreso_como: "Reserva impresa como CORTESIA", reservado_a: "ACTIVACIONES YANKE" })
  })

  test("si el servidor aun no tiene comparar, se puede guardar como antes", async () => {
    const u = userEvent.setup()
    AxioBoleteria.post.mockImplementation(async (url) => {
      if (url.includes("comparar")) throw Object.assign(new Error("404"), { response: { status: 404 } })
      return { data: { success: true, data: { insertados: 2, duplicados: 0 } } }
    })
    render(<BoletosFisicosPanel codigoEvento="4K93VK" />)
    await subir(u, [["Codigo de barras", "Seccion", "Fila/Asiento"], ["1", "GENERAL", "1"], ["2", "GENERAL", "2"]])
    await u.click(await screen.findByRole("button", { name: "Guardar boletos" }))
    await waitFor(() => expect(AxioBoleteria.post).toHaveBeenCalledWith("api/v1/boletos_fisicos/importar", expect.not.objectContaining({ actualizar: true }), expect.objectContaining({ headers: expect.objectContaining({ Authorization: expect.stringMatching(/^Bearer /) }) })))
  })

  test("lista de boletos uno por uno con a quien se reservo", async () => {
    render(<BoletosFisicosPanel codigoEvento="4K93VK" />)
    expect(await screen.findByText("ACTIVACIONES YANKE")).toBeInTheDocument()
    expect(screen.getByText("Reserva impresa como CORTESIA")).toBeInTheDocument()
  })
})
