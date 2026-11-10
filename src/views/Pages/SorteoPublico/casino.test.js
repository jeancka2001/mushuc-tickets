import { casillasDe, casillasVacias, estadoCasillas, esNumerico, juegoDeCaracteres, retardoCasilla } from "./casino"

describe("tablero del sorteo", () => {
    it("rellena con ceros un numero corto y respeta uno largo", () => {
        expect(casillasDe("7", 4)).toEqual(["0", "0", "0", "7"])
        expect(casillasDe("483920", 6)).toEqual(["4", "8", "3", "9", "2", "0"])
        expect(casillasDe("1234567", 6)).toHaveLength(7)
    })
    it("un codigo con letras no se rellena con ceros", () => {
        expect(casillasDe("a1b2c3d4", 6)).toEqual(["A", "1", "B", "2", "C", "3", "D", "4"])
    })
    it("numerico gira solo con digitos; un codigo tambien con letras", () => {
        expect(esNumerico("0042")).toBe(true)
        expect(esNumerico("AB12")).toBe(false)
        expect(juegoDeCaracteres("123")).toBe("0123456789")
        expect(juegoDeCaracteres("AB12")).toContain("Z")
    })
    it("las casillas fijadas muestran su valor y las demas giran", () => {
        const meta = ["4", "8", "3", "9"]
        const estado = estadoCasillas(meta, 2, () => 0)
        expect(estado.slice(0, 2)).toEqual(["4", "8"])
        expect(estado.slice(2)).toEqual(["0", "0"])
        expect(estadoCasillas(meta, 4, () => 0.5)).toEqual(meta)
    })
    it("cada casilla tarda mas que la anterior y la ultima mas todavia", () => {
        const t = [0, 1, 2, 3].map((i) => retardoCasilla(i, 4))
        expect(t).toEqual([...t].sort((a, b) => a - b))
        expect(t[3] - t[2]).toBeGreaterThan(t[2] - t[1])
    })
    it("tablero vacio antes del primer numero", () => {
        expect(casillasVacias(5)).toEqual(["-", "-", "-", "-", "-"])
    })
})
