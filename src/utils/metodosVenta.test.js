import { metodosVisibles, OPCIONES_METODO } from "./metodosVenta"

const valores = (lista) => lista.map((o) => o.valor)

test("sin restriccion, cargando o con error: todas las opciones (como siempre)", () => {
    expect(metodosVisibles(null)).toBe(OPCIONES_METODO)
    expect(metodosVisibles({ restringido: false, metodos: ["Efectivo-Local"] })).toBe(OPCIONES_METODO)
    expect(metodosVisibles({ error: true })).toBe(OPCIONES_METODO)
})

test("vendedor con metodos asignados: solo esos", () => {
    expect(valores(metodosVisibles({ restringido: true, metodos: ["Efectivo-Local", "Tarjeta-Local"] }))).toEqual(["Efectivo-Local", "Tarjeta-Local"])
    // Deposito habilita Transferencia; cualquier pasarela de tarjeta habilita "Tarjeta credito"
    expect(valores(metodosVisibles({ restringido: true, metodos: ["Deposito", "PagoPlux"] }))).toEqual(["Tarjeta", "Transferencia"])
})

test("restringido sin ningun metodo: ninguna opcion", () => {
    expect(metodosVisibles({ restringido: true, metodos: [] })).toEqual([])
})
