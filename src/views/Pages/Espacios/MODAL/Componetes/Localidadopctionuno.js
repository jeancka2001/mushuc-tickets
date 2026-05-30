import React, { useEffect, useRef, useState } from "react"
import { Modal, ProgressBar, OverlayTrigger, Tooltip, Button } from "react-bootstrap"
import { AptualizarLocalida } from "utils/Querypanel"
import { GuardarLocalidad } from "utils/LocalidadesQuery/index.js"
import { useDispatch } from "react-redux"
import { setToastes } from "StoreRedux/Slice/ToastSlice"
import { boleteriaAxios } from "utils/index"
import { logWithCallback } from "utilsstile.js/style"

const lettersToNumber = (letters) => {
    const text = String(letters || "").trim().toUpperCase()
    if (!text) return 0

    return text.split("").reduce((total, character) => {
        const value = character.charCodeAt(0) - 64
        return total * 26 + value
    }, 0)
}

const numberToLetters = (number, preserveUppercase = false) => {
    let current = Math.max(1, parseInt(number, 10) || 1)
    let result = ""

    while (current > 0) {
        const remainder = (current - 1) % 26
        result = String.fromCharCode(65 + remainder) + result
        current = Math.floor((current - 1) / 26)
    }

    return preserveUppercase ? result : result.toLowerCase()
}

const generarFilaLabel = (base, offset) => {
    const text = String(base || "").trim()
    const match = text.match(/^([a-zA-Z]+)(\d+)?$/)

    if (match) {
        const letras = match[1]
        const numero = match[2]

        if (numero) {
            return `${letras}${parseInt(numero, 10) + offset}`
        }

        const preserveUppercase = letras === letras.toUpperCase()
        const start = lettersToNumber(letras)
        return numberToLetters(start + offset, preserveUppercase)
    }

    const numeroBase = parseInt(text, 10)
    if (!Number.isNaN(numeroBase)) {
        return String(numeroBase + offset)
    }

    return `${text}${offset}`
}

const TabunoView = (props) => {
    const { localidaname, datalocalidad, SetDataloca } = props
    let usedispatch = useDispatch()
    let ListadeFilas = []
    const [nmobretabuno, setLocalidad] = useState({
        nombre: '',
        description: '',
        id: ''
    })
    const [filass, setFilass] = useState({
        cantidad: '',
        inicial: '',
        fila: '',
        sillas: '',
        inicio: ''

    })
    const [ListaFilas, setFilas] = useState([])
    const [listaFilasConsillas, setFilasSillas] = useState([])
    const filasContainerRef = useRef(null)

    const resetScrollFilas = () => {
        requestAnimationFrame(() => {
            if (filasContainerRef.current) {
                filasContainerRef.current.scrollLeft = 0
            }
        })
    }

    const GeneraFilas = () => {
        if (String(filass.inicial || "").trim() !== "" && String(filass.cantidad || "").trim() !== "") {
            const cantidadFilas = parseInt(filass.cantidad, 10)
            for (let index = 0; index < cantidadFilas; index++) {
                ListadeFilas.push({ fila: generarFilaLabel(filass.inicial, index), sillas: 0, asientos: [] });
            }
        }
        setFilas(ListadeFilas)
        resetScrollFilas()
    }
    const AgregasSillasFila = () => {
        ListadeFilas = ListaFilas
        let numeroinicial = filass.inicio
        let interar = parseInt(filass.sillas);

        if (!Number.isFinite(interar) || interar <= 0) {
            usedispatch(setToastes({ show: true, message: 'Ingrese una cantidad valida de sillas por fila', color: 'bg-danger', estado: 'Dato invalido' }))
            return
        }

        if (interar > 39) {
            usedispatch(setToastes({ show: true, message: 'El maximo permitido es 39 sillas por fila', color: 'bg-warning', estado: 'Limite de sillas' }))
            return
        }

        if (filass.fila != "" && filass.sillas != "") {

            if (filass.fila === "Todas") {

                for (var i = 0; i < ListadeFilas.length; i++) {
                    ListadeFilas[i]["sillas"] = interar;
                    ListadeFilas[i]["asientos"] = []
                    const numfila = ListadeFilas[i]["fila"]
                    for (var f = 0; f < interar; f++) {
                        numero = (f) + parseInt(numeroinicial)
                        ListadeFilas[i]["asientos"][f] = { silla: numfila + "-s-" + numero, estado: "disponible", };
                    }
                }
                setFilas([])
                setFilasSillas(ListadeFilas)
                setFilas(ListadeFilas)
                setFilasSillas([])


            } else {
                let sillas = []
                let interarr = parseInt(filass.sillas);
                var numero = 0
                var index = ListadeFilas.findIndex(obj => obj.fila == filass.fila);
                var letra = ListadeFilas[index].fila
                ListadeFilas[index].sillas = interarr
                for (var g = 0; g < interarr; g++) {
                    numero = g + parseInt(numeroinicial)
                    sillas[g] = { silla: letra + "-s-" + numero, estado: "disponible", }
                }

                ListadeFilas[index].asientos = [...sillas]



                setFilas([...ListadeFilas])

            }

            resetScrollFilas()
        }
    }
    function handelchange(e) {
        setFilass({
            ...filass,
            [e.name]: e.value

        })
    }
    function handelchangelocalidad(e) {
        setLocalidad({
            ...nmobretabuno,
            [e.name]: e.value
        })

    }
    //Valida la cantidad de sillas Por Filas 
    function ValidarSillas() {
        const isValido = (currentValue) => currentValue > 5;
        let asiento = []
        if (ListaFilas.length > 0) {
            ListaFilas.forEach((obj, i) => {
                asiento[i] = obj.asientos.length
            })

            if (Object.values(asiento).every(isValido)) { return true }
            else return true
        }
        else
            return true
    }

    function TieneAsientosConfigurados() {
        if (!Array.isArray(ListaFilas) || ListaFilas.length === 0) {
            return false
        }

        return ListaFilas.every((fila) => Array.isArray(fila.asientos) && fila.asientos.length > 0)
    }

    function ExcedeLimiteSillas() {
        if (!Array.isArray(ListaFilas) || ListaFilas.length === 0) {
            return false
        }

        return ListaFilas.some((fila) => Array.isArray(fila.asientos) && fila.asientos.length > 39)
    }

    async function AgregaLocalidad() {
        if (nmobretabuno.nombre.trim() === "" || nmobretabuno.description.trim() === "" || ListaFilas.length <= 0) {
            usedispatch(setToastes({ show: true, message: 'Complete todos los datos antes de guaradar', color: 'bg-danger', estado: 'Datos incompletos' }))
            return
        }
        if (!TieneAsientosConfigurados()) {
            usedispatch(setToastes({ show: true, message: 'Agregue sillas a todas las filas antes de guardar', color: 'bg-danger', estado: 'Faltan asientos' }))
            return
        }
        if (ExcedeLimiteSillas()) {
            usedispatch(setToastes({ show: true, message: 'Verifique la localidad. El maximo permitido es 39 sillas por fila', color: 'bg-warning', estado: 'Limite de sillas' }))
            return
        }
        else {
            try {
                const nombre = await boleteriaAxios.post("Boleteria/localidades", { nombre: nmobretabuno.nombre.trim(), id_espacio: localidaname.id })
                if (nombre.data.estado) {
                    const espacioExistente = nombre?.data?.[0]?.espacio ? ` en ${nombre.data[0].espacio}` : ''
                    usedispatch(setToastes({ show: true, message: `El nombre de la localidad ya existe${espacioExistente}`, color: 'bg-danger', estado: 'Nombre existente' }))
                    return
                }
                logWithCallback({ Typo: 'fila', datos: ListaFilas })
                const guardad = await GuardarLocalidad({ "espacio": localidaname.nombre.trim(), "descripcion": nmobretabuno.description.trim(), "id_espacio": localidaname.id, "nombre": nmobretabuno.nombre, "mesas_array": JSON.stringify({ Typo: 'fila', datos: ListaFilas }) })
                if (guardad.success) {
                    SetDataloca({
                        typo: '',
                        nombre: '',
                        description: '',
                        id: '',
                        array: ''
                    })

                    setFilas([])
                    usedispatch(setToastes({ show: true, message: 'Localidad creada correctamente', color: 'bg-success', estado: 'Datos guardados' }))
                } else {
                    usedispatch(setToastes({ show: true, message: guardad?.message || 'No se pudo guardar la localidad', color: 'bg-danger', estado: 'Error de guardado' }))
                }
            } catch (error) {
                usedispatch(setToastes({ show: true, message: error?.response?.data?.message || 'Hubo un error al guardar la localidad', color: 'bg-danger', estado: 'Error de guardado' }))
                logWithCallback(error)
            }
        }

    }
    async function actualizalocalidad() {
        if (nmobretabuno.nombre.trim() === "" || nmobretabuno.description.trim() === "" || ListaFilas.length <= 0) {
            usedispatch(setToastes({ show: true, message: 'Complete todos los datos y verifique no sobrepasar el limite de 39 sillas', color: 'bg-danger', estado: 'Datos incompletos' }))
            return
        }
        if (!TieneAsientosConfigurados()) {
            usedispatch(setToastes({ show: true, message: 'Agregue sillas a todas las filas antes de actualizar', color: 'bg-danger', estado: 'Faltan asientos' }))
            return
        }
        if (ExcedeLimiteSillas()) {
            usedispatch(setToastes({ show: true, message: 'Verifique la localidad. El maximo permitido es 39 sillas por fila', color: 'bg-warning', estado: 'Limite de sillas' }))
            return
        }
        if (!ValidarSillas()) {
            usedispatch(setToastes({ show: true, message: 'Verifica que todas las filas tengan más de 5 sillas ', color: 'bg-danger', estado: 'Hay filas sin Asientos ' }))
            return
        }
        else {
            try {
                const actualiza = await AptualizarLocalida({ "id": nmobretabuno.id, "espacio": localidaname.nombre.trim(), "id_espacio": localidaname.id, "descripcion": nmobretabuno.description, "nombre": nmobretabuno.nombre, "mesas_array": JSON.stringify({ Typo: 'fila', datos: ListaFilas }) })
                if (actualiza.success) {

                    setLocalidad({
                        nombre: '',
                        description: '',
                        id: ''
                    })
                    setFilas([])
                    usedispatch(setToastes({ show: true, message: 'Localidad actualizada correctamente', color: 'bg-success', estado: 'Datos Actualizados' }))
                }

            } catch (error) {
                usedispatch(setToastes({ show: true, message: error?.response?.data?.message || 'Hubo un error al actualizar la localidad', color: 'bg-danger', estado: 'Error de actualización' }))
            }
        }


    }
    
    useEffect(() => {
        if (datalocalidad.typo == "fila") {
            
            setLocalidad({
                nombre: datalocalidad.nombre,
                description: datalocalidad.description,
                id: datalocalidad.id
            })
            setFilas(datalocalidad.array)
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
                                            value={nmobretabuno.nombre}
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
                                            value={nmobretabuno.description}
                                            onChange={(e) => handelchangelocalidad(e.target)}
                                            placeholder="Ingresa una descripción de la seccion" />
                                    </div>
                                </div>
                            </div>
                            {/* <div className="row">
                                <div className="col-sm-12">
                                    <label className="form-label"><b>Alinear </b></label>
                                    <div className="input-group mb-3">
                                        <div className="input-group-prepend">
                                            <span className="input-group-text"><i className="fas fa-quote-right"></i></span>
                                        </div>
                                        <select className=" form-select" value={nmobretabuno.aling}
                                            name="aling"
                                            onChange={(e) => handelchangelocalidad(e.target)}>
                                            <option value={"justify-content-center"}>Centrado</option>
                                            <option value={"justify-content-star"}>Izquierda</option>
                                            <option value={"justify-content-end"}>Derecha</option>
                                        </select>
                                        <input type="text" className="form-control" id="descripcion" name="description"


                                            placeholder="Ingresa una descripción de la seccion" />
                                    </div>
                                </div>
                            </div>*/}

                            <div className="d-flex row">
                                {nmobretabuno.id !== "" ? <button onClick={actualizalocalidad} className="btn btn-primary col-12">Actualizar</button> : ''}
                                {nmobretabuno.id !== "" ? '' : <button onClick={AgregaLocalidad} className="btn btn-success col-12">Guardar</button>}
                            </div>
                        </div>
                    </div>
                </div>
                <div className=" col-sm-7 row">
                    <div className="col-sm-5">
                        <label className="form-label"><b>Cantidad de filas</b></label>
                        <div className="input-group mb-3">
                            <div className="input-group-prepend">
                                <span className="input-group-text"><i className="fa fa-bookmark"></i></span>
                            </div>
                            <input type="number" minLength={1} name="cantidad"
                                value={filass.cantidad}
                                className="form-control" id="cantidad"
                                min={1}
                                onChange={(e) => handelchange(e.target)}
                                placeholder="10" />
                        </div>
                    </div>
                    <div className="col-sm-5">
                        <label className="form-label"><b>Número inicial</b></label>
                        <div className="input-group mb-3">
                            <div className="input-group-prepend">
                                <span className="input-group-text"><i className="fa fa-bookmark"></i></span>
                            </div>
                            <input type="text"
                                name="inicial"
                                size="4"
                                value={filass.inicial}
                                onChange={(e) => handelchange(e.target)}
                                className="form-control" id="numero_inicial"
                                maxLength={4}
                                placeholder="A o A1" />
                        </div>
                    </div>
                    <div className="col-sm-2 text-left">
                        <label className="form-label" style={{ color: 'white' }}><b>.</b></label><br />
                        <button className="btn btn-success" onClick={GeneraFilas}><i className="fa fa-plus"></i></button>
                    </div>
                    <div className="col-sm-5">
                        <label className="form-label"><b>Sillas x fila</b></label>
                        <div className="input-group mb-3">
                            <div className="input-group-prepend">
                                <span className="input-group-text"><i className="fa fa-bookmark"></i></span>
                            </div>
                            <input type="number" name="sillas" className="form-control"
                                id="sillas"
                                value={filass.sillas}
                                max={39}
                                onChange={(e) => handelchange(e.target)}
                                placeholder="# Sillas" />
                        </div>
                        <small className="text-muted d-block mb-2">Maximo permitido: 39 por fila.</small>
                    </div>
                    <div className="col-sm-5">
                        <label className="form-label"><b>Filas</b></label>
                        <div className="input-group mb-3">
                            <div className="input-group-prepend">
                                <span className="input-group-text"><i className="fa fa-bookmark"></i></span>
                            </div>
                            <select className="form-control " value={filass.fila} name='fila' aria-label="Selecione Fila" onChange={(e) => handelchange(e.target)} >
                                <option >Seleccione una opcion</option>
                                <option value={"Todas"}>Todas</option>
                                {ListaFilas.length > 0 ?
                                    ListaFilas.map((elem, i) => {
                                        return (
                                            <option key={i} value={elem.fila}>{elem.fila}</option>
                                        )

                                    }) : ""}
                            </select>
                        </div>
                    </div>
                    <div className="col-6">
                        <label className="form-label"><b>Número inicia</b></label>
                        <div className="input-group mb-3">
                            <div className="input-group-prepend">
                                <span className="input-group-text"><i className="fa fa-bookmark"></i></span>
                            </div>
                            <input type="number" name="inicio" className="form-control"
                                id="inicio"
                                value={filass.inicio}
                                max={39}
                                onChange={(e) => handelchange(e.target)}
                                placeholder="# Sillas" />
                        </div>

                    </div>
                    <div className="col-sm-2">
                        <label className="form-label" style={{ color: 'white' }}><b>.</b></label><br />
                        <button className="btn btn-success" onClick={AgregasSillasFila} >
                            Agregar
                        </button>
                    </div>

                </div>
            </div>

            {ListaFilas.length > 0 ?
                <div className='conatiner col-12'>
                    <div ref={filasContainerRef} className={" col-sm-12 text-center bg- "} style={{ height: '400px', overflowY: 'auto', overflowX: 'auto', }}>

                        {ListaFilas.length > 0 ?

                            ListaFilas.map((e, i) => {

                                {
                                    return (
                                        <div className={"d-flex  flex-row justify-content-center "} key={"lista" + i}>
                                            <OverlayTrigger placement='right' overlay={<Tooltip id={"tooltip-disabled"}>Asientos {e.asientos.length > 0 ? e.asientos.length : ""}</Tooltip>}>
                                                <span className="d-inline-block " disabled >
                                                    <div className="d-flex   mx-1 bg-primary text-white justify-content-center align-items-center rounded-5  " style={{ height: '30px', width: '30px' }} >
                                                        <div className="d-flex justify-content-center">
                                                            <span style={{ fontSize: '0.7em' }}>    {e.fila} </span>
                                                        </div>

                                                    </div>
                                                </span>
                                            </OverlayTrigger>
                                            <div className='d-flex  px-3 p-1 justify-content-center  ' style={{ width: '' }}>

                                                {/*
                        <div key={"silla"+index}  className='d-flex  bg-success   rounded-5 text-center  justify-content-center align-items-center '
                         style={{ height:'30px', width:'30px',marginLeft:silla.marginLeft,marginRight:index==4&&i>0?'130px':'1px' }} >
                        <div className={'px-3 '+ silla.silla +'d-flex   text-white justify-content-center  '} >
                        <div className="d-flex justify-content-center">
                     <span style={{fontSize:'0.7em'}}>    {numero} </span>
                     </div>
                        </div>  
                        </div>  
                    
                    */}

                                                {e.asientos.length > 0 ?
                                                    <div className=' d-flex px-1  align-items-center  ji  ' style={{ width: '' }}>
                                                        {e.asientos.map((silla, index, arr) => {
                                                            
                                                            let numero = String(silla.silla).split("-")[2]
                                                            return (
                                                                <div key={"silla" + index} className='d-flex  bg-success   rounded-5 text-center  justify-content-center align-items-center '
                                                                    style={{ height: '30px', width: '30px', marginLeft: '1px' }} >
                                                                    <div className={'px-3 ' + silla.silla + 'd-flex   text-white justify-content-center  '} >
                                                                        <div className="d-flex justify-content-center">
                                                                            <span style={{ fontSize: '0.7em' }}>    {numero} </span>
                                                                        </div>
                                                                    </div>
                                                                </div>

                                                            )
                                                        })}
                                                    </div> : ""}




                                            </div>
                                        </div>

                                    )
                                }


                            })
                            : ""}

                    </div>
                    <div className='d-flex justify-content-end pt-2'>

                    </div>

                </div> : ""}

        </div>
    </>)

}
export default TabunoView