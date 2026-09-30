import { useState } from "react"
import { Modal } from "react-bootstrap"
import { AxioBoleteria } from "utils/index"
import { LiberarAsientosAdmin } from "utils/LiberarAsientosAdminQuery"
import "./localidas.css"

// Candado solo de pantalla (asi se pidio explicitamente): evita que
// cualquiera con acceso al panel abra esto por accidente, pero el backend
// no vuelve a exigir esta contraseña -- protege contra el clic accidental,
// no contra alguien llamando al servicio directamente.
const CONTRASENA_LIBERAR = "Tickets**123"

// Mismas clases/colores que usan los demas mapas de sillas del proyecto
// (localidas.css): disponible verde, ocupado rojo, reservado amarillo.
// "Seleccionado para liberar" es propio de esta pantalla, se aplica encima
// por estilo en linea (no toca la clase "seleccionado" que en los demas
// mapas significa "el cliente lo eligio", que es un concepto distinto).
function claseEstado(estado) {
    return String(estado || "").toLowerCase()
}
function esDisponible(estado) {
    return claseEstado(estado) === "disponible"
}
function numeroDe(silla) {
    const partes = String(silla || "").split("-")
    return partes.length >= 3 ? partes[2] : silla
}

// Herramienta de admin (Evetoespecifico.js, pestaña Localidades): pone en
// Disponible asientos que quedaron Reservado/Ocupado -- por ejemplo una
// compra que nunca se completo o un error de asignacion -- para que se
// puedan volver a vender. Libera en lote: se seleccionan varios asientos y
// se confirma una sola vez antes de aplicar el cambio.
export default function ModalLiberarAsientos({ localidad, idLocalidad, idEspacio, onClose, onSuccess }) {
    const [pantalla, setPantalla] = useState("password") // password | cargando | mapa | confirmar | resultado
    const [claveIngresada, setClaveIngresada] = useState("")
    const [errorClave, setErrorClave] = useState("")
    const [filas, setFilas] = useState([])
    const [seleccionados, setSeleccionados] = useState(new Set())
    const [liberando, setLiberando] = useState(false)
    const [mensajeResultado, setMensajeResultado] = useState("")

    function verificarClave() {
        if (claveIngresada === CONTRASENA_LIBERAR) {
            setErrorClave("")
            cargarMapa()
        } else {
            setErrorClave("Contraseña incorrecta")
        }
    }

    async function cargarMapa() {
        setPantalla("cargando")
        setSeleccionados(new Set())
        try {
            const { data } = await AxioBoleteria.get("/api/v1/listar_localidades_id_espacio_descripcion/" + idEspacio)
            const items = (data.data || []).filter((x) => Number(x.id_localidades) === Number(idLocalidad))

            // Localidades tipo "mesa" (insertarLocalidades.js) guardan un modelo de
            // 3 niveles: fila (zona) -> mesa -> asientos. Varias mesas comparten el
            // MISMO valor de `fila` (su zona), asi que agrupar solo por `fila` (como
            // se hacia antes) mezclaba todas las mesas de una zona en un solo grupo
            // gigante -- por eso las mesas no salian separadas como las filas
            // normales (que si tienen un valor de `fila` unico por fila fisica).
            // Si el item tiene `mesa`, se agrupa por fila+mesa (una mesa = un grupo);
            // si no, se agrupa solo por fila (localidades tipo "fila", sin cambios).
            const filaMap = {}
            items.forEach((x) => {
                const tieneMesa = x.mesa !== null && x.mesa !== undefined && String(x.mesa).trim() !== ""
                const clave = tieneMesa ? `${x.fila || "—"}__mesa__${x.mesa}` : (x.fila || "—")
                const etiqueta = tieneMesa ? `Mesa ${x.mesa}` : (x.fila || "—")
                if (!filaMap[clave]) filaMap[clave] = { etiqueta, asientos: [] }
                filaMap[clave].asientos.push({
                    silla: x.silla,
                    estado: x.estado,
                    idsilla: Number(x.id ?? x.idsilla ?? x.id_silla ?? null),
                    cedula: x.cedula || "",
                    id_registraCompra: x.id_registraCompra ?? x.id_registra_compra ?? null,
                })
            })
            setFilas(Object.values(filaMap).map(({ etiqueta, asientos }) => ({ fila: etiqueta, asientos })))
        } catch (_e) {
            setFilas([])
        }
        setPantalla("mapa")
    }

    function toggleSilla(asiento) {
        if (esDisponible(asiento.estado)) return
        setSeleccionados((prev) => {
            const next = new Set(prev)
            if (next.has(asiento.idsilla)) next.delete(asiento.idsilla)
            else next.add(asiento.idsilla)
            return next
        })
    }

    const asientosSeleccionados = filas
        .flatMap((f) => f.asientos)
        .filter((a) => seleccionados.has(a.idsilla))

    async function confirmarLiberar() {
        setLiberando(true)
        const resp = await LiberarAsientosAdmin(Array.from(seleccionados))
        setLiberando(false)
        if (!resp.success) {
            setMensajeResultado(resp.message || "No se pudo liberar los asientos")
            setPantalla("resultado")
            return
        }
        const cantidad = resp.liberados?.length || 0
        setMensajeResultado(
            cantidad > 0
                ? `Se liberaron ${cantidad} asiento(s). Ya se pueden volver a vender.`
                : "No se libero ningun asiento (puede que ya estuvieran disponibles)."
        )
        setPantalla("resultado")
        onSuccess && onSuccess()
    }

    async function volverAlMapa() {
        await cargarMapa()
    }

    return (
        <Modal show onHide={onClose} centered size="lg">
            <Modal.Header closeButton>
                <Modal.Title>Liberar asientos — {localidad}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {pantalla === "password" && (
                    <div className="text-center py-3">
                        <p>Ingresa la contraseña para continuar</p>
                        <input
                            type="password"
                            className="form-control mx-auto mb-2"
                            style={{ maxWidth: 260 }}
                            value={claveIngresada}
                            onChange={(e) => setClaveIngresada(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && verificarClave()}
                            autoFocus
                        />
                        {errorClave && <p className="text-danger small">{errorClave}</p>}
                        <button className="btn btn-primary mt-2" onClick={verificarClave}>Ingresar</button>
                    </div>
                )}

                {pantalla === "cargando" && (
                    <div className="text-center py-4"><i className="fa fa-spinner fa-spin fa-2x"></i></div>
                )}

                {pantalla === "mapa" && (
                    <>
                        <div className="d-flex justify-content-between align-items-center flex-wrap mb-2">
                            <div className="small d-flex align-items-center flex-wrap">
                                <span className="d-inline-block rounded-circle mx-1" style={{ height: 12, width: 12, backgroundColor: "#198754" }}></span> Disponible
                                <span className="d-inline-block rounded-circle mx-1 ml-3" style={{ height: 12, width: 12, backgroundColor: "#dc3545" }}></span> Ocupado
                                <span className="d-inline-block rounded-circle mx-1 ml-3" style={{ height: 12, width: 12, backgroundColor: "#ffc107" }}></span> Reservado
                                <span className="d-inline-block rounded-circle mx-1 ml-3" style={{ height: 12, width: 12, backgroundColor: "#0d6efd" }}></span> Seleccionado para liberar
                            </div>
                            <span className="small font-weight-bold">{seleccionados.size} seleccionados</span>
                        </div>
                        <div className="section" style={{ maxHeight: 420, minHeight: 200, overflowY: "auto", overflowX: "auto" }}>
                            {filas.length === 0 ? (
                                <p className="text-muted text-center py-3">No se encontraron asientos para esta localidad.</p>
                            ) : (
                                <div className="row">
                                    {filas.map((f, i) => (
                                        <div className="d-flex flex-row justify-content-around px-3 p-1" key={"fila" + i}>
                                            <span disabled>
                                                <div className="d-flex mx-1 bg-primary text-white justify-content-center align-items-center rounded-pill px-1" style={{ height: 25, minWidth: 25 }}>
                                                    <span style={{ fontSize: "0.6em", whiteSpace: "nowrap" }}>{f.fila}</span>
                                                </div>
                                            </span>
                                            <div className="d-flex ml-3 flex-row px-1 justify-content-lg-center align-items-stretch" style={{ width: "100%" }}>
                                                {f.asientos.map((a, idx) => {
                                                    const marcada = seleccionados.has(a.idsilla)
                                                    return (
                                                        <div
                                                            key={"silla" + idx}
                                                            title={a.silla + (a.cedula ? " · " + a.cedula : "")}
                                                            onClick={() => toggleSilla(a)}
                                                            className={String(a.silla) + "  d-flex  " + claseEstado(a.estado) + "  rounded-5 sillasfila text-center  justify-content-center align-items-center"}
                                                            style={{
                                                                height: 20, width: 20, marginLeft: 1,
                                                                cursor: esDisponible(a.estado) ? "default" : "pointer",
                                                                ...(marcada ? { backgroundColor: "#0d6efd" } : {}),
                                                            }}
                                                        >
                                                            <div className="px-3 d-flex text-white justify-content-center">
                                                                <div className="d-flex justify-content-center">
                                                                    <span style={{ fontSize: "0.5em" }}>{numeroDe(a.silla)}</span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </>
                )}

                {pantalla === "confirmar" && (
                    <div>
                        <p>
                            <strong>¿Liberar {asientosSeleccionados.length} asiento(s)?</strong> Esto borra también el boleto
                            generado (si existe) para cada uno. No se puede deshacer.
                        </p>
                        <div style={{ maxHeight: 260, overflowY: "auto" }} className="border rounded p-2">
                            {asientosSeleccionados.map((a) => (
                                <div key={a.idsilla} className="small">
                                    {a.silla}{a.cedula ? ` — cédula ${a.cedula}` : ""}{a.id_registraCompra ? ` (compra #${a.id_registraCompra})` : ""}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {pantalla === "resultado" && (
                    <p className="text-center py-2">{mensajeResultado}</p>
                )}
            </Modal.Body>
            <Modal.Footer>
                {pantalla === "mapa" && (
                    <button
                        className="btn btn-danger"
                        disabled={seleccionados.size === 0}
                        onClick={() => setPantalla("confirmar")}
                    >
                        Liberar seleccionados ({seleccionados.size})
                    </button>
                )}
                {pantalla === "confirmar" && (
                    <>
                        <button className="btn btn-outline-secondary" disabled={liberando} onClick={() => setPantalla("mapa")}>Volver</button>
                        <button className="btn btn-danger" disabled={liberando} onClick={confirmarLiberar}>
                            {liberando ? "Liberando..." : "Sí, liberar"}
                        </button>
                    </>
                )}
                {pantalla === "resultado" && (
                    <button className="btn btn-primary" onClick={volverAlMapa}>Aceptar</button>
                )}
                <button className="btn btn-secondary" onClick={onClose}>Cerrar</button>
            </Modal.Footer>
        </Modal>
    )
}
