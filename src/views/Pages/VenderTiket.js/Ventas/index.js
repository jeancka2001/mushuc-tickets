import { useEffect, useRef, useState } from "react"
import { useParams, useNavigate } from "react-router-dom";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import { aplicaComisionBoletoParaMetodo, GetMetodo, GetValores, getVerTienda, LimpiarLocalStore, Limpiarseleccion, Limpiarselecciondos, ListaElimnaLCompleta, TiendaIten, TotalSelecion, verAsientos } from "utils/CarritoLocalStorang";
import { AxioBoleteria, Axiosmikroserdos, mikroAxios } from "utils/index.js";
import { buscarcliente, correlativosadd, quitarsilla } from "utils/Querypanelsigui";
import { useDispatch, useSelector } from "react-redux"
import { clienteInfo, DatosUsuariosLocalStorag, getCedula, getDatosUsuariosLocalStorag, setDatosUser, UpdateDatosUsuariosLocalStorag } from "utils/DatosUsuarioLocalStorag";
import { DatosUsuariocliente, Eventolocalidad, Metodos, ComisionesPago } from "utils/constantes";
import { ListarMetodosPagoActivos } from "utils/ConfiguracionPagosQuery";
import { PermisoCortesia } from "utils/VentaPersonalQuery";
import { metodosVisibles } from "utils/metodosVenta";
import ModalPago from "views/Components/MODAL/ModalPago";
import { setModal } from "StoreRedux/Slice/SuscritorSlice";
import { borrarseleccion } from "StoreRedux/Slice/sillasSlice";
import { cargarmapa, clearMapa, filtrarlocali, settypo } from "StoreRedux/Slice/mapaLocalSlice";
import ModalEfectivofACILITO from "views/Components/MODAL/Modalefectivo";
import ModalEfectivo from "../Modal/Modalefectivo";
import ModalConfima from "views/Components/MODAL/Modalconfirmacion";
import ReporteView from "views/Components/MODAL/ModalReporte";
import { Emailcontec, formatearNumero } from "utils/Emails/index";
import { localidaandespacio } from "utils/Querypanel";
import LocalidadmapViews from "views/Components/MODAL/Modallocalida";
import axios from "axios";
import { logWithCallback } from "utilsstile.js/style";
import { verificarCompraPendiente } from "utils/pagos/Queripagos";
import { ListarDescuentosVendedor } from "utils/DescuentosEventoQuery";
import { errorDeRuc } from "utils/identificacion";
function ventasView() {
    let usedispatch = useDispatch()
    let history = useNavigate()
    let modalshow = useSelector((state) => state.SuscritorSlice)
    let sillas = useSelector((state) => state.sillasSlice.sillasSelecionadas)

    let [datos, setDausuario] = useState({
        nombreCompleto: '',
        ciudad: '',
        email: '',
        movil: '',
        resgistro: '',
        password: '',
        registro: 0
    })
    const [checked, setChecked] = useState({
        Efectivo: "",
        Fisico: "",
        Tarjeta: "",
        Deposito: "",
        Transferencia: ""
    })
    const checkds = useRef(null)
    const checkdss = useRef(null)
    const checkdsss = useRef(null)
    const [check, setCheck] = useState(false)
    function resetBeneficiosCliente() {
        if (checkds.current) {
            checkds.current.checked = false
        }
        if (checkdsss.current) {
            checkdsss.current.checked = false
        }
        UpdateDatosUsuariosLocalStorag({ discapacidad: 'No', naipes: 'No' })
    }
    function CambiarCheck() {
        let users = getDatosUsuariosLocalStorag()
        const siguienteValor = (users.discapacidad == 'No' || users.discapacidad == undefined) ? 'Si' : 'No'
        if (checkds.current) {
            checkds.current.checked = siguienteValor == 'Si'
        }
        UpdateDatosUsuariosLocalStorag({ discapacidad: siguienteValor })
        ListaPrecioset(GetValores())
    }
    function CambiarCheckss() {
        let users = getDatosUsuariosLocalStorag()
        const siguienteValor = users.naipes == 'No' ? 'Si' : 'No'
        if (checkdsss.current) {
            checkdsss.current.checked = siguienteValor == 'Si'
        }
        UpdateDatosUsuariosLocalStorag({ naipes: siguienteValor })
    }
    const intervalolista = useRef(null)
    const [select, setSelecte] = useState("")
    // Metodos que ESTE vendedor puede usar (usuario_metodos_pago). null = cargando.
    // { restringido, metodos: [...] } o { error: true } (el backend igual valida la venta)
    const [permisosMetodos, setPermisosMetodos] = useState(null)
    let [evento, setEvento] = useState([])
    let [eventocoret, setEventoCortesia] = useState([])
    const [buscandoCliente, setBuscandoCliente] = useState(false)
    let { id } = useParams()
    const [listaPrecio, ListaPrecioset] = useState({
        total: 0,
        subtotal: 0,
        comision: 0,
        comision_bancaria: 0,
        desc: 0,
        iva: 0,
        desctc: 0
    })
    const obtenerFactorCorrelativo = (precio) => {
        const raw = Number(
            precio?.correlativo_factor_boletos ||
            precio?.factor_boletos ||
            (String(precio?.correlativo_doble_boleto).toLowerCase() === "true" ? 2 : 1)
        )
        const entero = Number.isFinite(raw) ? Math.floor(raw) : 1
        if (entero < 1) return 1
        if (entero > 10) return 10
        return entero
    }

    const obtenerModalidadCorrelativa = (precio) => {
        const factor = obtenerFactorCorrelativo(precio)
        return factor > 1 ? "DOUBLE" : "SIMPLE"
    } 

    const esTerceraEdad = (edad) => {
        const edadNumero = parseInt(edad, 10)
        return Number.isFinite(edadNumero) && edadNumero >= 65
    }

    const calcularDiscapacidadFinal = (persona = {}) => {
        const discapacidadActual = String(persona?.discapacidad || 'No')
        if (discapacidadActual == 'Si') return 'Si'
        return esTerceraEdad(persona?.edad) ? 'Si' : 'No'
    }

    const aplicarDescuentoAutomaticoUI = (estadoDescuento) => {
        const activar = estadoDescuento == 'Si'
        if (checkds.current) {
            checkds.current.checked = activar
        } else {
            const checkDescuento = document.getElementById("descuento")
            if (checkDescuento) {
                checkDescuento.checked = activar
            }
        }
        UpdateDatosUsuariosLocalStorag({ discapacidad: estadoDescuento })
        ListaPrecioset(GetValores())
    }


    function handelChange(e) {
        setDausuario({
            ...datos,
            [e.name]: e.value
        })
        DatosUsuariosLocalStorag({
            ...datos,
            [e.name]: e.value
        })
    }

    const ObtenerEventos = async () => {
        try {
            let { data } = await mikroAxios.get("Boleteria/Eventos/" + id)
            let array = data.data[0].map((el, inde) => {
                return {
                    ...el,
                    "precio_normal": "0",
                    "precio_discapacidad": "0.00",
                    "precio_descuento": "0.00",
                    "precio_tarjeta": "0.00",
                    "comision_boleto": "0.00",
                }
            })
            setEvento([...data.data[0]])
            setEventoCortesia([...array])
        } catch (error) {
            logWithCallback(error)
        }
    }
    async function buscarsuscritor() {
        if (buscandoCliente) {
            return
        }

        resetBeneficiosCliente()
        let nombre = $('#cedula').val()
        // Venta a un RUC: tiene que ser valido (cedula de 10 digitos y demas identificaciones no cambian)
        const rucMal = errorDeRuc(String(nombre || "").trim())
        if (rucMal) {
            usedispatch(setToastes({ show: true, message: rucMal, color: 'bg-danger', estado: "RUC inválido" }))
            return
        }
        let informacion = {
            "cedula": !isNaN(nombre.trim()) ? nombre.trim() : '',
            "email": isNaN(nombre.trim()) ? nombre.trim().replace(/"/g, '@') : ''
        }
        setBuscandoCliente(true)
        console.groupCollapsed(`[Ventas][buscarCliente] inicio cedula=${nombre.trim()} evento=${id}`)
        console.time("[Ventas][buscarCliente] total")
        try {
            console.time("[Ventas][buscarCliente] servicio buscarcliente")
            console.log("[Ventas][buscarCliente] ejecutando servicio", {
                servicio: "buscarcliente",
                endpoint: "ms_login/api/v1/consultar_cedula",
                estado: "iniciado"
            })
            const ouput = await buscarcliente({ ...informacion })
            console.timeEnd("[Ventas][buscarCliente] servicio buscarcliente")
            console.log("[Ventas][buscarCliente] servicio finalizado", {
                servicio: "buscarcliente",
                estado: "finalizado",
                success: ouput?.success
            })

            ListaPrecioset(GetValores())
            setSelecte("Transferencia")
            if (!ouput.success) {
                try {
                    console.time("[Ventas][buscarCliente] servicio getCedula")
                    console.log("[Ventas][buscarCliente] ejecutando servicio", {
                        servicio: "getCedula",
                        endpoint: "sris/ConsultasCedula",
                        estado: "iniciado"
                    })
                    const salida = await getCedula(nombre)
                    console.timeEnd("[Ventas][buscarCliente] servicio getCedula")
                    console.log("[Ventas][buscarCliente] servicio finalizado", {
                        servicio: "getCedula",
                        estado: "finalizado",
                        tieneSalida: !!salida,
                        discapacidad: salida?.discapacidad
                    })
                    if (salida.success) {
                        usedispatch(setToastes({ show: true, message: ouput.message, color: 'bg-warning', estado: "No hubo ninguna coincidencia" }))
                        setDausuario({
                            ...datos,
                            nombreCompleto: '',
                            ciudad: '',
                            email: '',
                            movil: '',
                            resgistro: '',
                            password: '',
                            registro: 0,
                            cedula: nombre.trim(),
                        })
                        return
                    }
                    else {
                        const discapacidadFinal = calcularDiscapacidadFinal(salida)
                        setDausuario({
                            ...datos,
                            nombreCompleto: salida.name,
                            email: String(salida.name).replaceAll(" ", "") + "@gmail.com",
                            ciudad: salida.direccion,
                            cedula: nombre.trim(),
                            movil: salida.telefono ? salida.telefono : "0999999999",
                            discapacidad: discapacidadFinal,
                            registro: 0
                        })
                        $.alert("Recuerda solicitar Correo y número Celular")
                        DatosUsuariosLocalStorag({
                            ...datos,
                            nombreCompleto: salida.name,
                            email: String(salida.name).replaceAll(" ", "") + "@gmail.com",
                            ciudad: id,
                            movil: salida.telefono ? salida.telefono : "0999999999",
                            discapacidad: discapacidadFinal,
                            password: salida.cedula,
                            cedula: nombre.trim()
                        })

                        sessionStorage.setItem(DatosUsuariocliente, JSON.stringify({
                            ...datos,
                            nombreCompleto: salida.name,
                            email: salida.email ? salida.email : String(salida.name).replaceAll(" ", "") + "@gmail.com",
                            ciudad: id,
                            movil: salida.telefono ? salida.telefono : "0999999999",
                            discapacidad: discapacidadFinal,
                            password: salida.cedula,
                            cedula: nombre.trim()
                        }))
                        UpdateDatosUsuariosLocalStorag({ menor: 'No', naipes: "No", discapacidad: discapacidadFinal })
                        aplicarDescuentoAutomaticoUI(discapacidadFinal)
                        $("#search").addClass("d-none")
                    }

                    ListaPrecioset(GetValores())
                } catch (erro) {
                    console.timeEnd("[Ventas][buscarCliente] servicio getCedula")
                    console.warn("[Ventas][buscarCliente] servicio con error", {
                        servicio: "getCedula",
                        error: erro
                    })
                    UpdateDatosUsuariosLocalStorag({ ...datos, menor: 'No', naipes: "No", cedula: nombre.trim() })
                }

                return
            }

            const discapacidadFinal = calcularDiscapacidadFinal(ouput?.data || {})
            setDausuario({
                ...ouput.data,
                discapacidad: discapacidadFinal,
                registro: 1,
                cedula: nombre.trim()
            })
            DatosUsuariosLocalStorag({ ...ouput.data, discapacidad: discapacidadFinal, cedula: nombre.trim() })
            UpdateDatosUsuariosLocalStorag({ menor: 'No', naipes: "No", discapacidad: discapacidadFinal, cedula: nombre.trim() })
            aplicarDescuentoAutomaticoUI(discapacidadFinal)

            Axiosmikroserdos.get("api/Valida_Descuento/" + nombre.trim() + "/" + id)
                .then(({ data }) => {
                    if (data.estado) {
                        let datosDescuento = data.data
                        let texto = "Nombre: " + datosDescuento.name + "\n edad: " + data.data.edad + "\n fecha: " + data.data.fecha_nacimiento + "\n" + data.mensaje
                        
                        // Aplicar descuento automatico cuando hay discapacidad o tercera edad (>=65)
                        const discapacidadFinal = calcularDiscapacidadFinal(datosDescuento)
                        if (discapacidadFinal == 'Si') {
                            aplicarDescuentoAutomaticoUI('Si')
                        }
                        
                        usedispatch(setToastes({
                            show: true,
                            message: texto,
                            color: 'bg-info',
                            estado: "Verificar "
                        }))
                    }
                })
                .catch((errorDescuento) => {
                    logWithCallback({ modulo: "Ventas.buscarsuscritor", servicio: "Valida_Descuento", error: errorDescuento })
                })
        } catch (erro) {
            console.warn("[Ventas][buscarCliente] error general del flujo", erro)
            setDausuario({
                ...datos,
                registro: 1,
                cedula: nombre.trim()
            })
            DatosUsuariosLocalStorag({ ...datos, cedula: nombre.trim() })
            UpdateDatosUsuariosLocalStorag({ menor: 'No', naipes: "No", cedula: nombre.trim() })
        } finally {
            console.timeEnd("[Ventas][buscarCliente] total")
            console.groupEnd()
            setBuscandoCliente(false)
        }
    }


    function restaprecio(e) {
        const valores = JSON.parse(sessionStorage.getItem(Eventolocalidad))
        let check = document.getElementById("ventas")

        let mapath = { precio: valores.find(el => el.id == e.ideprecio) }
        let user = getDatosUsuariosLocalStorag()
        const factor = obtenerFactorCorrelativo(mapath.precio)
        const modalidadCodigo = obtenerModalidadCorrelativa(mapath.precio)
        let producto = {
            cantidad: -factor,

            localidad: mapath.precio.localidad,
            localidaEspacio: {
                ...mapath.precio,
                factor_boletos: factor,
                cantidad_paquetes: 1,
                modalidad_codigo: modalidadCodigo,
            },
            id: mapath.precio.idcolor,
            fila: 0,
            valor: mapath.precio.precio_normal,
            nombreConcierto: sessionStorage.getItem("consierto"),
            factor_boletos: factor,
            cantidad_paquetes: 1,
            modalidad_codigo: modalidadCodigo,
        }
        if (check.checked) {
            getVerTienda().find(e => e.localidaEspacio["idcolor"] == mapath.precio.idcolor) == undefined ? TiendaIten({ ...producto, "protocol": "protoco", tipo: "correlativo" }) : TiendaIten({ ...producto, protocol: getVerTienda().find(e => e.localidaEspacio["idcolor"] == mapath.precio.idcolor).protocol, tipo: "correlativo" })

            ListaPrecioset(GetValores())
            return
        }
        getVerTienda().find(e => e.localidaEspacio["idcolor"] == mapath.precio.idcolor) == undefined ? TiendaIten({ ...producto, "protocol": "protoco", tipo: "correlativo" }) : TiendaIten({ ...producto, protocol: getVerTienda().find(e => e.localidaEspacio["idcolor"] == mapath.precio.idcolor).protocol, tipo: "correlativo" })

        ListaPrecioset(GetValores())
        correlativosadd({
            "id": mapath.precio.idcolor,
            "estado": "reservado",
            "cedula": user.cedula,
            "mas": "menos",
            random: sessionStorage.getItem("random"),
            "cantidad": factor
        }).then(oupt => {
            if (oupt.success) {

            }

        }).catch(err => {
            logWithCallback(err)
        })
        if (e.ideprecio == 433) {
            UpdateDatosUsuariosLocalStorag({ menor: 'No' })
        }

    }
    function agregar(e) {
        console.log(sessionStorage.getItem(Eventolocalidad))
        const valores = JSON.parse(sessionStorage.getItem(Eventolocalidad))

        console.log("evento localidad", valores)
        let checks = document.getElementById("ventas")
        let user = getDatosUsuariosLocalStorag()
        logWithCallback(e)
        let mapath = { precio: valores.find(el => el.id == e.ideprecio) }
        const factor = obtenerFactorCorrelativo(mapath.precio)
        const modalidadCodigo = obtenerModalidadCorrelativa(mapath.precio)
        
        console.log("1" , e.ideprecio)
        
        logWithCallback({ mapath, valores })
        let protoco = moment().format("YYYYMMDDHHMMSS")
        console.log("inicio")
console.log({ check })
console.log({ e })
console.log({ mapath })
console.log({ user })
console.log({ protoco })
console.log("fin")
        let producto = {
            cantidad: factor,
            localidad: mapath.precio.localidad,
            localidaEspacio: {
                ...(check ? e : mapath.precio),
                factor_boletos: factor,
                cantidad_paquetes: 1,
                modalidad_codigo: modalidadCodigo,
            },
            id: mapath.precio.idcolor,
            tipo: "correlativo",
            fila: 0,
            discapacidad: mapath.precio.precio_discapacidad,
            valor: check ? e.precio_normal : mapath.precio.precio_normal,
            nombreConcierto: sessionStorage.getItem("consierto") ? sessionStorage.getItem("consierto") : '',
            factor_boletos: factor,
            cantidad_paquetes: 1,
            modalidad_codigo: modalidadCodigo,
        }
        console.log(producto)
        logWithCallback(producto)
        if (checks.checked) {
            getVerTienda().find(e => e.localidaEspacio["idcolor"] == mapath.precio.idcolor) == undefined ? TiendaIten({ ...producto, "protocol": protoco, tipo: "correlativo" }) : TiendaIten({ ...producto, protocol: getVerTienda().find(e => e.localidaEspacio["idcolor"] == mapath.precio.idcolor).protocol, tipo: "correlativo" })
            ListaPrecioset(GetValores())
            return
        }
        if (TotalSelecion() < 10) {
            getVerTienda().find(e => e.localidaEspacio["idcolor"] == mapath.precio.idcolor) == undefined ? TiendaIten({ ...producto, "protocol": protoco, tipo: "correlativo" }) : TiendaIten({ ...producto, protocol: getVerTienda().find(e => e.localidaEspacio["idcolor"] == mapath.precio.idcolor).protocol, tipo: "correlativo" })

            ListaPrecioset(GetValores())

            correlativosadd({
                "id": mapath.precio.idcolor,
                "estado": "reservado",
                "cedula": user.cedula,
                "mas": "mas",
                random: sessionStorage.getItem("random"),
                "cantidad": factor
            }).then(oupt => {

            }

            ).catch(erro => {
            })
            if (e.ideprecio == 433) {
                UpdateDatosUsuariosLocalStorag({ menor: 'Si' })
            }

        }
        else {

            $.confirm({
                title: 'Limite alcanzado',
                content: 'Solo puede registrar 10 boletos por compra',
                type: 'red',
                typeAnimated: true,
                buttons: {
                    close: function () {
                    }
                }
            });
            // succesLimit()
        }
    }
    function handelMetodopago(target, value) {
        if (target.name == "selctmet") {
            setSelecte(value)
            // let names = target.value.replace("Efectivo-Local", "Fisico")

            sessionStorage.setItem(Metodos, target.value)
            ListaPrecioset(GetValores())
        } else {
            setSelecte(value)
            sessionStorage.setItem(Metodos, value)
            ListaPrecioset(GetValores())
        }

    }
    /* Descuentos (%) del evento que ESTE usuario tiene autorizados
       (Admin > Evento > Descuentos). Antes el selector solo existia dentro
       de ModalPago, que aca solo se abre para pasarelas (Tarjeta/Duna/
       PagoPlux/Payphone): en Efectivo-Local, Tarjeta-Local, Transferencia,
       etc. no habia forma de aplicarlo. Se elige aca, antes de "Pagar", y
       queda en sessionStorage (descuentoVentaSel) igual que en ModalPago:
       GetValores() lo usa para los totales y PagoRapido lo manda al backend,
       que lo revalida. */
    const [descuentosVend, setDescuentosVend] = useState([])
    // El valor real vive en sessionStorage (PagoRapido lo limpia al registrar
    // la compra); el state solo fuerza el re-render al cambiarlo.
    const [, setDescuentoSelId] = useState(null)
    const descuentoSelId = (() => {
        try {
            const sel = JSON.parse(sessionStorage.getItem("descuentoVentaSel") || "null")
            return sel && sel.id && !sel.codigo ? sel.id : null
        } catch (_e) { return null }
    })()
    useEffect(() => {
        // Una seleccion de otra venta/evento no debe arrastrarse.
        sessionStorage.removeItem("descuentoVentaSel")
        setDescuentoSelId(null)
        const user = clienteInfo()
        if (!id || !user || !user.id) { setDescuentosVend([]); return }
        ListarDescuentosVendedor(id, user.id)
            .then((resp) => setDescuentosVend(Array.isArray(resp?.data) ? resp.data : []))
            .catch(() => setDescuentosVend([]))
    }, [id])
    function elegirDescuentoVenta(idDescuento) {
        setDescuentoSelId(idDescuento)
        const elegido = descuentosVend.find((d) => d.id === idDescuento)
        if (elegido) {
            sessionStorage.setItem("descuentoVentaSel", JSON.stringify({
                id: elegido.id,
                porcentaje: Number(elegido.porcentaje),
                aplica_sobre: elegido.aplica_sobre === "base" ? "base" : "final",
                codigoEvento: id,
            }))
        } else {
            sessionStorage.removeItem("descuentoVentaSel")
        }
        ListaPrecioset(GetValores())
    }
    const descuentoVentaSel = descuentosVend.find((d) => d.id === descuentoSelId) || null

    useEffect(() => {
        ListarMetodosPagoActivos(id).then((resp) => {
            if (Array.isArray(resp?.data)) sessionStorage.setItem(ComisionesPago, JSON.stringify(resp.data))
            if (resp?.success && Array.isArray(resp.data)) {
                setPermisosMetodos({ restringido: resp.restringido === true, metodos: resp.data.map((m) => m.metodo) })
            } else {
                setPermisosMetodos({ error: true })
            }
        }).catch(() => setPermisosMetodos({ error: true }))

        let metodo = sessionStorage.getItem(Metodos)
        sessionStorage.setItem(Metodos, "Transferencia")
        setChecked({
            Fisico: "",
            Efectivo: "",
            Tarjeta: "",
            Deposito: "",
            Transferencia: "Transferencia"
        })
        setSelecte(metodo)
        ListaPrecioset(GetValores())
        ObtenerEventos()

    }, [])
    useEffect(() => {
        ListaPrecioset(GetValores())
    }, [sillas])
    const opcionesMetodo = metodosVisibles(permisosMetodos)
    // Cortesia ($0.00): solo si el usuario esta autorizado (Editar usuario > "Puede registrar cortesias"; admin siempre).
    // Es un tipo de venta aparte: el metodo pasa a "Cortesia", todo vale $0.00 y queda marcada en la Factura Final.
    const [puedeCortesia, setPuedeCortesia] = useState(false)
    useEffect(() => {
        const u = clienteInfo()
        if (u && u.id) PermisoCortesia(u.id).then((r) => setPuedeCortesia(!!(r && r.permitido === true)))
    }, [])
    // Suelta las entradas seleccionadas (libera asientos y reservas) SIN borrar los datos del cliente ni el metodo elegido
    function liberarSeleccion() {
        const sillasatos = verAsientos()
        const user = getDatosUsuariosLocalStorag()
        usedispatch(clearMapa({}))
        usedispatch(borrarseleccion({ estado: "seleccionado" }))
        const array = ListaElimnaLCompleta()
        if (array.length > 0) quitarsilla({ "array": [...array] }).catch(err => logWithCallback(err))
        const correlativos = getVerTienda().filter(e => e.tipo == "correlativo")
        if (correlativos.length > 0) {
            correlativos.forEach((elem, index) => {
                setTimeout(function () {
                    correlativosadd({ "id": elem.id, "estado": "disponible", "mas": "eliminar", "cedula": user.cedula, "cantidad": elem.cantidad })
                        .catch(err => logWithCallback(err))
                }, 20 * index)
            })
        } else {
            sillasatos.forEach((elem, index) => {
                setTimeout(function () {
                    correlativosadd({ "estado": "disponible", "cedula": user.cedula, "cantidad": 0, "mesa": [{ ...elem }] })
                        .catch(err => logWithCallback(err))
                }, 20 * index)
            })
        }
        Limpiarselecciondos()
        LimpiarLocalStore()
        ListaPrecioset(GetValores())
    }
    function CambiarCortesia(marcado) {
        // Los precios del carrito se toman al agregar cada localidad: no se mezclan ventas normales con cortesias.
        // Con entradas ya seleccionadas se avisa y se ofrece soltarlas y cambiar de una vez.
        if (TotalSelecion() > 0) {
            $.confirm({
                title: marcado ? 'Pasar a cortesía' : 'Volver a venta normal',
                content: 'Tienes entradas seleccionadas y no se pueden mezclar ventas normales con cortesías. ' +
                    'Se soltarán esas entradas (quedan libres otra vez) y podrás elegirlas de nuevo con el nuevo tipo de venta.',
                type: 'orange',
                typeAnimated: true,
                buttons: {
                    cambiar: {
                        text: 'Quitar selección y cambiar',
                        btnClass: 'btn-orange',
                        action: function () {
                            liberarSeleccion()
                            aplicarModoCortesia(marcado)
                        }
                    },
                    cancelar: { text: 'Cancelar', action: function () { } }
                }
            })
            return
        }
        aplicarModoCortesia(marcado)
    }
    function aplicarModoCortesia(marcado) {
        setCheck(marcado)
        if (marcado) {
            resetBeneficiosCliente()
            elegirDescuentoVenta(null)
            sessionStorage.setItem(Metodos, "Cortesia")
            setSelecte("Cortesia")
        } else {
            const primero = opcionesMetodo[0] ? opcionesMetodo[0].valor : "Transferencia"
            sessionStorage.setItem(Metodos, primero)
            setSelecte(primero)
        }
        ListaPrecioset(GetValores())
    }
    useEffect(() => {
        if (!permisosMetodos || !permisosMetodos.restringido) return
        const actual = sessionStorage.getItem(Metodos) || ""
        if (opcionesMetodo.some((o) => o.valor === actual)) return
        const primero = opcionesMetodo[0] ? opcionesMetodo[0].valor : ""
        setSelecte(primero)
        if (primero) sessionStorage.setItem(Metodos, primero)
        else sessionStorage.removeItem(Metodos)
        ListaPrecioset(GetValores())
    }, [permisosMetodos])
    function detenervelocidad() {
        let sillasatos = verAsientos()
        let user = getDatosUsuariosLocalStorag()
        usedispatch(clearMapa({}))
        usedispatch(borrarseleccion({ estado: "seleccionado" }))
        usedispatch(setModal({ nombre: "", estado: '' }))
        let array = ListaElimnaLCompleta()
        array.length > 0 ? quitarsilla({ "array": [...array] }).then(ouput => {
            logWithCallback(ouput)
        }).catch(err => logWithCallback(err)) : ''
        getVerTienda().filter(e => e.tipo == "correlativo").length > 0 ?
            getVerTienda().filter(e => e.tipo == "correlativo").map((elem, index) => {
                setTimeout(function () {
                    correlativosadd({
                        "id": elem.id,
                        "estado": "disponible",
                        "mas": "eliminar",
                        "cedula": user.cedula,
                        "cantidad": elem.cantidad
                    }).then(ouput => {
                        logWithCallback(ouput)
                    }).catch(err => {
                        logWithCallback(err)
                    })
                }, 20 * index)
            })
            : sillasatos.map((elem, index) => {
                setTimeout(function () {
                    correlativosadd({
                        "estado": "disponible",
                        "cedula": user.cedula,
                        "cantidad": 0,
                        "mesa": [
                            { ...elem }
                        ]
                    }).then(ouput => {
                        logWithCallback(ouput)
                    }).catch(err => {
                        logWithCallback(err)
                    })
                }, 20 * index)
            })
        Limpiarselecciondos()
        LimpiarLocalStore()
        ListaPrecioset(GetValores())
        setDausuario({
            nombreCompleto: '',
            ciudad: '',
            email: '',
            movil: '',
            resgistro: '',
            password: '',
            registro: 0
        })
        setChecked({
            Fisico: "",
            Efectivo: "",
            Tarjeta: "",
            Deposito: "",
            Transferencia: "Transferencia"
        })
        sessionStorage.setItem(Metodos, "Transferencia")
        setSelecte("Transferencia")
        sessionStorage.setItem(Metodos, "Transferencia")
        ListaPrecioset(GetValores())

    }
    function para() {
        usedispatch(clearMapa({}))
        usedispatch(borrarseleccion({ estado: "seleccionado" }))
        usedispatch(setModal({ nombre: "", estado: '' }))
        Limpiarselecciondos()
        //LimpiarLocalStore()
        ListaPrecioset(GetValores())
        setDausuario({
            nombreCompleto: '',
            ciudad: '',
            email: '',
            movil: '',
            resgistro: '',
            password: '',
            registro: 0
        })
        setChecked({
            Fisico: "",
            Efectivo: "",
            Tarjeta: "",
            Deposito: "",
            Transferencia: "Transferencia"
        })
        sessionStorage.setItem(Metodos, "Transferencia")
        setSelecte("Transferencia")
        ListaPrecioset(GetValores())

    }

    async function Registrar() {
        try {
            // No generar otra orden si este cliente ya tiene una sin
            // resolver (Pendiente/Comprobar) -- se avisa y se manda a
            // verla en vez de dejar seguir con una compra nueva.
            const cedulaCliente = datos.cedula || getDatosUsuariosLocalStorag()?.cedula
            if (cedulaCliente) {
                const pendiente = await verificarCompraPendiente(cedulaCliente)
                if (pendiente?.success && pendiente?.pendiente && pendiente?.data) {
                    usedispatch(setToastes({
                        show: true,
                        message: `Este cliente ya tiene una compra sin resolver (${pendiente.data.estado_pago}) de "${pendiente.data.nombreConcierto || ''}" -- resuélvela antes de generar una nueva.`,
                        color: 'bg-warning',
                        estado: 'Compra pendiente'
                    }))
                    if (pendiente.data.id) history("/admin/Reporte/" + pendiente.data.id)
                    return
                }
            }

            let informacion = {
                "cedula": '',
                "email": String(datos.email).trim()
            }
            let data = datos.registro == 0 ? await buscarcliente({ ...informacion }) : false

            if (!data.success) {
                //return
                if (GetMetodo() == "Tarjeta" || GetMetodo() == "Duna" || GetMetodo() == "PagoPlux" || GetMetodo() == "Payphone") {
                    if (datos.resgistro == 0) {
                        nuevoUser()
                    }
                    usedispatch(setModal({ nombre: 'ModalPago', estado: '' }))

                    return
                }
                if (GetMetodo() == "Efectivo") {
                    if (datos.resgistro == 0) {
                        nuevoUser()
                    }
                    usedispatch(setModal({ nombre: "modalpagoFacilito", estado: "" }))

                    return
                }
                if (GetMetodo() == "Transferencia") {
                    if (datos.resgistro == 0) {
                        nuevoUser()
                    }
                    usedispatch(setModal({ nombre: 'ModalReporte', estado: '' }))

                    return
                }
                else {
                    if (datos.resgistro == 0) {
                        nuevoUser()
                    }
                    GetMetodo() == "Efectivo" ? usedispatch(setModal({ nombre: "modalpagoFacilito", estado: "" })) : usedispatch(setModal({ nombre: "modalpago", estado: "" }))
                }
            } else {
                alert("Correo ya esta regitrado actualice")
            }
        } catch (error) {

            $.alert(error)
        }


    }
    function Abririlocalfirt(e) {
        let user = getDatosUsuariosLocalStorag()

        if (user.id == 0) {
            $.alert({
                title: '',
                content: 'Complete los datos del cliente',
            });
            return
        }
        if (false) {
            usedispatch(setToastes({
                show: true,
                message: "Están en proceso, o llegaste al limite de compra",
                color: 'bg-primary',
                estado: "Has alcanzado el límite de boletos por evento"
            }))
            return
        }
        else {
            let user = getDatosUsuariosLocalStorag()
            const localidadSeleccionada = {
                ...e,
                localidad: e.localidad || e.nombre,
                idcolor: e.id_localidad || e.idcolor,
                typo: e.typo || e.mesas_array,
            }

            localidaandespacio(e.id_espacio, e.id_localidad).then(ouput => {
                logWithCallback({
                    modulo: "Ventas.Abririlocalfirt",
                    localidad: localidadSeleccionada.localidad,
                    idEspacio: e.id_espacio,
                    idLocalidad: e.id_localidad,
                    totalRegistros: ouput?.data?.length || 0,
                    sillasSinId: (ouput?.data || []).filter((item) => (item.id ?? item.idsilla ?? item.id_silla) == null).length,
                    tipos: [...new Set((ouput?.data || []).map((item) => item.typo))],
                }, "info")

                let nuevoObjeto = []
                if (ouput.data.find(e => e.typo == "fila")) {
                    ouput.data.forEach(x => {
                        if (!nuevoObjeto.some(e => e.fila == x.fila)) {
                            nuevoObjeto.push({ fila: x.fila, asientos: [{ silla: x.silla, estado: x.estado, idsilla: x.id ?? x.idsilla ?? x.id_silla ?? null, cedula: x.cedula }] })
                        }
                        else {
                            let indixe = nuevoObjeto.findIndex(e => e.fila == x.fila)
                            nuevoObjeto[indixe].asientos.push({
                                silla: x.silla, estado: x.estado, idsilla: x.id ?? x.idsilla ?? x.id_silla ?? null, cedula: x.cedula
                            })
                        }
                    })
                    usedispatch(cargarmapa([{
                        "path": "0",
                        "id": e.id_localidad,
                        "fill": "#a12121",
                        "espacio": e.id_espacio
                    }]))
                    usedispatch(settypo({
                        nombre: localidadSeleccionada.localidad, typo: "fila", precio: {
                            ...localidadSeleccionada,
                            typo: "fila",
                            espacio: e.id_espacio, idcolor: e.id_localidad
                        }
                    }))
                    usedispatch(filtrarlocali(nuevoObjeto))
                    sessionStorage.seleccionmapa = JSON.stringify({ ...localidadSeleccionada, typo: "fila" })
                    usedispatch(setModal({ nombre: "Modallocalida", estado: '' }))

                }
                else if (ouput.data.find(e => e.typo == "mesa")) {
                    ouput.data.forEach(x => {
                        if (!nuevoObjeto.some(e => e.fila == x.fila)) {
                            nuevoObjeto.push({ fila: x.fila, Mesas: [] })
                        }
                    })
                    nuevoObjeto.length > 0 ? ouput.data.forEach(x => {
                        let index = nuevoObjeto.findIndex(z => z.fila == x.fila)
                        if (nuevoObjeto[index].Mesas.findIndex(z => z.mesa == x.mesa) == -1) {
                            nuevoObjeto[index].Mesas.push({ mesa: x.mesa, asientos: [] })
                        }
                    }) : ''
                    nuevoObjeto.length > 0 ? ouput.data.forEach(x => {
                        let index = nuevoObjeto.findIndex(z => z.fila == x.fila)
                        let sillas = nuevoObjeto[index].Mesas.findIndex(y => y.mesa == x.mesa)
                        // Con la cedula: sin ella la mesa que el vendedor acaba de tomar se ve como reservada por otro
                        // (no se podia tocar para sumarle sillas extra ni desmarcarla) hasta que el mapa se refresca
                        nuevoObjeto[index].Mesas[sillas].asientos.push({
                            silla: x.silla, estado: x.estado, idsilla: x.id ?? x.idsilla ?? x.id_silla ?? null, cedula: x.cedula
                        })
                    }) : ''
                    usedispatch(cargarmapa([{
                        "path": "0",
                        "id": e.id_localidad,
                        "fill": "#a12121",
                        "espacio": e.id_espacio
                    }]))
                    usedispatch(settypo({ nombre: localidadSeleccionada.localidad, typo: "mesa", precio: { ...localidadSeleccionada, typo: "mesa", espacio: e.id_espacio, idcolor: e.id_localidad } }))
                    usedispatch(filtrarlocali(nuevoObjeto))
                    sessionStorage.seleccionmapa = JSON.stringify({ ...localidadSeleccionada, typo: "mesa" })
                    usedispatch(setModal({ nombre: "Modallocalida", estado: '' }))
                }

            }
            ).catch(err =>
                logWithCallback(err)
            )
        }
    }
    function nuevoUser() {
        let ciudad = JSON.parse(sessionStorage.getItem("infoevento")).cuidadConcert
        let data = {
            nombreCompleto: datos.nombreCompleto,
            email: datos.email,
            password: datos.cedula,
            movil: datos.movil,
            ciudad: ciudad ? ciudad : id,
            //ciudad: modal.estado == "Subscription" ? "Eladio Carrion" :"guayaquil",
            direccion: datos.direccion,
            cedula: datos.cedula,
        }
        AxioBoleteria.post("/api/v1/crear_suscriptor", data, {
            headers: {
                'Content-Type': 'application/json',
                'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ=='
            }
        }).then(sal => {
            //buscarcliente()
            setDausuario({
                ...datos,
                registro: 1
            })
            let texto = "*" + data.nombreCompleto + "*\nGracias por registrarse en Tickets.com.ec.\nLos datos de ingreso son:\n *Usuario*:" + data.email + "\n *Clave*:" + data.password.trim() + "\n\nPor favor, para validar tu cuenta digita la palabra *Si*";
            Emailcontec({ movil: [formatearNumero(data.movil)], nombre: data.nombreCompleto, password: data.password.trim(), email: data.email, text: texto }).then(sal => {
            }).catch(err => {

                setDausuario({
                    ...datos,
                    registro: 1
                })
            })
        }).catch(err => {


        })

        setDausuario({
            ...datos,
            registro: 1
        })

    }
    // PERF: getVerTienda() parsea sessionStorage; se calculaba hasta 3 veces por fila dentro
    // de los .map() de abajo. Se calcula 1 sola vez por render y se reutiliza.
    const tiendaActual = getVerTienda() || []
    // Item del carrito de una localidad. Correlativo guarda `id` (= idcolor),
    // pero las sillas de filas/mesas se agregan desde Filterduplicados()
    // (CarritoLocalStorang.js) SIN `id`, solo con localidaEspacio.idcolor --
    // buscar solo por ele.id dejaba Cantidad/Total en 0 para esas localidades.
    const itemTiendaDe = (idLocalidad) => tiendaActual.find(ele => {
        const idItem = ele?.id ?? ele?.localidaEspacio?.idcolor ?? ele?.localidaEspacio?.id_localidad
        return idItem != null && String(idItem) === String(idLocalidad)
    }) || {}
    // Comision de boleteria: se muestra y suma solo si el metodo actual la
    // cobra (mismo criterio que GetValores()).
    const cobraComisionBoletoVenta = aplicaComisionBoletoParaMetodo(GetMetodo())
    return (
        <>
            <div className=" container-fluid">
                <div className="">
                    <div className="col-12 mb-3">
                        <div className=" d-flex  justify-content-end">

                            <button className="btn btn-danger mx-3" onClick={buscarsuscritor} disabled={buscandoCliente}>
                                {buscandoCliente ? (
                                    <>
                                        <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                                        Buscando...
                                    </>
                                ) : (
                                    <>
                                        <i className=" fa fa-search"></i> Buscar cliente
                                    </>
                                )}
                            </button>
                            {
                                !datos.resgistro ? <button className="d-none btn btn-success "  ><i className="fa fa-search "></i> Buscar cédula </button> : ''
                            }
                            {!datos.resgistro ? <button className="btn btn-success ml-3 d-none"  ><i className=" fa fa-plus-circle"></i> CREAR </button> :
                                <button className="btn btn-primary"  > <i className=" fa fa-check-circle"></i> </button>}
                        </div>
                    </div>
                    <form id="register" onSubmit={(e) => e.preventDefault()}  >
                        <div className="row">


                            <div className="co-6 ">
                                <div className="input-group mb-3">
                                    <div className="input-group-prepend">
                                        <span className="input-group-text"><i className="fa fa-user"></i></span>
                                    </div>
                                    <input id="cedula" type="text"
                                        className="form-control numero"
                                        name="cedula"
                                        minLength={10}

                                        placeholder={"Ingrese cédula o RUC"} required />
                                </div>
                            </div>



                        </div>
                        <div className="row">
                            <div className="col-12 col-lg-6 ">
                                <div className="input-group mb-3">
                                    <div className="input-group-prepend">
                                        <span className="input-group-text"><i className="fa fa-user"></i></span>
                                    </div>
                                    <input type="text"
                                        className="form-control"
                                        id="nombreCompleto"
                                        value={datos.nombreCompleto}
                                        name="nombreCompleto"
                                        onChange={(e) => handelChange(e.target)}
                                        placeholder="Ingrese su nombres completos" required />
                                    <div className="invalid-feedback">
                                        Ingrese sus nombres

                                    </div>

                                </div>
                            </div>
                            <div className="col-12 col-lg-6  ">
                                <div className="input-group mb-3  px-0 d-flex justify-content-center ">
                                    <div className="input-group mb-3" >
                                        <div className=" input-group-prepend">
                                            <span className=" input-group-text"> <i className="fa fa-phone
                                            "></i> </span>
                                        </div>
                                        <input
                                            name="movil" type="tel"
                                            className="m-0 form-control form-control-sm" id="movil"
                                            size={100}
                                            value={datos.movil}
                                            required
                                            onChange={(e) => handelChange(e.target)}
                                            placeholder="999 999 999" />

                                    </div>
                                </div>
                            </div>

                            <div className="col-12 col-lg-6">
                                <div className="input-group mb-3" >
                                    <div className=" input-group-prepend">
                                        <span className=" input-group-text"> <i className="fa fa-map-marker"></i> </span>
                                    </div>
                                    <input type="text"
                                        className="form-control form-control-sm"
                                        id="ciudad"
                                        name="ciudad"
                                        maxLength={255}
                                        required
                                        value={datos.ciudad}
                                        onChange={(e) => handelChange(e.target)}
                                        placeholder="Ingrese ciudad"
                                    />
                                    <div className="invalid-feedback">
                                        Ingrese ciudad

                                    </div>
                                </div>

                            </div>
                            <div className="col-12 col-lg-6">
                                <div className="input-group mb-3">
                                    <div className="input-group-prepend">
                                        <span className="input-group-text"><i className="fa fa-envelope"></i></span>
                                    </div>

                                    <input id="email" type="email" className="form-control" name="email"
                                        value={datos.email}
                                        onChange={(e) => handelChange(e.target)}
                                        placeholder="Email" />
                                    <div className="invalid-feedback">
                                        Correo incompleto

                                    </div>

                                </div>
                            </div>

                        </div>




                    </form>
                </div>
                <div className="p-1 ">
                    {clienteInfo() != null ?
                        <div className="container">
                            <input className="form-check-input" type="checkbox"

                                ref={checkds}
                                onChange={CambiarCheck}

                                name="descuento" id="descuento" />
                            <label className="form-check-label" htmlFor="descuento">
                                DESCUENTO DIS./TER. EDAD.- 50%
                            </label>
                        </div>

                        : ""}

                    {puedeCortesia ? (
                        <div className="container">
                            <input className="form-check-input" type="checkbox"
                                checked={check}
                                onChange={(e) => CambiarCortesia(e.target.checked)}
                                name="cortesia" id="cortesia" />
                            <label className="form-check-label" htmlFor="cortesia">
                                Cortesía <b>$0.00</b>
                            </label>
                            {check ? <small className="d-block text-muted">Entradas sin cobrar: quedan marcadas como cortesía en la Factura Final.</small> : null}
                        </div>
                    ) : null}

                    {clienteInfo() != null ?
                        <div className="container">
                            <input className="form-check-input" type="checkbox"
                                ref={checkdsss}
                                onChange={CambiarCheckss}

                                name="descuentoss" id="descuentoss" />
                            <label className="form-check-label" htmlFor="descuentoss">
                                Naipes
                            </label>
                        </div>

                        : ""}
                    {clienteInfo() != null ?
                        <div className="container  ">
                            <input className="form-check-input" type="checkbox"



                                name="ventas" id="ventas" />
                            <label className="form-check-label" htmlFor="ventas">
                                Registro masivo
                            </label>
                        </div>

                        : ""}

                    <div>
                        <strong> Método de pago</strong>
                        <select className=" form-select form-select-lg" name="selctmet" value={check ? "Cortesia" : select} disabled={check}
                            onChange={(e) => handelMetodopago(e.target)}
                        >
                            <option value={""}>

                            </option>
                            {/* Solo los metodos que este vendedor tiene autorizados (Editar usuario). Sin restriccion: todos */}
                            {check ? <option value="Cortesia">Cortesía $0.00</option> : null}
                            {opcionesMetodo.map((o) => <option key={o.valor} value={o.valor}>{o.texto}</option>)}
                            <option className=" d-none" value={"Recaidacion Terceros"}>
                                Recaidacion Terceros
                            </option>
                        </select>
                        {permisosMetodos && permisosMetodos.restringido && opcionesMetodo.length === 0 ? (
                            <small className="text-danger d-block">No tienes métodos de pago asignados. Pídeselo al administrador.</small>
                        ) : null}
                        {permisosMetodos && permisosMetodos.error ? (
                            <small className="text-warning d-block">No se pudieron cargar tus métodos de pago. Si eliges uno que no tienes autorizado, la venta se rechazará.</small>
                        ) : null}
                    </div>
                </div>
                <div className=" table-responsive d-none d-sm-none d-md-block">


                    <table className=" resumen-table  table " width={"100%"}>
                        <thead>
                            <tr className="text-black">
                                <th scope="col" className="text-black">CONCIERTO</th>
                                <th className="text-black">LOCALIDAD</th>

                                <th className="text-black" scope="col">Disponible</th>

                                <th className="text-black text-end " scope="col">Cantidad</th>
                                <th className="text-black text-end " scope="col">Valor</th>
                                <th className="text-black text-end " scope="col">TOTAL</th>
                                <th className="text-black text-end" scope="col">Acción</th>
                            </tr>
                        </thead>
                        <tbody>
                            {
                                ((check ? eventocoret : evento)).map((item, index) => {

                                    let tipo = String(item.mesas_array).replace('""', "");
                                    const tiendaItem = itemTiendaDe(item.id_localidad);
                                    const cantidad = tiendaItem.cantidad || 0;
                                    const factorBoletos = Number(item?.correlativo_factor_boletos || tiendaItem?.localidaEspacio?.factor_boletos || 1)
                                    const cantidadCobro = factorBoletos > 1 ? Math.ceil((Number(cantidad) || 0) / factorBoletos) : (Number(cantidad) || 0)
                                    const descuentoActivo = getDatosUsuariosLocalStorag()?.discapacidad == 'Si'
                                    const precioUnitarioVisual = (descuentoActivo && parseFloat(item?.precio_discapacidad || 0) > 0)
                                        ? parseFloat(item.precio_discapacidad)
                                        : parseFloat(item.precio_normal)
                                    const comisionBoleto = parseFloat(item.comision_boleto || 0)

                                    // precio_normal NO incluye la comision (GetValores la suma
                                    // aparte): antes se mostraba $33.00+$2.00 para un boleto de $35.
                                    const comisionVisible = cobraComisionBoletoVenta ? comisionBoleto : 0
                                    const valor = "" + precioUnitarioVisual.toFixed(2) + "+$" + comisionVisible.toFixed(2)
                                    const totales = (cantidadCobro * precioUnitarioVisual + (Number(cantidad) || 0) * comisionVisible).toFixed(2)
                                    return (
                                        <tr key={index}>
                                            <td className="align-self-center">{item.nombreConcierto}</td>
                                            <td className="align-self-center">{item.nombre ? item.nombre : "" + " " + item.localidad ? item.localidad : ""}</td>
                                            <td className="align-self-center">{item.total}</td>
                                            <td className=" text-end">{cantidad}</td>
                                            <td className=" text-end">${valor}</td>
                                            <td className=" text-end">${totales}</td>
                                            <td className="align-self-center text-end">
                                                {
                                                    (tipo == 'correlativo') ?
                                                        <div>
                                                            <div className="btn-group btn-group-sm" role="group">

                                                                <button className="suma   btn-danger " disabled={(cantidad == 0)} onClickCapture={() => restaprecio(item)}>
                                                                    <i className="fa fa-minus"></i>
                                                                </button>
                                                                <button className="suma   btn-success " onClickCapture={() => agregar(item)}>
                                                                    <i className="fa fa-plus"></i>
                                                                </button>
                                                            </div>
                                                        </div> :
                                                        <button className=" btn-sm btn-success" onClick={() => Abririlocalfirt(item)}>Seleccionar</button>
                                                }

                                            </td>
                                        </tr>
                                    )
                                })
                            }
                        </tbody>
                    </table>

                </div>
                <div className="d-block d-sm-block d-md-none">
                    <ul className="list-group">
                        {
                            (evento.length > 0 ? (check ? eventocoret : evento) : []).map((item, index) => {

                                const tiendaItem = itemTiendaDe(item.id_localidad);
                                const cantidad = tiendaItem.cantidad || 0;
                                const factorBoletos = Number(item?.correlativo_factor_boletos || tiendaItem?.localidaEspacio?.factor_boletos || 1)
                                const cantidadCobro = factorBoletos > 1 ? Math.ceil((Number(cantidad) || 0) / factorBoletos) : (Number(cantidad) || 0)
                                const descuentoActivo = getDatosUsuariosLocalStorag()?.discapacidad == 'Si'
                                const precioUnitarioVisual = (descuentoActivo && parseFloat(item?.precio_discapacidad || 0) > 0)
                                    ? parseFloat(item.precio_discapacidad)
                                    : parseFloat(item.precio_normal)
                                const comisionBoleto = parseFloat(item.comision_boleto || 0)
                                const comisionVisible = cobraComisionBoletoVenta ? comisionBoleto : 0
                                let tipo = String(item.mesas_array).replace('""', "")
                                const valor = "" + precioUnitarioVisual.toFixed(2) + "+$" + comisionVisible.toFixed(2)
                                const totales = (cantidadCobro * precioUnitarioVisual + (Number(cantidad) || 0) * comisionVisible).toFixed(2)

                                return (
                                    <li key={index} className="list-group-item d-flex flex-column">
                                        <strong>{item.nombreConcierto}</strong>
                                        <div className=" d-flex justify-content-between "><span>{item.nombre}</span> <span>Disponible: {item.total}</span></div>
                                        <span>Valor: ${valor}</span>

                                        <div className=" d-flex justify-content-between "><span>Cantidad: {cantidad}</span>
                                            <span>Total Precio: ${totales}</span></div>



                                        <div className="mt-2   ">
                                            {tipo === 'correlativo' ? (
                                                <div className="d-flex justify-content-between  " role="group">
                                                    <button disabled={(cantidad == 0)} className="btn btn-danger " onClick={() => restaprecio(item)}>
                                                        <i className="fa fa-minus"></i>
                                                    </button>
                                                    <button className="btn btn-success " onClick={() => agregar(item)}>
                                                        <i className="fa fa-plus"></i>
                                                    </button>
                                                </div>
                                            ) : (
                                                <button className="btn btn-sm btn-success" onClick={() => Abririlocalfirt(item)}>Seleccionar</button>
                                            )}
                                        </div>
                                    </li>
                                );
                            })
                        }
                    </ul>
                </div>
                <div className=" container-fluid">
                    <table className="table table-borderless " style={{
                        lineHeight: 1
                    }}>
                        <tbody>
                            {descuentosVend.length > 0 && (
                                <tr>
                                    <th scope="row"></th>
                                    <td className='text-end' >Descuento:</td>
                                    <td className='text-end'>
                                        <select
                                            className="form-select form-select-sm"
                                            value={descuentoSelId ?? ""}
                                            onChange={(e) => elegirDescuentoVenta(e.target.value === "" ? null : Number(e.target.value))}
                                        >
                                            <option value="">Sin descuento</option>
                                            {descuentosVend.map((d) => (
                                                <option key={d.id} value={d.id}>
                                                    {d.nombre} (-{Number(d.porcentaje)}% {d.aplica_sobre === "base" ? "precio base" : "precio final"})
                                                </option>
                                            ))}
                                        </select>
                                    </td>
                                </tr>
                            )}
                            <tr>
                                <th scope="row"></th>
                                <td className='text-end' >Subtotal:</td>
                                <td className='text-end'>${parseFloat(listaPrecio.subtotal).toFixed(2)}</td>
                            </tr>

                            <tr>
                                <th scope="row"></th>
                                <td className='text-end' >Servicio Em. por Boleto:</td>
                                <td className='text-end'>${parseFloat(listaPrecio.comision).toFixed(2)}</td>
                            </tr>
                            {parseFloat(listaPrecio.comision_extra) > 0 && <tr>
                                <th scope="row"></th>
                                <td className='text-end' >{listaPrecio.comision_extra_nombre}:</td>
                                <td className='text-end'>${parseFloat(listaPrecio.comision_extra).toFixed(2)}</td>
                            </tr>}
                            <tr className=''>
                                <th scope="row"></th>
                                <td className='text-end' >Iva %:</td>
                                <td className='text-end'>${parseFloat(listaPrecio.iva).toFixed(2)}</td>
                            </tr>
                            <tr className=''>
                                <th scope="row"></th>
                                <td className='text-end' >Comision Bancaria:</td>
                                <td className='text-end'>${["Tarjeta", "Tarjeta-Local", "Transferencia", "Deposito", "Duna", "PagoPlux", "Payphone", "Stripe", "PayPal", "Efectivo", "Efectivo-Local", "Efectivo-Fisico", "Efectivo-QR", "Tarjeta-QR"].includes(String(GetMetodo())) ? parseFloat(listaPrecio.comision_bancaria).toFixed(2) : "0.00"}</td>
                            </tr>
                            <tr>

                                <th scope="row"></th>
                                <td className='text-end' >Total</td>
                                <td className='text-end'>${parseFloat(listaPrecio.total).toFixed(2)}</td>
                            </tr >
                            {descuentoVentaSel && listaPrecio.total_con_descuento != null && (
                                <tr>
                                    <th scope="row"></th>
                                    <td className='text-end text-success' >
                                        Total con descuento ({descuentoVentaSel.nombre} -{Number(descuentoVentaSel.porcentaje)}%):
                                    </td>
                                    <td className='text-end text-success'><strong>${parseFloat(listaPrecio.total_con_descuento).toFixed(2)}</strong></td>
                                </tr>
                            )}

                        </tbody>
                    </table>
                    <div className=" container-fluid px-0 text-end">

                        <button disabled={!datos.cedula} onClick={Registrar} className="btn btn-success">Pagar</button>
                    </div>
                </div>

            </div>
            {modalshow.modal.nombre == "modalpagoFacilito" ?

                <ModalEfectivofACILITO
                    detenervelocidad={() => detenervelocidad()}
                    intervalo={""}
                    detener={() => detenervelocidad()}
                /> : ""
            }
            {
                modalshow.modal.nombre == "ModalPago" ? <ModalPago intervalo={""} detenervelocidad={detenervelocidad} para={para} setModalPago={() => { }} modalPago={"true"} /> : null
            }
            {modalshow.modal.nombre == "modalpago" ?
                <ModalEfectivo
                    comprar={para}
                /> : ""}
            <ModalConfima />
            <ReporteView
                repShop={"repShop"}
                detener={() => logWithCallback()}
                setrepShow={() => { }}
                comprar={para}
            />
            {modalshow.modal.nombre == "Modallocalida" ?
                <LocalidadmapViews
                    intervalo={""}
                    intervalolista={intervalolista}
                /> : ''}
        </>
    )
}
export default ventasView