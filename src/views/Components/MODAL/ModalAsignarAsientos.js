import { useEffect, useState } from "react"
import { SillasView } from "views/Pages/Evento/SillasView"
import { AxioBoleteria } from "utils/index"
import { AsignarAsientosManualAPI } from "utils/Querypanelsigui"

export default function ModalAsignarAsientos({ compra, onClose, onSuccess }) {
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [filas, setFilas] = useState([])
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
        try {
            // Obtener id_espacio de la localidad (mismo flujo que Evetoespecifico.js)
            const { data: locData } = await AxioBoleteria.get("api/v1/listar_localidades/")
            const localidadInfo = (locData?.data || []).find(l => Number(l.id) === idLocalidad)
            if (!localidadInfo?.id_espacio) { setLoading(false); return }

            // Cargar todos los asientos del espacio (mismo endpoint que la vista normal de sillas)
            const { data } = await AxioBoleteria.get("/api/v1/listar_localidades_id_espacio_descripcion/" + localidadInfo.id_espacio)
            if (!data.success) { setLoading(false); return }

            // Filtrar solo los asientos de esta localidad
            const items = (data.data || []).filter(x => Number(x.id_localidades) === idLocalidad)

            // Pre-seleccionar asientos ya asignados a esta compra
            const preSelected = new Set(
                items
                    .filter(x => Number(x.id_registraCompra) === Number(compra.id))
                    .map(x => Number(x.id ?? x.idsilla ?? x.id_silla))
            )
            setSelectedIds(preSelected)

            // Agrupar por fila para renderizar filas del mapa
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

    // Ajusta el estado visual de cada asiento antes de pasarlo a SillasView:
    // - seleccionado → "reservado" (amarillo, clickeable para deseleccionar)
    // - pertenece a esta compra pero no seleccionado → "disponible" (verde, clickeable para re-añadir)
    // - otros ocupados → se mantienen como "ocupado" (rojo, no clickeable)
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
                            <button
                                type="button"
                                className="close"
                                onClick={onClose}
                                disabled={saving}
                            >
                                <span>&times;</span>
                            </button>
                        </div>

                        <div className="modal-body">
                            {/* Selector de localidad cuando la compra tiene varias */}
                            {localidades.length > 1 && (
                                <div className="mb-3">
                                    <span className="font-weight-bold mr-2">Localidad:</span>
                                    {localidades.map((loc, i) => (
                                        <button
                                            key={i}
                                            className={"btn btn-sm mr-1 " + (i === activeIdx ? "btn-primary" : "btn-outline-secondary")}
                                            onClick={() => setActiveIdx(i)}
                                            disabled={saving}
                                        >
                                            Localidad #{loc.id_localidad} ({loc.cantidad} asientos)
                                        </button>
                                    ))}
                                </div>
                            )}

                            {/* Contador y leyenda */}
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

                            {/* Mapa de asientos */}
                            {loading ? (
                                <div className="text-center py-5">
                                    <i className="fa fa-spinner fa-spin fa-2x"></i>
                                    <p className="mt-2 text-muted">Cargando mapa de asientos...</p>
                                </div>
                            ) : filas.length === 0 ? (
                                <div className="alert alert-warning">
                                    No se encontraron asientos para esta localidad.
                                </div>
                            ) : (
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
                            <button
                                className="btn btn-secondary"
                                onClick={onClose}
                                disabled={saving}
                            >
                                Cancelar
                            </button>
                            <button
                                className="btn btn-primary"
                                onClick={confirmar}
                                disabled={!puedeConfirmar}
                            >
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
