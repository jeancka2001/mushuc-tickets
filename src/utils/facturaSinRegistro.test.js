import { agregarSinRegistro, filasSinRegistro } from "./facturaSinRegistro"

describe("filasSinRegistro", () => {
    const ventas = [
        { localidad: "General", cantidad: 10, subtotal: 100, estado: "Activo" },
        { localidad: "General", cantidad: 5, subtotal: 50, estado: "Activo" },
        { localidad: "VIP", cantidad: 2, subtotal: 60, estado: "Activo" },
        { localidad: "General", cantidad: 3, subtotal: 30, estado: "Anulado" },
    ]

    it("agrupa por localidad y precio base, como tarifa SIN REGISTRO, e ignora las anuladas", () => {
        const f = filasSinRegistro(ventas).sort((a, b) => a.localidad.localeCompare(b.localidad))
        expect(f).toHaveLength(2)
        expect(f[0]).toMatchObject({ localidad: "General", tarifa: "SIN REGISTRO", valorUnitario: 10, cantidad: 15, totalSinIva: 150, sinRegistro: true })
        expect(f[1]).toMatchObject({ localidad: "VIP", valorUnitario: 30, cantidad: 2, totalSinIva: 60 })
    })

    it("sin ventas devuelve vacio", () => {
        expect(filasSinRegistro(undefined)).toEqual([])
        expect(filasSinRegistro([{ localidad: "X", cantidad: 0, subtotal: 5 }])).toEqual([])
    })
})

describe("agregarSinRegistro", () => {
    const detalle = [
        { localidad: "VISTA REDUCIDA", tarifa: "NORMAL", valorUnitario: 25, cantidad: 35, totalSinIva: 875 },
        { localidad: "GENERAL ANUEL", tarifa: "NORMAL", valorUnitario: 35, cantidad: 721, totalSinIva: 25235 },
        { localidad: "GENERAL ANUEL", tarifa: "DISCAPACIDAD", valorUnitario: 18, cantidad: 1, totalSinIva: 18 },
    ]
    const sr = [{ localidad: "GENERAL ANUEL", tarifa: "SIN REGISTRO", valorUnitario: 35, cantidad: 20, totalSinIva: 700, sinRegistro: true }]

    it("deja las filas sin registro aparte, junto a su localidad y al final de sus tarifas", () => {
        const r = agregarSinRegistro(detalle, sr)
        expect(r.map((f) => [f.localidad, f.tarifa])).toEqual([
            ["GENERAL ANUEL", "NORMAL"], ["GENERAL ANUEL", "DISCAPACIDAD"], ["GENERAL ANUEL", "SIN REGISTRO"], ["VISTA REDUCIDA", "NORMAL"],
        ])
    })

    it("no modifica las filas NORMAL (no se mezclan) y sin ventas deja el detalle igual", () => {
        const r = agregarSinRegistro(detalle, sr)
        expect(r.find((f) => f.tarifa === "NORMAL" && f.localidad === "GENERAL ANUEL").cantidad).toBe(721)
        expect(agregarSinRegistro(detalle, []).length).toBe(3)
    })
})
