import "@testing-library/jest-dom"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import * as XLSX from "xlsx"
import { construirArchivo, nombreSeguro } from "./boletosFisicosDescarga"

jest.mock("utils/index", () => ({ AxioBoleteria: { get: jest.fn(), post: jest.fn() } }))
jest.mock("react-redux", () => ({ useDispatch: () => jest.fn() }))
jest.mock("StoreRedux/Slice/ToastSlice", () => ({ setToastes: (x) => x }))
jest.mock("utilsstile.js/style", () => ({ logWithCallback: jest.fn() }))
jest.mock("file-saver", () => ({ __esModule: true, default: { saveAs: jest.fn() } }))

const { AxioBoleteria } = require("utils/index")
const FileSaver = require("file-saver").default
const DescargarBoletosEscaner = require("./DescargarBoletosEscaner").default

// Las rutas de administrador necesitan la sesion del usuario
const CON_SESION = { headers: { Authorization: expect.stringMatching(/^Bearer /) } }
const FILAS = [
  { codigo_barras: "8500035218", seccion: "GENERAL [GENERAL]", fila_asiento: "Asiento 1" },
  { codigo_barras: "3064604634", seccion: "GENERAL [GENERAL]", fila_asiento: "Asiento 2" },
]
// Blob -> texto (jsdom no trae blob.text())
const leerBlob = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsText(blob) })
const leerBlobBuffer = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsArrayBuffer(blob) })

describe("armar el archivo para los escaneres", () => {
  test("Excel: encabezados del formato y los codigos como texto", async () => {
    const { blob, extension } = construirArchivo(FILAS, "xlsx")
    expect(extension).toBe("xlsx")
    const hoja = XLSX.read(await leerBlobBuffer(blob), { type: "array" })
    const filas = XLSX.utils.sheet_to_json(hoja.Sheets[hoja.SheetNames[0]], { header: 1 })
    expect(filas).toEqual([["Código de barras", "Sección", "Fila/asiento"], ["8500035218", "GENERAL [GENERAL]", "Asiento 1"], ["3064604634", "GENERAL [GENERAL]", "Asiento 2"]])
    expect(typeof filas[1][0]).toBe("string")
  })

  test("CSV: BOM, comas y comillas cuando hace falta", async () => {
    const { blob, extension } = construirArchivo([...FILAS, { codigo_barras: "1", seccion: 'VIP, "A"', fila_asiento: "" }], "csv")
    expect(extension).toBe("csv")
    // FileReader quita el BOM al decodificar: se comprueba en los bytes
    expect(Array.from(new Uint8Array(await leerBlobBuffer(blob)).slice(0, 3))).toEqual([0xef, 0xbb, 0xbf])
    const texto = await leerBlob(blob)
    expect(texto.split("\r\n")).toEqual([
      "Código de barras,Sección,Fila/asiento", "8500035218,GENERAL [GENERAL],Asiento 1", "3064604634,GENERAL [GENERAL],Asiento 2", '1,"VIP, ""A""",',
    ])
  })

  test("Excel con una hoja por seccion (nombres validos y unicos); el CSV sale todo junto", async () => {
    const filas = [
      { codigo_barras: "1", seccion: "VIP", fila_asiento: "A-1" }, { codigo_barras: "2", seccion: "GENERAL", fila_asiento: "5" },
      { codigo_barras: "3", seccion: "VIP", fila_asiento: "A-2" }, { codigo_barras: "4", seccion: "Palco [1]/B", fila_asiento: "1" },
    ]
    const libro = XLSX.read(await leerBlobBuffer(construirArchivo(filas, "xlsx", { hojaPorSeccion: true }).blob), { type: "array" })
    expect(libro.SheetNames).toEqual(["VIP", "GENERAL", "Palco  1 B"])
    expect(XLSX.utils.sheet_to_json(libro.Sheets.VIP, { header: 1 }).map((f) => f[0])).toEqual(["Código de barras", "1", "3"])
    const csv = await leerBlob(construirArchivo(filas, "csv", { hojaPorSeccion: true }).blob)
    expect(csv.split(/\r?\n/)).toHaveLength(5)
  })

  test("nombre de archivo sin extension ni caracteres prohibidos", () => {
    expect(nombreSeguro("lista: A/B.xlsx")).toBe("lista_ A_B")
    expect(nombreSeguro("")).toBe("boletos")
  })
})

describe("panel de descarga", () => {
  const ORIGENES = {
    success: true,
    archivos: [
      { archivo: "anuel.xlsx", valor: "anuel.xlsx", total: 300, vendidos: 12, subido: "2026-10-20 10:00:00" },
      { archivo: "extra.csv", valor: "extra.csv", total: 50, vendidos: 0, subido: "2026-10-22 09:00:00" },
    ],
    localidades: [{ localidad: "VIP", total: 100, vendidos: 40 }, { localidad: "GENERAL", total: 500, vendidos: 0 }],
  }
  beforeEach(() => {
    jest.clearAllMocks()
    AxioBoleteria.get.mockResolvedValue({ data: ORIGENES })
  })

  test("sin nada que descargar no se muestra", async () => {
    AxioBoleteria.get.mockResolvedValue({ data: { success: true, archivos: [], localidades: [] } })
    const { container } = render(<DescargarBoletosEscaner codigoEvento="ABC" />)
    await waitFor(() => expect(AxioBoleteria.get).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
  })

  test("fisicos: pide solo los archivos marcados y baja un solo archivo", async () => {
    AxioBoleteria.post.mockResolvedValue({ data: { success: true, completo: true, total: 2, data: FILAS.map((f) => ({ ...f, archivo: "anuel.xlsx" })) } })
    const u = userEvent.setup()
    render(<DescargarBoletosEscaner codigoEvento="ABC" />)
    await u.click(await screen.findByLabelText(/extra\.csv/)) // desmarca el segundo
    await u.click(screen.getByRole("button", { name: "Descargar boletos físicos (300)" }))
    await waitFor(() => expect(FileSaver.saveAs).toHaveBeenCalled())
    expect(AxioBoleteria.post).toHaveBeenCalledWith("api/v1/boletos_fisicos/exportar", { codigoEvento: "ABC", archivos: ["anuel.xlsx"] }, CON_SESION)
    expect(FileSaver.saveAs.mock.calls[0][1]).toBe("boletos_fisicos_ABC.xlsx")
  })

  test("varios archivos: se baja un solo archivo (no un zip) con todos los codigos", async () => {
    AxioBoleteria.post.mockResolvedValue({
      data: { success: true, completo: true, total: 3, data: [{ ...FILAS[0], archivo: "anuel.xlsx" }, { ...FILAS[1], archivo: "anuel.xlsx" }, { ...FILAS[0], archivo: "extra.csv", codigo_barras: "9" }] },
    })
    const u = userEvent.setup()
    render(<DescargarBoletosEscaner codigoEvento="ABC" />)
    await u.click(await screen.findByRole("button", { name: "Descargar boletos físicos (350)" }))
    await waitFor(() => expect(FileSaver.saveAs).toHaveBeenCalledTimes(1))
    expect(AxioBoleteria.post).toHaveBeenCalledWith("api/v1/boletos_fisicos/exportar", { codigoEvento: "ABC", archivos: ["anuel.xlsx", "extra.csv"] }, CON_SESION)
    expect(FileSaver.saveAs.mock.calls[0][1]).toBe("boletos_fisicos_ABC.xlsx")
  })

  test("digitales: solo vendidos por defecto, localidades elegidas", async () => {
    AxioBoleteria.post.mockResolvedValue({ data: { success: true, completo: true, total: 1, data: [{ codigo_barras: "QR1", seccion: "VIP", fila_asiento: "A-1" }] } })
    const u = userEvent.setup()
    render(<DescargarBoletosEscaner codigoEvento="ABC" />)
    await u.click(await screen.findByLabelText(/GENERAL/))
    await u.click(screen.getByRole("button", { name: "Descargar boletos digitales (40)" }))
    await waitFor(() => expect(FileSaver.saveAs).toHaveBeenCalled())
    expect(AxioBoleteria.post).toHaveBeenCalledWith("api/v1/boletos_fisicos/exportar_digitales", { codigoEvento: "ABC", localidades: ["VIP"], solo_vendidos: true }, CON_SESION)
    expect(FileSaver.saveAs.mock.calls[0][1]).toBe("boletos_digitales_ABC.xlsx")
  })
})
