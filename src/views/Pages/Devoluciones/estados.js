// Estados de una solicitud de devolucion (los mismos que el backend: function/devoluciones.js)
// Pendiente = recien llegada | En proceso = se revisa o transfiere | Datos incorrectos = la cuenta fallo o falta un dato |
// Devuelta (se muestra como "Resuelto") = ya se le devolvio el dinero | Rechazada = no procede | Cancelada = el cliente desistio
export const ESTADOS = ["Pendiente", "En proceso", "Documentos recibidos", "Datos incorrectos", "Devuelta", "Rechazada", "Cancelada"]
// El valor guardado sigue siendo "Devuelta"; en pantalla se llama "Resuelto"
export const ETIQUETA = { Devuelta: "Resuelto" }
export const etiqueta = (e) => ETIQUETA[e] || e
export const COLOR = { Pendiente: "warning", "En proceso": "info", "Documentos recibidos": "secondary", "Datos incorrectos": "error", Devuelta: "success", Rechazada: "default", Cancelada: "default" }
export const AYUDA_ESTADO = {
    Pendiente: "Llegó y todavía no se revisa.",
    "En proceso": "Se está revisando o ya se está haciendo la transferencia.",
    "Documentos recibidos": "El cliente ya subió su documento firmado y la copia de su cédula. Revísalos y sigue con la transferencia (se pone solo cuando el cliente sube su primer archivo).",
    "Datos incorrectos": "La cuenta falló o falta un dato: hay que contactar al cliente. Pon el motivo en la nota.",
    Devuelta: "Resuelto: ya se le devolvió el dinero. Su compra pasa a estado Devuelto (se resta de las ventas y se registra en la Factura Final). Después puedes anular la compra para liberar los asientos y que su QR deje de pasar.",
    Rechazada: "No procede. El cliente podrá enviar otra solicitud.",
    Cancelada: "El cliente desistió de la devolución. Podrá enviar otra si cambia de idea.",
}

export const dinero = (n) => (n === null || n === undefined ? "—" : `$ ${Number(n).toFixed(2)}`)
export const formatearFecha = (v) => {
    const d = v ? new Date(v) : null
    return d && !isNaN(d.getTime()) ? d.toLocaleString("es-EC", { timeZone: "America/Guayaquil", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }) : ""
}

// Estado de los documentos para firmar de una solicitud: lo enviado por correo y lo que subio el cliente
export const ESTADO_DOCS = {
    Pendiente: { texto: "Enviando…", color: "info" },
    Enviado: { texto: "Docs enviados", color: "success" },
    Rechazado: { texto: "Correo rechazado", color: "error" },
    Error: { texto: "Error al enviar", color: "warning" },
}
export const resumenDocs = (s) => {
    const base = s.docs_estado ? ESTADO_DOCS[s.docs_estado] || { texto: s.docs_estado, color: "default" } : { texto: "Docs sin enviar", color: "default" }
    const n = (s.archivos || []).length
    return { ...base, recibidos: n }
}

// Filtros de la lista por documentos
export const FILTROS_DOCS = [
    { valor: "", texto: "Todos" },
    { valor: "sin_enviar", texto: "Sin enviar documentos" },
    { valor: "esperando", texto: "Enviados, sin archivos aún" },
    { valor: "con_archivos", texto: "Con archivos recibidos" },
    { valor: "error", texto: "Con error al enviar" },
]
export const coincideDocs = (s, f) => {
    const n = (s.archivos || []).length
    if (f === "sin_enviar") return !s.docs_estado
    if (f === "esperando") return s.docs_estado === "Enviado" && n === 0
    if (f === "con_archivos") return n > 0
    if (f === "error") return s.docs_estado === "Error" || s.docs_estado === "Rechazado"
    return true
}
