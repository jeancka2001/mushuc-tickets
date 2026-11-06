import { filasSinRegistro } from "./facturaSinRegistro"

describe("filasSinRegistro", () => {
    const ventas = [
        { localidad: "General", cantidad: 10, subtotal: 100, estado: "Activo" },
        { localidad: "General", cantidad: 5, subtotal: 50, estado: "Activo" },
        { localidad: "VIP", cantidad: 2, subtotal: 60, estado: "Activo" },
        { localidad: "General", cantidad: 3, subtotal: 30, estado: "Anulado" },
    ]

    it("agrupa por localidad y precio sin IVA, e ignora las anuladas", () => {
        const f = filasSinRegistro(ventas)
        expect(f).toHaveLength(2)
        expect(f[0]).toMatchObject({ localidad: "General", tarifa: "SIN REGISTRO", valorUnitario: 10, cantidad: 15, totalSinIva: 150, sinRegistro: true })
        expect(f[1]).toMatchObject({ localidad: "VIP", valorUnitario: 30, cantidad: 2, totalSinIva: 60 })
    })

    it("sin ventas devuelve vacio", () => {
        expect(filasSinRegistro(undefined)).toEqual([])
        expect(filasSinRegistro([{ localidad: "X", cantidad: 0, subtotal: 5 }])).toEqual([])
    })
})
