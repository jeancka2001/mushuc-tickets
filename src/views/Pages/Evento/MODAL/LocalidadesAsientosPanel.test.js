import React from "react"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

jest.mock("react-redux", () => ({ useDispatch: () => () => {} }))
jest.mock("StoreRedux/Slice/ToastSlice", () => ({ setToastes: (x) => x }))
jest.mock("utils/LocalidadesEventoQuery")
const q = require("utils/LocalidadesEventoQuery")
const { default: Panel, letra, totalAsientos, gruposIncompletos } = require("./LocalidadesAsientosPanel")

const LISTA = [
    { id_localidades: 7, localidad: "GENERAL", tipo: "correlativo", asientos: 6, ocupados: 2, diseno: { tipo: "correlativo", cantidad: 6, ocupados: 2 } },
    { id_localidades: 8, localidad: "PALCO", tipo: "fila", asientos: 4, ocupados: 1,
        diseno: { tipo: "fila", filas: [{ fila: "A", sillas: 2, ocupados: 1 }, { fila: "B", sillas: 2, ocupados: 0 }] } },
]

beforeEach(() => {
    jest.clearAllMocks()
    q.LocalidadesDelEvento.mockResolvedValue({ success: true, data: LISTA })
    jest.spyOn(window, "confirm").mockReturnValue(true)
})
afterEach(() => window.confirm.mockRestore())

test("letras de fila y total de asientos", () => {
    expect([letra(0), letra(25), letra(26), letra(27)]).toEqual(["A", "Z", "AA", "AB"])
    expect(totalAsientos({ tipo: "mesa", filas: [{ fila: "A", mesas: [{ mesa: "A1", sillas: 6 }, { mesa: "A2", sillas: "4" }] }] })).toBe(10)
})

test("correlativo -> mesas: revisa, muestra las reubicaciones y aplica", async () => {
    q.RevisarDiseno.mockResolvedValue({ success: true, revision: true, tipoAnterior: "correlativo", tipoNuevo: "mesa", mantener: 0, agregar: 4, quitar: 4,
        mover: 2, total: 6, conflictos: [], movidos: [{ id: 1, de: "N° 1", a: "Mesa A1 silla 1" }, { id: 4, de: "N° 4", a: "Mesa A1 silla 2" }] })
    q.AplicarDiseno.mockResolvedValue({ success: true, aplicado: true })
    const u = userEvent.setup()
    render(<Panel codigoEvento="EV1" />)
    const fila = (await screen.findByText("GENERAL")).closest("tr")
    await u.click(within(fila).getByRole("button", { name: "Editar asientos" }))
    expect(screen.getByRole("button", { name: "Aplicar cambios" })).toBeDisabled() // primero hay que revisar
    await u.selectOptions(screen.getAllByRole("combobox")[0], "mesa")
    expect(screen.getByText(/se reubican en los primeros asientos/)).toBeInTheDocument()
    // Agrega una segunda mesa de 6 sillas a la fila A
    await u.click(screen.getByRole("button", { name: "Agregar mesas" }))
    expect(screen.getByText("Total: 12 asientos")).toBeInTheDocument()
    await u.click(screen.getByRole("button", { name: "Revisar cambios" }))
    expect(q.RevisarDiseno).toHaveBeenCalledWith("EV1", 7, { tipo: "mesa", filas: [{ fila: "A", mesas: [{ mesa: "A1", sillas: 6 }, { mesa: "A2", sillas: 6 }] }], factor: 1 })
    expect(await screen.findByText("Ver reubicaciones (conservan su compra y su QR)")).toBeInTheDocument()
    expect(screen.getByText("N° 4 → Mesa A1 silla 2")).toBeInTheDocument()
    await u.click(screen.getByRole("button", { name: "Aplicar cambios" }))
    await waitFor(() => expect(q.AplicarDiseno).toHaveBeenCalledWith("EV1", 7, expect.objectContaining({ tipo: "mesa" })))
    await waitFor(() => expect(q.LocalidadesDelEvento).toHaveBeenCalledTimes(2)) // recarga la lista
})

test("filas: no se puede quitar una fila con ventas; con conflictos no deja aplicar", async () => {
    q.RevisarDiseno.mockResolvedValue({ success: false, tipoAnterior: "fila", tipoNuevo: "fila", mantener: 2, agregar: 0, quitar: 1, mover: 0, total: 2,
        conflictos: ["La fila A tiene 1 asiento(s) vendidos, reservados o impresos: no puede quedar con 0."] })
    const u = userEvent.setup()
    render(<Panel codigoEvento="EV1" />)
    await u.click(within((await screen.findByText("PALCO")).closest("tr")).getByRole("button", { name: "Editar asientos" }))
    const filaA = screen.getByText("A").closest("tr")
    const filaB = screen.getByText("B").closest("tr")
    expect(within(filaA).getByRole("button", { name: "Quitar" })).toBeDisabled()
    expect(within(filaB).getByRole("button", { name: "Quitar" })).not.toBeDisabled()
    await u.click(screen.getByRole("button", { name: "Agregar filas" }))
    expect(screen.getByDisplayValue("C")).toBeInTheDocument() // fila nueva: nombre editable
    await u.click(screen.getByRole("button", { name: "Revisar cambios" }))
    expect(await screen.findByText(/La fila A tiene 1/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Aplicar cambios" })).toBeDisabled()
})

test("nueva localidad con su precio", async () => {
    q.CrearLocalidadEvento.mockResolvedValue({ success: true, asientos: 50 })
    const u = userEvent.setup()
    render(<Panel codigoEvento="EV1" />)
    await u.click(await screen.findByRole("button", { name: "Nueva localidad" }))
    const [nombre, , precio] = screen.getAllByRole("textbox").concat(screen.getAllByRole("spinbutton"))
    await u.type(nombre, "VIP")
    await u.type(screen.getAllByRole("spinbutton")[0], "25")
    const cantidad = screen.getAllByRole("spinbutton")[2]
    await u.clear(cantidad); await u.type(cantidad, "50")
    expect(precio).toBeDefined()
    await u.click(screen.getByRole("button", { name: "Crear localidad" }))
    await waitFor(() => expect(q.CrearLocalidadEvento).toHaveBeenCalledWith("EV1", {
        nombre: "VIP", descripcion: "", diseno: { tipo: "correlativo", cantidad: 50, factor: 1 }, precio_normal: 25, comision_boleto: 1,
    }))
})

test("x2 en mesas: avisa las mesas con sillas impares y manda el factor al revisar", async () => {
    expect(gruposIncompletos({ tipo: "mesa", factor: 2, filas: [{ fila: "A", mesas: [{ mesa: "A1", sillas: 4 }, { mesa: "A2", sillas: 5 }] }] })).toEqual(["mesa A2"])
    expect(gruposIncompletos({ tipo: "correlativo", factor: 2, cantidad: 3 })).toEqual([])
    q.RevisarDiseno.mockResolvedValue({ success: true, tipoAnterior: "fila", tipoNuevo: "fila", mantener: 4, agregar: 0, quitar: 0, mover: 0, total: 4, conflictos: [] })
    const u = userEvent.setup()
    render(<Panel codigoEvento="EV1" />)
    await u.click(within((await screen.findByText("PALCO")).closest("tr")).getByRole("button", { name: "Editar asientos" }))
    const [, factor] = screen.getAllByRole("combobox")
    await u.selectOptions(factor, "2")
    expect(screen.getByText(/Se venden de/)).toHaveTextContent("Se venden de 2 en 2 sillas en la misma fila")
    await u.click(screen.getByRole("button", { name: "Revisar cambios" }))
    expect(q.RevisarDiseno).toHaveBeenCalledWith("EV1", 8, { tipo: "fila", filas: [{ fila: "A", sillas: 2 }, { fila: "B", sillas: 2 }], factor: 2 })
})

test("opciones de compra: agrega una promocion 2x1 a una localidad de mesas", async () => {
    q.LocalidadesDelEvento.mockResolvedValue({ success: true, modalidadesDisponibles: true, data: [
        { ...LISTA[1], precio_normal: "25", modalidades: [{ id: 3, codigo: "VIEJA", nombre: "Vieja", precio: 30, factor: 2, activo: false }] }] })
    q.GuardarOpcionCompra.mockResolvedValue({ success: true })
    const u = userEvent.setup()
    render(<Panel codigoEvento="EV1" />)
    await u.click(await screen.findByRole("button", { name: /Opciones de compra/ }))
    expect(screen.getByText(/el comprador escoge/)).toHaveTextContent("Individual ($25.00 c/u, el precio normal)")
    const nombres = screen.getAllByPlaceholderText("Ej. Promo 2x1")
    await u.type(nombres[1], "Promo 2x1")
    const precios = screen.getAllByRole("spinbutton")
    await u.type(precios[1], "40")
    await u.click(screen.getByRole("button", { name: "Agregar" }))
    await waitFor(() => expect(q.GuardarOpcionCompra).toHaveBeenCalledWith("EV1", 8, { nombre: "Promo 2x1", precio: 40, factor: 2, activo: true }))
})

test("mesas nuevas con numeracion seguida: la fila B sigue en A3, A4 y las que ya existen no cambian", async () => {
    const { EditorDiseno } = require("./LocalidadesAsientosPanel")
    let ultimo
    function Envoltura() {
        const [d, setD] = React.useState({ tipo: "mesa", factor: 1, filas: [{ fila: "A", mesas: [{ mesa: "A1", sillas: 2, ocupados: 1 }, { mesa: "A2", sillas: 2 }] }] })
        ultimo = d
        return <EditorDiseno diseno={d} setDiseno={setD} existentes={new Set(["F|A", "M|A1", "M|A2"])} />
    }
    const u = userEvent.setup()
    render(<Envoltura />)
    await u.click(screen.getByRole("checkbox", { name: /numeración seguida/ }))
    const [mesas, sillas] = screen.getAllByRole("spinbutton").slice(-2)
    await u.clear(mesas); await u.type(mesas, "2")
    await u.clear(sillas); await u.type(sillas, "4")
    await u.click(screen.getByRole("button", { name: "Agregar fila de mesas" }))
    expect(ultimo.filas.map((f) => [f.fila, f.mesas.map((m) => m.mesa)])).toEqual([["A", ["A1", "A2"]], ["B", ["A3", "A4"]]])
    expect(ultimo.filas[1].mesas[0].sillas).toBe(4)
    expect(screen.getByText(/Las mesas que ya existen conservan su nombre/)).toBeInTheDocument()
})
