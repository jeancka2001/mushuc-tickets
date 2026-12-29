import { useEffect, useRef, useState } from "react"
import { Modal } from "react-bootstrap"
import { AxioBoleteria } from "utils/index"
import { displayMesaNombre } from "utils/constantes"
import { MAX_SILLAS_EXTRA, MODOS_VENTA_MESAS, guardarVentaMesas, normalizarVentaMesas, obtenerVentaMesas, sillasExtraDe } from "utils/VentaMesasQuery"
import "./ventaMesas.css"

// Filas y mesas del diseno de la localidad (localidades.mesas_array: { Typo: "mesa", datos: [{ fila, Mesas: [{ mesa, sillas }] }] })
export function filasDeDiseno(mesasArray) {
    let diseno = mesasArray
    if (typeof diseno === "string") {
        try { diseno = JSON.parse(diseno) } catch (_e) { return [] }
    }
    const datos = diseno && Array.isArray(diseno.datos) ? diseno.datos : []
    return datos.map((f) => ({
        fila: String(f.fila == null ? "" : f.fila),
        mesas: (Array.isArray(f.Mesas) ? f.Mesas : [])
            .map((m) => ({ mesa: String(m.mesa == null ? "" : m.mesa).trim().toUpperCase(), sillas: Number(m.sillas) || (Array.isArray(m.asientos) ? m.asientos.length : 0) }))
            .filter((m) => m.mesa),
    })).filter((f) => f.mesas.length)
}

// Panel del evento (pestaña Localidades): como se venden las mesas de una localidad a los clientes.
// En "Mixto" se marcan las mesas que solo se venden completas: clic en una mesa, o mantener presionado y pasar por
// encima de varias (mouse o dedo). Clic en la letra de la fila marca o quita la fila entera.
export default function ModalVentaMesas({ localidad, idLocalidad, onClose }) {
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState("")
    const [filas, setFilas] = useState([])
    const [modo, setModo] = useState("individual")
    const [marcadas, setMarcadas] = useState(new Set())
    const [sillasExtra, setSillasExtra] = useState(0) // sillas extra que se pueden sumar a cada mesa al comprarla
    const [guardando, setGuardando] = useState(false)
    const [aviso, setAviso] = useState(null) // { tipo: "ok" | "error", texto }
    const pintando = useRef(null) // null | true (marcar) | false (quitar)

    useEffect(() => {
        let vivo = true
        ;(async () => {
            try {
                const [{ data }, config] = await Promise.all([
                    AxioBoleteria.get("api/v1/listar_localidades/" + encodeURIComponent(idLocalidad)),
                    obtenerVentaMesas(idLocalidad),
                ])
                if (!vivo) return
                const fila = data && Array.isArray(data.data) ? data.data[0] : null
                setFilas(filasDeDiseno(fila && fila.mesas_array))
                setModo(config.modo)
                setMarcadas(new Set(config.mesas))
                setSillasExtra(sillasExtraDe(config))
            } catch (_e) {
                if (vivo) setError("No se pudo cargar el diseño de la localidad")
            } finally {
                if (vivo) setCargando(false)
            }
        })()
        return () => { vivo = false }
    }, [idLocalidad])

    useEffect(() => {
        const soltar = () => { pintando.current = null }
        window.addEventListener("pointerup", soltar)
        window.addEventListener("pointercancel", soltar)
        return () => {
            window.removeEventListener("pointerup", soltar)
            window.removeEventListener("pointercancel", soltar)
        }
    }, [])

    const totalMesas = filas.reduce((n, f) => n + f.mesas.length, 0)

    function aplicar(mesa, valor) {
        setMarcadas((prev) => {
            if (prev.has(mesa) === valor) return prev
            const n = new Set(prev)
            if (valor) n.add(mesa)
            else n.delete(mesa)
            return n
        })
    }

    function empezar(e, mesa) {
        e.preventDefault()
        // con el dedo el navegador "captura" el puntero en la primera mesa; se suelta para poder pasar a las demas
        if (e.target.releasePointerCapture && e.pointerId != null) {
            try { e.target.releasePointerCapture(e.pointerId) } catch (_err) { /* nada */ }
        }
        const valor = !marcadas.has(mesa)
        pintando.current = valor
        aplicar(mesa, valor)
    }

    function mover(e) {
        if (pintando.current === null) return
        const el = document.elementFromPoint(e.clientX, e.clientY)
        const boton = el && el.closest ? el.closest("[data-mesa]") : null
        if (boton) aplicar(boton.getAttribute("data-mesa"), pintando.current)
    }

    function alternarFila(fila) {
        const todas = fila.mesas.every((m) => marcadas.has(m.mesa))
        setMarcadas((prev) => {
            const n = new Set(prev)
            fila.mesas.forEach((m) => (todas ? n.delete(m.mesa) : n.add(m.mesa)))
            return n
        })
    }

    async function guardar() {
        setGuardando(true)
        setAviso(null)
        try {
            const config = normalizarVentaMesas({ modo, mesas: [...marcadas], sillas_extra: sillasExtra })
            if (modo === "mixto" && config.modo !== "mixto") {
                setAviso({ tipo: "error", texto: "Marca al menos una mesa, o elige «Silla individual»." })
                return
            }
            const r = await guardarVentaMesas(idLocalidad, config)
            if (r && r.success) setAviso({ tipo: "ok", texto: "Guardado. La página lo aplica en menos de un minuto." })
            else setAviso({ tipo: "error", texto: (r && r.message) || "No se guardó el método de venta" })
        } catch (e) {
            const msg = e && e.response && e.response.data && e.response.data.message
            setAviso({ tipo: "error", texto: msg || "No se guardó el método de venta" })
        } finally {
            setGuardando(false)
        }
    }

    return (
        <Modal show onHide={onClose} size="lg" centered>
            <Modal.Header closeButton>
                <Modal.Title as="h5">Método de venta · {localidad}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {cargando ? <p className="text-center my-4">Cargando…</p> : error ? <p className="text-danger">{error}</p> : (
                    <>
                        <div className="vm-modos" role="radiogroup" aria-label="Método de venta">
                            {MODOS_VENTA_MESAS.map((m) => (
                                <label key={m.valor} className={"vm-modo" + (modo === m.valor ? " vm-modo--activo" : "")}>
                                    <input type="radio" name="vm-modo" value={m.valor} checked={modo === m.valor} onChange={() => setModo(m.valor)} />
                                    <span className="vm-modo__titulo">{m.titulo}</span>
                                    <span className="vm-modo__detalle">{m.detalle}</span>
                                </label>
                            ))}
                        </div>
                        <p className="vm-nota">Aplica solo a clientes (página y app de clientes). El personal puede vender sillas sueltas de cualquier mesa.
                            Se guarda en la localidad del espacio, así que vale para todos los eventos que la usan.</p>

                        <div className="vm-extra">
                            <label htmlFor="vm-sillas-extra" className="vm-extra__titulo">Sillas extra por mesa</label>
                            <select id="vm-sillas-extra" className="form-select form-select-sm vm-extra__valor" value={sillasExtra}
                                onChange={(e) => setSillasExtra(Number(e.target.value) || 0)}>
                                {Array.from({ length: MAX_SILLAS_EXTRA + 1 }, (_, n) => (
                                    <option key={n} value={n}>{n === 0 ? "Ninguna" : n === 1 ? "Hasta 1 silla" : `Hasta ${n} sillas`}</option>
                                ))}
                            </select>
                            <span className="vm-extra__detalle">Al comprar una mesa, el cliente o el vendedor puede sumarle estas sillas. Cada una se cobra
                                al precio de una silla y tiene su propio código QR. Si no se compran, se quitan solas.</span>
                        </div>

                        {modo === "mixto" && (
                            <div className="vm-editor">
                                <div className="vm-barra">
                                    <span><b>{[...marcadas].filter((m) => filas.some((f) => f.mesas.some((x) => x.mesa === m))).length}</b> de {totalMesas} mesas solo completas</span>
                                    <span className="vm-barra__botones">
                                        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setMarcadas(new Set(filas.flatMap((f) => f.mesas.map((m) => m.mesa))))}>Marcar todas</button>
                                        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setMarcadas(new Set())}>Quitar todas</button>
                                    </span>
                                </div>
                                <p className="vm-ayuda">Haz clic en una mesa, o mantén presionado y pasa por encima de varias. Clic en la letra marca la fila entera.</p>
                                {filas.length === 0 ? <p className="text-muted">Esta localidad no tiene mesas en su diseño.</p> : (
                                    <div className="vm-mapa" onPointerMove={mover}>
                                        {filas.map((f) => (
                                            <div key={f.fila} className="vm-fila">
                                                <button type="button" className="vm-fila__letra" onClick={() => alternarFila(f)} title={"Marcar o quitar la fila " + f.fila}>{f.fila}</button>
                                                {f.mesas.map((m) => (
                                                    <button
                                                        key={m.mesa}
                                                        type="button"
                                                        data-mesa={m.mesa}
                                                        className={"vm-mesa" + (marcadas.has(m.mesa) ? " vm-mesa--completa" : "")}
                                                        aria-pressed={marcadas.has(m.mesa)}
                                                        title={displayMesaNombre(m.mesa) + (m.sillas ? " · " + m.sillas + " sillas" : "")}
                                                        onPointerDown={(e) => empezar(e, m.mesa)}
                                                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); aplicar(m.mesa, !marcadas.has(m.mesa)) } }}
                                                    >
                                                        {displayMesaNombre(m.mesa)}
                                                    </button>
                                                ))}
                                            </div>
                                        ))}
                                    </div>
                                )}
                                <div className="vm-leyenda">
                                    <span><i className="vm-mesa vm-mesa--muestra" /> Se vende por silla</span>
                                    <span><i className="vm-mesa vm-mesa--muestra vm-mesa--completa" /> Solo mesa completa</span>
                                </div>
                            </div>
                        )}
                        {aviso && <p className={aviso.tipo === "ok" ? "vm-aviso vm-aviso--ok" : "vm-aviso vm-aviso--error"} role="status">{aviso.texto}</p>}
                    </>
                )}
            </Modal.Body>
            <Modal.Footer>
                <button type="button" className="btn btn-outline-secondary" onClick={onClose}>Cerrar</button>
                <button type="button" className="btn btn-primary" onClick={guardar} disabled={cargando || !!error || guardando}>
                    {guardando ? "Guardando…" : "Guardar"}
                </button>
            </Modal.Footer>
        </Modal>
    )
}
