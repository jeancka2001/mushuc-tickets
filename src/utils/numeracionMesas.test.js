import { inicioMesas, letraMesas, numerarSeguidas, resumenNumeracion, siguienteMesaSeguida, sillaConMesa } from "./numeracionMesas"

const fila = (f, cantidad, sillas = 0, sec = "") => ({
    fila: f,
    Mesas: Array.from({ length: cantidad }, (_x, i) => {
        const mesa = `${f}${i + 1}${sec}`
        return { mesa, sillas, asientos: Array.from({ length: sillas }, (_y, s) => ({ silla: `${mesa}-s-${s + 1}`, estado: "disponible" })) }
    }),
})

describe("numeracionMesas", () => {
    test("letra e inicio se limpian", () => {
        expect(letraMesas(" b ")).toBe("B")
        expect(letraMesas("a1-")).toBe("A")
        expect(letraMesas("")).toBe("A")
        expect(inicioMesas("5")).toBe(5)
        expect(inicioMesas("0")).toBe(1)
        expect(inicioMesas("x")).toBe(1)
    })

    test("sillaConMesa cambia solo lo de antes de -s-", () => {
        expect(sillaConMesa("B1-s-3", "A11")).toBe("A11-s-3")
        expect(sillaConMesa("B1__vip-s-3", "A11__vip")).toBe("A11__vip-s-3")
        expect(sillaConMesa("12", "A1")).toBe("12")
    })

    test("4 filas de 10 mesas quedan A1..A40 como en el mapa, la fila no cambia y las sillas siguen a su mesa", () => {
        const filas = [fila("A", 10, 2), fila("B", 10, 2), fila("C", 10, 2), fila("D", 10, 2)]
        const r = numerarSeguidas(filas, { letra: "A", inicio: 1 })
        expect(r.map((f) => f.fila)).toEqual(["A", "B", "C", "D"])
        expect(r[0].Mesas.map((m) => m.mesa)).toEqual(["A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9", "A10"])
        expect(r[1].Mesas[0].mesa).toBe("A11")
        expect(r[3].Mesas[9].mesa).toBe("A40")
        expect(r[1].Mesas[0].asientos.map((a) => a.silla)).toEqual(["A11-s-1", "A11-s-2"])
        expect(r[1].Mesas[0].asientos[0].estado).toBe("disponible")
        // la entrada no cambia
        expect(filas[1].Mesas[0].mesa).toBe("B1")
    })

    test("igual que el SQL: letra B -> fila A = B1..B10, fila B = B11..B20", () => {
        const r = numerarSeguidas([fila("A", 10), fila("B", 10)], { letra: "B" })
        expect(r[0].Mesas[0].mesa).toBe("B1")
        expect(r[1].Mesas.map((m) => m.mesa)).toEqual(["B11", "B12", "B13", "B14", "B15", "B16", "B17", "B18", "B19", "B20"])
    })

    test("filas con distinta cantidad de mesas y otro inicio", () => {
        const r = numerarSeguidas([fila("A", 3), fila("B", 5)], { letra: "M", inicio: 101 })
        expect(r.flatMap((f) => f.Mesas.map((m) => m.mesa))).toEqual(["M101", "M102", "M103", "M104", "M105", "M106", "M107", "M108"])
    })

    test("con seccion se numera aparte y se conserva el sufijo", () => {
        const r = numerarSeguidas([fila("A", 2), fila("A", 2, 1, "__vip")].map((f, i) => ({ ...f, fila: i ? "B" : "A" })), { letra: "A" })
        expect(r[0].Mesas.map((m) => m.mesa)).toEqual(["A1", "A2"])
        expect(r[1].Mesas.map((m) => m.mesa)).toEqual(["A1__vip", "A2__vip"])
        expect(r[1].Mesas[0].asientos[0].silla).toBe("A1__vip-s-1")
    })

    test("solo las nuevas: las que ya existen no cambian y sus nombres no se repiten (editor del evento)", () => {
        const filas = [
            { fila: "A", mesas: [{ mesa: "A1", sillas: 6 }, { mesa: "A2", sillas: 6 }] },
            { fila: "B", mesas: [{ mesa: "B1", sillas: 6 }, { mesa: "B2", sillas: 6 }] },
        ]
        const existentes = new Set(["A1", "A2"])
        const r = numerarSeguidas(filas, { letra: "A", clave: "mesas", renombrar: (m) => !existentes.has(m) })
        expect(r.flatMap((f) => f.mesas.map((m) => m.mesa))).toEqual(["A1", "A2", "A3", "A4"])
        expect(r[1].mesas[0]).toEqual({ mesa: "A3", sillas: 6 })
    })

    test("siguienteMesaSeguida sigue despues del numero mas alto de esa letra", () => {
        expect(siguienteMesaSeguida(["A1", "A2", "A10", "B1"], "a")).toBe("A11")
        expect(siguienteMesaSeguida([], "B")).toBe("B1")
    })

    test("resumen corto", () => {
        const r = numerarSeguidas([fila("A", 10), fila("B", 10)], { letra: "A" })
        expect(resumenNumeracion(r)).toBe("Fila A: A1 – A10 · Fila B: A11 – A20")
        expect(resumenNumeracion([{ fila: "A", mesas: [{ mesa: "A1__x" }] }], "mesas")).toBe("Fila A: A1")
    })
})
