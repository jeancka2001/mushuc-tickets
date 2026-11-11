/* CSV de las solicitudes de devolucion, listo para abrir en Excel (con BOM, separador ;) y para armar la transferencia masiva. */

const COLUMNAS = [
    ["Código", (s) => s.codigo], ["Estado", (s) => s.estado], ["Fecha", (s) => String(s.fecha || "").slice(0, 16).replace("T", " ")],
    ["Cédula comprador", (s) => s.cedula], ["Nombre", (s) => s.nombre], ["Correo", (s) => s.email], ["Celular", (s) => s.telefono],
    ["Entradas", (s) => s.cantidad], ["Valor a devolver", (s) => Number(s.valor || 0).toFixed(2)],
    ["Titular de la cuenta", (s) => s.titular], ["Cédula del titular", (s) => s.cedula_titular], ["Banco", (s) => s.banco],
    ["Tipo de cuenta", (s) => s.tipo_cuenta], ["Número de cuenta", (s) => s.numero_cuenta], ["Titular distinto", (s) => (s.titular_distinto ? "SI" : "NO")], ["Compra anulada", (s) => (s.compra_anulada ? "SI" : "NO")],
    ["Comentario del cliente", (s) => s.observacion], ["Nota", (s) => s.nota],
    ["Comentarios del equipo", (s) => (s.comentarios || []).map((c) => `${c.autor}: ${c.texto}`).join(" | ")],
]

// Un dato que empieza con = + - @ lo toma Excel como formula: se le antepone un apostrofo
const celda = (valor) => {
    let t = String(valor ?? "").replace(/\r?\n/g, " ")
    if (/^[=+\-@]/.test(t)) t = `'${t}`
    return /[;"]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
}

// El numero de cuenta y la cedula van como texto para que Excel no los pase a notacion cientifica ni les quite ceros
const COMO_TEXTO = new Set(["Cédula comprador", "Cédula del titular", "Número de cuenta", "Celular"])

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
