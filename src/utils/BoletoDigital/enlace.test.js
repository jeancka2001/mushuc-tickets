import axios from "axios"
import { encode } from "js-base64"
import { enlaceBoletoMushuc } from "./index"
import { generaTiketspdf } from "utils/Querycomnet"

/* El panel de Mushuc abre el boleto de Mushuc (/boleto/<datos>) con los mismos datos del enlace de Tickets */
jest.mock("axios", () => {
    const uso = { use: () => 0 }
    const a = { post: jest.fn(), get: jest.fn(), put: jest.fn(), defaults: { headers: { common: {} } }, interceptors: { request: uso, response: uso } }
    a.create = () => a
    return { __esModule: true, default: a, ...a }
})
const datos = encode(JSON.stringify({ id: 12, concierto: "Expoferia", localidad: "VIP" }))

describe("enlaceBoletoMushuc", () => {
    it("cambia el boleto de Tickets por el de Mushuc en el mismo sitio", () => {
        expect(enlaceBoletoMushuc(`https://flash.t-ickets.com/ticket_pdf/${datos}`, "https://mushuc.ejemplo.com/"))
            .toBe(`https://mushuc.ejemplo.com/boleto/${datos}`)
        expect(enlaceBoletoMushuc(`https://api.t-ickets.com/ticket_pdf/${datos}`, "https://mushuc.ejemplo.com"))
            .toBe(`https://mushuc.ejemplo.com/boleto/${datos}`)
    })

    it("si el enlace no trae datos legibles, deja el de Tickets", () => {
        expect(enlaceBoletoMushuc("https://flash.t-ickets.com/ticket_pdf/xx", "https://m.com")).toBe("https://flash.t-ickets.com/ticket_pdf/xx")
        expect(enlaceBoletoMushuc("https://otro.com/pdf/1", "https://m.com")).toBe("https://otro.com/pdf/1")
        expect(enlaceBoletoMushuc(undefined, "https://m.com")).toBeUndefined()
    })

    it("generaTiketspdf devuelve el enlace de Mushuc (los .replace('flash','api') de las pantallas no lo cambian)", async () => {
        axios.post.mockResolvedValueOnce({ data: { success: true, link: `https://flash.t-ickets.com/ticket_pdf/${datos}` } })
        const r = await generaTiketspdf({ cedula: "1", codigoEvento: "EV", id_ticket_usuarios: 12 })
        expect(r.link).toBe(`${window.location.origin}/boleto/${datos}`)
        expect(r.link.replace("flash", "api")).toBe(r.link)
    })
})
