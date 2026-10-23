// Opciones del selector de metodo de "Vender tickets" y que metodos del backend (usuario_metodos_pago /
// configuracion_pagos) habilitan cada una. "Tarjeta" abre luego la eleccion de pasarela (ModalPago, ya filtrada).
export const OPCIONES_METODO = [
    { valor: "Tarjeta", texto: "Tarjeta credito", claves: ["PagoPlux", "Abitmedia", "Stripe", "PayPal"] },
    { valor: "Duna", texto: "Banco pichincha /Deuna", claves: ["Duna"] },
    { valor: "Payphone", texto: "Payphone", claves: ["Payphone"] },
    { valor: "Transferencia", texto: "Transferencia", claves: ["Transferencia", "Deposito"] },
    { valor: "Efectivo-Local", texto: "Efectivo-Local", claves: ["Efectivo-Local"] },
    { valor: "Tarjeta-Local", texto: "Tarjeta-Local", claves: ["Tarjeta-Local"] },
    { valor: "Efectivo-QR", texto: "Efectivo-QR", claves: ["Efectivo-QR"] },
    { valor: "Efectivo", texto: "Efectivo Speed", claves: ["Efectivo"] },
]
// Sin restriccion (o mientras carga / si fallo): todas, como siempre. Con restriccion: solo las autorizadas.
export const metodosVisibles = (permisos) => {
    if (!permisos || !permisos.restringido) return OPCIONES_METODO
    const metodos = new Set(permisos.metodos || [])
    return OPCIONES_METODO.filter((o) => o.claves.some((c) => metodos.has(c)))
}
