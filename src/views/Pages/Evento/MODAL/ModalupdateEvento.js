import { fechaPorConfirmar } from "utils/fechaEvento";
import { useEffect, useState } from "react";
import { Modal, Alert, Form } from "react-bootstrap"
import { ListarLocalidad, } from "utils/LocalidadesQuery/index.js";
import { useDispatch } from "react-redux";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import moment from "moment";
import { Obtenerlinkimagen, ObtenerBannerEvento, GuardarBannerEvento, QuitarBannerEvento } from "utils/Querypanel";

import { AxioBoleteria } from "utils/index";
import { actualizarDescription } from "utils/userQuery";
import { logWithCallback } from "utilsstile.js/style";
import { ObtenerEventoPorCodigo } from "utils/EventosQuery/index.js";
import BotonProximo, { TEXTO_PROXIMO_DEFECTO } from "views/Components/BotonProximo";
import { CampoDireccionExacta, limpiarDireccion } from "views/Components/DireccionEvento";
import AvisoEspacioEnUso from "views/Components/AvisoEspacioEnUso";
import BannerEvento, { BANNER_VACIO, bannerDesdeServidor, faltaBanner, prepararBanner } from "views/Components/BannerEvento";
const Modalupdate = (props) => {
    const { show, Setshow, evento } = props;
    let usedispatch = useDispatch()

    const [alertnone, showAlernone] = useState("d-none")
    const [espacios, setListaEspa] = useState([])
    /*informacion de los enventos nuevos */
    const [neweventos, setNewEventos] = useState(
        {
            nombreConcierto: '',
            fechaConcierto: '',
            horaConcierto: '',
            lugarConcierto: '',
            cuidadConcert: '',
            descripcionConcierto: '',
            imagenConcierto: '',
            mapaConcierto: '',
            id_evento: "",
            iva: "",
            tarjeta: "",
            direccion_exacta: "",


        })
    const [newimagen, setImagen] = useState({
        imagenConcierto: '',
        mapaConcierto: ''
    })
    const [precios, setPrecios] = useState({
        localidad: '',
        precio_normal: 0,
        precio_discapacidad: 0,
        precio_tarjeta: 0,
        precio_descuento: 0,
        id: '',
        habilitar_cortesia: 0,
        comision_boleto: 0,
        habilitar: ""
    })
    const [selectLocalidad, setLocalidad] = useState([])
    // Boton del evento PROXIMO en la pagina publica (enlace, texto, color). Vacio = "Próximamente" gris sin enlace.
    const esProximo = evento?.estado === "PROXIMO"
    const [botonProximo, setBotonProximo] = useState({ link: "", texto: "", color: "#0d6efd", usarColor: false })
    // Fecha por confirmar (aparte de neweventos: ahi se exige que todo tenga valor)
    const [porConfirmar, setPorConfirmar] = useState(false)
    const linkProximoInvalido = botonProximo.link.trim() !== "" && !/^https?:\/\/\S+$/i.test(botonProximo.link.trim())
    // Banner automatico del carrusel de la pagina: se guarda aparte con su propio boton (no depende de "Actualizar")
    const [banner, setBanner] = useState(BANNER_VACIO)
    const [bannerExiste, setBannerExiste] = useState(false)
    const [bannerGuardando, setBannerGuardando] = useState(false)
    const avisarBanner = (message, color = "bg-warning", estado = "Advertencia") => usedispatch(setToastes({ show: true, message, color, estado }))
    async function cargarBanner() {
        try {
            const r = await ObtenerBannerEvento(evento.codigoEvento)
            const existe = !!(r && r.success && r.data)
            setBannerExiste(existe)
            setBanner(existe ? bannerDesdeServidor(r.data) : BANNER_VACIO)
        } catch (_e) {
            setBannerExiste(false)
            setBanner(BANNER_VACIO)
        }
    }
    async function guardarBannerEvento() {
        setBannerGuardando(true)
        try {
            const datos = await prepararBanner(banner, evento)
            const r = datos ? await GuardarBannerEvento(evento.codigoEvento, datos) : null
            if (r && r.success) {
                avisarBanner("Banner guardado: ya se ve en la página", "bg-success", "Guardado")
                await cargarBanner()
            } else avisarBanner((r && r.message) || "No se guardó el banner")
        } catch (e) {
            avisarBanner(e.message || "No se guardó el banner", "bg-danger", "Hubo un error")
        }
        setBannerGuardando(false)
    }
    async function quitarBannerEvento() {
        setBannerGuardando(true)
        try {
            const r = await QuitarBannerEvento(evento.codigoEvento)
            if (r && r.success) {
                avisarBanner("Banner quitado de la página", "bg-success", "Guardado")
                setBannerExiste(false)
                setBanner(BANNER_VACIO)
            } else avisarBanner((r && r.message) || "No se quitó el banner")
        } catch (_e) {
            avisarBanner("No se quitó el banner", "bg-danger", "Hubo un error")
        }
        setBannerGuardando(false)
    }

    function toggleValueInArray(value) {
        //copia de array de localidades
        let ArrayCopia = selectLocalidad;

        var index = ArrayCopia.findIndex(obj => obj.id == value.id);

        if (index == -1) {
            ArrayCopia.push(value);
        } else {
            ArrayCopia[index] = { ...value }
        }
        setLocalidad(ArrayCopia)
        setPrecios({
            localidad: '',
            precio_normal: 0,
            precio_discapacidad: 0,
            precio_tarjeta: 0,
            precio_descuento: 0,
            habilitar_cortesia: 0,
            comision_boleto: 0,
            habilitar: "NO",

        })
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
    function handelchangeComposeventos(e) {
        let img = new Image()

        if (e.name == "imagenConcierto") {
            setImagen({ ...neweventos, imagenConcierto: e.files[0] })

            img.src = window.URL.createObjectURL(e.files[0])

            img.onload = () => {
                setImagen({ ...newimagen, imagenConcierto: e.files[0] })
                setImagen({ ...newimagen, imagenConcierto: e.files })
            }
            img.onerror = () => {
                setImagen({ ...newimagen, imagenConcierto: '' })
            }
        } else if (e.name == "mapaConcierto") {
            setImagen({ ...neweventos, mapaConcierto: e.files })
        } else {
            setNewEventos({
                ...neweventos,
                [e.name]: e.value
            })

        }

    }
    function soloSelectespacio(e) {
        let array = selectLocalidad
        var index = array.findIndex(obj => obj.localidad == e.value);
        setPrecios({
            precio_normal: array[index] ? array[index].precio_normal : '',
            precio_discapacidad: array[index] ? array[index].precio_discapacidad : '',
            precio_tarjeta: array[index] ? array[index].precio_tarjeta : '',
            precio_descuento: array[index] ? array[index].precio_descuento : '',
            habilitar_cortesia: array[index] ? array[index].habilitar_cortesia : '',
            comision_boleto: array[index] ? array[index].comision_boleto : '',
            habilitar: array[index] ? array[index].habilitar : "NO",
            id: array[index] ? array[index].id : '',
        })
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
        toggleValueInArray(precios)
        showAlernone("")
        setTimeout(() => {
            showAlernone("d-none")
        }, "1500")
    }
    function Actualizar() {

        let info = {
            "id_evento": neweventos.id_evento,
            "nombreConcierto": neweventos.nombreConcierto,
            "fechaConcierto": neweventos.fechaConcierto,
            "horaConcierto": neweventos.horaConcierto,
            "lugarConcierto": neweventos.lugarConcierto,
            "cuidadConcert": neweventos.cuidadConcert,
            "descripcionConcierto": neweventos.descripcionConcierto,
            "imagenConcierto": neweventos.imagenConcierto,
        }
        // Antes se exigia tambien el mapa y, si faltaba algo, no pasaba nada (return mudo). Un evento PROXIMO
        // puede no tener mapa, asi que nunca se podia guardar. Ahora el mapa es opcional y se avisa que falta.
        const faltan = Object.entries(info).filter(([, v]) => v === "" || v === undefined || v === null).map(([k]) => k)
        if (faltan.length) {
            usedispatch(setToastes({ show: true, message: 'Completa los datos del evento antes de actualizar', color: 'bg-warning', estado: 'Datos vacios' }))
            logWithCallback({ modulo: "ModalupdateEvento.Actualizar", faltan }, "warn")
            return
        }
        info.mapaConcierto = neweventos.mapaConcierto || ""
        // Vacia = quitar la direccion exacta y volver a mostrar el lugar
        info.direccion_exacta = limpiarDireccion(neweventos.direccion_exacta)
        info.fecha_por_confirmar = porConfirmar
        if (esProximo) {
            if (linkProximoInvalido) {
                usedispatch(setToastes({ show: true, message: 'El enlace del botón debe empezar con http:// o https://', color: 'bg-warning', estado: 'Enlace no válido' }))
                return
            }
            info.boton_link = botonProximo.link.trim()
            info.boton_texto = botonProximo.texto.trim()
            info.boton_color = botonProximo.usarColor ? botonProximo.color : ""
        }
        actualizarDescription(info).then(oup => {
            if (oup.success) {
                Setshow(false)
                window.location.reload()
            } else {
                usedispatch(setToastes({ show: true, message: oup?.message || 'No se pudo actualizar el evento', color: 'bg-danger', estado: 'Error al actualizar' }))
            }
        }).catch(err =>
            logWithCallback(err))
    }
    async function ActualizarMapa(e) {

        e.target.setAttribute('disabled', "true");
        if (newimagen.mapaConcierto[0] == undefined) {
            usedispatch(setToastes({ show: true, message: 'Adjunte una imagen del los precios', color: 'bg-danger', estado: 'Datos vacios' }))
            e.target.removeAttribute('disabled')
            return
        }

        Obtenerlinkimagen(newimagen.mapaConcierto[0], { comprimir: true, maxAncho: 2400, calidad: 0.88 }).then(oup => {

            if (oup != null) {
                let info = {
                    "id_evento": neweventos.id_evento,
                    "nombreConcierto": neweventos.nombreConcierto,
                    "fechaConcierto": neweventos.fechaConcierto,
                    "horaConcierto": neweventos.horaConcierto,
                    "lugarConcierto": neweventos.lugarConcierto,
                    "cuidadConcert": neweventos.cuidadConcert,
                    "descripcionConcierto": neweventos.descripcionConcierto,
                    "imagenConcierto": neweventos.imagenConcierto,
                    "mapaConcierto": oup
                }

                setTimeout(function () {
                    actualizarDescription(info).then(oup => {
                        if (oup.success) {

                            e.target.removeAttribute('disabled')
                            Setshow(false)

                        }

                    }).catch(err => {
                        e.target.removeAttribute('disabled')
                        logWithCallback(err)
                    })

                }, 1000)

            }

        }).catch(err => {
            logWithCallback(err)
        })




    }
    async function ActualizarImagen(e) {
        if (newimagen.imagenConcierto[0] == undefined) {
            usedispatch(setToastes({ show: true, message: 'Adjunte una imagen del evento', color: 'bg-danger', estado: 'Datos vacios' }))
            //  e.target.removeAttribute('disabled')
            return
        }
        let ouput = await Obtenerlinkimagen(newimagen.imagenConcierto[0], { comprimir: true, maxAncho: 1920 })
        e.target.setAttribute('disabled', "true");
        if (ouput) {
            let info = {
                "id_evento": neweventos.id_evento,
                "nombreConcierto": neweventos.nombreConcierto,
                "fechaConcierto": neweventos.fechaConcierto,
                "horaConcierto": neweventos.horaConcierto,
                "lugarConcierto": neweventos.lugarConcierto,
                "cuidadConcert": neweventos.cuidadConcert,
                "descripcionConcierto": neweventos.descripcionConcierto,
                "imagenConcierto": ouput,  
                "mapaConcierto": neweventos.mapaConcierto       
            }
            logWithCallback(info)
            setTimeout(async function () {
                logWithCallback("actualiza")
                let imgen = await actualizarDescription(info)
                if (imgen.success) {
                    Setshow(false)
                } else {
                    usedispatch(setToastes({ show: true, message: 'Hubo un error al actualizar datos', color: 'bg-danger', estado: 'Error al actualizar' }))
                }

            }, 1000)
        }
    }
    function cerrar() {
        setImagen({
            imagenConcierto: '',
            mapaConcierto: ''
        })
        Setshow(false)
    }

    useEffect(() => {
        
        setNewEventos(
            {
                nombreConcierto: evento.nombreConcierto ? evento.nombreConcierto : '',
                fechaConcierto: evento.fechaConcierto ? new Date(evento.fechaConcierto).toISOString().slice(0, 10) : '',
                horaConcierto: evento.horaConcierto ? evento.horaConcierto : '',
                lugarConcierto: evento.lugarConcierto ? evento.lugarConcierto : '',
                cuidadConcert: evento.cuidadConcert ? evento.cuidadConcert : '',
                descripcionConcierto: evento.descripcionConcierto ? evento.descripcionConcierto : '',
                fechaCreacion: evento.fechaCreacion ? evento.fechaCreacion : '',
                imagenConcierto: evento.imagenConcierto ? evento.imagenConcierto : '',
                mapaConcierto: evento.mapaConcierto ? evento.mapaConcierto : '',
                id_evento: evento.id,
                iva: "",
                tarjeta: "",
                direccion_exacta: evento.direccion_exacta ? evento.direccion_exacta : ""
            })
        setPorConfirmar(fechaPorConfirmar(evento))
            
        // [DIAG LOCALIDADES] La lista de localidades de este modal NO se consulta aca: llega
        // ya masticada en la prop 'evento.LocalodadPrecios', que el padre (Evetoespecifico.js)
        // arma con AxioBoleteria.get("ListaPreciosLocalidades/" + id) (backend ms_login).
        // Si aca sale [] o undefined -> ese endpoint no devolvio filas para este evento.
        // Nota: la pantalla de VENTA si muestra localidades porque las saca del mapa del
        // espacio (listar_localidades filtrado por lugarConcierto), no de este endpoint.
        console.log("[DIAG LOCALIDADES][ModalUpdate] evento.id:", evento?.id, "| LocalodadPrecios:", Array.isArray(evento?.LocalodadPrecios) ? evento.LocalodadPrecios.length : evento?.LocalodadPrecios, evento?.LocalodadPrecios)
        if (!Array.isArray(evento?.LocalodadPrecios) || evento.LocalodadPrecios.length === 0) {
            console.warn("[DIAG LOCALIDADES][ModalUpdate] LocalodadPrecios vacio/invalido: el modal de edicion mostrara el select de localidades vacio. Revisar en consola los logs [DIAG LOCALIDADES] de Evento() para ver cual de los 2 backends no respondio.")
        }
        setLocalidad(Array.isArray(evento?.LocalodadPrecios) ? evento.LocalodadPrecios : [])

        // Boton del evento PROXIMO: se lee de la tabla eventos (la cabecera de mikroti puede no traer estas columnas)
        const cargarBoton = (ev) => setBotonProximo({
            link: ev?.boton_link || "",
            texto: ev?.boton_texto || "",
            color: ev?.boton_color || "#0d6efd",
            usarColor: !!ev?.boton_color,
        })
        cargarBoton(evento)
        if (show && evento?.estado === "PROXIMO" && evento?.codigoEvento) {
            ObtenerEventoPorCodigo(evento.codigoEvento).then((r) => { if (r?.success && r.data) cargarBoton(r.data) })
        }
        if (show && evento?.estado !== "PROXIMO" && evento?.codigoEvento) cargarBanner()
    }, [show])
    return (
        <Modal
            show={show}
            size='lg'
            onHide={() => cerrar()}
        >
            <Modal.Header >
                <h5>Editar datos del Evento</h5>
                <button type="button" className="close"
                    onClick={() => cerrar()}>
                    X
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
                                    <div className="form-check mb-3">
                                        <input className="form-check-input" type="checkbox" id="fechaPorConfirmarEditar"
                                            checked={porConfirmar} onChange={(e) => setPorConfirmar(e.target.checked)} />
                                        <label className="form-check-label small" htmlFor="fechaPorConfirmarEditar">
                                            <b>Fecha por confirmar.</b> El evento se vende normal, pero en la página, las apps, los boletos y los correos
                                            sale "Fecha por confirmar" en vez de la fecha y la hora, y no se da por terminado. La fecha y la hora de aquí
                                            quedan solo como referencia interna.
                                        </label>
                                    </div>
                                </div>
                                <div className="col-12 col-md-6">
                                    <label className="form-label">Hora</label>
                                    <div className="input-group mb-3">
                                        <div className="input-group-prepend">
                                            <span className="input-group-text"><i className="fa fa-clock"></i></span>
                                        </div>
                                        <input type="time" className="form-control" id="horaConcierto" name="horaConcierto"
                                            value={moment(neweventos.horaConcierto, ["h:mm A"]).format("HH:mm")}
                                            onChange={(e) => handelchangeComposeventos(e.target)}
                                            placeholder="hora del evento" />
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
                                            disabled={true}
                                            onChange={(e) => handelchangeComposeventos(e.target)}
                                            placeholder="Imagen del concierto" />

                                    </div>
                                </div>
                                {show && !esProximo && neweventos.lugarConcierto && (
                                    <div className="col-12">
                                        <AvisoEspacioEnUso lugar={neweventos.lugarConcierto} codigoEvento={evento?.codigoEvento || ""} />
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
                                            id="cuidadConcert" placeholder="Ciudad " />

                                    </div>
                                </div>
                                <CampoDireccionExacta valor={neweventos.direccion_exacta}
                                    onChange={(v) => setNewEventos((prev) => ({ ...prev, direccion_exacta: v }))} />
                                <div className="col-12 col-md-6">
                                    <label className="form-label">Descripción </label>
                                    <div className="input-group mb-3">
                                        <div className="input-group-prepend">
                                            <span className="input-group-text">
                                                <i className="fa fa-bookmark"></i>
                                            </span>
                                        </div>
                                        <input type="text" name="descripcionConcierto" className="form-control "
                                            onChange={(e) => handelchangeComposeventos(e.target)}
                                            value={neweventos.descripcionConcierto}
                                            id="descripcionConcierto" placeholder="Descriptión del concierto" />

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
                                            <option value={"0.08"} >8%</option>
                                            <option value={"0.12"} >12%</option>
                                            <option value={"0.14"} >14%</option>
                                            <option value={"0.15"} >15%</option>
                                            <option value={"0.16"} >15%</option>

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
                                        <select className="form-control" name="tarjeta" value={neweventos.tarjeta} onChange={(e) => handelchangeComposeventos(e.target)}>
                                            <option disabled value={""}>Seleccione el porsentaje del tarjeta </option>
                                            <option value={"1.00"} >0%</option>
                                            <option value={"1.08"} >8%</option>
                                            <option value={"1.12"} >12%</option>
                                            <option value={"1.14"} >14%</option>

                                        </select>


                                    </div>
                                </div>


                                <div className="col-12 col-md-12 d-none">
                                    <label className="form-label"> {neweventos.imagenConcierto ? "Hay una imagen Cargada " : "Seleccione una imagen del concierto"}</label>
                                    <div className="input-group mb-3">

                                        <input type="file" accept="image/*" name="imagenConcierto" className="form-control "
                                            onChange={(e) => handelchangeComposeventos(e.target)}
                                            id="imagenConcierto" placeholder="Imagen del concierto" />

                                    </div>
                                </div>
                                <div className="col-12 col-md-12 d-none">
                                    <label className="form-label"> {neweventos.mapaConcierto ? "Hay un mapa Cargada " : "Subir imagen del mapa"}</label>
                                    <div className="input-group mb-3">

                                        <input type="file" accept="image/*" name="mapaConcierto" className="form-control "
                                            onChange={(e) => handelchangeComposeventos(e.target)}
                                            id="mapaConcierto" placeholder="Imagen del mapa" />

                                    </div>
                                </div>


                            </div>




                            <div className="col-12 d-none">

                                <h3>Precios de Localidades </h3>
                                <div className="d-flex flex-wrap">
                                    <div className="input-group mb-3 col-6">
                                        <div className="input-group-prepend">
                                            <span className="input-group-text"><i className="fa fa-map"></i></span>
                                        </div>
                                        <select className="form-control" name="localidad" value={precios.localidad} onChange={(e) => soloSelectespacio(e.target)}>
                                            <option value={""}>Seleccione localidad</option>
                                            {selectLocalidad.map((e, i) => {
                                                <option></option>
                                                return (
                                                    <option value={e.localidad} key={i + "op" + e.localidad}>{e.localidad}</option>
                                                )
                                            })


                                            }

                                        </select>
                                    </div>
                                    <div className="col-4">
                                        <button className="numero btn btn-success" onClick={(e) => Agregarprecios()} disabled={!Object.values({ ...precios, habilitar: "NO" }).every((e) => e)} >  Actualizar precios</button>
                                    </div>
                                    <div className="col-6">
                                        <Alert className={alertnone} variant="success">
                                            Precios actualizados a la Localidad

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
                                        <label >PRECIO DISCAPACIDA</label>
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
                                        <label >Comision boleto </label>
                                    </div>
                                    <input className="numero form-control col-4" value={precios.comision_boleto} name="comision_boleto" onChange={(e) => handelchangeLocalidad(e.target)} />
                                </div>


                            </div>



                        </div>



                    </div>
                </div>
                {esProximo &&
                    <div className="border rounded p-3 mx-3 mb-3">
                        <h6 className="mb-1"><b>Botón en la página (evento próximo)</b></h6>
                        <p className="text-muted small mb-3">Déjalo vacío para mostrarlo como siempre: "{TEXTO_PROXIMO_DEFECTO}" en gris y sin enlace.</p>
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
                                    <Form.Check type="switch" id="usarColorBotonProximoEditar" className="mr-3"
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
                    </div>}
                {!esProximo && evento?.codigoEvento &&
                    <div className="mx-3">
                        <BannerEvento valor={banner} onChange={setBanner} evento={evento} idBase="bannerEditarEvento" aviso={avisarBanner} deshabilitado={bannerGuardando} />
                        <div className="d-flex justify-content-end mb-3">
                            {bannerExiste && !banner.activo &&
                                <button type="button" className="btn btn-outline-danger mr-2" disabled={bannerGuardando} onClick={quitarBannerEvento}>Quitar banner de la página</button>}
                            {banner.activo &&
                                <button type="button" className="btn btn-primary" disabled={bannerGuardando || !!faltaBanner(banner)} onClick={guardarBannerEvento}>
                                    {bannerGuardando ? "Guardando..." : bannerExiste ? "Actualizar banner" : "Guardar banner"}
                                </button>}
                        </div>
                    </div>}
                <div className="d-flex modal-footer justify-content-end align-items-end">
                    <button className="btn btn-success" disabled={esProximo && linkProximoInvalido} onClick={(e) => Actualizar(e)}>Actualizar</button>

                </div>
                <div className="row">
                    <div className="col-12">
                        <div className="col-12 col-md-12 ">
                            <label className="form-label"> {neweventos.imagenConcierto ? "Hay una imagen Cargada " : "Seleccione una imagen del concierto"}</label>
                            <div className="input-group mb-3">

                                <input type="file" accept="image/*" name="imagenConcierto" className="form-control "
                                    onChange={(e) => handelchangeComposeventos(e.target)}
                                    id="imagenConcierto" placeholder="Imagen del concierto" />

                            </div>
                        </div>
                        <div className="text-center">
                            <button className="btn btn-success" onClick={ActualizarImagen}>Actualizar imagen de evento</button>
                        </div>

                    </div>
                    <div className="col-12">
                        <div className="col-12 col-md-12  ">
                            <label className="form-label"> {neweventos.mapaConcierto ? "Hay un mapa Cargada " : "Subir imagen del mapa"}</label>
                            <div className="input-group mb-3">

                                <input type="file" accept="image/*" name="mapaConcierto" className="form-control "
                                    onChange={(e) => handelchangeComposeventos(e.target)}
                                    id="mapaConcierto" placeholder="Imagen del mapa" />

                            </div>
                        </div>
                        <div className="text-center ">
                            <button className="btn btn-success" onClick={(e) => ActualizarMapa(e)}>Actualizar imagen de precios</button>
                        </div>
                    </div>
                </div>
            </Modal.Body>
        </Modal>)

}
export default Modalupdate