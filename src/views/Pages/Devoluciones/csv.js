/* CSV de las solicitudes de devolucion, listo para abrir en Excel (con BOM, separador ;) y para armar la transferencia masiva. */

export const COLUMNAS = [
    ["Código", (s) => s.codigo], ["Estado", (s) => (s.estado === "Devuelta" ? "Resuelto" : s.estado)], ["Fecha", (s) => String(s.fecha || "").slice(0, 16).replace("T", " ")],
    ["Cédula comprador", (s) => s.cedula], ["Nombre", (s) => s.nombre], ["Correo", (s) => s.email], ["Celular", (s) => s.telefono],
    ["Entradas", (s) => s.cantidad], ["Valor a devolver", (s) => Number(s.valor || 0).toFixed(2)],
    ["Titular de la cuenta", (s) => s.titular], ["Cédula del titular", (s) => s.cedula_titular], ["Banco", (s) => s.banco],
    ["Tipo de cuenta", (s) => s.tipo_cuenta], ["Número de cuenta", (s) => s.numero_cuenta], ["Titular distinto", (s) => (s.titular_distinto ? "SI" : "NO")], ["Compra anulada", (s) => (s.compra_anulada ? "SI" : "NO")],
    ["Documentos enviados", (s) => (s.docs_estado ? `${s.docs_estado}${s.docs_enviado_en ? " " + String(s.docs_enviado_en).slice(0, 16).replace("T", " ") : ""}` : "No")],
    ["Archivos recibidos", (s) => (s.archivos || []).length],
    ["Comentario del cliente", (s) => s.observacion], ["Nota", (s) => s.nota],
    ["Comentarios del equipo", (s) => (s.comentarios || []).map((c) => `${c.autor}: ${c.texto}`).join(" | ")],
    // Datos de la venta (una compra por solicitud casi siempre; si hay varias van separadas con " | ")
    ["Código de compra", (s) => deVentas(s, (v) => v.id)],
    ["Fecha de compra", (s) => deVentas(s, (v) => v.fecha)],
    ["Tipo de pago", (s) => deVentas(s, (v) => v.forma_pago)],
    ["Estado del pago", (s) => deVentas(s, (v) => v.estado_pago)],
    ["N° de transacción", (s) => deVentas(s, (v) => v.numero_transaccion)],
    ["Canal de venta", (s) => deVentas(s, (v) => v.canal)],
    ["Entradas compradas (de este evento)", (s) => deVentas(s, (v) => v.entradas)],
    ["Localidad y sillas", (s) => deVentas(s, (v) => (v.detalle || []).map((d) => `${d.localidad} x${d.cantidad}${d.sillas ? ` (${d.sillas})` : ""}`).join(", "))],
    ["Valor de las entradas", (s) => deVentas(s, (v) => dinero(v.valor_entradas))],
    ["Subtotal", (s) => deVentas(s, (v) => dinero(v.subtotal))],
    ["IVA", (s) => deVentas(s, (v) => dinero(v.iva))],
    ["Comisión bancaria", (s) => deVentas(s, (v) => dinero(v.comision_bancaria))],
    ["Comisión del boleto", (s) => deVentas(s, (v) => dinero(v.comision_boleto))],
    ["Total pagado (con comisiones)", (s) => deVentas(s, (v) => dinero(v.total_pago))],
    ["Compra con otros eventos", (s) => (s.ventas || []).some((v) => v.incluye_otros_eventos) ? "SI" : "NO"],
]

export const dinero = (n) => (n === null || n === undefined ? "" : Number(n).toFixed(2))
const deVentas = (s, f) => (s.ventas || []).map((v) => { const r = f(v); return r === null || r === undefined ? "" : r }).join(" | ")

// Un dato que empieza con = + - @ lo toma Excel como formula: se le antepone un apostrofo
const celda = (valor) => {
    let t = String(valor ?? "").replace(/\r?\n/g, " ")
    if (/^[=+\-@]/.test(t)) t = `'${t}`
    return /[;"]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
}

// El numero de cuenta y la cedula van como texto para que Excel no los pase a notacion cientifica ni les quite ceros
const COMO_TEXTO = new Set(["Cédula comprador", "Cédula del titular", "Número de cuenta", "Celular", "N° de transacción", "Código de compra"])

export function solicitudesACsv(solicitudes) {
    const filas = [COLUMNAS.map(([n]) => n).join(";")]
    for (const s of solicitudes) {
        filas.push(COLUMNAS.map(([nombre, f]) => {
            const v = f(s)
            return COMO_TEXTO.has(nombre) && v ? `="${String(v).replace(/"/g, "")}"` : celda(v)
        }).join(";"))
    }
    return `﻿${filas.join("\r\n")}`
}
