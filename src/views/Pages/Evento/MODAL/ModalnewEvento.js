import React, { useEffect, useState } from "react";
import { motivoDeError } from "utils/motivoError"
import { Modal, Alert, Form } from "react-bootstrap"
import {  GuardarEvento, GuardarEventoProximo } from "utils/Querypanel.js";
import { ListarLocalidad, ListarLocalidadPorEspacio } from "utils/LocalidadesQuery/index.js";
import { clienteInfo } from "utils/DatosUsuarioLocalStorag";
import { Obtenerlinkimagen } from "utils/Querypanel";
import { useDispatch } from "react-redux";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import { ListarEventos } from "utils/Querypanel";
import { ListaPreciosEvent } from "utils/EventosQuery";
import { AxioBoleteria } from "utils/index";
import { logWithCallback } from "utilsstile.js/style";
import BotonProximo, { TEXTO_PROXIMO_DEFECTO } from "views/Components/BotonProximo";
import { CampoDireccionExacta, limpiarDireccion } from "views/Components/DireccionEvento";
import AvisoEspacioEnUso from "views/Components/AvisoEspacioEnUso";
import BannerEvento, { BANNER_VACIO, faltaBanner, prepararBanner } from "views/Components/BannerEvento";
const ModalNewEvento = (props) => {
    const { show, Setshow, modoProximo = false } = props;
    let user = clienteInfo()
    let usedispatch = useDispatch()
    const [alertnone, showAlernone] = useState("d-none")
    const [espacios, setListaEspa] = useState([])
    const [localidadPreci, setPreLocalidad] = useState([])
    const [localidad, setLocalidades] = useState([])
    const [inputdisable, setinput] = useState(false)
    const [localidadfiltrada, setFiltra] = useState([])
    const [selectLocalidad, setLocalidad] = useState([])
    async function Lista() {
        const datos = await ListarLocalidad()
        const {data:cargarLista} = await AxioBoleteria.get("api/v1/listar_espacios")
        const eventos = await ListarEventos()

        const { success, data } = cargarLista
        
        if (success) {
            
            setListaEspa(data)
            setLocalidades(datos.data)
        }
    }
    const ListaPrecios = async () => {
        const info = await ListaPreciosEvent();
        
        return info
    }
    function toggleValueInArray(array, value) {
        //copia de array de localidades
        
        let ArrayCopia = array;
        
        let arr = selectLocalidad
        
        var index = ArrayCopia.findIndex(obj => obj.identificador == value.identificador);
        var i = arr.findIndex(obj => obj.id == value.identificador);
        if (i === -1) return;
        let tipoLocalidad = "correlativo";
        let cantidadBloqueada = 0;
        let mensajePromocion = "";
        try {
            const jsonTipo = JSON.parse(arr[i].mesas_array);
            tipoLocalidad = (jsonTipo?.Typo || "correlativo").toLowerCase();
            cantidadBloqueada = Number(jsonTipo?.datos?.cantidad_bloqueada || 0) ? 1 : 0;
            mensajePromocion = String(jsonTipo?.datos?.mensaje_promocion || "").trim();
        } catch (error) {
            tipoLocalidad = String(arr[i].mesas_array || "correlativo").toLowerCase();
        }
        logWithCallback({
            modulo: "ModalnewEvento.toggleValueInArray",
            localidad: arr[i].nombre,
            identificador: arr[i].id,
            tipoLocalidad,
        }, "info")
        
        if (index == -1) {
            ArrayCopia.push({ ...value, identificador: arr[i].id, tipo: tipoLocalidad, cantidad_bloqueada: cantidadBloqueada, mensaje_promocion: mensajePromocion });
        } else {
            ArrayCopia[index] = { ...value, identificador: arr[i].id, tipo: tipoLocalidad, cantidad_bloqueada: cantidadBloqueada, mensaje_promocion: mensajePromocion }
        }
        setPreLocalidad(ArrayCopia)
        setPrecios({
            localidad: '',
            identificador: '',
            precio_normal: '',
            precio_discapacidad: '',
            precio_tarjeta: '',
            precio_descuento: '',
            habilitar_cortesia: '',
            comision_boleto: ''
        })
        
    }

    // No se guardo: se dice el motivo y se desbloquea el formulario para corregir e intentar otra vez
    function avisarNoGuardado(mensaje) {
        usedispatch(setToastes({ show: true, message: mensaje, color: 'bg-danger', estado: 'El evento no se guardó' }))
        setinput(false)
    }

    async function gaurdaPrueba() {
        setinput(true)
        try {
            if (modoProximo) {
                const conci = await Obtenerlinkimagen(neweventos.imagenConcierto, { comprimir: true, maxAncho: 1920 })
                if (conci == null) {
                    usedispatch(setToastes({ show: true, message: 'No se pudo subir la imagen del evento. Revisa el archivo e intenta de nuevo.', color: 'bg-danger', estado: 'Hubo un error' }))
                    setinput(false)
                    return
                }
                let mapaProximo = ""
                if (neweventos.mapaConcierto) {
                    const mapa = await Obtenerlinkimagen(neweventos.mapaConcierto, { comprimir: true, maxAncho: 2400, calidad: 0.88 })
                    if (mapa == null) {
                        usedispatch(setToastes({ show: true, message: 'Imagen mapa no se creo', color: 'bg-warning', estado: 'Advertencia' }))
                        setinput(false)
                        return
                    }
                    mapaProximo = mapa
                }
                const defauldataProximo = {
                    ...neweventos,
                    imagenConcierto: conci,
                    mapaConcierto: mapaProximo,
                    estado: "PROXIMO",
                    LocalodadPrecios: [],
                    direccion_exacta: limpiarDireccion(neweventos.direccion_exacta),
                    // Boton de la pagina publica: vacio = "Próximamente" gris sin enlace
                    boton_link: botonProximo.link.trim(),
                    boton_texto: botonProximo.texto.trim(),
                    boton_color: botonProximo.usarColor ? botonProximo.color : "",
                }
                const eventoProximo = await GuardarEventoProximo(defauldataProximo)
                if (eventoProximo.success) {
                    ListaPrecios()
                    usedispatch(setToastes({ show: true, message: 'Evento proximo guardado correctamente', color: 'bg-success', estado: 'Guardado' }))
                    setBotonProximo({ link: "", texto: "", color: "#0d6efd", usarColor: false })
                    setinput(false)
                    Setshow(false)
                    return
                }
                usedispatch(setToastes({ show: true, message: eventoProximo.message || 'No se guardaron los datos del evento proximo', color: 'bg-danger', estado: 'Hubo un error' }))
                setinput(false)
                return
            }
            
           // if(true) return
            //const mapa = await Obtenerlinkimagen(neweventos.mapaConcierto, { comprimir: true, maxAncho: 2400, calidad: 0.88 })codigo: neweventos.autorizacion == "preventa" ? 'preventa' : neweventos.codigo,
            const conci = await Obtenerlinkimagen(neweventos.imagenConcierto, { comprimir: true, maxAncho: 1920 })

            if (conci == null) {
                avisarNoGuardado('No se pudo subir la imagen del evento. Revisa el archivo e intenta de nuevo.')
                return
            }
            setTimeout(async function () {
              try {
                const mapa = await Obtenerlinkimagen(neweventos.mapaConcierto, { comprimir: true, maxAncho: 2400, calidad: 0.88 })
                if (mapa == null) {
                    avisarNoGuardado('No se pudo subir la imagen del mapa. Revisa el archivo e intenta de nuevo.')
                    return
                }
                // Imagenes del banner (si lo activo): se suben antes de crear el evento; si fallan, no se crea nada a medias
                let bannerListo = null
                try {
                    bannerListo = await prepararBanner(banner, neweventos)
                } catch (errorBanner) {
                    avisarNoGuardado(errorBanner.message)
                    return
                }
                let defauldata = {
                    ...neweventos,
                    imagenConcierto: conci,

                    mapaConcierto: mapa,
                    estado: "ACTIVO",
                    direccion_exacta: limpiarDireccion(neweventos.direccion_exacta),
                    fecha_por_confirmar: porConfirmar,
                    ...(bannerListo ? { banner: bannerListo } : {}),
                    "LocalodadPrecios": [
                        ...localidadPreci
                    ]
                }
                logWithCallback({
                    modulo: "ModalnewEvento.gaurdaPrueba",
                    evento: defauldata.nombreConcierto,
                    lugarConcierto: defauldata.lugarConcierto,
                    localidades: defauldata.LocalodadPrecios.map((item) => ({
                        identificador: item.identificador,
                        localidad: item.localidad,
                        tipo: item.tipo,
                    })),
                }, "info")
                const evento = await GuardarEvento(defauldata)
                
                if (evento.success) {
                    
                    ListaPrecios()
                    // Solo se confirma el banner si el servidor dice bannerCreado: true. Un servidor sin el banner
                    // automatico no manda ese dato y antes se mostraba "banner guardado" sin que existiera.
                    const bannerFallo = !!bannerListo && evento.bannerCreado !== true
                    usedispatch(setToastes({ show: true, message: bannerFallo
                        ? 'Evento guardado, pero el banner no se creó: revisa Noticias o edítalo desde el evento'
                        : bannerListo ? 'Evento y banner guardados correctamente' : 'Evento guardado correctamente',
                        color: bannerFallo ? 'bg-warning' : 'bg-success', estado: 'Guardado' }))
                    if (evento.localidadesSinGuardar?.length) {
                        usedispatch(setToastes({ show: true, message: `Evento guardado, pero faltó el precio de: ${evento.localidadesSinGuardar.join(", ")}. Agrégalo en Precios.`, color: 'bg-warning', estado: 'Guardado' }))
                    }
                    setBanner(BANNER_VACIO)
                    setinput(false)
                    Setshow(false)
                } else {
                    avisarNoGuardado(motivoDeError(evento, 'No se guardaron los datos del evento'))
                }
              } catch (errorEvento) {
                // Va aqui dentro: el catch de afuera no alcanza a lo que corre en el setTimeout
                avisarNoGuardado(motivoDeError(errorEvento, 'No se pudo conectar para guardar el evento. Intenta de nuevo.'))
              }
            }, 3000)


        } catch (error) {
            
            usedispatch(setToastes({ show: true, message: 'No se guardaron los datos del evento', color: 'bg-danger', estado: 'Hubo un error' }))
            setinput(false)
        }

    }


    useEffect(() => {
        const handler = function (e) {
            var n = (e = e || window.event).keyCode || e.which,
                t = -1 != "0123456789,.".indexOf(String.fromCharCode(n));
            (t = 8 == n || n >= 35 && n <= 40 || 46 == n || t) || (e.returnValue = !1, e.preventDefault && e.preventDefault())
        }
        $(".numero").on("keypress", handler)
        return () => $(".numero").off("keypress", handler)
    }, []);
    const [neweventos, setNewEventos] = useState(
        {
            nombreConcierto: '',
            fechaConcierto: '',
            horaConcierto: '',
            lugarConcierto: '',
            cuidadConcert: '',
            descripcionConcierto: '',
            imagenConcierto: '',
            idUsuario: '' + user.id,
            mapaConcierto: '',
            iva: "",
            comisionBoleto: "",
            // Opcional: si se llena, la pagina la muestra en vez del lugar
            direccion_exacta: '',
        })
    // Boton del evento PROXIMO en la pagina publica. Va aparte de neweventos porque el guardado del evento
    // normal exige que todos los campos de neweventos tengan valor, y estos son opcionales.
    const [botonProximo, setBotonProximo] = useState({ link: "", texto: "", color: "#0d6efd", usarColor: false })
    // Fecha por confirmar (aparte de neweventos: ahi se exige que todo tenga valor)
    const [porConfirmar, setPorConfirmar] = useState(false)
    // Banner automatico del carrusel de la pagina (solo eventos activos; opcional)
    const [banner, setBanner] = useState(BANNER_VACIO)
    const avisoBanner = (message) => usedispatch(setToastes({ show: true, message, color: "bg-warning", estado: "Advertencia" }))
    const linkProximoInvalido = botonProximo.link.trim() !== "" && !/^https?:\/\/\S+$/i.test(botonProximo.link.trim())
    function handelchangeComposeventos(e) {
        let img = new Image()
        if (e.name == "imagenConcierto") {
            setNewEventos({ ...neweventos, imagenConcierto: e.files[0] ? e.files[0] : '' })
            /* 
             img.src = window.URL.createObjectURL(e.files[0])
             img.onload = () => {
                 setNewEventos({ ...neweventos, imagenConcierto: e.files[0] ? e.files[0] : '' })
                  if (img.width < 750 || img.height < 500) {
                      e.value = ""
                      usedispatch(setToastes({ show: true, message: 'La dimensión de la imagen no es validad, necesita un alto mínimo de 500px y máximo 600px, un ancho mínimo de 750px y máximo de 900px', color: 'bg-warning', estado: 'Advertencia' }))
                  }
                  if (img.width > 900 || img.height > 620) {
                      e.value = ""                                                                                                    // alto de 3662px y un ancho minimo de 13830px
                      usedispatch(setToastes({ show: true, message: 'La dimensión de la imagen no es validad, necesita un alto mínimo de 3662px y máximo 3762px, un ancho mínimo de 750px y máximo de 900px', color: 'bg-warning', estado: 'Advertencia' }))
                  } else setNewEventos({ ...neweventos, imagenConcierto: e.files[0] ? e.files[0] : '' })
             }
             img.onerror = () => {
                 setNewEventos({ ...neweventos, imagenConcierto: '' })
             }*/
        } else if (e.name == "mapaConcierto") {
            setNewEventos({ ...neweventos, mapaConcierto: e.files[0] ? e.files[0] : '' })
            /* 
              img.src = window.URL.createObjectURL(e.files[0])
              img.onload = () => {
                  setNewEventos({ ...neweventos, mapaConcierto: e.files[0] ? e.files[0] : '' })
                  /* if (img.width < 13830 || img.height < 3662) {
                       e.value = ""
                       setNewEventos({ ...neweventos, imagenConcierto: '' })
                       usedispatch(setToastes({ show: true, message: 'Las dimensión de la imagen no es validad, necesita un alto de 3662px y un ancho minimo de 13830px', color: 'bg-warning', estado: 'Advertencia' }))
                   }
                   else setNewEventos({ ...neweventos, imagenConcierto: e.files[0] ? e.files[0] : '' })*
              }
              img.onerror = () => {
                  setNewEventos({ ...neweventos, mapaConcierto: '' })
              }*/
        } else if (e.name == "autorizacion") {
            setNewEventos({
                ...neweventos,
                [e.name]: e.value,
                codigo: e.value == "preventa" ? 'preventa' : '',
            })
        }
        else {
            setNewEventos({
                ...neweventos,
                [e.name]: e.value,
            })
        }
    }
    const [precios, setPrecios] = useState(
        {
            localidad: '',
            identificador: '',
            precio_normal: '',
            precio_discapacidad: '',
            precio_tarjeta: '',
            precio_descuento: '',
            habilitar_cortesia: '',
            comision_boleto: '',
            habilitar: "NO",
        }
    )
    function handelchange(e) {
        if (e.value != "") {

            // Antes se traia ListarLocalidad("") -- TODA la tabla de localidades
            // de la plataforma -- solo para filtrar por id_espacio en el
            // navegador. Ademas de lento, esa respuesta gigante (cientos de
            // filas) podia no llegar a tiempo/fallar en silencio (el .catch de
            // abajo solo loguea), dejando el combo de localidades vacio al
            // crear un evento aunque el espacio si tuviera localidades
            // configuradas. ListarLocalidadPorEspacio ya filtra en el backend.
            ListarLocalidadPorEspacio(e.value).then(oupt => {

                setLocalidad(Array.isArray(oupt?.data) ? oupt.data : [])
                setPreLocalidad([])
                setPrecios({
                    localidad: '',
                    precio_normal: 0,
                    identificador: '',
                    precio_discapacidad: 0,
                    precio_tarjeta: 0,
                    precio_descuento: 0,
                    habilitar_cortesia: 0,
                    comision_boleto: 0,
                    habilitar: "NO",
                })
            }
            ).catch(err =>
                logWithCallback(err))

            var index = espacios.find(obj => obj.id == e.value);
            setNewEventos({
                ...neweventos,
                lugarConcierto: index.nombre,
            })
        } else { setLocalidad([]) }

    }
    function soloSelectespacio(e) {
        var index = localidadPreci.filter(obj => obj.identificador == e.value)[0];
        
        var dato = selectLocalidad.find(D => D.id == e.value)
        
        if (dato != undefined) {
            setPrecios({
                precio_normal: index!=undefined ? index.precio_normal : 0,
                precio_discapacidad: index != undefined ? index.precio_discapacidad : 0,
                precio_tarjeta: index != undefined ? index.precio_tarjeta : 0,
                precio_descuento: index != undefined ? index.precio_descuento : 0,
                habilitar_cortesia: index != undefined ? index.habilitar_cortesia : 0,
                localidad: dato.nombre,
                comision_boleto: index != undefined ? index.comision_boleto : 0,
                habilitar: index != undefined ? index.habilitar : "NO",
                identificador: e.value,
            })
            
        }
        else{
            
        }
    }
    function handelchangeLocalidad(e) {
        if (e.name == "habilitar") {
            setPrecios({
                ...precios,
                [e.name]: e.checked,
            })
            return
        }
        setPrecios({
            ...precios,
            [e.name]: e.value,
        })
    }
    function Agregarprecios() {
        toggleValueInArray(localidadPreci, precios)
        showAlernone("")
        setTimeout(() => {
            showAlernone("d-none")
        }, "1500")

    }
    
    useEffect(() => {
        (async () => {
            await Lista()
        })()
    }, [show])
    return (
        <Modal
            show={show}
            size='lg'
            onHide={() => Setshow(false)}
        >
            <Modal.Header >
                <Modal.Title>{modoProximo ? "Registro Evento Proximo" : "Registro Nuevo Evento"}</Modal.Title>
                <button type="button" className="close"
                    onClick={() => Setshow(false)}>
                    ×
                </button>
            </Modal.Header>
            <Modal.Body>
                <div className="modal-body">
                    <div className="row">
                        <div className="col-sm-12">
                            <div className="row">
                                <div className="col-12 col-md-6">
                                    <div className="input-group mb-3">
                                        <div className="input-group-prepend">
                                            <span className="input-group-text"><i className="fa fa-bookmark"></i></span>
                                        </div>
                                        <input type="text" className="form-control" id="nombreConcierto" name="nombreConcierto"
                                            value={neweventos.nombreConcierto}
                                            onChange={(e) => handelchangeComposeventos(e.target)}
                                            placeholder="Nombre del evento" />
                                    </div>
                                </div>
                                <div className="col-12 col-md-6">
                                    <div className="input-group mb-3">
                                        <div className="input-group-prepend">
                                            <span className="input-group-text"><i className="fa fa-calendar"></i></span>
                                        </div>
                                        <input className="form-control" id="fechaConcierto" name="fechaConcierto"
                                            value={neweventos.fechaConcierto} type="date"
                                            onChange={(e) => handelchangeComposeventos(e.target)} placeholder="Fecha del evento" />
                                    </div>
                                    {!modoProximo && (
                                        <div className="form-check mb-3">
                                            <input className="form-check-input" type="checkbox" id="fechaPorConfirmarNuevo"
                                                checked={porConfirmar} onChange={(e) => setPorConfirmar(e.target.checked)} />
                                            <label className="form-check-label small" htmlFor="fechaPorConfirmarNuevo">
                                                <b>Fecha por confirmar.</b> El evento se vende normal, pero en la página, las apps, los boletos y los correos
                                                sale "Fecha por confirmar" en vez de la fecha y la hora, y no se da por terminado. La fecha y la hora de aquí
                                                quedan solo como referencia interna.
                                            </label>
                                        </div>
                                    )}
                                </div>
                                <div className="col-12 col-md-6">
                                    <div className="input-group mb-3">
                                        <div className="input-group-prepend">
                                            <span className="input-group-text"><i className="fa fa-clock"></i></span>
                                        </div>
                                        <input type="time" className="form-control" id="horaConcierto" name="horaConcierto"
                                            value={neweventos.horaConcierto}
                                            onChange={(e) => handelchangeComposeventos(e.target)}
                                            placeholder="hora del evento" />
                                    </div>
                                </div>
                                <div className="col-12 col-md-6">
                                    <div className="input-group mb-3">
                                        <div className="input-group-prepend">
                                            <span className="input-group-text"><i className="fa fa-map"></i></span>
                                        </div>
                                        {modoProximo ? (
                                            <input type="text" name="lugarConcierto" className="form-control "
                                                value={neweventos.lugarConcierto}
                                                onChange={(e) => handelchangeComposeventos(e.target)}
                                                placeholder="Lugar del evento" />
                                        ) : (
                                            <select className="form-control" name="localidad" onChange={(e) => handelchange(e.target)} placeholder="Seleccione localidad">
                                                <option value={""}>Seleccione espacio</option>
                                                {espacios.map((e, i) => {
                                                    return (
                                                        <option value={e.id} key={i + "n" + e.id}>{e.nombre}</option>
                                                    )
                                                })}
                                            </select>
                                        )}
                                    </div>
                                </div>

                                <div className="col-12 col-md-6">
                                    <label className="form-label">Lugar</label>
                                    <div className="input-group mb-3">
                                        <div className="input-group-prepend">
                                            <span className="input-group-text"><i className="fa fa-map"></i></span>
                                        </div>
                                        <input type="text" name="lugarConcierto" className="form-control "
                                            value={neweventos.lugarConcierto}
                                            disabled={!modoProximo}
                                            onChange={(e) => handelchangeComposeventos(e.target)}
                                            placeholder="" />

                                    </div>
                                </div>
                                {!modoProximo && neweventos.lugarConcierto && (
                                    <div className="col-12">
                                        <AvisoEspacioEnUso lugar={neweventos.lugarConcierto} />
                                    </div>
                                )}
                                <div className="col-12 col-md-6">
                                    <label className="form-label">Ciudad </label>
                                    <div className="input-group mb-3">
                                        <div className="input-group-prepend">
                                            <span className="input-group-text"><i className="fa fa-map"></i></span>
                                        </div>
                                        <input type="text" name="cuidadConcert" className="form-control "
                                            value={neweventos.cuidadConcert}
                                            onChange={(e) => handelchangeComposeventos(e.target)}
                                            id="cuidadConcert" placeholder="ciudad del concierto" />

                                    </div>
                                </div>
                                <CampoDireccionExacta valor={neweventos.direccion_exacta}
                                    onChange={(v) => setNewEventos((prev) => ({ ...prev, direccion_exacta: v }))} />
                                {/*<div className="col-12 col-md-6" >
                                    <label className="form-label">
                                        estado legal
                                    </label>
                                    <select className="form-control" value={neweventos.autorizacion} name="autorizacion" onChange={(e) => handelchangeComposeventos(e.target)} >
                                        <option value=""></option>
                                        <option value="Autorizacion">Autorizacion del sri</option>
                                        <option value="preventa">Preventa</option>
                                    </select>
                                </div>
                                {neweventos.autorizacion != "Autorizacion" ?

                                    <div className="col-12 col-md-6" >
                                        <label className="form-label">
                                            Ingrese autorización
                                        </label>
                                        <input
                                            disabled={true}
                                            className="form-control" value={"preventa"}
                                            onChange={(e) => handelchangeComposeventos(e.target)}
                                            name="codigo" />
                                    </div> :
                                    <div className="col-12 col-md-6" >
                                        <label className="form-label">
                                            Ingrese autorización
                                        </label>
                                        <input className="form-control" name="codigo"
                                            value={neweventos.codigo}
                                            onChange={(e) => handelchangeComposeventos(e.target)}
                                        />
                                    </div>
                                }*/}
                                <div className="col-12 col-md-12">
                                    <label className="form-label">Descripción </label>
                                    <div className="input-group mb-3">

                                        <input type="text" name="descripcionConcierto" className="form-control "
                                            onChange={(e) => handelchangeComposeventos(e.target)}
                                            value={neweventos.descripcionConcierto}
                                            id="descripcionConcierto" placeholder="Descriptión del concierto" />
                                        <div className="input-group-prepend">
                                            <span className="input-group-text"></span>
                                        </div>
                                    </div>
                                </div>
                                <div className="col-12 col-md-6">
                                    <label className="form-label">Porsentaje Iva </label>
                                    <div className="input-group mb-3">
                                        <div className="input-group-prepend">
                                            <span className="input-group-text">
                                                <i className="fa fa-bookmark"></i>
                                            </span>
                                        </div>
                                        <select className="form-control" name="iva" value={neweventos.iva} onChange={(e) => handelchangeComposeventos(e.target)}>
                                            <option disabled value={""}>Seleccione el porsentaje del iva </option>
                                            <option value={"0.00"} >0%</option>
                                            <option value={"1.08"} >8%</option>
                                            <option value={"1.09"} >9%</option>
                                            <option value={"1.10"} >10%</option>
                                            <option value={"1.11"} >11%</option>
                                            <option value={"1.12"} >12%</option>
                                            <option value={"1.13"} >13%</option>
                                            <option value={"1.14"} >14%</option>
                                            <option value={"1.15"} >15%</option>
                                            <option value={"1.16"} >16%</option>
                                            <option value={"1.17"} >17%</option>
                                            <option value={"1.18"} >18%</option>
                                            <option value={"1.19"} >19%</option>
                                            <option value={"1.20"} >20%</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="col-12 col-md-6">
                                    <label className="form-label">Porsentaje Tarjeta </label>
                                    <div className="input-group mb-3">
                                        <div className="input-group-prepend">
                                            <span className="input-group-text">
                                                <i className="fa fa-bookmark"></i>
                                            </span>
                                        </div>
                                        <select className="form-control" name="comisionBoleto" value={neweventos.comisionBoleto} onChange={(e) => handelchangeComposeventos(e.target)}>
                                            <option disabled value={""}>Seleccione el porsentaje del tarjeta </option>
                                            <option value={"0.00"} >0%</option>
                                            <option value={"1.08"} >8%</option>
                                            <option value={"1.09"} >9%</option>
                                            <option value={"1.10"} >10%</option>
                                            <option value={"1.11"} >11%</option>
                                            <option value={"1.12"} >12%</option>
                                            <option value={"1.13"} >13%</option>
                                            <option value={"1.14"} >14%</option>
                                            <option value={"1.15"} >15%</option>
                                            <option value={"1.16"} >16%</option>
                                            <option value={"1.17"} >17%</option>
                                            <option value={"1.18"} >18%</option>
                                            <option value={"1.19"} >19%</option>
                                            <option value={"1.20"} >20%</option>

                                        </select>


                                    </div>
                                </div>
                                <div className="col-12 col-md-12">
                                    <label className="form-label">{neweventos.imagenConcierto ? "Hay una imagen Cargada " : "Seleccione una imagen"}</label>
                                    <div className="input-group mb-3">

                                        <input type="file" accept="image/*" name="imagenConcierto" className="form-control "
                                            onChange={(e) => handelchangeComposeventos(e.target)}
                                            id="imagenConcierto" placeholder="Imagen del concierto" />
                                    </div>
                                </div>
                                <div className="col-12 col-md-12">
                                    <label className="form-label"> {neweventos.mapaConcierto ? "Hay un mapa Cargada " : "Subir imagen del mapa"}</label>
                                    <div className="input-group mb-3">

                                        <input type="file" accept="image/*" name="mapaConcierto" className="form-control "
                                            onChange={(e) => handelchangeComposeventos(e.target)}
                                            id="mapaConcierto" placeholder="Imagen del mapa" />

                                    </div>
                                </div>
                                {modoProximo &&
                                    <div className="col-12">
                                        <div className="border rounded p-3 mb-3">
                                            <h6 className="mb-1"><b>Botón en la página (opcional)</b></h6>
                                            <p className="text-muted small mb-3">Si lo dejas vacío se muestra como siempre: "{TEXTO_PROXIMO_DEFECTO}" en gris y sin enlace.</p>
                                            <div className="row">
                                                <div className="col-12 mb-3">
                                                    <label className="form-label">Enlace al que lleva el botón</label>
                                                    <input type="url" className={"form-control" + (linkProximoInvalido ? " is-invalid" : "")}
                                                        value={botonProximo.link}
                                                        onChange={(e) => setBotonProximo({ ...botonProximo, link: e.target.value })}
                                                        placeholder="https://..." />
                                                    {linkProximoInvalido && <div className="invalid-feedback">El enlace debe empezar con http:// o https://</div>}
                                                </div>
                                                <div className="col-12 col-md-6 mb-3">
                                                    <label className="form-label">Texto del botón</label>
                                                    <input type="text" className="form-control" maxLength={60}
                                                        value={botonProximo.texto}
                                                        onChange={(e) => setBotonProximo({ ...botonProximo, texto: e.target.value })}
                                                        placeholder={TEXTO_PROXIMO_DEFECTO} />
                                                </div>
                                                <div className="col-12 col-md-6 mb-3">
                                                    <label className="form-label">Color del botón</label>
                                                    <div className="d-flex align-items-center">
                                                        <Form.Check type="switch" id="usarColorBotonProximo" className="mr-3"
                                                            label={botonProximo.usarColor ? "Personalizado" : "Gris (por defecto)"}
                                                            checked={botonProximo.usarColor}
                                                            onChange={(e) => setBotonProximo({ ...botonProximo, usarColor: e.target.checked })} />
                                                        {botonProximo.usarColor &&
                                                            <input type="color" className="form-control form-control-color ml-2" style={{ width: 60, padding: 2 }}
                                                                value={botonProximo.color}
                                                                onChange={(e) => setBotonProximo({ ...botonProximo, color: e.target.value })} />}
                                                    </div>
                                                </div>
                                                <div className="col-12 text-center">
                                                    <small className="text-muted d-block mb-2">Vista previa</small>
                                                    <BotonProximo evento={{
                                                        boton_texto: botonProximo.texto,
                                                        boton_color: botonProximo.usarColor ? botonProximo.color : "",
                                                        boton_link: linkProximoInvalido ? "" : botonProximo.link,
                                                    }} />
                                                </div>
                                            </div>
                                        </div>
                                    </div>}
                                {!modoProximo &&
                                    <div className="col-12">
                                        <BannerEvento valor={banner} onChange={setBanner} evento={neweventos} idBase="bannerNuevoEvento" aviso={avisoBanner} deshabilitado={inputdisable} />
                                    </div>}
                                { /*  <div className="col-12 col-md-12">
                                    <label className="form-label">selecione una imagen para el carrusel</label>
                                    <div className="input-group mb-3">

                                        <input type="file" accept="image/*" name="imagenCarrusel" className="form-control "
                                            onChange={(e) => handelchangeComposeventos(e.target)}
                                            placeholder="Imagen promoción"
                                        />
                                    </div>
                                </div>*/}


                            </div>


                            <div className="input-group mb-3 d-none">
                                <div className="input-group-prepend">
                                    <span className="input-group-text"><i className="fa fa-dollar-sign"></i></span>
                                </div>
                                <input disabled={true} type="text" className="d-none form-control" id="user_id" placeholder="usuario que creo el evento" />
                            </div>
                            {
                                selectLocalidad.length > 0 ?
                                    <div className="col-12">

                                        <h3>Precios de Localidades </h3>
                                        <div className="d-flex flex-wrap">
                                            <div className="input-group mb-3 col-6">
                                                <div className="input-group-prepend">
                                                    <span className="input-group-text"><i className="fa fa-map"></i></span>
                                                </div>
                                                <select className="form-control" name="identificador" value={precios.identificador} onChange={(e) => soloSelectespacio(e.target)}>
                                                    <option value={""}>Seleccione localidad</option>
                                                    {selectLocalidad.map((e, i) => {
                                                        <option></option>
                                                        return (
                                                            <option value={e.id} key={i + "op" + e.nombre}>{e.nombre}</option>
                                                        )
                                                    })


                                                    }

                                                </select>
                                            </div>
                                            <div className="col-4">
                                                <button className="numero btn btn-success" onClick={(e) => Agregarprecios()} disabled={!Object.values(precios).every((e) => e)} >  Agregar precios</button>
                                            </div>
                                            <div className="col-6">
                                                <Alert className={alertnone} variant="success">
                                                    Precios Agregados a la Localidad

                                                </Alert>

                                            </div>
                                        </div>
                                        <div className="d-flex flex-wrap mb-2">
                                            <div className="px-2 col-4">
                                                <label >PRECIO NORMAL</label>
                                            </div>
                                            <input className="numero form-control col-4" value={precios.precio_normal} name="precio_normal" onChange={(e) => handelchangeLocalidad(e.target)} />
                                        </div>
                                        <div className="d-flex flex-wrap mb-2">
                                            <div className="px-2 col-4">
                                                <label >PRECIO DISCAPACIDAD</label>
                                            </div>
                                            <input className="numero form-control col-4" value={precios.precio_discapacidad} name="precio_discapacidad" onChange={(e) => handelchangeLocalidad(e.target)} />
                                        </div>
                                        <div className="d-flex flex-wrap mb-2">
                                            <div className="px-2 col-4">
                                                <label >PRECIO TC/TD </label>
                                            </div>
                                            <input className="numero form-control col-4" value={precios.precio_tarjeta} name="precio_tarjeta" onChange={(e) => handelchangeLocalidad(e.target)} />
                                        </div>
                                        <div className="d-flex flex-wrap mb-2">
                                            <div className="px-2 col-4">
                                                <label >PRECIO DESCUENTO </label>
                                            </div>
                                            <input className="numero form-control col-4" value={precios.precio_descuento} name="precio_descuento" onChange={(e) => handelchangeLocalidad(e.target)} />
                                            <div className=" d-flex  justify-content-center px-2">

                                                <Form.Check className="py-1 pr-1"
                                                    type="switch"
                                                    id="habilitar"
                                                    name="habilitar"
                                                    value="Stripe"
                                                    checked={precios.habilitar == "NO" && precios.habilitar != true ? false : true}
                                                    onChange={(e) => handelchangeLocalidad(e.target)}
                                                />
                                                <label className=" ">Habilitar Descuento</label>
                                            </div>
                                        </div>
                                        <div className="d-flex flex-wrap mb-2">
                                            <div className="px-2 col-4">
                                                <label >HABILITAR CORTESIA </label>
                                            </div>
                                            <input className="numero form-control col-4" value={precios.habilitar_cortesia} name="habilitar_cortesia" onChange={(e) => handelchangeLocalidad(e.target)} />
                                        </div>
                                        <div className="d-flex flex-wrap mb-2">
                                            <div className="px-2 col-4">
                                                <label >Costo de emision </label>
                                            </div>
                                            <input className="numero form-control col-4"
                                                value={precios.comision_boleto} name="comision_boleto" onChange={(e) => handelchangeLocalidad(e.target)} />
                                        </div>

                                    </div> : ""}



                        </div>



                    </div>
                </div>
                <div className="d-flex modal-footer justify-content-end align-items-end">
                    <button type="button" className="btn d-none btn-secondary close-btn" >Salir</button>
                    {!modoProximo && selectLocalidad.length > 0 && selectLocalidad.length != localidadPreci.length ?
                        <button disabled={true} className="btn btn-primary close-modal float-rigth">Grabar</button> :
                        ""}
                    {!modoProximo && !selectLocalidad.length > 0 && Object.values(neweventos).every(e => e) ?
                        <button disabled={true} className="btn btn-primary close-modal float-rigth">Grabar</button> :
                        ""}
                    {!modoProximo && selectLocalidad.length > 0 && selectLocalidad.length == localidadPreci.length && !inputdisable ?
                        <button disabled={!Object.values(neweventos).every(e => e)}
                            onClick={gaurdaPrueba}
                            className="btn btn-primary close-modal float-rigth">Grabar</button>
                        :
                        ""}
                    {modoProximo && !inputdisable ?
                        <button disabled={linkProximoInvalido || (!modoProximo && !!faltaBanner(banner)) || !neweventos.nombreConcierto || !neweventos.fechaConcierto || !neweventos.horaConcierto || !neweventos.lugarConcierto || !neweventos.cuidadConcert || !neweventos.descripcionConcierto || !neweventos.imagenConcierto || !neweventos.iva}
                            onClick={gaurdaPrueba}
                            className="btn btn-primary close-modal float-rigth">Grabar</button>
                        : ""}
                    {inputdisable ?
                        <button className="btn btn-primary" disabled={true} >
                            <span className="spinner-grow spinner-grow-sm" role="status" aria-hidden="true"></span>
                            Guardando</button>
                        : ''

                    }

                </div>


            </Modal.Body>





        </Modal>)

}
export default ModalNewEvento