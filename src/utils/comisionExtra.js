// Comision adicional del evento (backend: function/comisionesEvento.js, migracion 2026-12-22-comisiones-evento.sql).
// Viene en el propio evento (eventos.comision_extra_nombre / _tipo / _valor):
//   - "fijo":       valor $ por cada boleto (los mismos boletos que pagan el Servicio Em.)
//   - "porcentaje": valor % del subtotal de esos boletos
// Se suma al total sin IVA ni comision bancaria encima, igual que el Servicio Em. por Boleto.

const numero = (v) => {
    const n = parseFloat(String(v ?? "").replace(",", "."))
    return Number.isFinite(n) ? n : 0
}
const redondear = (n) => Math.round((n + Number.EPSILON) * 100) / 100

export function configComisionExtra(evento) {
    const valor = numero(evento?.comision_extra_valor)
    const tipo = evento?.comision_extra_tipo === "porcentaje" ? "porcentaje" : evento?.comision_extra_tipo === "fijo" ? "fijo" : null
    if (!tipo || !(valor > 0)) return null
    return { tipo, valor, nombre: String(evento?.comision_extra_nombre || "").trim() || "Comisión adicional" }
}

export function calcularComisionExtra(evento, { subtotal = 0, boletos = 0 } = {}) {
    const cfg = configComisionExtra(evento)
    if (!cfg) return { monto: 0, nombre: "" }
    const monto = cfg.tipo === "porcentaje"
        ? redondear(Math.max(0, numero(subtotal)) * cfg.valor / 100)
        : redondear(cfg.valor * Math.max(0, Number(boletos) || 0))
    return { monto, nombre: cfg.nombre }
}
