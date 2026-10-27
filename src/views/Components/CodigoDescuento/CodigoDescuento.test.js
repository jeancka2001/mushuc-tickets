import React from "react"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { Provider } from "react-redux"
import { configureStore } from "@reduxjs/toolkit"

jest.mock("utils/DescuentosEventoQuery", () => ({ InfoDescuentoLink: jest.fn() }))
jest.mock("utils/DatosUsuarioLocalStorag", () => ({ getDatosUsuariosLocalStorag: jest.fn() }))

const { InfoDescuentoLink } = require("utils/DescuentosEventoQuery")
const { getDatosUsuariosLocalStorag } = require("utils/DatosUsuarioLocalStorag")
const CodigoDescuento = require("./index").default
const { limpiarCodigoEscrito } = require("./index")

const tienda = () => configureStore({ reducer: { toast: (s = {}) => s } })
const montar = (props = {}) => render(<Provider store={tienda()}><CodigoDescuento codigoEvento="ABC123" {...props} /></Provider>)
const INFO_OK = { success: true, data: { valido: true, porcentaje: 10, codigoEvento: "ABC123", nombre: "Radio", aplica_sobre: "base" } }

beforeEach(() => {
  sessionStorage.clear()
  InfoDescuentoLink.mockReset()
  getDatosUsuariosLocalStorag.mockReset().mockReturnValue({ cedula: "0502922180" })
})

const abrirYEscribir = (texto) => {
  fireEvent.click(screen.getByText(/Código de descuento/))
  fireEvent.change(screen.getByPlaceholderText(/Escribe o pega/), { target: { value: texto } })
}

test("limpiar: mayusculas y sin espacios", () => {
  expect(limpiarCodigoEscrito("  tickets 1234 ")).toBe("TICKETS1234")
})

test("es un boton pequeno que abre la casilla", () => {
  montar()
  expect(screen.queryByPlaceholderText(/Escribe o pega/)).toBeNull()
  fireEvent.click(screen.getByText(/Código de descuento/))
  expect(screen.getByPlaceholderText(/Escribe o pega/)).toBeTruthy()
})

test("codigo valido: se consulta con cedula y evento, se guarda como el del link y avisa al resumen", async () => {
  InfoDescuentoLink.mockResolvedValue(INFO_OK)
  const onCambio = jest.fn()
  montar({ onCambio })
  abrirYEscribir("tickets1234")
  fireEvent.click(screen.getByText("Aplicar"))
  await waitFor(() => expect(onCambio).toHaveBeenCalled())
  expect(InfoDescuentoLink).toHaveBeenCalledWith("TICKETS1234", "0502922180", "ABC123")
  expect(JSON.parse(sessionStorage.getItem("descuentoLinkPublico"))).toMatchObject({ codigo: "TICKETS1234", porcentaje: 10, aplica_sobre: "base", codigoEvento: "ABC123" })
  expect(JSON.parse(sessionStorage.getItem("descuentoVentaSel"))).toEqual({ codigo: "TICKETS1234" })
  expect(screen.getByText(/aplicado \(10% de descuento\)/)).toBeTruthy()
})

test("codigo invalido: muestra el motivo y no guarda nada", async () => {
  InfoDescuentoLink.mockResolvedValue({ success: false, data: { valido: false, motivo: "Este código de descuento no corresponde a este evento" } })
  montar()
  abrirYEscribir("OTRO9999")
  fireEvent.click(screen.getByText("Aplicar"))
  expect(await screen.findByText(/no corresponde a este evento/)).toBeTruthy()
  expect(sessionStorage.getItem("descuentoLinkPublico")).toBeNull()
})

test("vacio no consulta; demasiados intentos (429) se explica", async () => {
  montar()
  fireEvent.click(screen.getByText(/Código de descuento/))
  fireEvent.click(screen.getByText("Aplicar"))
  expect(screen.getByText("Escribe tu código de descuento")).toBeTruthy()
  expect(InfoDescuentoLink).not.toHaveBeenCalled()

  InfoDescuentoLink.mockRejectedValue({ response: { status: 429 } })
  fireEvent.change(screen.getByPlaceholderText(/Escribe o pega/), { target: { value: "ABCD1234" } })
  fireEvent.click(screen.getByText("Aplicar"))
  expect(await screen.findByText(/Demasiados intentos/)).toBeTruthy()
})

test("ya aplicado (por link o por codigo): muestra el codigo y se puede quitar", () => {
  sessionStorage.setItem("descuentoLinkPublico", JSON.stringify({ codigo: "ABCD1234", porcentaje: 15, codigoEvento: "ABC123" }))
  sessionStorage.setItem("descuentoVentaSel", JSON.stringify({ codigo: "ABCD1234" }))
  const onCambio = jest.fn()
  montar({ onCambio })
  expect(screen.getByText("ABCD1234")).toBeTruthy()
  fireEvent.click(screen.getByText("Quitar"))
  expect(sessionStorage.getItem("descuentoLinkPublico")).toBeNull()
  expect(sessionStorage.getItem("descuentoVentaSel")).toBeNull()
  expect(onCambio).toHaveBeenCalled()
})

test("el descuento guardado de OTRO evento no aparece como aplicado", () => {
  sessionStorage.setItem("descuentoLinkPublico", JSON.stringify({ codigo: "ABCD1234", porcentaje: 15, codigoEvento: "OTRO99" }))
  montar()
  expect(screen.queryByText("ABCD1234")).toBeNull()
  expect(screen.getByText(/Código de descuento/)).toBeTruthy()
})

test("si un vendedor eligio un descuento a mano, la casilla no se muestra", () => {
  sessionStorage.setItem("descuentoVentaSel", JSON.stringify({ id: 7, porcentaje: 5 }))
  const { container } = montar()
  expect(container.innerHTML).toBe("")
})
