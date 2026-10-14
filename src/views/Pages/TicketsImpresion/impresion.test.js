import { camposVacios, datosDeImpresion } from "./diseno";
import { distribuir, disenoCalibracion } from "./configImpresora";
import { estadoVisual } from "./Imprimir/SelectorAsientos";
import { agrupar } from "./Imprimir/seleccion";

const DISENO = { ancho: 170, alto: 55, elementos: [] }

describe("impresión", () => {
    it("boletera: una página del tamaño del boleto con el desplazamiento; girado cambia ancho por alto", () => {
        const p = distribuir(DISENO, ["a", "b"], { modo: "boletera", offsetX: 1.5, offsetY: -1 })
        expect(p.pagina).toEqual({ ancho: 170, alto: 55 })
        expect(p.paginas).toEqual([[{ datos: "a", x: 1.5, y: -1 }], [{ datos: "b", x: 1.5, y: -1 }]])
        const g = distribuir(DISENO, ["a"], { modo: "boletera", rotar: true, escala: 50 })
        expect(g.pagina).toEqual({ ancho: 27.5, alto: 85 })
        expect(g.boleto).toMatchObject({ rotar: true, escala: 0.5 })
    })

    it("hoja A4: reparte los boletos en columnas y filas y pasa a otra página", () => {
        const p = distribuir(DISENO, Array.from({ length: 7 }, (_x, i) => i), { modo: "hoja", hoja: "A4", margen: 8, separacion: 3 })
        expect(p.porPagina).toBe(4) // 1 columna x 4 filas: 4 x 55 + 3 x 3 = 229 mm caben en 297 - 16; 5 serian 287 mm
        expect(p.paginas.map((x) => x.length)).toEqual([4, 3])
        expect(p.paginas[0][1]).toMatchObject({ x: 8, y: 8 + 58 })
        expect(distribuir({ ancho: 300, alto: 55 }, [1], { modo: "hoja", hoja: "A4" }).error).toBeTruthy()
    })

    it("un cuadro con campos vacíos se oculta; con texto fijo o con algún campo lleno no", () => {
        expect(camposVacios("{reservada}", { reservada: "" })).toBe(true)
        expect(camposVacios("{reservada} {nombre}", { reservada: "", nombre: "Ana" })).toBe(false)
        expect(camposVacios("RESERVADO", { reservada: "" })).toBe(false)
        expect(camposVacios("{reservada}", {})).toBe(false)
    })

    it("solo una reservada imprime {reservada} y {nombre}", () => {
        const base = { localidad: "VIP", precio: "10", fila: "A", silla: "3", numero: "3", codigo: "ab12cd34", texto_reservada: "CORTESÍA", nombre: "Ana" }
        expect(datosDeImpresion({}, { ...base, tipo: "reservada" })).toMatchObject({ reservada: "CORTESÍA", nombre: "Ana", codigo: "ab12cd34", precio: "$ 10.00" })
        expect(datosDeImpresion({}, { ...base, tipo: "normal" })).toMatchObject({ reservada: "", nombre: "" })
    })

    it("agrupa por fila en orden natural y marca el estado visual", () => {
        const g = agrupar([
            { id: 1, typo: "fila", fila: "B", numero: "2" }, { id: 2, typo: "fila", fila: "A", numero: "10" },
            { id: 3, typo: "fila", fila: "A", numero: "2" },
        ])
        expect(g.map((x) => [x.titulo, x.asientos.map((a) => a.id)])).toEqual([["Fila A", [3, 2]], ["Fila B", [1]]])
        expect(agrupar([{ id: 1, typo: "correlativo", numero: "2" }, { id: 2, typo: "correlativo", numero: "1" }])[0].asientos.map((a) => a.id)).toEqual([2, 1])
        expect(estadoVisual({ clase: "disponible", impresion: { estado: "Impreso", tipo: "reservada" } })).toBe("reservada")
        expect(estadoVisual({ clase: "vendido", impresion: null })).toBe("vendido")
    })

    it("la página de calibración tiene el marco del tamaño del boleto", () => {
        const c = disenoCalibracion(170, 55)
        expect(c.elementos[0]).toMatchObject({ tipo: "rect", x: 0, y: 0, w: 170, h: 55 })
    })
})
