import { filasSinRegistro, unirSinRegistro } from "./facturaSinRegistro"

describe("filasSinRegistro", () => {
    const ventas = [
        { localidad: "General", cantidad: 10, subtotal: 100, estado: "Activo" },
        { localidad: "General", cantidad: 5, subtotal: 50, estado: "Activo" },
        { localidad: "VIP", cantidad: 2, subtotal: 60, estado: "Activo" },
        { localidad: "General", cantidad: 3, subtotal: 30, estado: "Anulado" },
    ]

    it("agrupa por localidad y precio base, como tarifa NORMAL, e ignora las anuladas", () => {
        const f = filasSinRegistro(ventas).sort((a, b) => a.localidad.localeCompare(b.localidad))
        expect(f).toHaveLength(2)
        expect(f[0]).toMatchObject({ localidad: "General", tarifa: "NORMAL", valorUnitario: 10, cantidad: 15, totalSinIva: 150, sinRegistro: true })
        expect(f[1]).toMatchObject({ localidad: "VIP", valorUnitario: 30, cantidad: 2, totalSinIva: 60 })
    })

    it("sin ventas devuelve vacio", () => {
        expect(filasSinRegistro(undefined)).toEqual([])
        expect(filasSinRegistro([{ localidad: "X", cantidad: 0, subtotal: 5 }])).toEqual([])
    })
})

describe("unirSinRegistro", () => {
    const detalle = [
        { localidad: "GENERAL ANUEL", tarifa: "NORMAL", valorUnitario: 35, cantidad: 721, totalSinIva: 25235, registrosOrigen: [{ id: 1 }] },
        { localidad: "GENERAL ANUEL", tarifa: "DISCAPACIDAD", valorUnitario: 18, cantidad: 1, totalSinIva: 18, registrosOrigen: [] },
    ]

    it("suma las ventas sin registro a la fila NORMAL de la misma localidad y precio", () => {
        const sr = [{ localidad: "General Anuel", tarifa: "NORMAL", valorUnitario: 35, cantidad: 20, totalSinIva: 700, registrosOrigen: [], sinRegistro: true }]
        const r = unirSinRegistro(detalle, sr)
        expect(r).toHaveLength(2)
        expect(r[0]).toMatchObject({ tarifa: "NORMAL", valorUnitario: 35, cantidad: 741, totalSinIva: 25935 })
        expect(r[0].registrosOrigen).toEqual([{ id: 1 }])
        expect(detalle[0].cantidad).toBe(721) // no modifica el original
    })

    it("si no hay fila con ese precio, queda como una fila NORMAL nueva (ordenada)", () => {
        const sr = [{ localidad: "GENERAL ANUEL", tarifa: "NORMAL", valorUnitario: 30, cantidad: 2, totalSinIva: 60, registrosOrigen: [], sinRegistro: true }]
        const r = unirSinRegistro(detalle, sr)
        expect(r.map((f) => [f.tarifa, f.valorUnitario])).toEqual([["NORMAL", 35], ["NORMAL", 30], ["DISCAPACIDAD", 18]])
    })

    it("sin ventas sin registro deja el detalle igual", () => {
        expect(unirSinRegistro(detalle, [])).toEqual(detalle)
    })
})
