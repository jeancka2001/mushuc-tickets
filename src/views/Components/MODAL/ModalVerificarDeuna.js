import { useCallback, useEffect, useMemo, useState } from "react"
import { Modal } from "react-bootstrap"
import { aceptarPagoDeuna, verificarPagoDeuna } from "utils/pagos/Queripagos"

/* Aprobar > detalle de una compra con Deuna > "Verificar pago Deuna".
   Le pregunta a Deuna (backend) si la compra se pago y muestra lo que respondio, los avisos (webhook) que llegaron y las
   sillas que se usarian. "Aceptar pago" deja la compra en Pagado con sus entradas (el backend no duplica boletos ni
   asientos). Si a una localidad numerada le falta una silla (ya la vendieron), se eligen aqui las que la reemplazan;
   en las generales el backend toma solo las siguientes libres. "Cancelar" solo cierra: no cambia nada. */

const dinero = (v) => {
    const n = parseFloat(v)
    return Number.isFinite(n) ? `$${n.toFixed(2)}` : "-"
}
const nombreSilla = (s) => String(s.silla || s.current || s.id)
const grupoSilla = (s) => (s.mesa ? `Mesa ${s.mesa}` : s.fila ? `Fila ${s.fila}` : "Boletos")
const textoClase = { propia: "de la compra", libre: "libre", con_boleto: "ya tiene su entrada" }
const POR_QUE = { aviso: "el aviso que Deuna envió", token: "el código del QR de la compra", referencia: "el número de la compra" }

export default function ModalVerificarDeuna({ compra, onClose, onAceptada }) {
    const [cargando, setCargando] = useState(true)
    const [datos, setDatos] = useState(null)
    const [elegidas, setElegidas] = useState({})
    const [filtro, setFiltro] = useState("")
    const [aceptando, setAceptando] = useState(false)
    const [resultado, setResultado] = useState(null)
    const [aviso, setAviso] = useState("")

    const verificar = useCallback(async () => {
        setCargando(true)
        setAviso("")
        setResultado(null)
        const r = await verificarPagoDeuna(compra.id)
        setDatos(r)
        setElegidas({})
        setCargando(false)
    }, [compra.id])

    useEffect(() => { verificar() }, [verificar])

    const plan = datos?.plan || null
    const faltantes = useMemo(() => (plan?.localidades || []).filter((l) => l.numerada && l.faltan > 0), [plan])
    const completas = faltantes.every((l) => (elegidas[l.indice] || []).length === l.faltan)
    const puedeAceptar = !!datos?.puedeAceptar && !resultado?.success && completas && !aceptando

    const alternar = (l, id) => {
        setElegidas((prev) => {
            const actual = prev[l.indice] || []
            if (actual.includes(id)) return { ...prev, [l.indice]: actual.filter((x) => x !== id) }
            if (actual.length >= l.faltan) return prev
            return { ...prev, [l.indice]: [...actual, id] }
        })
    }

    const aceptar = async () => {
        setAceptando(true)
        setAviso("")
        const r = await aceptarPagoDeuna(compra.id, elegidas)
        setAceptando(false)
        if (r?.success) {
            setResultado(r)
            return
        }
        // El backend devuelve el plan actualizado si hay que elegir (o volver a elegir) sillas
        if (r?.plan) {
            setDatos((d) => ({ ...d, plan: r.plan, puedeAceptar: r.plan.completo || r.plan.necesitaElegir }))
            setElegidas({})
        }
        setAviso(r?.message || "No se pudo aceptar el pago")
    }

    const pago = datos?.pago
    const evaluacion = datos?.evaluacion

    return (
        <Modal show onHide={aceptando ? undefined : onClose} centered size="lg" backdrop={aceptando ? "static" : true}>
            <Modal.Header closeButton={!aceptando}>
                <Modal.Title style={{ fontSize: "1.1em" }}>Verificar pago Deuna — compra #{compra.id}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {cargando ? <p className="text-center my-4"><i className="fa fa-spinner fa-spin"></i> Consultando a Deuna…</p> : null}

                {!cargando && datos && !datos.success ? <div className="alert alert-danger">{datos.message || "No se pudo verificar el pago"}</div> : null}

                {!cargando && datos?.success ? (
                    <>
                        <p className="mb-2">
                            Estado de la compra: <strong>{datos.compra?.estado_pago}</strong> · Total: <strong>{dinero(datos.compra?.total_pago)}</strong>
                        </p>

                        {datos.yaFinal ? <div className="alert alert-info">{datos.message}</div> : null}
                        {datos.limitado ? <div className="alert alert-warning">{datos.message}</div> : null}

                        {!datos.yaFinal && !datos.limitado ? (
                            <section className="mb-3">
                                <h6 className="mb-2">Lo que responde Deuna</h6>
                                {pago ? (
                                    <div className={`alert ${evaluacion?.ok ? "alert-success" : "alert-danger"} mb-2`}>
                                        <div><strong>Pago {pago.estado === "APPROVED" ? "aprobado" : pago.estado}</strong> por {dinero(pago.monto)} {pago.moneda || ""}</div>
                                        {pago.transferNumber ? <div>Número de transacción: <strong>{pago.transferNumber}</strong></div> : null}
                                        {pago.fecha ? <div>Fecha del pago: {pago.fecha}</div> : null}
                                        {pago.pagador ? <div>Pagó: {pago.pagador}{pago.identificacion ? ` (${pago.identificacion})` : ""}</div> : null}
                                        <div className="small">Encontrado por {POR_QUE[pago.consultadoPor] || pago.consultadoPor}</div>
                                        {!evaluacion?.ok ? <div className="mt-2"><strong>No se puede aceptar:</strong> {evaluacion?.motivo}</div> : null}
                                    </div>
                                ) : (
                                    <div className="alert alert-warning mb-2">{evaluacion?.motivo || "Deuna no registra el pago"}</div>
                                )}
                            </section>
                        ) : null}

                        {Array.isArray(datos.webhooks) ? (
                            <section className="mb-3">
                                <h6 className="mb-1">Avisos de Deuna recibidos (webhook)</h6>
                                {datos.webhooks.length === 0 ? <p className="small mb-0">No llegó ningún aviso de Deuna para esta compra.</p> : (
                                    <ul className="small mb-0 ps-3">
                                        {datos.webhooks.map((w, i) => <li key={i}>{String(w.fecha || "").replace("T", " ").slice(0, 19)} — respuesta: {w.respuesta || "-"}</li>)}
                                    </ul>
                                )}
                            </section>
                        ) : null}

                        {plan && !resultado?.success ? (
                            <section>
                                <h6 className="mb-2">Entradas que se generarán</h6>
                                {plan.localidades.map((l) => (
                                    <div key={l.indice} className="border rounded p-2 mb-2">
                                        <div><strong>{l.nombre}</strong> · {l.cantidad} entrada(s){l.numerada ? "" : " · general"}</div>
                                        {l.sillas.length ? (
                                            <div className="small">
                                                {l.sillas.map((s) => <span key={s.id} className="badge bg-light text-dark border me-1 mb-1">{grupoSilla(s) !== "Boletos" ? `${grupoSilla(s)} · ` : ""}{nombreSilla(s)} ({textoClase[s.clase] || s.clase})</span>)}
                                            </div>
                                        ) : null}
                                        {l.conflictos.map((c, i) => (
                                            <div key={`c${i}`} className="small text-danger">{c.id ? `${grupoSilla(c)} · ${nombreSilla(c)}` : "Localidad"}: {c.motivo}</div>
                                        ))}
                                        {(l.bloqueos || []).map((c, i) => (
                                            <div key={`b${i}`} className="small text-danger"><strong>{grupoSilla(c)} · {nombreSilla(c)}</strong> {c.motivo}</div>
                                        ))}
                                        {l.faltan > 0 && !l.numerada ? <div className="small text-danger">Faltan {l.faltan} boleto(s) libres en esta localidad.</div> : null}
                                        {l.faltan > 0 && l.numerada ? (
                                            <SelectorSillas
                                                localidad={l} elegidas={elegidas[l.indice] || []} filtro={filtro} setFiltro={setFiltro}
                                                onAlternar={(id) => alternar(l, id)} deshabilitado={aceptando}
                                            />
                                        ) : null}
                                    </div>
                                ))}
                            </section>
                        ) : null}

                        {aviso ? <div className="alert alert-warning mt-2 mb-0">{aviso}</div> : null}
                        {resultado?.success ? <div className="alert alert-success mt-2 mb-0">{resultado.message}</div> : null}
                    </>
                ) : null}
            </Modal.Body>
            <Modal.Footer>
                {resultado?.success ? (
                    <button className="btn btn-primary" onClick={onAceptada}>Cerrar</button>
                ) : (
                    <>
                        <button className="btn btn-outline-secondary" disabled={cargando || aceptando} onClick={verificar}>Volver a verificar</button>
                        <button className="btn btn-secondary" disabled={aceptando} onClick={onClose}>Cancelar</button>
                        {datos?.success && !datos.yaFinal ? (
                            <button className="btn btn-success" disabled={!puedeAceptar} onClick={aceptar}>
                                {aceptando ? <><i className="fa fa-spinner fa-spin"></i> Aceptando…</> : "Aceptar pago"}
                            </button>
                        ) : null}
                    </>
                )}
            </Modal.Footer>
        </Modal>
    )
}

function SelectorSillas({ localidad, elegidas, filtro, setFiltro, onAlternar, deshabilitado }) {
    const lista = (localidad.disponibles || []).filter((s) => !filtro || `${grupoSilla(s)} ${nombreSilla(s)}`.toLowerCase().includes(filtro.toLowerCase()))
    const grupos = lista.reduce((acc, s) => {
        const g = grupoSilla(s)
        if (!acc[g]) acc[g] = []
        acc[g].push(s)
        return acc
    }, {})
    return (
        <div className="mt-2">
            <div className="small mb-1">
                Elige <strong>{localidad.faltan}</strong> silla(s) libre(s) para reemplazar las que ya no están: {elegidas.length} de {localidad.faltan}
            </div>
            <input className="form-control form-control-sm mb-2" placeholder="Buscar mesa, fila o silla" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
            <div style={{ maxHeight: 220, overflowY: "auto" }}>
                {Object.keys(grupos).length === 0 ? <div className="small">No hay sillas libres que coincidan.</div> : null}
                {Object.entries(grupos).map(([g, sillas]) => (
                    <div key={g} className="mb-1">
                        <div className="small fw-bold">{g}</div>
                        {sillas.map((s) => {
                            const marcada = elegidas.includes(s.id)
                            return (
                                <button
                                    key={s.id} type="button" disabled={deshabilitado || (!marcada && elegidas.length >= localidad.faltan)}
                                    className={`btn btn-sm me-1 mb-1 ${marcada ? "btn-primary" : "btn-outline-success"}`}
                                    aria-pressed={marcada} onClick={() => onAlternar(s.id)}
                                >
                                    {nombreSilla(s)}
                                </button>
                            )
                        })}
                    </div>
                ))}
            </div>
        </div>
    )
}
