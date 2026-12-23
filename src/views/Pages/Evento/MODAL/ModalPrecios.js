import React, { useState, useEffect } from "react";
import { Modal } from "react-bootstrap";
import { useDispatch, useSelector } from "react-redux";
import { setModal } from "StoreRedux/Slice/SuscritorSlice";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import { actualizarPrecios } from "utils/userQuery";
import { GuardarLocalidadGratis } from "utils/LocalidadGratisQuery";
import { esLocalidadGratis, maximoGratis } from "utils/localidadGratis";

// Campos de dinero que quedan en 0 cuando la localidad es gratis
const CAMPOS_GRATIS = ["precio_normal", "precio_discapacidad", "precio_tarjeta", "precio_descuento", "comision_boleto"];
const vacio = (v) => v === null || v === undefined || String(v).trim() === "";

const PreciosViews = () => {
    let usedispatch = useDispatch()
    let [spiner,setspiner]=useState(false)
    let valores = useSelector(state => state.SuscritorSlice.modal)
    let dispatch = useDispatch()
    const [precios, setPrecios] = useState({
        localidad:'',
        id_precios: '',
        precio_normal: '',
        precio_discapacidad: '',
        precio_tarjeta: '',
        precio_descuento: '',
        habilitar_cortesia: '',
        comision_boleto: '',
        mensaje_promocion: '',
    })
    // Localidad gratis: se guarda aparte (GuardarLocalidadGratis) porque necesita la migracion 2026-12-24-localidades-gratis.sql
    const [gratis, setGratis] = useState({ activa: false, max: "2" })
    const [gratisInicial, setGratisInicial] = useState({ activa: false, max: "2" })
    function cambiarGratis(activa) {
        setGratis({ ...gratis, activa })
        if (activa) setPrecios({ ...precios, ...Object.fromEntries(CAMPOS_GRATIS.map((c) => [c, "0"])) })
    }
    function handelchangeLocalidad(e) {
        setPrecios({
            ...precios,
            [e.name]: e.value,
        })
    }
    const avisoError = (message) => usedispatch(setToastes({ show: true, message, color: 'bg-danger', estado: "No se guardó" }))
    // Despues de los precios: la marca de gratis y el maximo por persona, solo si cambiaron
    async function guardarGratis() {
        const max = parseInt(gratis.max, 10)
        if (gratis.activa && !(max >= 1 && max <= 50)) return { success: false, message: "El máximo de boletos gratis por persona va de 1 a 50." }
        if (gratis.activa === gratisInicial.activa && String(gratis.max) === String(gratisInicial.max)) return { success: true }
        return GuardarLocalidadGratis(precios.id_precios, { codigoEvento: valores.estado.codigoEvento, gratis: gratis.activa, max_por_persona: max || 2 })
    }
    function Guardarboletos() {
        
        const { mensaje_promocion: _, ...preciosRequeridos } = precios
        // Un 0 es un valor valido (antes 0 == "" lo tomaba como vacio)
        if (Object.values(preciosRequeridos).some(vacio)) {
            usedispatch(setToastes({
                show: true,
                message: "Falta información por completar",
                color: 'bg-primary',
                estado: "Campos vacios"
            }))
            return
        } else {
            // El nombre se manda sin espacios sobrantes; si cambia, el servidor lo cambia en TODO (eventos, mapa, boletos) o avisa por que no pudo
            actualizarPrecios({ ...precios, localidad: String(precios.localidad || "").trim() }).then(async ouput => {
                if (ouput && ouput.success) {
                    let rGratis
                    try { rGratis = await guardarGratis() } catch (_e) { rGratis = { success: false } }
                    if (!rGratis || !rGratis.success) {
                        avisoError(`Los precios se guardaron, pero no la opción de localidad gratis: ${(rGratis && rGratis.message) || "inténtalo de nuevo."}`)
                        return
                    }
                    usedispatch(setToastes({ show: true, message: ouput.message || "Localidad actualizada", color: 'bg-success', estado: "Guardado" }))
                    dispatch(setModal({ nombre: "", estado: "" }))
                } else {
                    // Antes el modal se cerraba igual y no se sabia que no se guardo: ahora se queda abierto con el motivo
                    usedispatch(setToastes({ show: true, message: (ouput && ouput.message) || "No se pudo guardar los cambios", color: 'bg-danger', estado: "No se guardó" }))
                }
            }).catch(() => {
                usedispatch(setToastes({ show: true, message: "No se pudo guardar los cambios. Revisa tu conexión e inténtalo de nuevo.", color: 'bg-danger', estado: "No se guardó" }))
            })
        }

    }
    useEffect(() => {
        setPrecios({
            localidad: valores.estado.localidad,
            id_precios: valores.estado.id,
            precio_normal: valores.estado.precio_normal,
            precio_discapacidad: valores.estado.precio_discapacidad,
            precio_tarjeta: valores.estado.precio_tarjeta,
            precio_descuento: valores.estado.precio_descuento,
            habilitar_cortesia: valores.estado.habilitar_cortesia,
            comision_boleto: valores.estado.comision_boleto,
            mensaje_promocion: valores.estado.mensaje_promocion || '',
        })
        const inicial = { activa: esLocalidadGratis(valores.estado), max: String(maximoGratis(valores.estado)) }
        setGratis(inicial)
        setGratisInicial(inicial)
    }, [valores.nombre == "precios" ? true : false])
    const bloqueado = gratis.activa // con la localidad gratis los precios y la comision quedan en 0
    return (
        <>
            <Modal
                show={valores.nombre == "precios" ? true : false}


            >
                <Modal.Header>
                    <h5>Editar Precios </h5>
                    <button type="button" className="close"
                        onClick={() => dispatch(setModal({ nombre: "", estado: "" }))}>
                        ×
                    </button>
                </Modal.Header>
                <Modal.Body>
                    <div className="col-12">
                        <h3>Localidad:{valores.estado.localidad} </h3>
                        <div className="row">
                            <div className="d-flex flex-wrap col-12 col-md-6">
                                <label className="form-label">Nombre Localidad</label>
                                <div className="input-group mb-3">
                                    <div className="input-group-prepend">
                                        <span className="input-group-text">
                                            <i className="fa fa-map"></i>
                                        </span>
                                    </div>
                                    <input className="numero form-control " value={precios.localidad} name="localidad" maxLength={100} onChange={(e) => handelchangeLocalidad(e.target)} />
                                </div>
                                {String(precios.localidad || "").trim() !== String(valores.estado.localidad || "").trim() && (
                                    <small className="text-muted w-100 mb-2">
                                        Al cambiar el nombre, se cambia también en todos los eventos que usan esta localidad, en el mapa y en los boletos. No puede repetir el nombre de otra localidad.
                                    </small>
                                )}
                            </div>
                            <div className="d-flex flex-wrap col-12 col-md-6">
                                <label className="form-label">PRECIO NORMAL</label>
                                <div className="input-group mb-3">
                                    <div className="input-group-prepend">
                                        <span className="input-group-text">
                                            <i className="fa fa-usd"></i>
                                        </span>
                                    </div>
                                    <input className="numero form-control " value={precios.precio_normal} name="precio_normal" disabled={bloqueado} onChange={(e) => handelchangeLocalidad(e.target)} />
                                </div>
                            </div>
                            <div className="d-flex flex-wrap col-12 col-md-6">

                                <label className="form-label">PRECIO DISCAPACIDA</label>
                                <div className="input-group mb-3">
                                    <div className="input-group-prepend">
                                        <span className="input-group-text">
                                            <i className="fa fa-dollar"></i>
                                        </span>
                                    </div>
                                    <input className="numero form-control " value={precios.precio_discapacidad} name="precio_discapacidad" disabled={bloqueado} onChange={(e) => handelchangeLocalidad(e.target)} />
                                </div>
                            </div>
                        </div>
                        <div className="row">
                            <div className="d-flex flex-wrap mb-2 col-12 col-md-6">

                                <label >PRECIO TC/TD </label>
                                <div className="input-group mb-3">
                                    <div className="input-group-prepend">
                                        <span className="input-group-text">
                                            <i className="fa fa-dollar"></i>
                                        </span>
                                    </div>
                                    <input className="numero form-control " value={precios.precio_tarjeta} name="precio_tarjeta" disabled={bloqueado} onChange={(e) => handelchangeLocalidad(e.target)} />

                                </div>
                            </div>
                            <div className="d-flex flex-wrap mb-2 col-12 col-md-6">

                                <label >PRECIO DESCUENTO </label>
                                <div className="input-group mb-3">
                                    <div className="input-group-prepend">
                                        <span className="input-group-text">
                                            <i className="fa fa-dollar"></i>
                                        </span>
                                    </div>
                                    <input className="numero form-control" value={precios.precio_descuento} name="precio_descuento" disabled={bloqueado} onChange={(e) => handelchangeLocalidad(e.target)} />
                                </div>
                            </div>
                            <div className="d-flex flex-wrap mb-2 col-12 col-md-6 ">

                                <label >HABILITAR CORTESIA <small className="text-muted">(0 = no se muestra en la página)</small></label>
                                <div className="input-group mb-3">
                                    <div className="input-group-prepend">
                                        <span className="input-group-text">
                                            <i className="fa fa-dollar"></i>
                                        </span>
                                    </div>
                                    <input className="numero form-control " value={precios.habilitar_cortesia} name="habilitar_cortesia" onChange={(e) => handelchangeLocalidad(e.target)} />
                                </div>
                            </div>
                            <div className="d-flex flex-wrap mb-2 col-12 col-md-6">
                                <label> COMISION  </label>
                                <div className="input-group mb-3">
                                    <div className="input-group-prepend">
                                        <span className="input-group-text">
                                            <i className="fa fa-dollar"></i>
                                        </span>
                                    </div>
                                    <input className="numero form-control " value={precios.comision_boleto} name="comision_boleto" disabled={bloqueado} onChange={(e) => handelchangeLocalidad(e.target)} />
                                </div>
                            </div>
                            <div className="col-12 mb-3">
                                <div className="border rounded p-3" style={{ background: gratis.activa ? "#effbf3" : "#f8f9fa" }}>
                                    <label className="d-flex align-items-center gap-2 mb-1" style={{ cursor: "pointer", fontWeight: 600 }}>
                                        <input type="checkbox" checked={gratis.activa} onChange={(e) => cambiarGratis(e.target.checked)} />
                                        Localidad gratis
                                    </label>
                                    <small className="text-muted d-block mb-2">
                                        En la página se piden sin pagar con el botón <b>Obtener boletos gratis</b> (sin otras localidades en la misma compra) y llegan al correo. Precios y comisión quedan en $0.
                                    </small>
                                    {gratis.activa && (
                                        <div className="d-flex align-items-center gap-2 flex-wrap">
                                            <label className="mb-0" htmlFor="max-gratis">Máximo de boletos gratis por persona</label>
                                            <input id="max-gratis" type="number" min={1} max={50} className="form-control" style={{ width: 90 }}
                                                value={gratis.max} onChange={(e) => setGratis({ ...gratis, max: e.target.value })} />
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className="d-flex flex-wrap mb-2 col-12">
                                <label>DESCRIPCIÓN / MENSAJE PROMOCIONAL</label>
                                <div className="input-group mb-3">
                                    <div className="input-group-prepend">
                                        <span className="input-group-text">
                                            <i className="fa fa-comment"></i>
                                        </span>
                                    </div>
                                    <textarea
                                        className="form-control"
                                        rows={3}
                                        placeholder="Ej: Incluye consumición, acceso VIP, etc."
                                        value={precios.mensaje_promocion}
                                        name="mensaje_promocion"
                                        onChange={(e) => handelchangeLocalidad(e.target)}
                                    />
                                </div>
                            </div>
                        </div>



                    </div>

                </Modal.Body>
                <Modal.Footer>
                    <div className="d-flex align-items-center mx-auto " >
                        <button className="btn btn-success " onClick={Guardarboletos} >Actualizar</button>
                    </div>

                </Modal.Footer>
            </Modal>
        </>
    )

}

export default PreciosViews