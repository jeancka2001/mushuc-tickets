import { esDescuentoMonto, valorDescuento, textoDescuento, montoDescontado } from "./descuentoTexto"

test("porcentaje: igual que siempre (tambien sin tipo, como los descuentos de antes)", () => {
  expect(textoDescuento({ porcentaje: 10 })).toBe("10% de descuento")
  expect(valorDescuento({ tipo_descuento: "porcentaje", porcentaje: 12.5 })).toBe("12.50%")
  expect(esDescuentoMonto({ porcentaje: 10 })).toBe(false)
})

test("monto fijo: dolares y por entrada o por compra", () => {
  expect(textoDescuento({ tipo_descuento: "monto", monto_descuento: 10, monto_por: "entrada" })).toBe("$10.00 de descuento por entrada")
  expect(textoDescuento({ tipo_descuento: "monto", monto_descuento: "7.5", monto_por: "compra" })).toBe("$7.50 de descuento por compra")
  expect(valorDescuento({ tipo_descuento: "monto", monto_descuento: 10 })).toBe("$10.00 por entrada")
})

test("montoDescontado: mismas reglas que el backend", () => {
  expect(montoDescontado({ bruto: 351, montoUnitario: 10, montoPor: "entrada", entradas: 3 })).toBe(30)
  expect(montoDescontado({ bruto: 351, montoUnitario: 10, montoPor: "compra", entradas: 3 })).toBe(10)
  expect(montoDescontado({ bruto: 12.5, montoUnitario: 10, montoPor: "entrada", entradas: 3 })).toBe(12.5)
  expect(montoDescontado({ bruto: 50, montoUnitario: 10, montoPor: "entrada", entradas: 0 })).toBe(0)
})
