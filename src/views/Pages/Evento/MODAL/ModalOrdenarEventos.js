import { useEffect, useMemo, useState } from "react"
import { Modal } from "react-bootstrap"
import { ActualizarOrdenEventos } from "utils/Querypanel"

const ESTADOS_PAGINA = ["ACTIVO", "PROXIMO", "PROCESO", "CANCELADO", "FINALIZADO"]

// Deja el orden manual guardado en dos listas independientes -- la pagina
// (publica/admin, agrupada por estado) y el bot de WhatsApp (agrupado por
// botNumber, no por estado) -- porque asi lo pidio el admin explicitamente:
// un orden para la pagina y "aparte" otro para el bot.
export default function ModalOrdenarEventos({ eventos, onClose, onSuccess }) {
    const [tipo, setTipo] = useState("pagina") // pagina | bot
    const [estadoFiltro, setEstadoFiltro] = useState("ACTIVO")
    const [lista, setLista] = useState([])
    const [guardando, setGuardando] = useState(false)
    const [mensaje, setMensaje] = useState("")

    const eventosDelTipo = useMemo(() => {
        if (tipo === "bot") return eventos
        return eventos.filter((e) => String(e.estado || "").toUpperCase() === estadoFiltro)
    }, [eventos, tipo, estadoFiltro])

    useEffect(() => {
        setLista(eventosDelTipo)
        setMensaje("")
    }, [eventosDelTipo])

    function moverArriba(idx) {
        if (idx === 0) return
        setLista((prev) => {
            const next = [...prev]
                ;[next[idx - 1], next[idx]] = [next[idx], next[idx - 1]]
            return next
        })
    }

    function moverAlInicio(idx) {
        if (idx === 0) return
        setLista((prev) => {
            const next = [...prev]
            const [item] = next.splice(idx, 1)
            next.unshift(item)
            return next
        })
    }

    async function guardar() {
        setGuardando(true)
        const resp = await ActualizarOrdenEventos(tipo, lista.map((e) => e.codigoEvento))
        setGuardando(false)
        if (!resp.success) {
            setMensaje(resp.message || "No se pudo guardar el orden")
            return
        }
        setMensaje("Orden guardado correctamente")
        onSuccess && onSuccess()
    }

    return (
        <Modal show onHide={onClose} centered size="lg">
            <Modal.Header closeButton>
                <Modal.Title>Ordenar eventos</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <div className="d-flex justify-content-center mb-3" style={{ gap: 8 }}>
                    <button
                        className={"btn btn-sm " + (tipo === "pagina" ? "btn-primary" : "btn-outline-secondary")}
                        onClick={() => setTipo("pagina")}
                    >
                        Orden en la página
                    </button>
                    <button
                        className={"btn btn-sm " + (tipo === "bot" ? "btn-primary" : "btn-outline-secondary")}
                        onClick={() => setTipo("bot")}
                    >
                        Orden en el bot
                    </button>
                </div>

                {tipo === "pagina" && (
                    <div className="d-flex justify-content-center mb-3" style={{ gap: 6 }}>
                        {ESTADOS_PAGINA.map((e) => (
                            <button
                                key={e}
                                className={"btn btn-sm " + (estadoFiltro === e ? "btn-dark" : "btn-outline-dark")}
                                onClick={() => setEstadoFiltro(e)}
                            >
                                {e}
                            </button>
                        ))}
                    </div>
                )}

                {mensaje && <p className="text-center small">{mensaje}</p>}

                <div style={{ maxHeight: 420, overflowY: "auto" }}>
                    {lista.length === 0 ? (
                        <p className="text-muted text-center py-3">No hay eventos para ordenar aquí.</p>
                    ) : (
                        lista.map((e, idx) => (
                            <div key={e.codigoEvento} className="d-flex align-items-center border rounded p-2 mb-1">
                                <span className="text-muted mr-2" style={{ width: 24 }}>{idx + 1}</span>
                                <div className="flex-grow-1">
                                    <div>{e.nombreConcierto}</div>
                                    <small className="text-muted">{e.codigoEvento} · {e.estado}</small>
                                </div>
                                <button
                                    className="btn btn-sm btn-outline-secondary mr-1"
                                    disabled={idx === 0}
                                    title="Subir una posición"
                                    onClick={() => moverArriba(idx)}
                                >⬆</button>
                                <button
                                    className="btn btn-sm btn-outline-primary"
                                    disabled={idx === 0}
                                    title="Subir hasta arriba"
                                    onClick={() => moverAlInicio(idx)}
                                >⤒</button>
                            </div>
                        ))
                    )}
                </div>
            </Modal.Body>
            <Modal.Footer>
                <button className="btn btn-primary" disabled={guardando || lista.length === 0} onClick={guardar}>
                    {guardando ? "Guardando..." : "Guardar orden"}
                </button>
                <button className="btn btn-secondary" onClick={onClose}>Cerrar</button>
            </Modal.Footer>
        </Modal>
    )
}
