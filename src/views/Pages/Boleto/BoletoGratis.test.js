import React from "react"
import axios from "axios"
import { render, screen } from "@testing-library/react"
import { encode } from "js-base64"
import BoletoMushuc from "./index"
import { esGratis, filasDelBoleto } from "utils/BoletoDigital"

/* Boleto digital de una localidad gratis: sello GRATIS y "Valor pagado: GRATIS" */
jest.mock("axios")
let mockRuta = ""
jest.mock("react-router-dom", () => ({ useParams: () => ({ "*": mockRuta }) }), { virtual: true })

const DATOS = { id: 90, nombreCompleto: "Ana Paz", concierto: "Expoferia Mushuc", localidad: "GENERAL", valor: "0" }

it("esGratis y la fila del valor", () => {
    expect(esGratis({ forma_pago: "Gratis" })).toBe(true)
    expect(esGratis({ forma_pago: "Cortesia" })).toBe(false)
    expect(esGratis(undefined)).toBe(false)
    const filas = Object.fromEntries(filasDelBoleto(DATOS, { forma_pago: "Gratis" }))
    expect(filas["Valor pagado"]).toBe("GRATIS")
    expect(Object.fromEntries(filasDelBoleto({ ...DATOS, valor: "10" }, { forma_pago: "Tarjeta" }))["Valor pagado"]).toBe("$10.00")
})

it("la pagina del boleto muestra el sello GRATIS", async () => {
    axios.get.mockResolvedValueOnce({ data: { estado: true, boleto: { pdfunico: "QR-90", canjeBoleto: "", forma_pago: "Gratis" } } })
    mockRuta = encode(JSON.stringify(DATOS))
    render(<BoletoMushuc />)
    expect(await screen.findByText(/Boleto sin costo/)).toBeTruthy()
    expect(screen.getAllByText("GRATIS").length).toBeGreaterThanOrEqual(2)
    expect(screen.queryByText(/cortesía/)).toBeNull()
})
