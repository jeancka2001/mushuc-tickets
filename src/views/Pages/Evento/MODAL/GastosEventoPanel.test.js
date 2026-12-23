import React from "react"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { EliminarGasto, GuardarGasto, ListarGastos } from "utils/GastosQuery"
import { filasExcel, lineasResumen, totalesGastos } from "utils/gastosEvento"
import GastosEventoPanel from "./GastosEventoPanel"

jest.mock("utils/GastosQuery", () => ({ ListarGastos: jest.fn(), GuardarGasto: jest.fn(), EliminarGasto: jest.fn(), DescargarComprobante: jest.fn() }))

const G = (id, cambio) => ({ id, categoria: "Boletos", descripcion: "", proveedor: "", valor: 10.1, fecha: "2026-12-20", asume: "ticketera", pagado: false, forma_pago: "", comprobante_nombre: null, ...cambio })
const LISTA = [G(1), G(2, { valor: 20.2, asume: "organizador", pagado: true }), G(3, { categoria: "Pautas / publicidad", valor: 100, comprobante_nombre: "f.pdf" })]
const abrir = async (data = LISTA, props) => {
    ListarGastos.mockResolvedValue({ success: true, data })
    render(<GastosEventoPanel codigoEvento="EV1" nombreEvento="Show" {...props} />)
    await waitFor(() => expect(screen.getByText("Añadir gasto").disabled).toBe(false))
}
const escribir = (etiqueta, value) => fireEvent.change(screen.getByLabelText(etiqueta), { target: { value } })

beforeEach(() => jest.clearAllMocks())

test("totales sin errores de centavos y neto despues de gastos", () => {
    expect(totalesGastos(LISTA)).toMatchObject({ total: 130.3, ticketera: 110.1, organizador: 20.2, pagado: 20.2, pendiente: 110.1 })
    expect(totalesGastos(LISTA).categorias.map((c) => [c.categoria, c.total])).toEqual([["Pautas / publicidad", 100], ["Boletos", 30.3]])
    expect(lineasResumen(LISTA, 100).pop()).toEqual(["Queda después de gastos", -30.3])
    expect(lineasResumen(LISTA, null).map((l) => l[0])).not.toContain("Queda después de gastos")
    expect(filasExcel(LISTA)[1]).toMatchObject({ Valor: 20.2, Estado: "Pagado", "Quién lo asume": "El organizador" })
})

test("añade un gasto con categoria propia y vuelve a leer la lista", async () => {
    await abrir([])
    expect(screen.getByText(/todavía no tiene gastos/)).toBeTruthy()
    fireEvent.click(screen.getByText("Añadir gasto"))
    escribir(/Categoría/, "Catering")
    escribir(/Valor total/, "12,50")
    escribir("Estado", "1")
    escribir("Forma de pago", "Efectivo")
    GuardarGasto.mockResolvedValue({ success: true, id: 5 })
    fireEvent.click(screen.getByText("Guardar gasto"))
    expect((await screen.findByRole("status")).textContent).toBe("Gasto añadido.")
    expect(GuardarGasto).toHaveBeenCalledWith("EV1", undefined, expect.objectContaining({ categoria: "Catering", valor: "12.50", asume: "ticketera", pagado: true, forma_pago: "Efectivo" }))
    await waitFor(() => expect(ListarGastos).toHaveBeenCalledTimes(2))
})

test("sin valor no guarda; si el servidor no acepta, el formulario queda abierto", async () => {
    await abrir([])
    fireEvent.click(screen.getByText("Añadir gasto"))
    escribir(/Categoría/, "Boletos")
    fireEvent.click(screen.getByText("Guardar gasto"))
    expect(screen.getByRole("status").textContent).toMatch(/mayor a 0/)
    expect(GuardarGasto).not.toHaveBeenCalled()
    escribir(/Valor total/, "5")
    GuardarGasto.mockResolvedValue({ success: false, message: "Falta correr la migración" })
    fireEvent.click(screen.getByText("Guardar gasto"))
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/Falta correr la migración/))
    expect(screen.getByLabelText(/Valor total/).value).toBe("5")
})

test("editar manda el id; eliminar pide confirmar", async () => {
    await abrir(LISTA, { netoFactura: 500 })
    expect(screen.getByText("$369.70")).toBeTruthy()
    const fila = screen.getAllByText("$100.00")[0].closest("tr")
    fireEvent.click(within(fila).getByText("Editar"))
    expect(screen.getByLabelText(/Valor total/).value).toBe("100.00")
    fireEvent.click(screen.getByLabelText(/Quitar el comprobante/))
    GuardarGasto.mockResolvedValue({ success: true })
    fireEvent.click(screen.getByText("Guardar gasto"))
    await waitFor(() => expect(GuardarGasto).toHaveBeenCalledWith("EV1", 3, expect.objectContaining({ quitar_comprobante: true })))
    await screen.findByText("Gasto actualizado.")
    fireEvent.click(within(screen.getAllByText("$100.00")[0].closest("tr")).getByText("Eliminar"))
    expect(EliminarGasto).not.toHaveBeenCalled()
    EliminarGasto.mockResolvedValue({ success: true })
    fireEvent.click(screen.getByText("Sí, eliminar"))
    await waitFor(() => expect(EliminarGasto).toHaveBeenCalledWith("EV1", 3))
    await screen.findByText("Gasto eliminado.")
})

test("si no se puede leer, no dice que no hay gastos", async () => {
    ListarGastos.mockRejectedValue(new Error("red"))
    render(<GastosEventoPanel codigoEvento="EV1" />)
    expect(await screen.findByText("Volver a intentar")).toBeTruthy()
    expect(screen.queryByText(/todavía no tiene gastos/)).toBeNull()
})
