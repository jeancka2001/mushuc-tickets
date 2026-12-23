import { compraDelEnlace } from "./enlacesChat"

/* El enlace Mis compras de un aviso del chat se abre en la misma pestaña solo si es de este sitio */
describe("compraDelEnlace", () => {
    const sitio = "https://conciertos.mushucticket.com"
    it("reconoce /?compra=ID del mismo sitio", () => {
        expect(compraDelEnlace(`${sitio}/?compra=74111`, sitio)).toBe(74111)
        expect(compraDelEnlace(`${sitio}?compra=7`, sitio)).toBe(7)
    })
    it("otro sitio, otra ruta o sin compra valida: enlace normal", () => {
        expect(compraDelEnlace("http://177.234.209.101:3014/?compra=74111", sitio)).toBeNull()
        expect(compraDelEnlace("https://t-ickets.com/?compra=74111", sitio)).toBeNull()
        expect(compraDelEnlace(`${sitio}/asignar-asiento/abc?compra=1`, sitio)).toBeNull()
        expect(compraDelEnlace(`${sitio}/?compra=abc`, sitio)).toBeNull()
        expect(compraDelEnlace(`${sitio}/?compra=0`, sitio)).toBeNull()
        expect(compraDelEnlace("no es url", sitio)).toBeNull()
        expect(compraDelEnlace(`${sitio}/?compra=5`, "")).toBeNull()
    })
})
