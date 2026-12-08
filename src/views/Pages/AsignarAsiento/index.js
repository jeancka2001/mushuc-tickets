import React, { useState, useEffect, useCallback, useMemo } from "react"
import { useParams } from "react-router-dom"
import { Modal } from "react-bootstrap"
import { Triangle } from "views/Components/Loadable/TriangleTicket";
import {
    ValidarLinkAsignacion,
    ObtenerMapaYVerificarAsiento,
    SeleccionarAsientoCliente,
    DeseleccionarAsientoCliente,
    CancelarAsignacionAsientos,
    ConfirmarAsignacionFinal,
    ObtenerConfiguracionLocalidad,
} from "utils/AsignacionAsientosQuery"
import icon from "assets/marca/mushuc-logo-blanco.png"
import "../../Components/MODAL/localidas.css"

// Misma franja azul de marca que usa el navbar del resto del sitio
// (Navbarindex/index.js), pero simplificada: esta pagina no tiene login ni
// menu (el link+token ya son la credencial), solo el logo centrado.
function FranjaAzul() {
    return (
        <nav className="navbar navbar-dark py-2 shadow-sm" style={{ backgroundColor: "#391f6f" }}>
            <div className="container-fluid d-flex justify-content-center">
                <img src={icon} alt="Mushuc Ticket" className="img-fluid" style={{ height: 55 }} />
            </div>
        </nav>
    )
}

// Imagen de referencia con los bloques bien separados, para el boton "Ver
// mapa". Por ahora es la misma para cualquier evento que use esta pagina --
// si mas adelante hace falta una distinta por evento, se puede scopear igual
// que EVENTOS_IMAGEN_BLOQUES en ModalCarritov.js, una vez el backend devuelva
// el codigoEvento (hoy no lo tiene disponible en esta pagina).
const IMAGEN_MAPA_BLOQUES = "https://inbox.send.ec/api/upload?file=image/whatsapp-image-1786811474936.jpg"

// Colores propios de ESTA pagina (a peticion explicita, distintos de la
// pagina de venta normal): ocupado y reservado en rojo (ambos significan "no
// disponible" para este cliente), seleccionado/mio en azul. Se aplican por
// estilo en linea en vez de tocar localidas.css, para no afectar el color
// que ya usa la pagina de venta ni el panel admin.
const COLOR_ESTADO = {
    disponible: "#198754",
    ocupado: "#dc3545",
    reservado: "#dc3545",
    mio: "#0d6efd",
}
function colorDeEstado(estado) {
    return COLOR_ESTADO[estado] || COLOR_ESTADO.disponible
}

function numeroDe(silla) {
    const partes = String(silla || "").split("-")
    return partes.length >= 3 ? partes[2] : silla
}

// Agrupa el mapa plano que devuelve el backend en filas, igual que
// mapath.localidadespecica en la pagina de venta ({ fila, asientos: [...] }).
function agruparPorFila(mapa) {
    const porFila = {}
    mapa.forEach((a) => {
        const key = a.fila
        if (!porFila[key]) porFila[key] = { fila: a.fila, asientos: [] }
        porFila[key].asientos.push(a)
    })
    return Object.values(porFila)
}

// Misma logica que Modallocalida.js (pagina de venta): la fila se alinea a
// la izquierda/derecha/centro segun lo configurado en el admin, y si
// "ordenSillas" esta activo para esa fila se invierte el orden visual.
function claseAlineacion(alineacionFilas, fila) {
    if (alineacionFilas[fila] === "izquierda") return "justify-content-start"
    if (alineacionFilas[fila] === "derecha") return "justify-content-end"
    return "justify-content-lg-center"
}
function asientosEnOrden(ordenSillasFilas, f) {
    return ordenSillasFilas[f.fila] ? [...f.asientos].reverse() : f.asientos
}

// Pagina publica (no requiere login, el link+token son la credencial) donde
// el cliente elige manualmente sus asientos para una localidad numerada.
// Ver plan-asignacion-asientos-usuarios.md.
const AsignarAsientoPage = () => {
    const { cedula, token } = useParams()

    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState("")
    const [localidades, setLocalidades] = useState([])
    const [localidadIdx, setLocalidadIdx] = useState(0)
    const [mapa, setMapa] = useState([])
    const [asientoParaConfirmar, setAsientoParaConfirmar] = useState(null)
    const [cargandoAccion, setCargandoAccion] = useState(false)
    const [avisoAccion, setAvisoAccion] = useState("")
    const [mostrarVerMapa, setMostrarVerMapa] = useState(false)
    const [mostrarConfirmarCancelar, setMostrarConfirmarCancelar] = useState(false)
    const [finalizado, setFinalizado] = useState(false)
    const [mensajeFinal, setMensajeFinal] = useState("")
    const [alineacionFilas, setAlineacionFilas] = useState({})
    const [ordenSillasFilas, setOrdenSillasFilas] = useState({})
    const [zoom, setZoom] = useState(1)
    const [mostrarAviso, setMostrarAviso] = useState(true)

    const localidadActual = localidades[localidadIdx]
    const filasAgrupadas = useMemo(() => agruparPorFila(mapa), [mapa])
    const seleccionadosEnLocalidad = mapa.filter((a) => a.estado === "mio").length
    const localidadCompleta = !!localidadActual && seleccionadosEnLocalidad >= Number(localidadActual.cantidad)
    const esUltimaLocalidad = localidadIdx === localidades.length - 1

    // Advierte antes de cerrar/recargar, pero NUNCA libera asientos desde aqui:
    // ese evento tambien se dispara por accidente (perder wifi, recargar sin
    // querer), y solo "Cancelar" (accion explicita dentro de la pagina) o el
    // vencimiento del hold pueden liberar. Mismo patron que ya usa el resto
    // del sitio (preguntarAntesDeSalir en Flasdeticket/index.js).
    useEffect(() => {
        function alertarSalida(e) {
            if (finalizado) return
            e.preventDefault()
            e.returnValue = ""
        }
        window.addEventListener("beforeunload", alertarSalida)
        return () => window.removeEventListener("beforeunload", alertarSalida)
    }, [finalizado])

    // Todas las paginas del sitio ocultan manualmente esta pantalla de carga
    // (definida en public/index.html, fuera de React) al montar -- sin esto
    // se queda visible debajo del contenido, mismo patron que usa
    // Compras/index.js y Flasdeticket/index.js.
    useEffect(() => {
        const superpuesto = document.getElementById("superpuesto")
        if (superpuesto) superpuesto.classList.add("d-none")
    }, [])

    useEffect(() => {
        async function cargar() {
            const resp = await ValidarLinkAsignacion(cedula, token)
            setCargando(false)
            if (!resp.success) {
                setError(resp.message || "Este link no es valido")
                return
            }
            setLocalidades(resp.localidades || [])
        }
        cargar()
    }, [cedula, token])

    const refrescarMapa = useCallback(async () => {
        if (!localidadActual) return
        const resp = await ObtenerMapaYVerificarAsiento(token, cedula, localidadActual.id_localidad)
        if (resp.success) setMapa(resp.mapa)
    }, [localidadActual, token, cedula])

    useEffect(() => {
        refrescarMapa()
    }, [refrescarMapa])

    useEffect(() => {
        if (!localidadActual) return
        ObtenerConfiguracionLocalidad(localidadActual.id_localidad).then((cfg) => {
            setAlineacionFilas(cfg.alineacion)
            setOrdenSillasFilas(cfg.ordenSillas)
        })
    }, [localidadActual])

    async function onClickAsiento(asiento) {
        if (asiento.estado === "ocupado" || asiento.estado === "reservado") return
        if (cargandoAccion) return

        if (asiento.estado === "mio") {
            setCargandoAccion(true)
            await DeseleccionarAsientoCliente(token, cedula, asiento.id)
            setCargandoAccion(false)
            await refrescarMapa()
            return
        }

        if (seleccionadosEnLocalidad >= Number(localidadActual.cantidad)) {
            setAvisoAccion("Ya seleccionaste el maximo de asientos para esta localidad")
            return
        }

        // Se verifica ESTE asiento puntual + se trae el mapa completo actualizado
        // justo en el momento del clic -- no hay actualizacion continua en segundo plano.
        setCargandoAccion(true)
        const resp = await ObtenerMapaYVerificarAsiento(token, cedula, localidadActual.id_localidad, asiento.id)
        setCargandoAccion(false)

        if (!resp.success) {
            setError(resp.message || "Este link ya no es valido")
            return
        }
        setMapa(resp.mapa)

        if (resp.asiento_clickeado && resp.asiento_clickeado.disponible) {
            const encontrado = resp.mapa.find((a) => a.id === asiento.id)
            setAsientoParaConfirmar(encontrado)
        } else {
            setAvisoAccion("Ese asiento ya no esta disponible, elige otro")
        }
    }

    async function confirmarSeleccion() {
        setCargandoAccion(true)
        const resp = await SeleccionarAsientoCliente(token, cedula, asientoParaConfirmar.id)
        setCargandoAccion(false)
        setAsientoParaConfirmar(null)
        if (!resp.success) {
            setAvisoAccion(resp.message || "Ese asiento ya no esta disponible")
        }
        await refrescarMapa()
    }

    function siguienteLocalidad() {
        setLocalidadIdx((i) => i + 1)
    }

    async function onCancelarCompra() {
        setCargandoAccion(true)
        const resp = await CancelarAsignacionAsientos(token, cedula)
        setCargandoAccion(false)
        setMostrarConfirmarCancelar(false)
        if (resp.success) {
            window.location.href = "/"
        } else {
            setAvisoAccion(resp.message || "No se pudo cancelar")
        }
    }

    async function onConfirmarTodo() {
        setCargandoAccion(true)
        const resp = await ConfirmarAsignacionFinal(token, cedula)
        setCargandoAccion(false)
        if (resp.success) {
            setFinalizado(true)
            setMensajeFinal(resp.message)
            setTimeout(() => {
                window.location.href = "/"
            }, 6000)
        } else {
            setAvisoAccion(resp.message || "No se pudo confirmar la asignacion")
        }
    }

    if (cargando) {
        return (
            <>
                <FranjaAzul />
                <div className="d-flex flex-column justify-content-center align-items-center" style={{ height: "calc(100vh - 71px)" }}>
                    <Triangle height="80" width="80" color="#4fa94d" ariaLabel="cargando" visible={true} />
                    <h5 className="mt-3">Cargando...</h5>
                </div>
            </>
        )
    }

    if (error) {
        return (
            <>
                <FranjaAzul />
                <div className="d-flex flex-column justify-content-center align-items-center text-center px-3" style={{ height: "calc(100vh - 71px)" }}>
                    <h4>{error}</h4>
                    <a href="/" className="btn btn-primary mt-3">Ir a la pagina principal</a>
                </div>
            </>
        )
    }

    if (finalizado) {
        return (
            <>
                <FranjaAzul />
                <div className="d-flex flex-column justify-content-center align-items-center text-center px-3" style={{ height: "calc(100vh - 71px)" }}>
                    <h4>Listo</h4>
                    <p>{mensajeFinal}</p>
                    <p className="text-muted">Vas a ser redirigido a la pagina principal...</p>
                </div>
            </>
        )
    }

    // El zoom escala el tamaño real de silla/badge en vez de usar CSS
    // transform:scale sobre el contenedor -- transform crea un "containing
    // block" nuevo para los hijos con position:sticky, lo que rompe la
    // columna de filas fija (ver mas abajo) y ademas, con transform-origin
    // centrado sobre un mapa mas ancho que la pantalla, hacia que la fila
    // se dibujara desplazada encima de las sillas en vez de al costado (el
    // bug que se veia en movil).
    const tamSilla = Math.round(20 * zoom)
    const tamBadge = Math.round(25 * zoom)
    const fuenteSilla = Math.max(7, Math.round(10 * zoom))
    const fuenteBadge = Math.max(7, Math.round(12 * zoom))

    return (
        <div style={{ backgroundColor: "#f4f5f7", minHeight: "100vh" }}>
            <FranjaAzul />
            <div className="container-fluid py-4">
                <div className="card shadow-sm border-0 mx-auto" style={{ maxWidth: 900, borderRadius: 16 }}>
                    <div className="card-body p-3 p-md-4">
                        {mostrarAviso && (
                            <div className="alert alert-warning position-relative pe-4 mb-3" style={{ fontSize: "0.85rem" }}>
                                <button
                                    type="button"
                                    className="btn-close position-absolute"
                                    style={{ top: 10, right: 10 }}
                                    aria-label="Cerrar aviso"
                                    onClick={() => setMostrarAviso(false)}
                                ></button>
                                <p className="mb-1" style={{ fontWeight: "bold" }}>🎟️ Selección de asientos</p>
                                <p className="mb-1">⚠️ Tiene UN SOLO INTENTO para seleccionar sus asientos. La selección se realiza únicamente mediante el link que le enviamos.</p>
                                <p className="mb-1">🟢 Seleccione solo las sillas verdes disponibles.</p>
                                <p className="mb-1">🗺️ Puede consultar el mapa del evento en el botón correspondiente.</p>
                                <p className="mb-1">🎟️ Seleccione la cantidad de asientos que desea y estos serán asignados automáticamente.</p>
                                <p className="mb-0">❗ Revise bien antes de seleccionar. Solo tendrá UNA OPORTUNIDAD.</p>
                            </div>
                        )}

                        <div className="d-flex justify-content-between align-items-center flex-wrap mb-1">
                            <h5 className="mb-0" style={{ fontWeight: "bold", color: "#391f6f" }}>
                                {localidadActual ? `${localidadActual.localidad_nombre} — ${seleccionadosEnLocalidad}/${localidadActual.cantidad} seleccionados` : ""}
                            </h5>
                            <div>
                                <button className="btn btn-outline-secondary btn-sm mx-1" onClick={() => setMostrarVerMapa(true)}>
                                    Ver mapa
                                </button>
                                <button className="btn btn-outline-danger btn-sm mx-1" onClick={() => setMostrarConfirmarCancelar(true)}>
                                    Cancelar compra
                                </button>
                            </div>
                        </div>

                        {localidades.length > 1 && (
                            <p className="text-muted small mb-2">Localidad {localidadIdx + 1} de {localidades.length}</p>
                        )}

                        <div className="d-flex justify-content-center align-items-center mb-2" style={{ gap: 8 }}>
                            <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.1).toFixed(2)))}
                                title="Alejar mapa"
                            >➖</button>
                            <span className="small text-muted">{Math.round(zoom * 100)}%</span>
                            <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.1).toFixed(2)))}
                                title="Acercar mapa"
                            >➕</button>
                        </div>

                        <div className="section border rounded-4 bg-white" style={{ maxHeight: 550, minHeight: 250, overflowY: "auto", overflowX: "auto" }}>
                            {/* Bootstrap ".row" es flex-wrap: eso obligaba a cada fila a caber
                                dentro del ancho de la pantalla (su "100%" se calculaba contra el
                                viewport, no contra el ancho real del mapa), asi que al hacer zoom
                                las sillas de mas a la izquierda quedaban fuera del area que se
                                podia scrollear. Con un div normal + width:max-content, el
                                contenedor crece al ancho real de la fila mas larga y el scroll
                                horizontal si alcanza todas las sillas. */}
                            <div className="py-2" style={{ width: "max-content", minWidth: "100%" }}>
                                {filasAgrupadas.map((f, i) => (
                                    <div className="d-flex flex-row px-3 p-1" key={"lista" + i}>
                                        {/* Columna de la fila fija a la izquierda (position:sticky): en
                                            movil, al mover el mapa de un lado a otro, la letra de la fila
                                            se queda siempre visible en el borde en vez de desaparecer junto
                                            con las sillas -- sigue bajando normalmente con el scroll vertical. */}
                                        <div className="d-flex align-items-center bg-white" style={{ position: "sticky", left: 0, zIndex: 2, paddingRight: 8 }}>
                                            <div className="d-flex bg-primary text-white justify-content-center align-items-center rounded-5" style={{ height: tamBadge, width: tamBadge, flexShrink: 0 }}>
                                                <span style={{ fontSize: fuenteBadge }}>{f.fila}</span>
                                            </div>
                                        </div>
                                        <div className={"d-flex flex-row px-1 align-items-stretch " + claseAlineacion(alineacionFilas, f.fila)} style={{ width: "100%" }}>
                                            {asientosEnOrden(ordenSillasFilas, f).map((a, index) => (
                                                <div key={"silla" + index}
                                                    className={String(a.silla) + "  d-flex  rounded-5 sillasfila text-center  justify-content-center align-items-center"}
                                                    style={{
                                                        height: tamSilla, width: tamSilla, marginLeft: 1, flexShrink: 0,
                                                        backgroundColor: colorDeEstado(a.estado),
                                                        cursor: a.estado === "ocupado" || a.estado === "reservado" ? "not-allowed" : "pointer",
                                                    }}
                                                    title={a.silla}
                                                    onClick={() => onClickAsiento(a)}>
                                                    <div className="px-3 d-flex text-white justify-content-center">
                                                        <div className="d-flex justify-content-center">
                                                            <span style={{ fontSize: fuenteSilla }}>{numeroDe(a.silla)}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="d-flex justify-content-center align-items-center flex-wrap mt-3" style={{ gap: 10 }}>
                            <span className="d-flex align-items-center"><div className="d-inline-block rounded-5 mx-1" style={{ height: 16, width: 16, backgroundColor: colorDeEstado("disponible") }}></div> Disponible</span>
                            <span className="d-flex align-items-center"><div className="d-inline-block rounded-5 mx-1" style={{ height: 16, width: 16, backgroundColor: colorDeEstado("mio") }}></div> Tuyo</span>
                            <span className="d-flex align-items-center"><div className="d-inline-block rounded-5 mx-1" style={{ height: 16, width: 16, backgroundColor: colorDeEstado("reservado") }}></div> Reservado</span>
                            <span className="d-flex align-items-center"><div className="d-inline-block rounded-5 mx-1" style={{ height: 16, width: 16, backgroundColor: colorDeEstado("ocupado") }}></div> Ocupado</span>
                        </div>

                        <div className="d-flex justify-content-center mt-4">
                            {localidadCompleta && !esUltimaLocalidad && (
                                <button className="btn btn-primary" onClick={siguienteLocalidad}>Siguiente localidad</button>
                            )}
                            {localidadCompleta && esUltimaLocalidad && (
                                <button className="btn btn-success" disabled={cargandoAccion} onClick={onConfirmarTodo}>
                                    Asignar asientos
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Modal: confirmar/cancelar un asiento (paso 2.3.2 del plan) */}
            <Modal show={!!asientoParaConfirmar} onHide={() => setAsientoParaConfirmar(null)} centered>
                <Modal.Body className="text-center">
                    <h5>Asiento {asientoParaConfirmar?.silla}</h5>
                    <p className="text-muted">Fila {asientoParaConfirmar?.fila}</p>
                    <button className="btn btn-success mx-1" disabled={cargandoAccion} onClick={confirmarSeleccion}>Confirmar</button>
                    <button className="btn btn-outline-secondary mx-1" onClick={() => setAsientoParaConfirmar(null)}>Cancelar</button>
                </Modal.Body>
            </Modal>

            {/* Modal: ver mapa en solo lectura */}
            <Modal show={mostrarVerMapa} onHide={() => setMostrarVerMapa(false)} centered size="lg">
                <Modal.Header closeButton>
                    <Modal.Title>Mapa</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <div className="text-center mb-3">
                        <img src={IMAGEN_MAPA_BLOQUES} alt="Mapa con division por bloques" className="img-fluid rounded-4" />
                    </div>
                    <div style={{ maxHeight: 500, overflowY: "auto", overflowX: "auto" }}>
                        {filasAgrupadas.map((f, i) => (
                            <div className="d-flex flex-row px-3 p-1" key={"vermapa" + i}>
                                <div className="d-flex align-items-center bg-white" style={{ position: "sticky", left: 0, zIndex: 2, paddingRight: 8 }}>
                                    <div className="d-flex bg-primary text-white justify-content-center align-items-center rounded-5" style={{ height: 25, width: 25, flexShrink: 0 }}>
                                        <span style={{ fontSize: "0.5em" }}>{f.fila}</span>
                                    </div>
                                </div>
                                <div className={"d-flex flex-row px-1 align-items-stretch " + claseAlineacion(alineacionFilas, f.fila)} style={{ width: "100%" }}>
                                    {asientosEnOrden(ordenSillasFilas, f).map((a, index) => (
                                        <div key={"vermapasilla" + index}
                                            className="rounded-5 sillasfila text-center d-flex justify-content-center align-items-center"
                                            style={{ height: 20, width: 20, marginLeft: 1, cursor: "default", backgroundColor: colorDeEstado(a.estado) }}
                                            title={a.silla}>
                                            <span style={{ fontSize: "0.5em", color: "#fff" }}>{numeroDe(a.silla)}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="text-end mt-3">
                        <button className="btn btn-secondary" onClick={() => setMostrarVerMapa(false)}>Cerrar</button>
                    </div>
                </Modal.Body>
            </Modal>

            {/* Confirmacion de cancelar toda la compra */}
            <Modal show={mostrarConfirmarCancelar} onHide={() => setMostrarConfirmarCancelar(false)} centered>
                <Modal.Body className="text-center">
                    <h5>¿Seguro que quieres cancelar?</h5>
                    <p className="text-muted">Vas a perder los asientos que hayas seleccionado.</p>
                    <button className="btn btn-danger mx-1" disabled={cargandoAccion} onClick={onCancelarCompra}>Si, cancelar</button>
                    <button className="btn btn-outline-secondary mx-1" onClick={() => setMostrarConfirmarCancelar(false)}>Volver</button>
                </Modal.Body>
            </Modal>

            {/* Aviso simple (asiento ya no disponible, limite alcanzado, etc.) */}
            <Modal show={!!avisoAccion} onHide={() => setAvisoAccion("")} centered>
                <Modal.Body className="text-center">
                    <p>{avisoAccion}</p>
                    <button className="btn btn-primary" onClick={() => setAvisoAccion("")}>Entendido</button>
                </Modal.Body>
            </Modal>
        </div>
    )
}

export default AsignarAsientoPage
