// Etiqueta del comprobante en el detalle de una compra (Aprobar -> Detalleregistro).
// respuesta: la de BuscarTransacion (data = compras con ese numero, cuando hay mas de una).
// Repetido solo si OTRA compra NO anulada tiene el mismo numero: las anuladas ya no bloquean la aprobacion.
const esAnulada = (r) => String(r?.estado_pago || "").trim().toLowerCase() === "anulado"

export const estadoComprobante = (respuesta, idCompra) => {
    const filas = Array.isArray(respuesta?.data) ? respuesta.data : []
    const otras = filas.filter((r) => String(r.id) !== String(idCompra))
    const activas = otras.filter((r) => !esAnulada(r))
    if (activas.length > 0) return { repetido: true, clase: "label-danger", texto: "Comprobante repetido" }
    if (otras.length > 0) return { repetido: false, clase: "label-warning", texto: "Comprobante único (también está en una compra anulada)" }
    return { repetido: false, clase: "label-success", texto: "Comprobante único" }
}
