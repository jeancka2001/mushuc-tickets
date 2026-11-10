import { codigoDeMuestra } from "./codigoMuestra"

describe("codigo de muestra del editor", () => {
    it("tiene el formato de un codigo real (8 hex en minuscula)", () => {
        expect(codigoDeMuestra("EV1-GENERAL")).toMatch(/^[0-9a-f]{8}$/)
        expect(codigoDeMuestra("")).toMatch(/^[0-9a-f]{8}$/)
    })
    it("es estable para la misma semilla y distinto para otra", () => {
        expect(codigoDeMuestra("EV1-VIP")).toBe(codigoDeMuestra("EV1-VIP"))
        expect(codigoDeMuestra("EV1-VIP")).not.toBe(codigoDeMuestra("EV1-GENERAL"))
    })
})
