import { estadoComprobante } from "./comprobanteRepetido"

test("repetido solo si otra compra no anulada tiene el mismo comprobante", () => {
    const data = [{ id: 10, estado_pago: "Comprobar" }, { id: 9, estado_pago: "Pagado" }]
    expect(estadoComprobante({ success: true, data }, 10)).toMatchObject({ repetido: true, texto: "Comprobante repetido" })
})

test("si la otra compra esta anulada, el comprobante cuenta como unico", () => {
    const data = [{ id: 10, estado_pago: "Comprobar" }, { id: 9, estado_pago: "Anulado" }]
    expect(estadoComprobante({ success: true, data }, 10)).toMatchObject({ repetido: false, clase: "label-warning" })
})

test("sin otras compras: unico", () => {
    expect(estadoComprobante({ success: true }, 10)).toMatchObject({ repetido: false, texto: "Comprobante único" })
})
