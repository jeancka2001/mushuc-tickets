import { calcularComisionExtra, configComisionExtra } from "./comisionExtra"
import { calcularPrecio } from "views/Pages/TicketsImpresion/precios"

describe("comision adicional del evento", () => {
    test("sin configurar: nada", () => {
        expect(configComisionExtra({})).toBe(null)
        expect(calcularComisionExtra({ comision_extra_tipo: "fijo", comision_extra_valor: "0.00" }, { boletos: 3 })).toEqual({ monto: 0, nombre: "" })
    })
    test("fijo por boleto", () => {
        const ev = { comision_extra_nombre: "Fondo", comision_extra_tipo: "fijo", comision_extra_valor: "0.50" }
        expect(calcularComisionExtra(ev, { subtotal: 100, boletos: 3 })).toEqual({ monto: 1.5, nombre: "Fondo" })
    })
    test("porcentaje del subtotal", () => {
        const ev = { comision_extra_nombre: "Seguro", comision_extra_tipo: "porcentaje", comision_extra_valor: "3.00" }
        expect(calcularComisionExtra(ev, { subtotal: 75, boletos: 3 })).toEqual({ monto: 2.25, nombre: "Seguro" })
    })
    test("taquilla: un boleto suma la comision adicional al total", () => {
        const localidad = { precio_normal: "20.00", comision_boleto: "1.00" }
        const evento = { iva: "1.00", comision_extra_nombre: "Seguro", comision_extra_tipo: "porcentaje", comision_extra_valor: "5" }
        const p = calcularPrecio({ localidad, evento })
        expect(p).toMatchObject({ base: 20, comision: 1, comision_extra: 1, comision_extra_nombre: "Seguro", total: 22 })
        expect(calcularPrecio({ localidad, evento, config: { comisionExtra: false } }).total).toBe(21)
        expect(calcularPrecio({ localidad, evento, cortesia: true }).total).toBe(0)
    })
})
