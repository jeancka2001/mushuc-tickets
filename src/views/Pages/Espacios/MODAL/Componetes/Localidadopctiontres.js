import React, { useEffect, useState } from "react"
import {  AptualizarLocalida } from "utils/Querypanel"
import { GuardarLocalidad } from "utils/LocalidadesQuery/index.js"
import { Modal, ProgressBar, OverlayTrigger, Tooltip, Button } from "react-bootstrap"
import { useDispatch } from "react-redux"
import { setToastes } from "StoreRedux/Slice/ToastSlice"
import { boleteriaAxios } from "utils/index"
const TabtresView = (props) => {
    let usedispatch = useDispatch()
    const { datalocalidad, espacioname, SetDataloca } = props
    const [inputdisable, setdisable] = useState(false)
    const [localidaname, setLocalidad] = useState({
        nombre: '',
        description: '',
        cantidad: '',
        info: [],
        inicio: '',
        doble_boleto: false,
        factor_boletos: 1,
        id: '',
        cantidad_bloqueada: false,
        mensaje_promocion: '',
    })
    const obtenerFactorSeguro = () => {
        const parsed = Number(localidaname.factor_boletos)
        return Number.isFinite(parsed) && parsed > 1 ? Math.floor(parsed) : 1
    }
    function handelchangelocalidad(e) {
        setLocalidad({
            ...localidaname,
            [e.name]: e.value
        })
    }
    async function Actualiza() {
        if (localidaname.id != "" && localidaname.nombre != "" && localidaname.cantidad != "" && localidaname.inicio != "") {
            try {
                setdisable(true)
                const factorSeguro = obtenerFactorSeguro()
                const nombreLocalidad = String(localidaname.nombre || '').trim()
                const descripcionLocalidad = String(localidaname.description || '').trim()
                const mensajePromocion = String(localidaname.mensaje_promocion || '').trim()
                const actualiza = await AptualizarLocalida({ 
                    "id": localidaname.id, 
                    "espacio":  espacioname.nombre.trim(), 
                    "descripcion": descripcionLocalidad, 
                    "nombre": nombreLocalidad, 
                    "cantidad_bloqueada": localidaname.cantidad_bloqueada ? 1 : 0,
                    "mensaje_promocion": mensajePromocion,
                    "mesas_array": JSON.stringify({ Typo: 'correlativo', datos: { cantidad: localidaname.cantidad, inicio: localidaname.inicio, info: localidaname.info, doble_boleto: factorSeguro > 1, factor_boletos: factorSeguro, cantidad_bloqueada: localidaname.cantidad_bloqueada ? 1 : 0, mensaje_promocion: mensajePromocion } }) 
                })
                if (actualiza.success) {
                    SetDataloca({
                        typo: '',
                        nombre: '',
                        description: '',
                        id: '',
                        array: ''
                    })
                    setLocalidad({
                        nombre: '',
                        description: '',
                        cantidad: 0,
                        inicio: 0,
                        doble_boleto: false,
                        factor_boletos: 1,
                        id: '',
                        cantidad_bloqueada: false,
                        mensaje_promocion: '',
                    })
                    setdisable(false)
                    usedispatch(setToastes({ show: true, message: `Localidad actualizada correctamente. Factor aplicado: x${factorSeguro}`, color: 'bg-success', estado: 'Datos Actualizados' }))
                } else {
                    // BUG FIX: si actualiza.success era false (sin lanzar excepcion) no
                    // pasaba nada visible y el boton quedaba deshabilitado para siempre.
                    console.error('[Actualiza correlativo] AptualizarLocalida fallo:', actualiza)
                    setdisable(false)
                    usedispatch(setToastes({ show: true, message: actualiza?.message || 'No se pudo actualizar la localidad. Revisa la consola para mas detalle.', color: 'bg-danger', estado: 'Error' }))
                }
            } catch (error) {
                console.error('[Actualiza correlativo] error inesperado:', error)
                usedispatch(setToastes({ show: true, message: 'Hubo un error intente de nuevo', color: 'bg-danger', estado: 'Error' }))
                setdisable(false)
            }

        } else {
            usedispatch(setToastes({ show: true, message: 'Compete todos los campo', color: 'bg-warning', estado: 'Campos vacíos' }))

        }
    }
    async function Guardar() {
       
        if (localidaname.nombre != "" && localidaname.description != "" && localidaname.cantidad != "" && localidaname.inicio != "") {
            const nombreLocalidad = String(localidaname.nombre || '').trim()
            const descripcionLocalidad = String(localidaname.description || '').trim()
            const mensajePromocion = String(localidaname.mensaje_promocion || '').trim()
            // BUG FIX: `localidaname` es el estado local del formulario (la localidad NUEVA
            // que se esta creando), no el espacio -- su `id` siempre es ''. El chequeo de
            // nombre repetido debe ir scoped al espacio real, que llega en `espacioname`.
            // Con id_espacio='' el backend caia al chequeo GLOBAL (todas las localidades
            // de todos los espacios) y bloqueaba nombres comunes (General, VIP, etc.) que
            // ya existian en OTRO espacio, aunque no existieran en este.
            console.log('[DEBUG] Enviando check nombre:', { nombre: nombreLocalidad, id_espacio: espacioname.id })
            const nombre = await boleteriaAxios.post("Boleteria/localidades", { nombre: nombreLocalidad, id_espacio: espacioname.id })
            console.log('[DEBUG] Respuesta check nombre:', nombre.data)
            if (nombre.data.estado) {
                usedispatch(setToastes({ show: true, message: 'El nombre de la localidad ya existe', color: 'bg-danger', estado: 'Nombre existente' }))
                return
            }
            try {
                setdisable(true)
                const factorSeguro = obtenerFactorSeguro()
                const guardar = await GuardarLocalidad({ 
                    "espacio":  espacioname.nombre.trim(), 
                    "id_espacio": espacioname.id, 
                    "descripcion": descripcionLocalidad, 
                    "nombre": nombreLocalidad,
                    "cantidad_bloqueada": localidaname.cantidad_bloqueada ? 1 : 0,
                    "mensaje_promocion": mensajePromocion,
                    "mesas_array": JSON.stringify({ Typo: 'correlativo', datos: { cantidad: localidaname.cantidad, inicio: localidaname.inicio, info: [], doble_boleto: factorSeguro > 1, factor_boletos: factorSeguro, cantidad_bloqueada: localidaname.cantidad_bloqueada ? 1 : 0, mensaje_promocion: mensajePromocion } }) 
                })
                if (guardar.success) {
                    SetDataloca({
                        typo: '',
                        nombre: '',
                        description: '',
                        id: '',
                        array: ''
                    })
                    setLocalidad({
                        nombre: '',
                        description: '',
                        id: '',
                        cantidad: '',
                        inicio: '',
                        doble_boleto: false,
                        factor_boletos: 1,
                        cantidad_bloqueada: false,
                        mensaje_promocion: '',
                    })
                    setdisable(false)
                    usedispatch(setToastes({ show: true, message: `Localidad creada correctamente. Factor aplicado: x${factorSeguro}`, color: 'bg-success', estado: 'Datos guadados' }))
                } else {
                    // BUG FIX: si guardar.success era false (sin lanzar excepcion), no
                    // pasaba nada visible y el boton quedaba deshabilitado para siempre.
                    console.error('[Guardar correlativo] GuardarLocalidad fallo:', guardar)
                    setdisable(false)
                    usedispatch(setToastes({ show: true, message: guardar?.message || guardar?.error?.message || 'No se pudo guardar la localidad. Revisa la consola para mas detalle.', color: 'bg-danger', estado: 'Error' }))
                }

            } catch (error) {
                setdisable(false)
                console.error('[Guardar correlativo] error inesperado:', error)
                usedispatch(setToastes({ show: true, message: 'Hubo un error intente de nuevo mas tarde', color: 'bg-danger', estado: 'Error' }))
            }
        } else {
            usedispatch(setToastes({ show: true, message: 'complete todos los campos requeridos', color: 'bg-warning', estado: 'Advertencia' }))
        }
    }
    useEffect(() => {
        if (datalocalidad.typo == "correlativo") {
            setLocalidad({
                nombre: datalocalidad.nombre,
                description: datalocalidad.description,
                id: datalocalidad.id,
                cantidad: datalocalidad.array.cantidad ? datalocalidad.array.cantidad : '',
                inicio: datalocalidad.array.inicio ? datalocalidad.array.inicio : '',
                doble_boleto: !!datalocalidad.array.doble_boleto,
                factor_boletos: Number(datalocalidad.array.factor_boletos || (datalocalidad.array.doble_boleto ? 2 : 1)),
                cantidad_bloqueada: !!(datalocalidad.array.cantidad_bloqueada || datalocalidad.cantidad_bloqueada),
                mensaje_promocion: datalocalidad.array.mensaje_promocion || datalocalidad.mensaje_promocion || '',
            })
        }
    }, [datalocalidad])
    return (<>
        <div className="d-flex flex-column">
            <div className='row col-12 pt-2'>
                <div className="col-sm-5">
                    <div className="card">
                        <div className="card-body">
                            <div className="row">
                                <div className="col-sm-12">
                                    <label className="form-label"><b>Nombre</b></label>
                                    <div className="input-group mb-3">
                                        <div className="input-group-prepend">
                                            <span className="input-group-text"><i className="fa fa-bookmark"></i></span>
                                        </div>
                                        <input type="text" className="form-control" id="nombre" name="nombre"
                                            value={localidaname.nombre}
                                            onChange={(e) => handelchangelocalidad(e.target)}
                                            placeholder="Ingrese el nombre del espacio" />
                                    </div>
                                </div>
                            </div>

                            <div className="row">
                                <div className="col-sm-12">
                                    <label className="form-label"><b>Descripción</b></label>
                                    <div className="input-group mb-3">
                                        <div className="input-group-prepend">
                                            <span className="input-group-text"><i className="fas fa-quote-right"></i></span>
                                        </div>
                                        <input type="text" className="form-control" id="descripcion" name="description"
                                            value={localidaname.description}
                                            onChange={(e) => handelchangelocalidad(e.target)}
                                            placeholder="Ingresa una descripción de la seccion" />

                                    </div>
                                </div>
                            </div>
                            <div className="d-flex text-end row">
                                {datalocalidad.typo == "correlativo" ?
                                    <button className="btn btn-primary col-12" onClick={Actualiza}>Actualizar</button> : ''}
                                {inputdisable ?
                                    <button className="btn btn-primary" disabled={true} >
                                        <span className="spinner-grow spinner-grow-sm" role="status" aria-hidden="true"></span>
                                        Guardando</button>
                                    : ''

                                }
                                {!inputdisable ? <button className="btn btn-success col-12" onClick={Guardar}>Guardar</button> : ''}
                            </div>
                        </div>
                    </div>
                </div>
                <div className=" col-sm-7 row">
                    <div className="col-sm-6">
                        <label className="form-label"><b>Cantidad de asientos</b></label>
                        <div className="input-group mb-3">
                            <div className="input-group-prepend">
                                <span className="input-group-text"><i className="fa fa-bookmark"></i></span>
                            </div>
                            <input type="number" className="form-control"
                                name="cantidad"
                                value={localidaname.cantidad}
                                onChange={(e) => handelchangelocalidad(e.target)}
                                id="cantidad" placeholder="100" />
                        </div>
                    </div>

                    <div className="col-sm-6">
                        <label className="form-label"><b>Primer número</b></label>
                        <div className="input-group mb-3">
                            <div className="input-group-prepend">
                                <span className="input-group-text"><i className="fa fa-bookmark"></i></span>
                            </div>
                            <input type="number" className="form-control"
                                name="inicio"
                                value={localidaname.inicio}
                                onChange={(e) => handelchangelocalidad(e.target)}
                                id="inicio" placeholder="100" />
                        </div>
                    </div>
                    <div className="col-sm-12 mt-2">
                        <div className="d-flex align-items-center justify-content-between mb-2 p-2 rounded" style={{ background: obtenerFactorSeguro() > 1 ? '#e8fff1' : '#fff8e6', border: `1px solid ${obtenerFactorSeguro() > 1 ? '#9ee0b4' : '#f3d48d'}` }}>
                            <div>
                                <strong>Estado de modalidad:</strong>
                            </div>
                            <span className={`badge ${obtenerFactorSeguro() > 1 ? 'bg-success' : 'bg-secondary'}`}>
                                {obtenerFactorSeguro() > 1 ? `PROMO ACTIVA (x${obtenerFactorSeguro()})` : 'SIMPLE (x1)'}
                            </span>
                        </div>
                        <div className="row g-2 align-items-center">
                            <div className="col-sm-6">
                                <label className="form-label mb-1" htmlFor="factor_boletos">
                                    Cantidad de entradas por 1 precio
                                </label>
                                <input
                                    className="form-control"
                                    type="number"
                                    id="factor_boletos"
                                    min={1}
                                    step={1}
                                    name="factor_boletos"
                                    value={localidaname.factor_boletos}
                                    onChange={(e) => {
                                        const next = Number(e.target.value)
                                        const factor = Number.isFinite(next) && next > 1 ? Math.floor(next) : 1
                                        setLocalidad({
                                            ...localidaname,
                                            factor_boletos: factor,
                                            doble_boleto: factor > 1,
                                        })
                                    }}
                                />
                            </div>
                            <div className="col-sm-6">
                                <div className="form-check form-switch mt-4">
                            <input
                                className="form-check-input"
                                type="checkbox"
                                id="dobleBoletoSwitch"
                                checked={obtenerFactorSeguro() > 1}
                                onChange={(e) => {
                                    const checked = e.target.checked
                                    const factor = checked ? Math.max(2, obtenerFactorSeguro()) : 1
                                    setLocalidad({
                                        ...localidaname,
                                        doble_boleto: factor > 1,
                                        factor_boletos: factor,
                                    })
                                }}
                            />
                            <label className="form-check-label" htmlFor="dobleBoletoSwitch">
                                Activar promoción por factor
                            </label>
                        </div>
                            </div>
                        </div>
                        <small className="text-muted d-block mt-1">
                            Factor aplicado actualmente: {obtenerFactorSeguro()} asiento(s) por cada 1 precio vendido.
                        </small>
                        <div className="mt-3 p-3 border rounded" style={{ background: '#f0f8ff' }}>
                            <div className="row g-2">
                                <div className="col-sm-12">
                                    <div className="form-check form-switch">
                                        <input
                                            className="form-check-input"
                                            type="checkbox"
                                            id="cantidadBloqueadaSwitch"
                                            checked={!!localidaname.cantidad_bloqueada}
                                            onChange={(e) => {
                                                setLocalidad({
                                                    ...localidaname,
                                                    cantidad_bloqueada: e.target.checked,
                                                })
                                            }}
                                        />
                                        <label className="form-check-label" htmlFor="cantidadBloqueadaSwitch">
                                            Restringir cantidad: Solo permitir exactamente {obtenerFactorSeguro()} entradas por compra
                                        </label>
                                    </div>
                                    <small className="text-muted d-block mt-1">
                                        Si activas esto, los clientes solo podrán comprar exactamente {obtenerFactorSeguro()} entradas de una vez para esta promoción.
                                    </small>
                                </div>
                                <div className="col-sm-12 mt-2">
                                    <label className="form-label"><b>Mensaje de promoción (opcional)</b></label>
                                    <textarea
                                        className="form-control"
                                        id="mensaje_promocion"
                                        name="mensaje_promocion"
                                        rows="3"
                                        placeholder="Ej: Aprovecha esta oferta especial: compra 2 entradas al precio de 1"
                                        value={localidaname.mensaje_promocion}
                                        onChange={(e) => {
                                            setLocalidad({
                                                ...localidaname,
                                                mensaje_promocion: e.target.value,
                                            })
                                        }}
                                        maxLength={250}
                                    ></textarea>
                                    <small className="text-muted d-block mt-1">
                                        Este mensaje aparecerá cuando los clientes seleccionen esta localidad ({localidaname.mensaje_promocion.length}/250)
                                    </small>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className={"container-fluid col-sm-12 "} >

                <div className=' d-flex flex-wrap '>
                    <div className='col-3'>
                        <h3>
                            {localidaname.nombre}
                        </h3>
                    </div>
                    <div className='col-7'>
                        <ProgressBar
                            style={{ height: '40px' }}
                        >
                            <ProgressBar variant="danger" now={0} key={1} />
                            <ProgressBar variant="success" label={localidaname.cantidad} now={parseInt(localidaname.cantidad)} key={2} />
                        </ProgressBar>
                    </div>
                    {/*<div className='col-2'>
               <button className='btn btn-primary' ><i className='fa fa-edit'></i> </button>
               </div>*/}
                </div>
                {/* <div className='d-flex flex-wrap'>
               <div className='col-3'>
                   <h3>
                       Vip 
                   </h3>
               </div>
               <div className='col-7'>
               <ProgressBar 
               style={{height:'40px'}}
               >                  
                   <ProgressBar variant="danger"  now={50} key={1} />
                   <ProgressBar  variant="success" label={"500 "} now={450} key={2} />                  
               </ProgressBar>
               </div>
               <div className='col-2'>
               <button className='btn btn-primary' ><i className='fa fa-edit'></i> </button>
               </div>
             </div>*/}



            </div>

        </div>
    </>)

}
export default TabtresView