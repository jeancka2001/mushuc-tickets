import { GetValores, GuardarDescuentoLinkPublico, ObtenerDescuentoLinkPublico, LimpiarDescuentoVenta } from "./CarritoLocalStorang"
import { CarritoTicket, Metodos } from "./constantes"

/* Desglose "precio normal vs. con descuento" que se muestra al cliente. Los numeros reales del cobro no cambian:
   solo se agregan campos nuevos (sin_descuento / monto / aplica_sobre). */

const EVENTO = { codigoEvento: "ABC123", iva: "1.15" }
const carrito = (precio = 100, cantidad = 1, comision = 2) => [{
  cantidad, valor: precio, localidad: "VIP", nombreConcierto: "Show",
  localidaEspacio: { precio_normal: String(precio), precio_discapacidad: "0", comision_boleto: String(comision) },
}]
function preparar({ pct = 0, sobre = "final", metodo = "Efectivo-Local", items = carrito(), monto = null } = {}) {
  sessionStorage.clear()
  sessionStorage.setItem("infoevento", JSON.stringify(EVENTO))
  sessionStorage.setItem(CarritoTicket, JSON.stringify(items))
  sessionStorage.setItem(Metodos, metodo)
  if (pct) GuardarDescuentoLinkPublico({ nombre: "Radio", porcentaje: pct, codigoEvento: "ABC123", aplica_sobre: sobre }, "TICKETS1234")
  // Monto fijo en dolares: { valor, por: "entrada" | "compra" }
  if (monto) GuardarDescuentoLinkPublico({ nombre: "Radio", tipo_descuento: "monto", monto_descuento: monto.valor, monto_por: monto.por, porcentaje: 0, codigoEvento: "ABC123", aplica_sobre: "final" }, "RADIO10")
}
const r2 = (n) => Math.round(n * 100) / 100

beforeEach(() => sessionStorage.clear())

describe("sin descuento", () => {
  test("todo igual que antes y sin montos de descuento", () => {
    preparar()
    const v = GetValores()
    // 100 + 2 comision + 15 iva (efectivo-local sin % bancario)
    expect(v.total).toBe(117)
    expect(v).toMatchObject({ descuento_porcentaje: 0, descuento_aplica_sobre: null, descuento_monto: 0, descuento_monto_base: 0 })
    expect(v.total_sin_descuento).toBe(117)
    expect(v.total_con_descuento).toBe(117)
    expect(v.subtotal_sin_descuento).toBe(100)
  })
})

describe("descuento sobre el PRECIO FINAL", () => {
  test("subtotal/iva/comision normales; el % se resta del total", () => {
    preparar({ pct: 10, sobre: "final" })
    const v = GetValores()
    expect(v.descuento_aplica_sobre).toBe("final")
    expect(v.subtotal).toBe("100.00")
    expect(v.iva).toBe("15.00")
    expect(v.total).toBe(117) // el cobro al backend sigue siendo el bruto
    expect(v.total_sin_descuento).toBe(117)
    expect(v.total_con_descuento).toBe(105.3)
    expect(v.descuento_monto).toBe(11.7)
    expect(v.descuento_monto_base).toBe(0)
    expect(v.subtotal_sin_descuento).toBe(100)
  })
})

describe("descuento sobre el PRECIO BASE", () => {
  test("el precio normal se rebaja antes de iva; se ve cuanto era antes", () => {
    preparar({ pct: 10, sobre: "base" })
    const v = GetValores()
    expect(v.descuento_aplica_sobre).toBe("base")
    expect(v.subtotal_sin_descuento).toBe(100)
    expect(v.subtotal).toBe("90.00")
    expect(v.descuento_monto_base).toBe(10)
    expect(v.iva).toBe("13.50")
    // lo que se cobra (no cambia): 90 + 2 + 13.5
    expect(v.total).toBe(105.5)
    expect(v.total_con_descuento).toBe(105.5)
    // lo que pagaria sin descuento: 100 + 2 + 15
    expect(v.total_sin_descuento).toBe(117)
    expect(v.descuento_monto).toBe(11.5)
  })

  test("con comision bancaria: el total sin descuento usa el mismo % bancario sobre el precio original", () => {
    preparar({ pct: 20, sobre: "base", metodo: "Tarjeta" }) // 15 % bancario
    const v = GetValores()
    // sin descuento: base 100 + iva 15 = 115 -> banco 17.25 ; total = 100+2+15+17.25 = 134.25
    expect(v.total_sin_descuento).toBe(134.25)
    // con descuento: 80 + 2 + 12 + (92*0.15=13.8) = 107.8
    expect(v.total_con_descuento).toBe(107.8)
    expect(r2(v.total_sin_descuento - v.total_con_descuento)).toBe(v.descuento_monto)
  })

  test("varias lineas y cantidades suman el precio normal correcto", () => {
    const items = [...carrito(50, 2, 1), ...carrito(30, 1, 1)]
    preparar({ pct: 10, sobre: "base", items })
    const v = GetValores()
    expect(v.subtotal_sin_descuento).toBe(130) // 2*50 + 30
    expect(v.descuento_monto_base).toBe(13)
  })
})

describe("guardar y leer el descuento por codigo", () => {
  test("queda como el del link y solo vale para su evento", () => {
    sessionStorage.clear()
    GuardarDescuentoLinkPublico({ nombre: "Radio", porcentaje: "10", codigoEvento: "ABC_123", aplica_sobre: "base", mensaje_motivo: "Gracias" }, "TICKETS1234")
    expect(ObtenerDescuentoLinkPublico("ABC123")).toMatchObject({ codigo: "TICKETS1234", porcentaje: 10, aplica_sobre: "base" })
    expect(ObtenerDescuentoLinkPublico("OTRO99")).toBeNull()
    expect(JSON.parse(sessionStorage.getItem("descuentoVentaSel"))).toEqual({ codigo: "TICKETS1234" })
    LimpiarDescuentoVenta()
    expect(ObtenerDescuentoLinkPublico("ABC123")).toBeNull()
  })
})

describe("descuento por MONTO FIJO", () => {
  test("por entrada: resta el monto por cada entrada cobrada del total final (el cobro al backend sigue siendo el bruto)", () => {
    preparar({ monto: { valor: 10, por: "entrada" }, items: carrito(100, 3, 2) })
    const v = GetValores()
    // 300 + 6 comision + 45 iva = 351 bruto
    expect(v.total).toBe(351)
    expect(v.total_sin_descuento).toBe(351)
    expect(v.total_con_descuento).toBe(321)
    expect(v.descuento_monto).toBe(30)
    expect(v).toMatchObject({ descuento_tipo: "monto", descuento_valor_unitario: 10, descuento_monto_por: "entrada", descuento_entradas: 3, descuento_aplica_sobre: "final", descuento_porcentaje: 0 })
    expect(v.descuento_monto_base).toBe(0)
    expect(v.subtotal).toBe("300.00")
  })

  test("por compra: se descuenta una sola vez sin importar cuantas entradas", () => {
    preparar({ monto: { valor: 10, por: "compra" }, items: carrito(100, 3, 2) })
    const v = GetValores()
    expect(v.total_con_descuento).toBe(341)
    expect(v.descuento_monto).toBe(10)
    expect(v.descuento_monto_por).toBe("compra")
  })

  test("nunca deja el total en negativo", () => {
    preparar({ monto: { valor: 500, por: "entrada" } })
    const v = GetValores()
    expect(v.total_con_descuento).toBe(0)
    expect(v.descuento_monto).toBe(117)
  })

  test("un monto fijo de OTRO evento no se aplica", () => {
    preparar({ monto: { valor: 10, por: "entrada" } })
    sessionStorage.setItem("infoevento", JSON.stringify({ codigoEvento: "OTRO99", iva: "1.15" }))
    const v = GetValores()
    expect(v.descuento_tipo).toBeNull()
    expect(v.total_con_descuento).toBe(v.total)
    expect(v.descuento_monto).toBe(0)
  })

  test("sin descuento y con porcentaje siguen igual: sin tipo de monto", () => {
    preparar()
    expect(GetValores()).toMatchObject({ descuento_tipo: null, descuento_valor_unitario: 0, descuento_entradas: 0 })
    preparar({ pct: 10 })
    expect(GetValores()).toMatchObject({ descuento_tipo: "porcentaje", descuento_aplica_sobre: "final" })
  })

  test("al guardar el codigo se conservan el tipo, el valor y por entrada/compra", () => {
    sessionStorage.clear()
    GuardarDescuentoLinkPublico({ nombre: "Radio", tipo_descuento: "monto", monto_descuento: "10", monto_por: "compra", porcentaje: 0, codigoEvento: "ABC123" }, "RADIO10")
    expect(ObtenerDescuentoLinkPublico("ABC123")).toMatchObject({ tipo_descuento: "monto", monto_descuento: 10, monto_por: "compra" })
  })
})
