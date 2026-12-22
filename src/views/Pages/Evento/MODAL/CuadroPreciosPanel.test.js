import React from "react"
import "@testing-library/jest-dom"
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react"
import { cuadroPrecios, filaCuadro, metodosVisibles } from "./cuadroPrecios"

jest.mock("utils/DisenoBoletoQuery", () => ({ ObtenerEvento: jest.fn(), LocalidadesEvento: jest.fn() }))
jest.mock("utils/ConfiguracionPagosQuery", () => ({ ListarMetodosPagoActivos: jest.fn() }))
jest.mock("utils/CuadroPreciosQuery", () => ({ ObtenerCuadroPrecios: jest.fn(), GuardarCuadroPrecios: jest.fn() }))
jest.mock("./cuadroPreciosExcel", () => ({ descargarCuadroExcel: jest.fn() }))

const q = { ...require("utils/DisenoBoletoQuery"), ...require("utils/ConfiguracionPagosQuery"), ...require("utils/CuadroPreciosQuery") }
const { descargarCuadroExcel } = require("./cuadroPreciosExcel")
const CuadroPreciosPanel = require("./CuadroPreciosPanel").default

const evento = { codigoEvento: "EV1", iva: "1.15", comision_extra_nombre: "Fondo de seguridad", comision_extra_tipo: "fijo", comision_extra_valor: "0.50" }
const general = { id: 1, localidad: "General", precio_normal: "20", precio_tarjeta: "22", precio_discapacidad: "10", precio_descuento: null, comision_boleto: "1" }
const vip = { id: 2, localidad: "VIP", precio_normal: "50", precio_tarjeta: null, comision_boleto: "2.5" }
const metodos = [
    { metodo: "Efectivo-Local", comision_porcentaje: 0, aplica_comision_boleto: true },
    { metodo: "Payphone", comision_porcentaje: 0.08, aplica_comision_boleto: true },
    { metodo: "Transferencia", comision_porcentaje: 0, aplica_comision_boleto: false },
]

describe("calculo del cuadro (misma formula de la venta)", () => {
    test("desglose de un boleto con tarjeta", () => {
        expect(filaCuadro({ localidad: general, evento, metodo: metodos[1] })).toEqual({
            metodo: "Payphone", nombre: "Payphone",
            subtotal: 20, iva: 3, iva_pct: 15,
            servicio: 1, servicio_pct: 5,
            extra: 0.5, extra_pct: 2.5,
            banco: 1.84, banco_pct: 8, // (20 + 3) x 8 %
            total: 26.34, sin_servicio: false,
        })
    })

    test("metodo que no cobra el Servicio Em.", () => {
        const f = filaCuadro({ localidad: general, evento, metodo: metodos[2] })
        expect(f).toMatchObject({ servicio: 0, sin_servicio: true, total: 23.5 })
    })

    test("comision adicional en % y sin IVA", () => {
        const ev = { iva: "1.00", comision_extra_tipo: "porcentaje", comision_extra_valor: "10" }
        expect(filaCuadro({ localidad: vip, evento: ev, metodo: metodos[0] })).toMatchObject({ subtotal: 50, iva: 0, iva_pct: 0, extra: 5, extra_pct: 10, total: 57.5 })
    })

    test("tipo de precio y localidades sin ese precio", () => {
        const c = cuadroPrecios({ evento, localidades: [general, vip], metodos, config: { metodos: ["Efectivo-Local"], tipo_precio: "precio_tarjeta" } })
        expect(c.localidades[0]).toMatchObject({ nombre: "General", usa_normal: false })
        expect(c.localidades[0].filas[0].subtotal).toBe(22)
        expect(c.localidades[1]).toMatchObject({ nombre: "VIP", usa_normal: true })
        expect(c.localidades[1].filas[0].subtotal).toBe(50)
        expect(c.extra_nombre).toBe("Fondo de seguridad")
    })

    test("metodos: todos sin configuracion; en el orden guardado y sin los que ya no estan activos", () => {
        expect(metodosVisibles(metodos, null).map((m) => m.metodo)).toEqual(["Efectivo-Local", "Payphone", "Transferencia"])
        expect(metodosVisibles(metodos, { metodos: ["Payphone", "Viejo", "Efectivo-Local"] }).map((m) => m.metodo)).toEqual(["Payphone", "Efectivo-Local"])
        expect(metodosVisibles(metodos, { metodos: [] })).toEqual([])
    })
})

describe("panel", () => {
    beforeEach(() => {
        jest.clearAllMocks()
        q.ObtenerEvento.mockResolvedValue({ success: true, data: evento })
        q.LocalidadesEvento.mockResolvedValue([general, vip])
        q.ListarMetodosPagoActivos.mockResolvedValue({ success: true, data: metodos })
        q.ObtenerCuadroPrecios.mockResolvedValue({ success: true, tabla_lista: true, data: { metodos: ["Payphone"], tipo_precio: "precio_normal" } })
        q.GuardarCuadroPrecios.mockImplementation(async (_c, cfg) => ({ success: true, data: cfg }))
    })

    test("muestra la configuracion guardada y guarda los cambios", async () => {
        render(<CuadroPreciosPanel codigoEvento="EV1" />)
        const general = await screen.findByText("General")
        const tabla = within(general.closest("section"))
        expect(tabla.getByText("$ 26.34")).toBeInTheDocument()
        expect(tabla.queryByText("Efectivo local")).toBeNull()
        expect(tabla.getByText("Fondo de seguridad")).toBeInTheDocument()
        const boton = screen.getByRole("button", { name: "Guardar configuración" })
        expect(boton).toBeDisabled()

        fireEvent.click(screen.getByRole("checkbox", { name: /Efectivo local/ }))
        expect(tabla.getByText("Efectivo local")).toBeInTheDocument()
        expect(tabla.getByText("$ 24.50")).toBeInTheDocument()
        expect(screen.getByText("Hay cambios sin guardar.")).toBeInTheDocument()
        fireEvent.click(boton)
        await screen.findByText("Configuración guardada para este evento.")
        expect(q.GuardarCuadroPrecios).toHaveBeenCalledWith("EV1", { metodos: ["Efectivo-Local", "Payphone"], tipo_precio: "precio_normal", vista: "localidad" })
        expect(screen.getByRole("button", { name: "Guardar configuración" })).toBeDisabled()
    })

    test("sin configuracion guardada se ven todos los metodos activos", async () => {
        q.ObtenerCuadroPrecios.mockResolvedValue({ success: true, tabla_lista: true, data: null })
        render(<CuadroPreciosPanel codigoEvento="EV1" />)
        const vipTabla = within((await screen.findByText("VIP")).closest("section"))
        expect(vipTabla.getAllByRole("row")).toHaveLength(4) // cabecera + 3 metodos
    })

    test("por metodo de pago: una tabla por metodo con una fila por localidad, y se guarda la vista", async () => {
        q.ObtenerCuadroPrecios.mockResolvedValue({ success: true, tabla_lista: true, data: { metodos: ["Payphone", "Transferencia"], tipo_precio: "precio_normal" } })
        render(<CuadroPreciosPanel codigoEvento="EV1" />)
        await screen.findByText("General")
        fireEvent.click(screen.getByLabelText("Por método de pago"))
        const payphone = within(screen.getByText("Payphone", { selector: ".cuadro-precios__titulo" }).closest("section"))
        expect(payphone.getByText("Comisión del método: 8 %")).toBeInTheDocument()
        expect(payphone.getAllByRole("row")).toHaveLength(3) // cabecera + General + VIP
        expect(payphone.getByText("General")).toBeInTheDocument()
        expect(payphone.getByText("$ 26.34")).toBeInTheDocument()
        const transferencia = within(screen.getByText("Transferencia", { selector: ".cuadro-precios__titulo" }).closest("section"))
        expect(transferencia.getByText(/no cobra el Servicio Em/)).toBeInTheDocument()
        expect(transferencia.getByText("$ 23.50")).toBeInTheDocument()

        fireEvent.click(screen.getByRole("button", { name: "Guardar configuración" }))
        await screen.findByText("Configuración guardada para este evento.")
        expect(q.GuardarCuadroPrecios).toHaveBeenCalledWith("EV1", { metodos: ["Payphone", "Transferencia"], tipo_precio: "precio_normal", vista: "metodo" })
        expect(screen.getByLabelText("Por método de pago")).toBeChecked()
    })

    test("abre con la vista guardada", async () => {
        q.ObtenerCuadroPrecios.mockResolvedValue({ success: true, tabla_lista: true, data: { metodos: ["Payphone"], tipo_precio: "precio_normal", vista: "metodo" } })
        render(<CuadroPreciosPanel codigoEvento="EV1" />)
        expect(await screen.findByText("Payphone", { selector: ".cuadro-precios__titulo" })).toBeInTheDocument()
        expect(screen.getByLabelText("Por método de pago")).toBeChecked()
    })

    test("Descargar Excel baja lo que se ve, aunque no este guardado", async () => {
        render(<CuadroPreciosPanel codigoEvento="EV1" />)
        await screen.findByText("General")
        fireEvent.change(screen.getByLabelText("Precio de la localidad"), { target: { value: "precio_tarjeta" } })
        fireEvent.click(screen.getByRole("button", { name: "Descargar Excel" }))
        await waitFor(() => expect(screen.getByRole("button", { name: "Descargar Excel" })).toBeEnabled())
        expect(descargarCuadroExcel).toHaveBeenCalledTimes(1)
        const datos = descargarCuadroExcel.mock.calls[0][0]
        expect(datos).toMatchObject({ codigoEvento: "EV1", tipoPrecio: "precio_tarjeta", vista: "localidad", evento: { codigoEvento: "EV1" } })
        expect(datos.cuadro.localidades.map((l) => l.filas.map((f) => f.metodo))).toEqual([["Payphone"], ["Payphone"]])
        expect(datos.cuadro.localidades[0].filas[0].subtotal).toBe(22)

        fireEvent.click(screen.getByRole("button", { name: "Ninguno" }))
        expect(screen.getByRole("button", { name: "Descargar Excel" })).toBeDisabled()
    })

    test("si el Excel falla avisa", async () => {
        descargarCuadroExcel.mockImplementationOnce(() => { throw new Error("x") })
        render(<CuadroPreciosPanel codigoEvento="EV1" />)
        await screen.findByText("General")
        fireEvent.click(screen.getByRole("button", { name: "Descargar Excel" }))
        expect(await screen.findByText("No se pudo generar el Excel, intenta de nuevo.")).toBeInTheDocument()
    })

    test("sin la migracion avisa y no deja guardar", async () => {
        q.ObtenerCuadroPrecios.mockResolvedValue({ success: true, tabla_lista: false, data: null })
        render(<CuadroPreciosPanel codigoEvento="EV1" />)
        expect(await screen.findByText(/2026-12-23-cuadro-precios-evento.sql/)).toBeInTheDocument()
        fireEvent.click(screen.getByRole("button", { name: "Ninguno" }))
        expect(screen.getByText("Marca al menos un método de pago para ver el cuadro.")).toBeInTheDocument()
        expect(screen.getByRole("button", { name: "Guardar configuración" })).toBeDisabled()
    })
})
