import { factorDeLocalidad, grupoDeSilla, gruposIncompletos, mensajeParesX2 } from "./paresX2"

const GOLDEN = { localidad: "GOLDEN BOX X2", factor_boletos: "2", typo: "mesa", precio_normal: 40 }
const silla = (s, precio = GOLDEN) => ({ localidad: precio.localidad, localidaEspacio: precio, silla: s, estado: "seleccionado" })

test("factor y grupo de la silla", () => {
    expect(factorDeLocalidad(GOLDEN)).toBe(2)
    expect(factorDeLocalidad({ factor_boletos: null })).toBe(1)
    expect(factorDeLocalidad({ factor_boletos: "50" })).toBe(1)
    expect(grupoDeSilla("A1-s-3")).toBe("A1")
    expect(grupoDeSilla("B-s-12")).toBe("B")
    expect(grupoDeSilla("A1__vip-s-2")).toBe("A1__vip")
})

test("pares completos por mesa: sin aviso", () => {
    expect(mensajeParesX2([silla("A1-s-1"), silla("A1-s-2"), silla("A2-s-5"), silla("A2-s-6")])).toBe("")
    expect(mensajeParesX2([])).toBe("")
})

test("una silla suelta o un par repartido en dos mesas: aviso con lo que falta", () => {
    expect(mensajeParesX2([silla("A1-s-1")])).toMatch(/En A1 elegiste 1: elige 1 más o quita 1/)
    expect(mensajeParesX2([silla("A1-s-1"), silla("A2-s-1")])).toMatch(/"GOLDEN BOX X2" es x2/)
    expect(gruposIncompletos([silla("A1-s-1"), silla("A1-s-2"), silla("A1-s-3")], 3)).toEqual([])
})

test("no aplica a localidades normales, correlativas ni a sillas liberadas", () => {
    const normal = { localidad: "PALCO", factor_boletos: null, typo: "fila" }
    const corr = { localidad: "GENERAL X2", factor_boletos: "2", typo: "correlativo" }
    expect(mensajeParesX2([silla("A-s-1", normal), silla("x", corr)])).toBe("")
    expect(mensajeParesX2([{ ...silla("A1-s-1"), estado: "disponible" }])).toBe("")
})
