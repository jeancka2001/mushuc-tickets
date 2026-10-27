import React from "react"
import { render, screen } from "@testing-library/react"
import { FilasSubtotal, FilasTotal } from "./index"

const tabla = (...filas) => render(<table><tbody>{filas}</tbody></table>)

const SIN = { subtotal: "100.00", total: 117, total_con_descuento: 117, descuento_porcentaje: 0 }
const BASE = {
  subtotal: "90.00", subtotal_sin_descuento: 100, descuento_porcentaje: 10, descuento_aplica_sobre: "base",
  descuento_monto_base: 10, total: 105.5, total_con_descuento: 105.5, total_sin_descuento: 117, descuento_monto: 11.5,
}
const FINAL = {
  subtotal: "100.00", subtotal_sin_descuento: 100, descuento_porcentaje: 10, descuento_aplica_sobre: "final",
  descuento_monto_base: 0, total: 117, total_con_descuento: 105.3, total_sin_descuento: 117, descuento_monto: 11.7,
}

test("sin descuento: las filas de siempre (Subtotal y Total)", () => {
  tabla(<FilasSubtotal key="s" precios={SIN} />, <FilasTotal key="t" precios={SIN} />)
  expect(screen.getByText("Subtotal:")).toBeTruthy()
  expect(screen.getByText("$100.00")).toBeTruthy()
  expect(screen.getByText("Total")).toBeTruthy()
  expect(screen.getByText("$117.00")).toBeTruthy()
  expect(screen.queryByText(/descuento/i)).toBeNull()
})

test("etiqueta propia del total cuando no hay descuento (eventos con codigo propio)", () => {
  tabla(<FilasTotal key="t" precios={SIN} etiquetaTotal="Total con Descuento" />)
  expect(screen.getByText("Total con Descuento")).toBeTruthy()
})

test("descuento sobre el PRECIO BASE: precio normal, descuento y subtotal con descuento", () => {
  tabla(<FilasSubtotal key="s" precios={BASE} />, <FilasTotal key="t" precios={BASE} />)
  expect(screen.getByText("Precio normal de los boletos:")).toBeTruthy()
  expect(screen.getByText("$100.00").tagName).toBe("S") // tachado
  expect(screen.getByText(/Descuento 10% \(sobre el precio base\)/)).toBeTruthy()
  expect(screen.getByText("-$10.00")).toBeTruthy()
  expect(screen.getByText("Subtotal con descuento:")).toBeTruthy()
  expect(screen.getByText("$90.00")).toBeTruthy()
  // total
  expect(screen.getByText("Total sin descuento:")).toBeTruthy()
  expect(screen.getByText("$117.00").tagName).toBe("S")
  expect(screen.getByText("Total con descuento:")).toBeTruthy()
  expect(screen.getByText("$105.50")).toBeTruthy()
  expect(screen.getByText(/ahorras \$11\.50/)).toBeTruthy()
  // en modo base no se repite la fila de descuento del total
  expect(screen.queryByText(/sobre el precio final/)).toBeNull()
})

test("descuento sobre el PRECIO FINAL: subtotal normal y el % se resta del total", () => {
  tabla(<FilasSubtotal key="s" precios={FINAL} />, <FilasTotal key="t" precios={FINAL} />)
  expect(screen.getByText("Subtotal:")).toBeTruthy()
  expect(screen.queryByText("Precio normal de los boletos:")).toBeNull()
  expect(screen.getByText("Total sin descuento:")).toBeTruthy()
  expect(screen.getByText(/Descuento 10% \(sobre el precio final\)/)).toBeTruthy()
  expect(screen.getByText("-$11.70")).toBeTruthy()
  expect(screen.getByText("$105.30")).toBeTruthy()
  expect(screen.getByText(/ahorras \$11\.70/)).toBeTruthy()
})

test("precios incompletos (estado inicial del modal) no revientan", () => {
  tabla(<FilasSubtotal key="s" precios={{ total: 0, comision: 0, subtotal: 0 }} />, <FilasTotal key="t" precios={{ total: 0, comision: 0, subtotal: 0 }} />)
  expect(screen.getAllByText("$0.00")).toHaveLength(2)
})
