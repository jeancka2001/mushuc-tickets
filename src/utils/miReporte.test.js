import { filaPropia, opcionesEventos, resumenSinRegistroPropio, totalesMiReporte } from "./miReporte"

const sr = (extra = {}) => ({
    success: true, comision_nivel2_total: 0,
    vendedores: [{ id_vendedor: 7, ventas: 2, boletos: 30, total: 345, comision_porcentaje: 10, comision: 30, metodos: [], localidades: [] }],
    ...extra,
})

describe("mi reporte", () => {
    it("toma solo la fila del usuario", () => {
        expect(filaPropia([{ id: 1 }, { id: 7, nombre: "Ana" }], 7).nombre).toBe("Ana")
        expect(filaPropia([{ id: 1 }], 7)).toBeNull()
        expect(filaPropia(undefined, 7)).toBeNull()
    })

    it("las ventas sin registro traen su comision y lo que queda sin comision", () => {
        expect(resumenSinRegistroPropio(sr(), 7)).toMatchObject({ boletos: 30, total: 345, comisionPropia: 30, comisionTotal: 30, neto: 315 })
    })

    it("un nivel 1 suma lo que le generan sus vendedores nivel 2, aunque no tenga ventas propias", () => {
        expect(resumenSinRegistroPropio(sr({ comision_nivel2_total: 5 }), 7).comisionTotal).toBe(35)
        expect(resumenSinRegistroPropio(sr({ vendedores: [], comision_nivel2_total: 5 }), 7)).toMatchObject({ boletos: 0, comisionTotal: 5 })
    })

    it("sin nada, con error o de otro usuario: null", () => {
        expect(resumenSinRegistroPropio(sr({ vendedores: [] }), 7)).toBeNull()
        expect(resumenSinRegistroPropio(null, 7)).toBeNull()
        expect(resumenSinRegistroPropio({ ...sr(), success: false }, 7)).toBeNull()
        expect(resumenSinRegistroPropio(sr(), 99)).toBeNull()
    })

    it("suma ventas con y sin registro y la comision total a cobrar", () => {
        const fila = { pagado: { monto: 100, boletos: 4 } }
        const t = totalesMiReporte(fila, resumenSinRegistroPropio(sr(), 7), { comision_total: 12.5 })
        expect(t).toEqual({ vendido: 445, boletos: 34, aCobrar: 42.5 })
        expect(totalesMiReporte(null, null, null)).toEqual({ vendido: 0, boletos: 0, aCobrar: 0 })
    })
})

describe("opcionesEventos", () => {
    const disp = [{ codigoEvento: "A", nombreConcierto: "Evento A" }, { codigoEvento: "B", nombreConcierto: "Evento B" }, { codigoEvento: "C", nombreConcierto: "Evento C" }]
    it("solo los eventos donde vendio, mas los de ventas sin registro", () => {
        const resp = { vendedores: [{ localidades: [{ codigoEvento: "C", evento: "Evento C" }] }] }
        expect(opcionesEventos(["Evento B"], disp, resp).map((e) => e.codigo)).toEqual(["B", "C"])
        expect(opcionesEventos([], disp, null)).toEqual([])
    })
})
