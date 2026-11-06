import { unirComisiones } from "./comisionesUnidas"

const reg = [
    { id: 1, name: "Nivel 1", id_nivel1: null, ventas_propias: 100, cantidad_ventas_propias: 4, comision_porcentaje: 10, comision_directa: 10, comision_nivel1_total: 2, comision_total: 12 },
    { id: 2, name: "Nivel 2", id_nivel1: 1, ventas_propias: 50, cantidad_ventas_propias: 2, comision_porcentaje: 10, comision_directa: 5, comision_nivel1_total: 0, comision_total: 5 },
]
const sr = (extra = {}) => ({
    success: true, comision_nivel2_total: 0,
    vendedores: [
        { id_vendedor: 2, nombre: "Nivel 2", id_nivel1: 1, total: 200, boletos: 10, comision_porcentaje: 10, comision: 20, comision_nivel1: 4 },
        { id_vendedor: 3, nombre: "Solo sin registro", id_nivel1: null, total: 30, boletos: 2, comision_porcentaje: 5, comision: 1.5, comision_nivel1: 0 },
    ],
    ...extra,
})

describe("unirComisiones", () => {
    it("suma lo vendido con y sin registro y la comision de cada vendedor", () => {
        const f = unirComisiones(reg, sr()).find((x) => x.id === 2)
        expect(f).toMatchObject({ ventas_reg: 50, ventas_sr: 200, ventas_total: 250, directa: 25, nivel2: 0, total: 25 })
    })

    it("el nivel 1 suma lo que le generan sus nivel 2 sin registro", () => {
        expect(unirComisiones(reg, sr()).find((x) => x.id === 1)).toMatchObject({ nivel2_reg: 2, nivel2_sr: 4, nivel2: 6, total: 16 })
    })

    it("agrega al vendedor que solo tiene ventas sin registro", () => {
        expect(unirComisiones(reg, sr()).find((x) => x.id === 3)).toMatchObject({ name: "Solo sin registro", ventas_reg: 0, ventas_total: 30, total: 1.5 })
    })

    it("si no es admin usa el total de nivel 2 que manda el backend", () => {
        const f = unirComisiones([reg[0]], sr({ vendedores: [], comision_nivel2_total: 4 }), 1).find((x) => x.id === 1)
        expect(f.nivel2).toBe(6)
    })

    it("sin ventas sin registro (o sin migracion) deja las cifras de siempre", () => {
        expect(unirComisiones(reg, { success: false, sin_migracion: true }).map((x) => x.total)).toEqual([12, 5])
        expect(unirComisiones(undefined, null)).toEqual([])
    })
})
