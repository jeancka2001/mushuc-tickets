import { datosBoleto, normalizarDiseno, plantillaInicial, rellenar, rotarElemento, crearElemento } from "./diseno";
import { calcularCaja } from "./Editor/Lienzo";

const EVENTO = {
    nombreConcierto: "Anuel AA", fechaConcierto: "2026-11-14", horaConcierto: "20:00:00",
    lugarConcierto: "Estadio Modelo", cuidadConcert: "Guayaquil", imagenConcierto: "https://x/img.jpg",
}

describe("diseño del boleto", () => {
    it("rellena los campos con los datos del boleto y deja los desconocidos a la vista", () => {
        const datos = datosBoleto(EVENTO, { localidad: "Platinum", precio: 204.934, fila: "GG", silla: 7, numero: "0012", codigo: "ABC" })
        expect(rellenar("Fila {fila}, Silla {silla}", datos)).toBe("Fila GG, Silla 7")
        expect(rellenar("{localidad} {precio}", datos)).toBe("Platinum $ 204.93")
        expect(rellenar("{dia_semana} {dia} {mes} {anio} {hora}", datos)).toBe("sábado 14 noviembre 2026 20:00")
        expect(rellenar("{fecha_corta} · {otro}", datos)).toBe("14/11/2026 · {otro}")
        expect(rellenar("{localidad}", {})).toBe("{localidad}")
    })

    it("la fecha no se corre un dia por la zona horaria", () => {
        expect(datosBoleto({ fechaConcierto: "2026-01-01" }).fecha).toBe("jueves 1 de enero de 2026")
        expect(datosBoleto({}).fecha).toBe("")
    })

    it("la plantilla inicial entra en el papel y tiene QR, localidad, fila/silla y numeracion", () => {
        const d = plantillaInicial(EVENTO, 170, 55)
        for (const el of d.elementos) {
            expect(el.x).toBeGreaterThanOrEqual(0)
            expect(el.y).toBeGreaterThanOrEqual(0)
            expect(el.x + el.w).toBeLessThanOrEqual(170.01)
            expect(el.y + el.h).toBeLessThanOrEqual(55.01)
        }
        const textos = d.elementos.filter((e) => e.tipo === "texto").map((e) => e.texto).join(" ")
        expect(textos).toMatch(/\{localidad\}/)
        expect(textos).toMatch(/\{silla\}/)
        expect(textos).toMatch(/\{numero\}/)
        expect(d.elementos.filter((e) => e.tipo === "qr")).toHaveLength(3)
        expect(new Set(d.elementos.map((e) => e.id)).size).toBe(d.elementos.length)
    })

    it("girar mantiene el centro y cambia ancho por alto", () => {
        const el = { ...crearElemento("texto"), x: 10, y: 20, w: 40, h: 6 }
        const r = rotarElemento(el)
        expect(r).toMatchObject({ rot: 90, w: 6, h: 40, x: 27, y: 3 })
        expect(rotarElemento(rotarElemento(rotarElemento(r))).rot).toBe(0)
    })

    it("normalizar completa propiedades nuevas sin pisar las guardadas", () => {
        const d = normalizarDiseno({ ancho: "170", alto: "55", elementos: [{ id: "a", tipo: "texto", x: 1, y: 1, w: 5, h: 5, tamano: 20 }] })
        expect(d.ancho).toBe(170)
        expect(d.elementos[0]).toMatchObject({ id: "a", tamano: 20, fuente: "Arial", visible: true })
    })

    it("mover y redimensionar respetan el iman y el tamaño minimo", () => {
        const inicio = { x: 10, y: 10, w: 20, h: 10 }
        expect(calcularCaja("mover", inicio, 3.3, -2.2, 0.5)).toEqual({ x: 13.5, y: 8 })
        expect(calcularCaja("se", inicio, 5.2, 1.1, 1)).toEqual({ x: 10, y: 10, w: 25, h: 11 })
        expect(calcularCaja("nw", inicio, 4, 4, 0)).toEqual({ x: 14, y: 14, w: 16, h: 6 })
        expect(calcularCaja("w", inicio, 50, 0, 0)).toEqual({ x: 29, y: 10, w: 1, h: 10 })
    })
})
