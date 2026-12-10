import React from "react"
import axios from "axios"
import { render, screen } from "@testing-library/react"
import { encode } from "js-base64"
import BoletoMushuc from "./index"

jest.mock("axios")
// react-router-dom v7 no carga en el jest de react-scripts: se simula solo useParams (la ruta real se revisa en utils/BoletoDigital)
let mockRuta = ""
jest.mock("react-router-dom", () => ({ useParams: () => ({ "*": mockRuta }) }), { virtual: true })

const DATOS = { id: 55, nombreCompleto: "María Peña", concierto: "Expoferia Mushuc", localidad: "VIP", valor: "10" }

const abrir = (ruta) => { mockRuta = ruta.replace(/^\/boleto\//, ""); return render(<BoletoMushuc />) }

describe("Pagina del boleto de Mushuc", () => {
    beforeEach(() => jest.clearAllMocks())

    it("muestra los datos, el QR del backend y los avisos", async () => {
        axios.get.mockResolvedValueOnce({ data: { estado: true, boleto: { pdfunico: "QR-55", canjeBoleto: "CANJEADO", forma_pago: "CORTESIA", silla: "C-3" } } })
        const { container } = abrir("/boleto/" + encode(JSON.stringify(DATOS)))
        expect(await screen.findByText("Boleto #55")).toBeTruthy()
        expect(screen.getByText("Expoferia Mushuc")).toBeTruthy()
        expect(screen.getByText("María Peña")).toBeTruthy()
        expect(screen.getByText("C-3")).toBeTruthy()
        expect(screen.getByText(/ya fue canjeado/)).toBeTruthy()
        expect(screen.getByText(/cortesía/)).toBeTruthy()
        expect(container.querySelector(".bol-qr svg")).not.toBeNull()
        expect(screen.getByText("BOLETO DIGITAL #55")).toBeTruthy()
    })

    it("si el backend falla, avisa y deja reintentar", async () => {
        axios.get.mockRejectedValueOnce(new Error("red"))
        abrir("/boleto/" + encode(JSON.stringify(DATOS)))
        expect(await screen.findByText(/No pudimos cargar el código QR/)).toBeTruthy()
        expect(screen.getByRole("button", { name: "Reintentar" })).toBeTruthy()
    })

    it("un enlace roto no consulta el backend", () => {
        abrir("/boleto/xx")
        expect(screen.getByText("Enlace no válido")).toBeTruthy()
        expect(axios.get).not.toHaveBeenCalled()
    })
})
