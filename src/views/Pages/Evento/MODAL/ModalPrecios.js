import React, { useState, useEffect } from "react";
import { Modal } from "react-bootstrap";
import { useDispatch, useSelector } from "react-redux";
import { setModal } from "StoreRedux/Slice/SuscritorSlice";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import { actualizarPrecios } from "utils/userQuery";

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
    function handelchangeLocalidad(e) {
        setPrecios({
            ...precios,
            [e.name]: e.value,
        })
    }
    function Guardarboletos() {
        
        const { mensaje_promocion: _, ...preciosRequeridos } = precios
        if (Object.values(preciosRequeridos).some(e => e == "")) {
            usedispatch(setToastes({
                show: true,
                message: "Falta información por completar",
                color: 'bg-primary',
                estado: "Campos vacios"
            }))
            return
        } else {
            // El nombre se manda sin espacios sobrantes; si cambia, el servidor lo cambia en TODO (eventos, mapa, boletos) o avisa por que no pudo
            actualizarPrecios({ ...precios, localidad: String(precios.localidad || "").trim() }).then(ouput => {
                if (ouput && ouput.success) {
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
    }, [valores.nombre == "precios" ? true : false])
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
                                    <input className="numero form-control " value={precios.precio_normal} name="precio_normal" onChange={(e) => handelchangeLocalidad(e.target)} />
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
                                    <input className="numero form-control " value={precios.precio_discapacidad} name="precio_discapacidad" onChange={(e) => handelchangeLocalidad(e.target)} />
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
                                    <input className="numero form-control " value={precios.precio_tarjeta} name="precio_tarjeta" onChange={(e) => handelchangeLocalidad(e.target)} />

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
                                    <input className="numero form-control" value={precios.precio_descuento} name="precio_descuento" onChange={(e) => handelchangeLocalidad(e.target)} />
                                </div>
                            </div>
                            <div className="d-flex flex-wrap mb-2 col-12 col-md-6 ">

                                <label >HABILITAR CORTESIA </label>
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
                                    <input className="numero form-control " value={precios.comision_boleto} name="comision_boleto" onChange={(e) => handelchangeLocalidad(e.target)} />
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