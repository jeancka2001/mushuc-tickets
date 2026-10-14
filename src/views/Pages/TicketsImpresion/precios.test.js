import { calcularPrecio, porcentajeIva } from "./precios";
import { datosBoleto, datosDeImpresion } from "./diseno";

const EVENTO = { iva: "1.15" }
const LOCALIDAD = { localidad: "VIP", precio_normal: "40.00", precio_tarjeta: "45.00", comision_boleto: "1.00" }
const EFECTIVO = { metodo: "Efectivo-Local", comision_porcentaje: 0.08, aplica_comision_boleto: true }

describe("precio impreso", () => {
    it("igual que la venta: base + comisión por boleto + IVA + comisión del método", () => {
        // 40 + 1 + 6 (15 % de 40) + (40 + 6) x 8 % = 50.68
        expect(calcularPrecio({ localidad: LOCALIDAD, evento: EVENTO, metodo: EFECTIVO }))
            .toMatchObject({ base: 40, comision: 1, iva: 6, comision_bancaria: 3.68, descuento: 0, total: 50.68, metodo: "Efectivo-Local" })
    })

    it("se puede quitar IVA o comisiones, o usar otro precio de la localidad", () => {
        const c = { tipoPrecio: "precio_tarjeta", iva: false, comisionBoleto: false }
        expect(calcularPrecio({ localidad: LOCALIDAD, evento: EVENTO, metodo: EFECTIVO, config: c }).total).toBe(48.6) // 45 + 45 x 8 %
        expect(calcularPrecio({ localidad: LOCALIDAD, evento: EVENTO, metodo: { ...EFECTIVO, aplica_comision_boleto: false } }).comision).toBe(0)
        expect(calcularPrecio({ localidad: LOCALIDAD, evento: EVENTO, config: { metodo: "" } }).total).toBe(47)
    })

    it("precio escrito a mano: base (se suman extras) o final (tal cual)", () => {
        expect(calcularPrecio({ localidad: LOCALIDAD, evento: EVENTO, config: { tipoPrecio: "manual_base", manual: "20", comisionBoleto: false } }).total).toBe(23)
        expect(calcularPrecio({ localidad: LOCALIDAD, evento: EVENTO, metodo: EFECTIVO, config: { tipoPrecio: "manual_total", manual: "35" } }))
            .toMatchObject({ total: 35, iva: 0, comision_bancaria: 0 })
    })

    it("descuento sobre el final o sobre la base, como en la venta", () => {
        const final = calcularPrecio({ localidad: LOCALIDAD, evento: EVENTO, metodo: EFECTIVO, descuento: { porcentaje: 10, aplica_sobre: "final", nombre: "Promo" } })
        expect(final).toMatchObject({ total: 45.61, descuento: 5.07, descuento_pct: 10, descuento_nombre: "Promo" })
        const base = calcularPrecio({ localidad: LOCALIDAD, evento: EVENTO, metodo: EFECTIVO, descuento: { porcentaje: 10, aplica_sobre: "base" } })
        // base 36 -> iva 5.4 -> comision (36 + 5.4) x 8 % = 3.31 -> 36 + 1 + 5.4 + 3.31
        expect(base).toMatchObject({ base: 36, iva: 5.4, comision_bancaria: 3.31, descuento: 4, total: 45.71 })
    })

    it("cortesía en cero y el IVA solo se lee en formato 1.xx", () => {
        expect(calcularPrecio({ localidad: LOCALIDAD, evento: EVENTO, metodo: EFECTIVO, cortesia: true }).total).toBe(0)
        expect(porcentajeIva({ iva: "1.12" })).toBeCloseTo(0.12)
        expect(porcentajeIva({ iva: null })).toBe(0)
        expect(porcentajeIva({ iva: "15" })).toBe(0)
    })

    it("el boleto puede llevar el total o el desglose; en cortesía el precio dice el texto", () => {
        const detalle = calcularPrecio({ localidad: LOCALIDAD, evento: EVENTO, metodo: EFECTIVO })
        expect(datosBoleto({}, { detalle })).toMatchObject({ precio: "$ 50.68", precio_base: "$ 40.00", comision: "$ 1.00", iva: "$ 6.00", comision_bancaria: "$ 3.68", descuento: "", cortesia: "" })
        const impresa = { tipo: "cortesia", texto_reservada: "CORTESÍA", nombre: "Prensa", precio_total: 0, precio_detalle: { base: 0 } }
        expect(datosDeImpresion({}, impresa)).toMatchObject({ precio: "CORTESÍA", cortesia: "CORTESÍA", nombre: "Prensa", reservada: "" })
        expect(datosDeImpresion({}, impresa, { cortesiaEnPrecio: false }).precio).toBe("$ 0.00")
        expect(datosDeImpresion({}, { tipo: "normal", precio: "45", precio_total: null }).precio).toBe("$ 45.00")
    })
})
