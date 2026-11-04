import React from "react"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

jest.mock("utils/Casa593AdminQuery")
const q = require("utils/Casa593AdminQuery")
jest.setTimeout(25000)
const { default: Ordenes } = require("./Ordenes")
const { claveCliente, textoEstadoPago } = require("./comunes")

const RANGO = { desde: "2026-10-01", hasta: "2026-10-27" }
// Transferencia acreditada con $1.00 de $1.60 (cubre el precio, faltaron $0.60 de cargos) y otra completa
const INCOMPLETA = {
    orden_id: "o-inc", estado: "ACREDITADO", metodo_pago: "TRANSFERENCIA", nombre: "Laura Carrera", telefono: "+593994123456", correo: "laura@x.com",
    monto: 1, total_a_cobrar: 1.6, cargos: 0.6, cobrado: 1, fecha_creacion: "2026-10-27T15:00:00Z",
    pago_estado: "INCOMPLETO", pago_diferencia: -0.6, pago_cubre_precio: true, pago_perdida: 0, pago_comision_no_cobrada: 0.6, pago_resolucion: null, pago_por_resolver: true,
}
const COMPLETA = { orden_id: "o-ok", estado: "ACREDITADO", metodo_pago: "PAGOPLUX", link_pago: "https://pagoplux/x", referencia_pago: "PPX-1", nombre: "Luis", telefono: "+593992111222",
    monto: 2, total_a_cobrar: 2, cobrado: 2, fecha_creacion: "2026-10-27T15:00:00Z", pago_estado: "COMPLETO", pago_resolucion: null }
const SIN_TELEFONO = { orden_id: "o-web", estado: "ACREDITADO", metodo_pago: "PAGOPLUX", link_pago: "https://pagoplux/y", nombre: "", telefono: "", correo: "ana@web.com", origen: "WEB",
    monto: 2, total_a_cobrar: 2, cobrado: 2, fecha_creacion: "2026-10-27T15:00:00Z", pago_estado: "COMPLETO", pago_resolucion: null }

const detalle = (orden = {}) => ({
    success: true, links: [], cliente: null, duplicado: null, comentarios: [], ocr_monto_centavos: null, esperado_centavos: 160,
    orden: { ...INCOMPLETA, cliente_nombre: "Laura Carrera", cliente_correo: "laura@x.com", respuesta_pago: null, ...orden },
})

const filaLista = async (ordenId) => {
    await waitFor(() => expect(screen.getByText(ordenId).closest("tr")).toBeTruthy())
    return screen.getByText(ordenId).closest("tr")
}
let notificar
beforeEach(() => {
    jest.clearAllMocks()
    notificar = jest.fn()
    q.OrdenesCasa593.mockResolvedValue({ success: true, total: 3, data: [INCOMPLETA, COMPLETA, SIN_TELEFONO], paquetes: [], porMetodo: { PAGOPLUX: 2, TRANSFERENCIA: 1, EN_REVISION: 0 },
        porPago: { INCOMPLETO: 1, EXCEDIDO: 0, SIN_RESOLVER: 1 }, metodosActivos: true, totalesActivos: true })
    q.OrdenCasa593.mockResolvedValue(detalle())
})

describe("funciones de apoyo", () => {
  test("con que se buscan los registros de un cliente: WhatsApp, si no correo, cedula o nombre", () => {
    expect(claveCliente({ telefono: "+593994123456", correo: "a@b.com" })).toBe("+593994123456")
    expect(claveCliente({ telefono: "", correo: "ana@web.com", nombre: "Ana" })).toBe("ana@web.com")
    expect(claveCliente({ telefono: "", correo: "", cedula: "0912345678" })).toBe("0912345678")
    expect(claveCliente({ telefono: "", nombre: "Ana Perez" })).toBe("Ana Perez")
    expect(claveCliente({})).toBe("")
    expect(textoEstadoPago({ pago_estado: "INCOMPLETO" })).toBe("Pago incompleto")
  })
})

describe("lista", () => {
  test("marca el pago incompleto con lo que falta y deja las ordenes completas sin etiqueta", async () => {
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    const fila = await filaLista("o-inc")
    expect(within(fila).getByText("Incompleto −$0.60")).toBeInTheDocument()
    expect(within(await filaLista("o-ok")).queryByText(/Incompleto|Excedido/)).not.toBeInTheDocument()
  })

  test("el filtro Estado del pago pide solo los incompletos y muestra cuantos hay", async () => {
    const u = userEvent.setup()
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    await filaLista("o-inc")
    await u.click(screen.getByLabelText("Estado del pago"))
    expect(screen.getByRole("option", { name: "Pago incompleto (1)" })).toBeInTheDocument()
    expect(screen.getByRole("option", { name: "Por resolver (1)" })).toBeInTheDocument()
    await u.click(screen.getByRole("option", { name: "Pago incompleto (1)" }))
    await waitFor(() => expect(q.OrdenesCasa593).toHaveBeenLastCalledWith(expect.objectContaining({ pago: "INCOMPLETO" })))
  })

  test("el boton del cliente busca todos sus registros por su WhatsApp y limpia los demas filtros", async () => {
    const u = userEvent.setup()
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    await u.click(within(await filaLista("o-inc")).getByRole("button", { name: "Ver registros del cliente" }))
    await waitFor(() => expect(q.OrdenesCasa593).toHaveBeenLastCalledWith(expect.objectContaining({ buscar: "+593994123456", estado: "", metodo: "", pago: "" })))
  })

  test("sin nombre ni telefono se busca por el correo", async () => {
    const u = userEvent.setup()
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    await u.click(within(await filaLista("o-web")).getByRole("button", { name: "Ver registros del cliente" }))
    await waitFor(() => expect(q.OrdenesCasa593).toHaveBeenLastCalledWith(expect.objectContaining({ buscar: "ana@web.com" })))
  })
})

describe("detalle: estado del pago", () => {
  const abrir = async (u) => {
    await u.click(within(await filaLista("o-inc")).getByRole("button", { name: "Ver detalle" }))
    return screen.findByRole("dialog", { hidden: true }, { timeout: 12000 })
  }

  test("explica la diferencia y deja cambiar el estado con una nota", async () => {
    const u = userEvent.setup()
    q.ResolucionPagoCasa593.mockResolvedValue({ success: true })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    const dialogo = await abrir(u)
    expect(await within(dialogo).findByText(/Cubre el precio del paquete/)).toHaveTextContent("faltan $ 0.60")
    expect(within(dialogo).getByText("Sin resolver")).toBeInTheDocument()
    const guardar = within(dialogo).getByRole("button", { name: "Guardar estado", hidden: true })
    expect(guardar).toBeDisabled()
    await u.click(within(dialogo).getByLabelText("Cambiar estado a"))
    await u.click(await screen.findByRole("option", { name: "Por cobrar la diferencia" }))
    await u.type(within(dialogo).getByLabelText("Nota (por qué)"), "Se le pidió por WhatsApp")
    await u.click(guardar)
    expect(q.ResolucionPagoCasa593).toHaveBeenCalledWith("o-inc", { resolucion: "COBRAR_DIFERENCIA", nota: "Se le pidió por WhatsApp" })
    await waitFor(() => expect(notificar).toHaveBeenCalledWith("Orden o-inc: estado del pago guardado", "success"))
  })

  test("diferencia cobrada pide cuanto pago y lo manda en centavos", async () => {
    const u = userEvent.setup()
    q.ResolucionPagoCasa593.mockResolvedValue({ success: true })
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    const dialogo = await abrir(u)
    await u.click(await within(dialogo).findByLabelText("Cambiar estado a"))
    await u.click(await screen.findByRole("option", { name: "Diferencia cobrada" }))
    await u.type(within(dialogo).getByLabelText("Nota (por qué)"), "Pagó el resto")
    const guardar = within(dialogo).getByRole("button", { name: "Guardar estado", hidden: true })
    expect(guardar).toBeDisabled() // falta decir cuanto pago
    await u.type(within(dialogo).getByLabelText("Cuánto pagó ($)"), "0.60")
    await u.click(guardar)
    expect(q.ResolucionPagoCasa593).toHaveBeenCalledWith("o-inc", { resolucion: "DIFERENCIA_COBRADA", nota: "Pagó el resto", montoAdicionalCentavos: 60 })
  })

  test("un pago ya resuelto muestra como quedo", async () => {
    const u = userEvent.setup()
    q.OrdenCasa593.mockResolvedValue(detalle({ pago_resolucion: { estado: "ACEPTADO", texto: "Aceptado (se asume la diferencia)", nota: "cliente frecuente", automatica: false }, pago_por_resolver: false }))
    render(<Ordenes rango={RANGO} notificar={notificar} />)
    const dialogo = await abrir(u)
    expect(await within(dialogo).findByText("Aceptado (se asume la diferencia)")).toBeInTheDocument()
    expect(within(dialogo).getByText("cliente frecuente")).toBeInTheDocument()
  })
})
