import { caracterAlAzar, casillasDeRonda, duracionGiro, juegoDeCaracteres, numeroDelTablero, ponerDigito } from "./casino"

describe("tablero del sorteo digito por digito", () => {
    it("empieza con todas las casillas vacias y conserva los digitos ya sacados", () => {
        expect(casillasDeRonda(5)).toEqual(["", "", "", "", ""])
        expect(casillasDeRonda(5, ["2", "6"])).toEqual(["2", "6", "", "", ""])
        expect(casillasDeRonda(0)).toHaveLength(1)
    })
    it("cada digito cae en su casilla sin tocar las otras: |2|6| | | |", () => {
        let c = casillasDeRonda(6)
        c = ponerDigito(c, 0, "2")
        expect(c).toEqual(["2", "", "", "", "", ""])
        c = ponerDigito(c, 1, "6")
        expect(c).toEqual(["2", "6", "", "", "", ""])
    })
    it("numero completo solo cuando todas las casillas tienen digito", () => {
        expect(numeroDelTablero(["2", "6", ""])).toBe("")
        expect(numeroDelTablero(["2", "6", "0"])).toBe("260")
    })
    it("la ficha gira solo con digitos, o con letras si el numero es un codigo", () => {
        expect(juegoDeCaracteres(false)).toBe("0123456789")
        expect(juegoDeCaracteres(true)).toContain("Z")
        expect(caracterAlAzar("0123456789", () => 0)).toBe("0")
        expect(caracterAlAzar("0123456789", () => 0.99)).toBe("9")
    })
    it("cada digito gira mas que el anterior y el ultimo mucho mas", () => {
        const t = [0, 1, 2, 3].map((i) => duracionGiro(i, 4))
        expect(t[1]).toBeGreaterThan(t[0])
        expect(t[2]).toBeGreaterThan(t[1])
        expect(t[3] - t[2]).toBeGreaterThan(t[2] - t[1])
    })
})
