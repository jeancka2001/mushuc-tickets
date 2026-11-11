// Estados de una solicitud de devolucion (los mismos que el backend: function/devoluciones.js)
// Pendiente = recien llegada | En proceso = se revisa o transfiere | Datos incorrectos = la cuenta fallo o falta un dato |
// Devuelta = ya se le devolvio el dinero | Rechazada = no procede | Cancelada = el cliente desistio
export const ESTADOS = ["Pendiente", "En proceso", "Datos incorrectos", "Devuelta", "Rechazada", "Cancelada"]
export const COLOR = { Pendiente: "warning", "En proceso": "info", "Datos incorrectos": "error", Devuelta: "success", Rechazada: "default", Cancelada: "default" }
export const AYUDA_ESTADO = {
    Pendiente: "Llegó y todavía no se revisa.",
    "En proceso": "Se está revisando o ya se está haciendo la transferencia.",
    "Datos incorrectos": "La cuenta falló o falta un dato: hay que contactar al cliente. Pon el motivo en la nota.",
    Devuelta: "Ya se le devolvió el dinero. Después puedes anular su compra para que su QR deje de pasar.",
    Rechazada: "No procede. El cliente podrá enviar otra solicitud.",
    Cancelada: "El cliente desistió de la devolución. Podrá enviar otra si cambia de idea.",
}

export const dinero = (n) => (n === null || n === undefined ? "—" : `$ ${Number(n).toFixed(2)}`)
export const formatearFecha = (v) => {
    const d = v ? new Date(v) : null
    return d && !isNaN(d.getTime()) ? d.toLocaleString("es-EC", { timeZone: "America/Guayaquil", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }) : ""
}
