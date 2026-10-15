import { asientosDelRango, entraEnBloque, mesasDe, resumenCorrelativo, resumirSeleccion, tipoDeAsientos, tramos } from "./seleccion";

// Dos filas (A, B) con 2 mesas cada una de 4 sillas: A1, A2, B1, B2 (B2 con sufijo de seccion)
const MESAS = []
let id = 0
for (const [fila, mesa] of [["A", "A1"], ["A", "A2"], ["B", "B1"], ["B", "B2__vip"]]) {
    for (let n = 1; n <= 4; n++) MESAS.push({ id: ++id, typo: "mesa", fila, mesa, numero: String(n), clase: "disponible", impresion: null })
}
MESAS[1].clase = "vendido"                                  // A1 silla 2
MESAS[2].clase = "en_proceso"                               // A1 silla 3
MESAS[4].impresion = { estado: "Impreso", tipo: "normal" }  // A2 silla 1

const FILAS = []
for (const fila of ["A", "B", "C", "D"]) for (let n = 1; n <= 10; n++) FILAS.push({ id: ++id, typo: "fila", fila, numero: String(n), clase: "disponible", impresion: null })

const ids = (lista) => lista.map((a) => `${a.mesa || a.fila}-${a.numero}`)

describe("selección por rangos", () => {
    it("reconoce el tipo de localidad y lista las mesas con su nombre visible", () => {
        expect(tipoDeAsientos(MESAS)).toBe("mesa")
        expect(tipoDeAsientos(FILAS)).toBe("fila")
        expect(tipoDeAsientos([{ typo: "correlativo", numero: "1" }])).toBe("correlativo")
        expect(mesasDe(MESAS).map((m) => m.nombre)).toEqual(["A1", "A2", "B1", "B2"])
    })

    it("mesa a mesa: completas por defecto solo libres sin imprimir; con sillas, solo esas", () => {
        expect(ids(asientosDelRango(MESAS, "mesa", { desde: "A1", hasta: "A2" }))).toEqual(["A1-1", "A1-4", "A2-2", "A2-3", "A2-4"])
        expect(ids(asientosDelRango(MESAS, "mesa", { desde: "A2", hasta: "B2__vip", sillaDesde: "1", sillaHasta: "2", incluirImpresos: true })))
            .toEqual(["A2-1", "A2-2", "B1-1", "B1-2", "B2__vip-1", "B2__vip-2"])
        // una sola mesa, con vendidos: la silla en un carrito nunca entra
        expect(ids(asientosDelRango(MESAS, "mesa", { desde: "A1", incluirVendidos: true }))).toEqual(["A1-1", "A1-2", "A1-4"])
    })

    it("fila a fila con rango de sillas (al revés también vale)", () => {
        const r = asientosDelRango(FILAS, "fila", { desde: "C", hasta: "B", sillaDesde: "9", sillaHasta: "7" })
        expect(ids(r)).toEqual(["B-7", "B-8", "B-9", "C-7", "C-8", "C-9"])
        expect(asientosDelRango(FILAS, "fila", { desde: "D" })).toHaveLength(10)
    })

    it("no numerada: del N° al N°", () => {
        const corr = Array.from({ length: 20 }, (_x, i) => ({ id: i, typo: "correlativo", numero: String(i + 1), clase: "disponible" }))
        expect(asientosDelRango(corr, "correlativo", { desde: "5", hasta: "8" }).map((a) => a.numero)).toEqual(["5", "6", "7", "8"])
        expect(asientosDelRango(corr, "correlativo", { desde: "" })).toEqual([])
    })

    it("qué entra al elegir en bloque", () => {
        expect(entraEnBloque({ clase: "disponible" })).toBe(true)
        expect(entraEnBloque({ clase: "vendido" })).toBe(false)
        expect(entraEnBloque({ clase: "vendido" }, { incluirVendidos: true })).toBe(true)
        expect(entraEnBloque({ clase: "disponible", impresion: {} })).toBe(false)
        expect(entraEnBloque({ clase: "en_proceso" }, { incluirVendidos: true, incluirImpresos: true })).toBe(false)
        // en una compra por pagar: se puede imprimir (copia), en bloque solo con "incluir vendidos y por pagar"
        expect(entraEnBloque({ clase: "por_pagar" })).toBe(false)
        expect(entraEnBloque({ clase: "por_pagar" }, { incluirVendidos: true })).toBe(true)
    })

    it("resume lo elegido en tramos", () => {
        expect(tramos([5, 1, 2, 3, 8, 7])).toBe("1-3, 5, 7-8")
        expect(resumirSeleccion([MESAS[0], MESAS[3], MESAS[12], FILAS[0], FILAS[1], FILAS[4]]))
            .toEqual(["Fila A: sillas 1-2, 5", "Mesa A1: sillas 1, 4", "Mesa B2: silla 1"])
    })

    it("no numerada: el resumen se puede calcular en la página si el servidor manda todas las entradas", () => {
        const corr = [
            { id: 1, typo: "correlativo", numero: "1", clase: "disponible" },
            { id: 2, typo: "correlativo", numero: "2", clase: "vendido" },
            { id: 3, typo: "correlativo", numero: "3", clase: "ocupado", impresion: { estado: "Impreso", tipo: "cortesia" } },
            { id: 4, typo: "correlativo", numero: "4", clase: "ocupado", impresion: { estado: "Impreso", tipo: "normal" } },
            { id: 5, typo: "correlativo", numero: "5", clase: "por_pagar" },
        ]
        expect(tipoDeAsientos(corr)).toBe("correlativo")
        expect(resumenCorrelativo(corr)).toMatchObject({ total: 5, minimo: 1, maximo: 5, libres: 1, vendidos: 1, por_pagar: 1, ocupados: 2, impresos: 1, cortesias: 1 })
    })
})
