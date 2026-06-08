import { useEffect, useState } from "react"
import { SillasView } from "views/Pages/Evento/SillasView"
import { AxioBoleteria } from "utils/index"
import { AsignarAsientosManualAPI } from "utils/Querypanelsigui"
import MesadosView from "views/Pages/Mesas/Plantillas/Mesados"
import MesacuatroView from "views/Pages/Mesas/Plantillas/Mesacuatro"
import MesaseisView from "views/Pages/Mesas/Plantillas/Mesaseis"
import MesaochoView from "views/Pages/Mesas/Plantillas/Mesasocho"
import MesadiesView from "views/Pages/Mesas/Plantillas/Mesasdies"
import "views/Pages/Mesas/mesas.css"

// Renderiza una mesa individual usando las mismas plantillas visuales que la página de venta,
// pero con callbacks adaptados al estado local del modal (sin Redux ni sessionStorage).
function MesaAsignarItem({ text, asientos, selectedIds, compraId, onToggle, onToggleAll }) {
    function getEstadoReal(s) {
        if (selectedIds.has(Number(s.idsilla))) return "reservado"
        if (Number(s.id_registraCompra) === Number(compraId)) return "disponible"
        return String(s.estado || "").toLowerCase() || "disponible"
    }

    function Estado(sillaCode) {
        const s = asientos.find(a => a.silla === sillaCode)
        if (!s) return "disponible"
        return getEstadoReal(s)
    }

    function MesaEstado() {
        if (asientos.length === 0) return "mesadisponible"
        const visibles = asientos.filter(s => String(s.estado || "").toLowerCase() !== "none")
        if (visibles.length === 0) return "none"
        const estados = visibles.map(s => getEstadoReal(s))
        if (estados.every(e => e === "ocupado" || e === "vendido")) return "mesaocupado"
        if (estados.every(e => e === "reservado")) return "mesaselecion"
        return "mesadisponible"
    }

    function obtenerid(sillaCode) {
        const s = asientos.find(a => a.silla === sillaCode)
        return s?.idsilla ? "silla-" + s.idsilla : ""
    }

    function succesSilla(sillaCode) {
        const s = asientos.find(a => a.silla === sillaCode)
        if (!s) return
        const estado = getEstadoReal(s)
        if (estado === "ocupado" || estado === "vendido" || String(s.estado || "").toLowerCase() === "none") return
        onToggle(Number(s.idsilla))
    }

    function enviarsillas() {
        const disponibles = asientos
            .filter(s => {
                const e = getEstadoReal(s)
                return e !== "ocupado" && e !== "vendido" && String(s.estado || "").toLowerCase() !== "none"
            })
            .map(s => Number(s.idsilla))
        onToggleAll(disponibles)
    }

    const commonProps = { text, list: asientos, obtenerid, succesSilla, Estado, MesaEstado, alert: null, enviarsillas }

    switch (asientos.length) {
        case 2:  return <MesadosView    {...commonProps} />
        case 4:  return <MesacuatroView {...commonProps} />
        case 6:  return <MesaseisView   {...commonProps} />
        case 8:  return <MesaochoView   {...commonProps} />
        case 10:
        case 11:
        case 12: return <MesadiesView   {...commonProps} />
        default: return (
            <div style={{ padding: "0.7px" }}>
                <div className="d-flex flex-wrap">
                    {asientos.map((s, i) => (
                        <a key={i}
                            onClick={() => succesSilla(s.silla)}
                            className={"sillas " + Estado(s.silla)}
                            style={{ margin: "1px", width: 20, height: 20, borderRadius: "50%", display: "flex" }}
                        />
                    ))}
                </div>
                <div className={"Mesa txt-white d-flex p-1 " + MesaEstado()}
                    style={{ minWidth: 40, justifyContent: "center", fontSize: "0.6rem", cursor: "pointer" }}
                    onClick={enviarsillas}>
                    {text}
                </div>
            </div>
        )
    }
}

export default function ModalAsignarAsientos({ compra, onClose, onSuccess }) {
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [tipoLocalidad, setTipoLocalidad] = useState("fila")
    const [filas, setFilas] = useState([])          // fila-type: [{ fila, asientos }]
    const [filasMesa, setFilasMesa] = useState([])  // mesa-type: [{ fila, Mesas: [{ mesa, asientos }] }]
    const [selectedIds, setSelectedIds] = useState(new Set())
    const [activeIdx, setActiveIdx] = useState(0)

    const localidades = compra.info_concierto || []
    const localidadItem = localidades[activeIdx] || {}
    const idLocalidad = Number(localidadItem?.id_localidad || 0)
    const cantidadRequerida = Number(localidadItem?.cantidad || 0)

    useEffect(() => {
        if (idLocalidad) cargarMapa()
    }, [activeIdx])

    async function cargarMapa() {
        setLoading(true)
        setSelectedIds(new Set())
        setFilas([])
        setFilasMesa([])
        try {
            // Llamar con ID específico para obtener el typo correcto de esta localidad
            const { data: locData } = await AxioBoleteria.get(`api/v1/listar_localidades/${idLocalidad}`)
            const localidadInfo = (locData?.data || [])[0]
            if (!localidadInfo?.id_espacio) { setLoading(false); return }

            const { data } = await AxioBoleteria.get("/api/v1/listar_localidades_id_espacio_descripcion/" + localidadInfo.id_espacio)
            if (!data.success) { setLoading(false); return }

            const items = (data.data || []).filter(x => Number(x.id_localidades) === idLocalidad)

            const preSelected = new Set(
                items
                    .filter(x => Number(x.id_registraCompra) === Number(compra.id))
                    .map(x => Number(x.id ?? x.idsilla ?? x.id_silla))
            )
            setSelectedIds(preSelected)

            // Usar el campo typo del backend (fiable): "mesa", "fila" o "correlativo"
            const esMesa = String(locData?.typo || "").toLowerCase() === "mesa"
            setTipoLocalidad(esMesa ? "mesa" : "fila")

            if (esMesa) {
                // Agrupar por mesa (extraído del código de silla: "A1-s-3" → mesa "A1")
                const mesaMap = {}
                items.forEach(x => {
                    const sillaStr = String(x.silla || "")
                    const mesaNombre = sillaStr.includes("-s-") ? sillaStr.split("-s-")[0] : sillaStr
                    const fila = x.fila || mesaNombre[0] || "A"
                    if (!mesaMap[mesaNombre]) mesaMap[mesaNombre] = { fila, asientos: [] }
                    mesaMap[mesaNombre].asientos.push({
                        silla: x.silla,
                        estado: x.estado,
                        idsilla: Number(x.id ?? x.idsilla ?? x.id_silla ?? null),
                        cedula: x.cedula || "",
                        id_registraCompra: x.id_registraCompra ?? x.id_registra_compra ?? null,
                    })
                })

                // Agrupar mesas por fila
                const filasMesaMap = {}
                Object.entries(mesaMap).forEach(([mesa, info]) => {
                    if (!filasMesaMap[info.fila]) filasMesaMap[info.fila] = []
                    filasMesaMap[info.fila].push({ mesa, asientos: info.asientos })
                })

                setFilasMesa(
                    Object.entries(filasMesaMap)
                        .sort(([a], [b]) => a.localeCompare(b))
                        .map(([fila, Mesas]) => ({ fila, Mesas }))
                )
            } else {
                const filaMap = {}
                items.forEach(x => {
                    const fila = x.fila || "F"
                    if (!filaMap[fila]) filaMap[fila] = []
                    filaMap[fila].push({
                        silla: x.silla,
                        estado: x.estado,
                        idsilla: Number(x.id ?? x.idsilla ?? x.id_silla ?? null),
                        cedula: x.cedula || "",
                        id_registraCompra: x.id_registraCompra ?? x.id_registra_compra ?? null,
                    })
                })
                setFilas(Object.entries(filaMap).map(([fila, asientos]) => ({ fila, asientos })))
            }
        } catch (_e) {
            // el mapa queda vacío, se muestra aviso al usuario
        }
        setLoading(false)
    }

    function toggleSilla(idsilla) {
        setSelectedIds(prev => {
            const next = new Set(prev)
            if (next.has(idsilla)) next.delete(idsilla)
            else next.add(idsilla)
            return next
        })
    }

    // Si todas las sillas de la mesa ya están seleccionadas → deselecciona todas, sino selecciona todas
    function toggleAllInMesa(idsillaList) {
        setSelectedIds(prev => {
            const next = new Set(prev)
            const allSelected = idsillaList.every(id => next.has(id))
            if (allSelected) idsillaList.forEach(id => next.delete(id))
            else idsillaList.forEach(id => next.add(id))
            return next
        })
    }

    function preprocessAsientos(asientos) {
        return asientos.map(s => {
            if (selectedIds.has(Number(s.idsilla)))
                return { ...s, estado: "reservado", cedula: "" }
            if (Number(s.id_registraCompra) === Number(compra.id))
                return { ...s, estado: "disponible", cedula: "", id_registraCompra: null }
            return s
        })
    }

    async function confirmar() {
        setSaving(true)
        try {
            const result = await AsignarAsientosManualAPI({
                id_registraCompra: compra.id,
                id_localidad: idLocalidad,
                id_sillas: Array.from(selectedIds),
            })
            if (!result.success) {
                $.alert(result.message || "Error al asignar asientos")
                setSaving(false)
                return
            }
            onSuccess()
        } catch (_e) {
            $.alert("Error inesperado al asignar asientos")
            setSaving(false)
        }
    }

    const puedeConfirmar = selectedIds.size === cantidadRequerida && !saving

    return (
        <>
            <div
                className="modal fade show"
                style={{ display: "block", zIndex: 1055, overflowY: "auto" }}
                tabIndex="-1"
            >
                <div className="modal-dialog modal-xl" style={{ maxWidth: "92vw" }}>
                    <div className="modal-content">
                        <div className="modal-header">
                            <h5 className="modal-title">
                                Asignar asientos — Compra #{compra.id}
                            </h5>
                            <button type="button" className="close" onClick={onClose} disabled={saving}>
                                <span>&times;</span>
                            </button>
                        </div>

                        <div className="modal-body">
                            {localidades.length > 1 && (
                                <div className="mb-3">
                                    <span className="font-weight-bold mr-2">Localidad:</span>
                                    {localidades.map((loc, i) => (
                                        <button key={i}
                                            className={"btn btn-sm mr-1 " + (i === activeIdx ? "btn-primary" : "btn-outline-secondary")}
                                            onClick={() => setActiveIdx(i)}
                                            disabled={saving}>
                                            Localidad #{loc.id_localidad} ({loc.cantidad} asientos)
                                        </button>
                                    ))}
                                </div>
                            )}

                            <div className="d-flex flex-wrap align-items-center mb-3" style={{ gap: "12px" }}>
                                <span>
                                    <b>Seleccionados: </b>
                                    <span className={selectedIds.size === cantidadRequerida ? "text-success font-weight-bold" : "text-danger font-weight-bold"}>
                                        {selectedIds.size}
                                    </span>
                                    {" / "}{cantidadRequerida} requeridos
                                </span>
                                <div className="d-flex align-items-center" style={{ gap: "8px" }}>
                                    <span>
                                        <span style={{ display: "inline-block", width: 14, height: 14, background: "#198754", borderRadius: 3, verticalAlign: "middle", marginRight: 4 }}></span>
                                        Disponible
                                    </span>
                                    <span>
                                        <span style={{ display: "inline-block", width: 14, height: 14, background: "#ffc107", borderRadius: 3, verticalAlign: "middle", marginRight: 4 }}></span>
                                        Seleccionado
                                    </span>
                                    <span>
                                        <span style={{ display: "inline-block", width: 14, height: 14, background: "#dc3545", borderRadius: 3, verticalAlign: "middle", marginRight: 4 }}></span>
                                        Ocupado (otra compra)
                                    </span>
                                </div>
                            </div>

                            {loading ? (
                                <div className="text-center py-5">
                                    <i className="fa fa-spinner fa-spin fa-2x"></i>
                                    <p className="mt-2 text-muted">Cargando mapa de asientos...</p>
                                </div>
                            ) : tipoLocalidad === "mesa" && filasMesa.length === 0 ? (
                                <div className="alert alert-warning">No se encontraron asientos para esta localidad.</div>
                            ) : tipoLocalidad === "fila" && filas.length === 0 ? (
                                <div className="alert alert-warning">No se encontraron asientos para esta localidad.</div>
                            ) : tipoLocalidad === "mesa" ? (
                                // Tipo MESA: se muestra cada mesa con sus sillas agrupadas visualmente
                                <div style={{ overflowX: "auto" }}>
                                    <div className="d-flex align-items-center pb-2 px-3">
                                        <div style={{ width: 80 }}><h5>Filas</h5></div>
                                        <div><h5>Mesas</h5></div>
                                    </div>
                                    {filasMesa.map((filaData, fi) => (
                                        <div key={fi} className="d-flex align-items-center px-3 mb-1">
                                            <div style={{ width: 80, fontWeight: "bold", fontSize: "0.85em", flexShrink: 0 }}>
                                                {filaData.fila}
                                            </div>
                                            <div className="d-flex flex-wrap">
                                                {filaData.Mesas.map((mesaData, mi) => (
                                                    <div key={mi} className="mb-2 mr-2">
                                                        <MesaAsignarItem
                                                            text={mesaData.mesa}
                                                            asientos={mesaData.asientos}
                                                            selectedIds={selectedIds}
                                                            compraId={compra.id}
                                                            onToggle={toggleSilla}
                                                            onToggleAll={toggleAllInMesa}
                                                        />
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                // Tipo FILA: filas lineales (comportamiento original)
                                <div style={{ overflowX: "auto" }}>
                                    {filas.map((fila, i) => (
                                        <div key={i} className="d-flex align-items-center mb-1">
                                            <span style={{ width: 36, fontWeight: "bold", fontSize: "0.72em", flexShrink: 0, color: "#555" }}>
                                                {fila.fila}
                                            </span>
                                            <div className="d-flex flex-wrap">
                                                <SillasView
                                                    mapa={{ ...fila, asientos: preprocessAsientos(fila.asientos) }}
                                                    succesLimit={(idsilla) => toggleSilla(idsilla)}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="modal-footer">
                            <button className="btn btn-secondary" onClick={onClose} disabled={saving}>
                                Cancelar
                            </button>
                            <button className="btn btn-primary" onClick={confirmar} disabled={!puedeConfirmar}>
                                {saving ? (
                                    <><i className="fa fa-spinner fa-spin mr-1"></i>Guardando...</>
                                ) : (
                                    `Confirmar asignación (${selectedIds.size}/${cantidadRequerida})`
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            <div className="modal-backdrop fade show" style={{ zIndex: 1050 }}></div>
        </>
    )
}
