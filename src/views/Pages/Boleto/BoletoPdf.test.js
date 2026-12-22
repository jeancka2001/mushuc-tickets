import React from "react"
import axios from "axios"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { encode } from "js-base64"
import "@testing-library/jest-dom"
import BoletoMushuc from "./index"
import { descargarBoletoPdf, medidasEnHoja, nombrePdfBoleto } from "utils/BoletoDigital/pdf"

/* Boleto de Mushuc: Descargar PDF (una hoja A4 con el QR) e Imprimir */
jest.mock("axios")
let mockRuta = ""
jest.mock("react-router-dom", () => ({ useParams: () => ({ "*": mockRuta }) }), { virtual: true })
jest.mock("utils/BoletoDigital/pdf", () => {
    const real = jest.requireActual("utils/BoletoDigital/pdf")
    return { ...real, descargarBoletoPdf: jest.fn() }
})

const DATOS = { id: 77, nombreCompleto: "Ana Paz", concierto: "Expoferia Mushuc", localidad: "VIP", valor: "10" }
const abrir = () => { mockRuta = encode(JSON.stringify(DATOS)); return render(<BoletoMushuc />) }

beforeEach(() => jest.clearAllMocks())

it("medidas: el boleto entra completo en una hoja A4 centrado", () => {
    expect(medidasEnHoja(1000, 1000)).toEqual({ x: 10, y: 10, ancho: 190, alto: 190 })
    const alto = medidasEnHoja(1000, 3000) // mas alto que la hoja: se ajusta por el alto
    expect(alto.alto).toBe(277)
    expect(alto.ancho).toBeCloseTo(92.33, 1)
    expect(alto.x).toBeCloseTo((210 - alto.ancho) / 2, 5)
    expect(nombrePdfBoleto(77)).toBe("boleto-mushuc-77.pdf")
    expect(nombrePdfBoleto("")).toBe("boleto-mushuc-sin-numero.pdf")
})

it("Descargar PDF genera el PDF del boleto; Imprimir abre la impresion", async () => {
    axios.get.mockResolvedValueOnce({ data: { estado: true, boleto: { pdfunico: "QR-77", forma_pago: "Tarjeta" } } })
    descargarBoletoPdf.mockResolvedValueOnce({})
    const print = jest.spyOn(window, "print").mockImplementation(() => {})
    const { container } = abrir()
    const pdf = await screen.findByRole("button", { name: "Descargar PDF" })
    await waitFor(() => expect(pdf).not.toBeDisabled())
    fireEvent.click(pdf)
    await waitFor(() => expect(descargarBoletoPdf).toHaveBeenCalledWith(container.querySelector("main.bol-pagina"), 77))
    fireEvent.click(screen.getByRole("button", { name: "Imprimir" }))
    expect(print).toHaveBeenCalled()
    print.mockRestore()
})

it("sin QR no deja descargar el PDF y si falla avisa que use Imprimir", async () => {
    axios.get.mockResolvedValueOnce({ data: { estado: true, boleto: {} } })
    abrir()
    expect(await screen.findByRole("button", { name: "Descargar PDF" })).toBeDisabled()

    axios.get.mockResolvedValueOnce({ data: { estado: true, boleto: { pdfunico: "QR-77" } } })
    descargarBoletoPdf.mockRejectedValueOnce(new Error("canvas"))
    mockRuta = encode(JSON.stringify({ ...DATOS, id: 78 }))
    render(<BoletoMushuc />)
    const botones = await screen.findAllByRole("button", { name: "Descargar PDF" })
    await waitFor(() => expect(botones[1]).not.toBeDisabled())
    fireEvent.click(botones[1])
    expect(await screen.findByText(/No se pudo generar el PDF/)).toBeTruthy()
})
