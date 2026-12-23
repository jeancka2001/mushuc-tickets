import { GetValores } from "./CarritoLocalStorang"
import { CarritoTicket, Metodos } from "./constantes"

/* Comision adicional del evento en el total del carrito: sin IVA ni comision bancaria encima. */
const carrito = (precio = 100, cantidad = 2, comision = 2) => [{
  cantidad, valor: precio, localidad: "VIP", nombreConcierto: "Show",
  localidaEspacio: { precio_normal: String(precio), precio_discapacidad: "0", comision_boleto: String(comision) },
}]
function preparar(evento, metodo = "Efectivo-Local") {
  sessionStorage.clear()
  sessionStorage.setItem("infoevento", JSON.stringify({ codigoEvento: "ABC123", iva: "1.15", ...evento }))
  sessionStorage.setItem(CarritoTicket, JSON.stringify(carrito()))
  sessionStorage.setItem(Metodos, metodo)
}

test("sin comision adicional: igual que antes", () => {
  preparar({})
  const v = GetValores()
  // 200 + 4 servicio + 30 iva
  expect(v.total).toBe(234)
  expect(v.comision_extra).toBe("0.00")
})

test("fijo por boleto", () => {
  preparar({ comision_extra_nombre: "Fondo", comision_extra_tipo: "fijo", comision_extra_valor: "0.50" })
  const v = GetValores()
  expect(v.comision_extra).toBe("1.00")
  expect(v.comision_extra_nombre).toBe("Fondo")
  expect(v.total).toBe(235)
  expect(v.total_sin_descuento).toBe(235)
})

test("porcentaje del subtotal, sin comision bancaria encima", () => {
  // Transferencia sin % configurado en sessionStorage = 8 % sobre (subtotal + iva) = 18.40
  preparar({ comision_extra_nombre: "Seguro", comision_extra_tipo: "porcentaje", comision_extra_valor: "3" }, "Transferencia")
  const v = GetValores()
  expect(v.comision_extra).toBe("6.00")
  expect(v.comision_bancaria).toBe("18.40")
  expect(v.total).toBe(258.4) // 200 + 4 + 30 + 18.40 + 6
})
