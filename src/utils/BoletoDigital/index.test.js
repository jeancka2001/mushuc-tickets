import axios from "axios"
import { encode } from "js-base64"
import { leerDatosBoleto, consultarBoleto, esCanjeado, esCortesia, filasDelBoleto, dinero, URL_BOLETO_API } from "./index"

jest.mock("axios")

const DATOS = {
    nombreCompleto: "María Peña", email: "x@y.com", id: 9876, concierto: "Expoferia", fechaConcierto: "2026-12-20",
    horaConcierto: "18:00", lugarConcierto: "Complejo Mushuc Runa", cuidadConcert: "Ambato", localidad: "VIP",
    sillas: "A-1", valor: "25", fechaCompra: "2026-12-10", estado: "Pagado", imagenConcierto: "https://x/img.jpg",
}

describe("Boleto digital de Mushuc", () => {
    beforeEach(() => jest.clearAllMocks())

    it("lee los mismos datos del enlace de Tickets (JSON en base64, con tildes y ñ)", () => {
        const b64 = encode(JSON.stringify(DATOS))
        expect(leerDatosBoleto(b64)).toEqual(DATOS)
        expect(leerDatosBoleto("/" + b64 + "/")).toEqual(DATOS)
        expect(leerDatosBoleto(encodeURIComponent(b64))).toEqual(DATOS)
    })

    it("un enlace vacio, cortado o sin id no es un boleto", () => {
        expect(leerDatosBoleto("")).toBeNull()
        expect(leerDatosBoleto(undefined)).toBeNull()
        expect(leerDatosBoleto("no-es-base64%%%")).toBeNull()
        expect(leerDatosBoleto(encode(JSON.stringify(DATOS)).slice(0, 20))).toBeNull()
        expect(leerDatosBoleto(encode(JSON.stringify({ nombreCompleto: "X" })))).toBeNull()
    })

    it("el QR sale del mismo servicio que el boleto de Tickets", async () => {
        axios.get.mockResolvedValueOnce({ data: { estado: true, boleto: { pdfunico: "QR123" } } })
        const r = await consultarBoleto(9876)
        expect(axios.get).toHaveBeenCalledWith(URL_BOLETO_API + "9876")
        expect(URL_BOLETO_API).toBe("https://api.t-ickets.com/mikroti/Boleteria/Boletopdf/")
        expect(r.boleto.pdfunico).toBe("QR123")
    })

    it("avisos de canjeado y cortesia", () => {
        expect(esCanjeado({ canjeBoleto: "CANJEADO" })).toBe(true)
        expect(esCanjeado({ canjeBoleto: "" })).toBe(false)
        expect(esCanjeado(undefined)).toBe(false)
        expect(esCortesia({ forma_pago: "Cortesia" })).toBe(true)
        expect(esCortesia({ forma_pago: "Tarjeta" })).toBe(false)
    })

    it("filas: junta enlace y backend, sin filas vacias", () => {
        const filas = Object.fromEntries(filasDelBoleto(DATOS, { silla: "B-7", forma_pago: "Tarjeta" }))
        expect(filas["Fecha del evento"]).toBe("2026-12-20 · 18:00")
        expect(filas.Ciudad).toBe("Ambato")
        expect(filas.Asiento).toBe("B-7")
        expect(filas["Valor pagado"]).toBe("$25.00")
        expect(filas["Forma de pago"]).toBe("Tarjeta")
        const sinBackend = Object.fromEntries(filasDelBoleto({ id: 1, sillas: "A-1" }, undefined))
        expect(sinBackend).toEqual({ Asiento: "A-1" })
        expect(dinero("abc")).toBe("abc")
    })

    it("la ruta publica /boleto/* esta registrada en index.js", () => {
        const fuente = require("fs").readFileSync(require("path").join(__dirname, "..", "..", "index.js"), "utf8")
        expect(fuente).toContain('<Route path="/boleto/*" element={<BoletoPage />} />')
        expect(fuente).toContain('import("views/Pages/Boleto/index")')
    })
})
