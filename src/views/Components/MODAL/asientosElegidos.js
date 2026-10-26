// Asientos que el cliente eligio en su orden (info_concierto[].id_sillas) para abrir el mapa de "Asignar asientos" con ellos
// ya marcados. Cuando la reserva se libera por tiempo antes de aprobar el pago, los asientos pierden su liga con la compra y
// el mapa abria vacio. Aqui, por cada id elegido:
//   - ya es de esta compra          -> ya estaba preseleccionado (no se repite)
//   - sigue libre (Disponible)      -> se preselecciona (el admin lo confirma con "Confirmar asignacion")
//   - lo tiene otra compra / persona -> NO se selecciona; se avisa cual es y que compra lo tiene
// Nunca se pasa de la cantidad que pide la orden.
const textoEstado = (v) => String(v || "").trim().toLowerCase();

export const elegidosPorElCliente = ({ items = [], idSillas = [], yaSeleccionados = new Set(), compraId, cantidad = 0 }) => {
    const ids = [...new Set((Array.isArray(idSillas) ? idSillas : []).map(Number).filter((n) => Number.isFinite(n) && n > 0))];
    const porId = new Map(items.map((x) => [Number(x.id ?? x.idsilla ?? x.id_silla), x]));
    const libres = [];
    const tomados = [];
    const faltantes = [];
    for (const id of ids) {
        if (yaSeleccionados.has(id)) continue;
        const asiento = porId.get(id);
        if (!asiento) { faltantes.push(id); continue; }
        const idCompra = Number(asiento.id_registraCompra ?? asiento.id_registra_compra ?? 0) || 0;
        const estado = textoEstado(asiento.estado);
        const nombre = asiento.current || asiento.silla || `id ${id}`;
        if (idCompra === Number(compraId)) continue;
        if ((estado === "disponible" || estado === "") && !idCompra) libres.push({ id, nombre });
        else tomados.push({ id, nombre, estado: asiento.estado || "no disponible", compra: idCompra || null });
    }
    // No se preselecciona mas de lo que pide la orden
    const sitio = Math.max(0, Number(cantidad) - yaSeleccionados.size);
    const aSeleccionar = libres.slice(0, sitio);
    return { aSeleccionar, tomados, faltantes, elegidos: ids.length };
};
