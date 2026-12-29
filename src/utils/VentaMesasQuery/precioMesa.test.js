import { detallePrecioMesa, precioMesaCompleta, textoPrecioMesa, textoSillasExtra } from "./index"

const mesas = (extra = {}) => ({ venta_mesas: { modo: "completa", mesas: [] }, sillas_mesa_min: 4, sillas_mesa_max: 4, ...extra })

test("solo mesa completa: precio por silla x sillas de la mesa", () => {
  expect(precioMesaCompleta(mesas(), "50.00")).toEqual({ sillas: 4, sillasMax: 4, total: "200.00", desde: false })
  expect(textoPrecioMesa(mesas(), "50.00")).toBe("$200.00 / mesa")
  expect(detallePrecioMesa(mesas(), "50.00")).toBe("Mesa completa de 4 personas: $200.00")
})

test("mesas de distinto tamaño: 'desde' con la mesa mas chica", () => {
  const l = mesas({ sillas_mesa_min: 4, sillas_mesa_max: 6 })
  expect(textoPrecioMesa(l, 25)).toBe("desde $100.00 / mesa")
  expect(detallePrecioMesa(l, 25)).toBe("Mesa completa de 4 a 6 personas: desde $100.00")
})

test("por silla, mixto, sin datos o sin precio: null (se muestra el precio por silla de siempre)", () => {
  expect(textoPrecioMesa({ precio_tarjeta: "50" }, "50")).toBeNull()
  expect(textoPrecioMesa(mesas({ venta_mesas: { modo: "individual", mesas: [] } }), "50")).toBeNull()
  expect(textoPrecioMesa(mesas({ venta_mesas: { modo: "mixto", mesas: ["A1"] } }), "50")).toBeNull()
  expect(textoPrecioMesa(mesas({ sillas_mesa_min: 0 }), "50")).toBeNull()
  expect(textoPrecioMesa(mesas(), "")).toBeNull()
  expect(textoPrecioMesa(mesas(), "abc")).toBeNull()
  expect(textoPrecioMesa(null, "50")).toBeNull()
})

test("aviso de sillas extra: cuantas por mesa y a que precio", () => {
  expect(textoSillasExtra(mesas({ venta_mesas: { modo: "completa", mesas: [], sillas_extra: 2 } }), "50")).toBe("Puedes sumar hasta 2 sillas extra por mesa ($50.00 c/u)")
  expect(textoSillasExtra({ venta_mesas: { modo: "individual", mesas: [], sillas_extra: 1 } }, "")).toBe("Puedes sumar hasta 1 silla extra por mesa")
  expect(textoSillasExtra(mesas(), "50")).toBeNull()
  expect(textoSillasExtra(null, "50")).toBeNull()
})
