import { FORMA_PAGO_GRATIS, esLocalidadGratis, itemEsGratis, estadoCarritoGratis, textoPrecioLocalidad, maximoGratis } from "./localidadGratis"
import { GetValores, valoresCarritoGratis } from "./CarritoLocalStorang"
import { CarritoTicket, Metodos, Valorcarrito } from "./constantes"

/* Localidades gratis: helpers del carrito y valores en 0 */
const item = (gratis, extra = {}) => ({
    cantidad: 2, valor: gratis ? 0 : 10, localidad: gratis ? "GENERAL" : "VIP", nombreConcierto: "Show",
    localidaEspacio: { gratis: gratis ? 1 : 0, precio_normal: gratis ? "0" : "10", precio_discapacidad: "0", comision_boleto: gratis ? "0" : "1", ...extra },
})

describe("helpers de localidad gratis", () => {
    it("reconoce la localidad y el item gratis", () => {
        expect(FORMA_PAGO_GRATIS).toBe("Gratis")
        expect(esLocalidadGratis({ gratis: 1 })).toBe(true)
        expect(esLocalidadGratis({ gratis: "1" })).toBe(true)
        expect(esLocalidadGratis({ gratis: 0 })).toBe(false)
        expect(esLocalidadGratis(undefined)).toBe(false)
        expect(itemEsGratis(item(true))).toBe(true)
        expect(itemEsGratis(item(false))).toBe(false)
    })

    it("estado del carrito: vacio, todo gratis o mezclado", () => {
        expect(estadoCarritoGratis(null)).toEqual({ vacio: true, todoGratis: false, mezclado: false })
        expect(estadoCarritoGratis([item(true), item(true)])).toEqual({ vacio: false, todoGratis: true, mezclado: false })
        expect(estadoCarritoGratis([item(true), item(false)])).toEqual({ vacio: false, todoGratis: false, mezclado: true })
        expect(estadoCarritoGratis([item(false)])).toEqual({ vacio: false, todoGratis: false, mezclado: false })
    })

    it("texto del precio y maximo por persona", () => {
        expect(textoPrecioLocalidad({ gratis: 1 }, "0.00")).toBe("GRATIS")
        expect(textoPrecioLocalidad({ gratis: 0 }, "0.01")).toBe("$0.01")
        expect(maximoGratis({ max_gratis_por_persona: 4 })).toBe(4)
        expect(maximoGratis({ max_gratis_por_persona: 0 })).toBe(2)
        expect(maximoGratis({})).toBe(2)
    })
})

describe("GetValores con localidades gratis", () => {
    function preparar(items, metodo = FORMA_PAGO_GRATIS) {
        sessionStorage.clear()
        sessionStorage.setItem("infoevento", JSON.stringify({ codigoEvento: "ABC123", iva: "1.15", comision_extra_tipo: "fijo", comision_extra_valor: "0.50", comision_extra_nombre: "Fondo" }))
        sessionStorage.setItem(CarritoTicket, JSON.stringify(items))
        sessionStorage.setItem(Metodos, metodo)
    }

    it("todo gratis: total 0 sin servicio, IVA, comisiones ni comision adicional", () => {
        preparar([item(true)])
        const v = GetValores()
        expect(v.gratis).toBe(true)
        expect(v.total).toBe(0)
        expect(v.subtotal).toBe("0.00")
        expect(v.comision).toBe("0.00")
        expect(v.iva).toBe("0.00")
        expect(v.comision_bancaria).toBe("0.00")
        expect(v.comision_extra).toBe("0.00")
        expect(v.description).toBe("Show")
        expect(JSON.parse(sessionStorage.getItem(Valorcarrito)).total).toBe(0)
    })

    it("carrito mezclado o pagado: sigue el calculo normal", () => {
        preparar([item(false)], "Efectivo-Local")
        const v = GetValores()
        expect(v.gratis).toBeUndefined()
        expect(v.total).toBeGreaterThan(0)
        preparar([item(true), item(false)], "Efectivo-Local")
        expect(GetValores().gratis).toBeUndefined()
    })

    it("valoresCarritoGratis con un carrito vacio", () => {
        expect(valoresCarritoGratis(null).description).toBe("")
        expect(valoresCarritoGratis(null).total).toBe(0)
    })
})
