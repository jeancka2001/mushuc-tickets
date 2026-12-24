import { TEXTO_FECHA_POR_CONFIRMAR, fechaPorConfirmar } from "utils/fechaEvento";
import React, { useEffect, useMemo, useRef, useState } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { ObtenerEventoPorCodigo } from "utils/EventosQuery/index.js"
import { Accordion, Badge } from "react-bootstrap"
import MaterialReactTable from 'material-react-table';
import { MRT_Localization_ES } from 'material-react-table/locales/es';
import { Box, Button, Typography } from '@mui/material';
import { QRCodeCanvas } from 'qrcode.react';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import { ExportToCsv } from 'export-to-csv';
import Modalupdate from "./ModalupdateEvento"
import BoletosFisicosPanel from "./BoletosFisicosPanel"
import DescuentosPanel from "./DescuentosPanel"
import ComisionBoletoPanel from "./ComisionBoletoPanel"
import ComisionesEventoPanel from "./ComisionesEventoPanel"
import CuadroPreciosPanel from "./CuadroPreciosPanel"
import PlaylistPanel from "./PlaylistPanel"
import VentaPersonalPanel from "./VentaPersonalPanel"
import LocalidadesAsientosPanel from "./LocalidadesAsientosPanel"
import ComisionesVendedoresEventoPanel from "./ComisionesVendedoresEventoPanel"
import GastosEventoPanel from "./GastosEventoPanel"
import { agregarSinRegistro, filasSinRegistro } from "utils/facturaSinRegistro"
import { useDispatch, useSelector } from "react-redux";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import PreciosViews from "./ModalPrecios";
import SweetAlert from 'react-bootstrap-sweetalert';
import Collapse from 'react-bootstrap/Collapse';
import moment from "moment";
import 'moment-timezone'
import 'moment/locale/es';
import { setModal } from "StoreRedux/Slice/SuscritorSlice";
import { useGetBoletosQuery, useGetBoletosEventoQuery } from "StoreRedux/Slicequery/querySlice";
import CargandoLogo from "views/Components/Loadable/CargandoLogo";
import EstadisticasEventoModal from "./EstadisticasEventoModal";
import { ticketsboletos } from "utils/columnasub";
import PiecharViews from "views/Components/Piechar";
import ExportToExcel from "utils/Exportelemin";
import { AxioBoleteria, Axiosmikroserdos, boleteriaAxios, mikroAxios } from "utils/index";
import MesasViews from "views/Pages/Mesas/Plantillas/indice";
import { SillasView } from "../SillasView";
import MoverCortesias from "../MoverCortesias";
import { esCortesia } from "../moverCortesiasUtil";
import { clienteInfo } from "utils/DatosUsuarioLocalStorag";
require('moment/locale/es.js')
import ExtendedForms from "views/Forms/ExcelTable";
import HotTableView from "views/Forms/HotTableView"
import { logWithCallback } from "utilsstile.js/style";
import ModalLiberarAsientos from "views/Components/MODAL/ModalLiberarAsientos";
import ModalVentaMesas from "views/Components/MODAL/ModalVentaMesas";
import { Obtenerlinkimagen } from "utils/Querypanel";
import { displayMesaNombre } from "utils/constantes";
import { set } from "date-fns";
import jsPDF from "jspdf";
import { event } from "jquery";
const EventoEspecifico = () => {
    let { id } = useParams()
    let usehistory = useNavigate()
    let useradmin = clienteInfo()
    let dispatch = useDispatch()
    const [show, setShow] = useState(false)
    const [alert, setAlert] = useState(null)
    const [precios, SetPrecios] = useState([])
    const [open, setOpen] = useState(true);
    const [dispoible, setDisponible] = useState([])
    const [global, setGobal] = useState([])
    const [comentarios, SetCometarios] = useState([])
    // Pestana "Localidades y asientos": se monta al abrirla (lee todos los asientos del evento)
    const [verLocalidadesAsientos, setVerLocalidadesAsientos] = useState(false)
    // Pestana "Cuadro de precios" (solo admin): se monta al abrirla
    const [verCuadroPrecios, setVerCuadroPrecios] = useState(false)
    // Pestana "Gastos" (solo admin): se monta al abrirla
    const [verGastos, setVerGastos] = useState(false)
    const [verPlaylist, setVerPlaylist] = useState(false)
    const [activeTab, setActiveTab] = useState("PRECIOS");
    // Mover cortesias de silla (solo admin): sillas reales del espacio con su id_registraCompra verdadero
    const esAdminMover = ["admin", "super_admin"].includes(String(useradmin?.perfil || "").trim().toLowerCase())
    const [sillasReales, setSillasReales] = useState([])
    const [moverAbierto, setMoverAbierto] = useState(false)
    const [moverInicial, setMoverInicial] = useState(null)
    const sillaReal = (idSilla) => sillasReales.find((it) => Number(it.id ?? it.idsilla ?? it.id_silla) === Number(idSilla))
    const esSillaMovible = (idSilla) => { const it = sillaReal(idSilla); return !!it && esCortesia(it) }
    const abrirMoverDesde = (idSilla) => {
        const it = sillaReal(idSilla)
        if (!it) return
        setMoverInicial({ idLocalidad: it.id_localidades, idSilla })
        setMoverAbierto(true)
    }
    let valores = useSelector(state => state.SuscritorSlice.modal)
    let [tickes, setTikes] = useState([])
    const paidRegistroIds = new Set(
        (tickes || [])
            .map((item) => item?.id_registraCompra)
            .filter((value) => value !== null && value !== undefined && String(value).trim() !== "")
            .map((value) => String(value))
    )
    let [report, setReport] = useState({
        canje: [],
        boleto: [],
        valores: [],
        uservalor:[],
        localidades: [],
        FormaPago: [],
        pagos: [],
        facturaV3: [],
        facturaV2: [],
        factura: [],
        facturaDescuentos: [],
        facturaDescuentosResumen: null,
        facturaCortesias: [],
        facturaCortesiasResumen: null,
        facturaCortesiasCompras: [],
        facturaGratis: [],
        facturaGratisCompras: [],
        facturaDevoluciones: [],
        facturaDevolucionesResumen: null,
        facturaDevolucionesCompras: [],
    })
    
    // Carga por bloques: cada parte se pinta apenas llega (antes se esperaba a la mas lenta de todas) y mientras tanto sale el logo cargando
    const [cargandoBase, setCargandoBase] = useState(true)
    const [cargandoFactura, setCargandoFactura] = useState(true)
    const [verEstadisticas, setVerEstadisticas] = useState(false)

    // Ventas sin registro del evento y total de comisiones de vendedores (los manda el panel de comisiones; solo admin)
    const [extraFactura, setExtraFactura] = useState({ ventasSr: [], comisionTotal: null })
    const [espacio, setEspacio] = useState([])
    const [discrepanciaResult, setDiscrepanciaResult] = useState({ generacion: null, compras: null, loading: false })

    // ── Imagen referencial de bloques (para el boton "Ver bloques en el mapa" ──
    const [showImagenRef, setShowImagenRef] = useState(false)
    const [subiendoImagenRef, setSubiendoImagenRef] = useState(false)
    const [urlImagenRef, setUrlImagenRef] = useState("")
    const [guardandoImagenRef, setGuardandoImagenRef] = useState(false)

    // Trae la imagen de bloques ya guardada para este evento (si tiene) apenas
    // se abre el panel, para no mostrar el formulario siempre en blanco.
    useEffect(() => {
        if (!showImagenRef || !id) return
        AxioBoleteria.get("api/v1/imagenBloques/" + id).then(({ data }) => {
            if (data?.success && data?.imagen_bloques) {
                setUrlImagenRef(data.imagen_bloques)
            }
        }).catch(err => logWithCallback(err))
    }, [showImagenRef, id])

    const guardarImagenBloques = async (url) => {
        if (!url) return
        setGuardandoImagenRef(true)
        try {
            const { data } = await AxioBoleteria.post("api/v1/imagenBloques", {
                codigoEvento: id,
                imagen_bloques: url
            })
            if (data?.success) {
                dispatch(setToastes({ show: true, message: 'Imagen de bloques guardada para este evento', color: 'bg-success', estado: 'Guardado' }))
            } else {
                dispatch(setToastes({ show: true, message: data?.message || 'No se pudo guardar la imagen', color: 'bg-danger', estado: 'Error' }))
            }
        } catch (error) {
            logWithCallback(error)
            dispatch(setToastes({ show: true, message: 'No se pudo guardar la imagen', color: 'bg-danger', estado: 'Error' }))
        } finally {
            setGuardandoImagenRef(false)
        }
    }

    const handleUploadImagenReferencial = async (file) => {
        if (!file) return
        setSubiendoImagenRef(true)
        try {
            const url = await Obtenerlinkimagen(file)
            if (url) {
                setUrlImagenRef(url)
                await guardarImagenBloques(url)
            } else {
                dispatch(setToastes({ show: true, message: 'No se pudo subir la imagen', color: 'bg-danger', estado: 'Error' }))
            }
        } catch (error) {
            logWithCallback(error)
            dispatch(setToastes({ show: true, message: 'No se pudo subir la imagen', color: 'bg-danger', estado: 'Error' }))
        } finally {
            setSubiendoImagenRef(false)
        }
    }

    // Reusa la imagen principal del evento (evento.imagenConcierto) como imagen
    // de bloques, en vez de subir una nueva.
    const usarImagenDelEvento = async () => {
        const urlEvento = evento?.imagenConcierto
        if (!urlEvento) {
            dispatch(setToastes({ show: true, message: 'Este evento no tiene una imagen cargada', color: 'bg-danger', estado: 'Error' }))
            return
        }
        setUrlImagenRef(urlEvento)
        await guardarImagenBloques(urlEvento)
    }

    const copiarUrlImagenRef = () => {
        navigator.clipboard.writeText(urlImagenRef)
        dispatch(setToastes({ show: true, message: 'Link copiado al portapapeles', color: 'bg-success', estado: 'Copiado' }))
    }

    // ── Secciones ──
    const [localidades, setLocalidades] = useState([])
    const [modoSecciones, setModoSecciones] = useState(false)
    const [seccionActual, setSeccionActual] = useState('')
    const [mesasSecciones, setMesasSecciones] = useState({})
    const isDraggingRef = useRef(false)

    const PALETA_SECCIONES = ['#c0392b', '#2471a3', '#1e8449', '#d35400', '#7d3c98', '#117a65']
    const PALETA_FONDO     = ['#fce8e8', '#e8f0fc', '#e8fce8', '#fdf5e8', '#f3e8fc', '#e8fcf8']

    const [mesasOrden, setMesasOrden] = useState({})
    // ── Alineacion / orden de sillas por fila (solo aplica a localidades typo "fila") ──
    const [filaAlineacion, setFilaAlineacion] = useState({})
    const [filaInvertido, setFilaInvertido] = useState({})

    function getSecciones(el) {
        try {
            const ld = localidades.find(l => l.nombre === el.nombre)
            return JSON.parse(ld?.mesas_array || '{}').secciones || {}
        } catch (_) { return {} }
    }

    function getOrden(el) {
        try {
            const ld = localidades.find(l => l.nombre === el.nombre)
            return JSON.parse(ld?.mesas_array || '{}').orden || {}
        } catch (_) { return {} }
    }

    function getAlineacion(el) {
        try {
            const ld = localidades.find(l => l.nombre === el.nombre)
            return JSON.parse(ld?.mesas_array || '{}').alineacion || {}
        } catch (_) { return {} }
    }

    function getOrdenSillas(el) {
        try {
            const ld = localidades.find(l => l.nombre === el.nombre)
            return JSON.parse(ld?.mesas_array || '{}').ordenSillas || {}
        } catch (_) { return {} }
    }

    function setAlineacionFila(filaNombre, valor) {
        setFilaAlineacion(prev => ({ ...prev, [filaNombre]: valor }))
    }

    function toggleInvertidoFila(filaNombre) {
        setFilaInvertido(prev => ({ ...prev, [filaNombre]: !prev[filaNombre] }))
    }

    function ordenarMesas(mesas, ordenMap) {
        return mesas
            .map((m, i) => ({ m, i }))
            .sort((a, b) => {
                const oa = ordenMap[a.m.mesa] ?? a.i
                const ob = ordenMap[b.m.mesa] ?? b.i
                return oa - ob
            })
            .map(x => x.m)
    }

    function moverMesaOrden(filaMesas, mesaNombre, direccion) {
        const ordenados = ordenarMesas(filaMesas, mesasOrden)
        const i = ordenados.findIndex(m => m.mesa === mesaNombre)
        const j = i + direccion
        if (i === -1 || j < 0 || j >= ordenados.length) return
        setMesasOrden(prev => {
            const n = { ...prev }
            ordenados.forEach((m, idx) => { n[m.mesa] = idx })
            const tmp = n[mesaNombre]
            n[mesaNombre] = n[ordenados[j].mesa]
            n[ordenados[j].mesa] = tmp
            return n
        })
    }

    function abrirEditorSecciones(el) {
        setMesasSecciones(getSecciones(el))
        setMesasOrden(getOrden(el))
        setFilaAlineacion(getAlineacion(el))
        setFilaInvertido(getOrdenSillas(el))
        setSeccionActual('')
        setModoSecciones(prev => !(prev && activeTab === el.nombre))
    }

    // ── Liberar asientos vendidos/reservados (herramienta de admin) ──
    const [modalLiberarAsientos, setModalLiberarAsientos] = useState(null)
    function abrirLiberarAsientos(el) {
        const ld = localidades.find(l => l.nombre === el.nombre)
        if (!ld) return
        setModalLiberarAsientos({ localidad: el.nombre, idLocalidad: ld.id, idEspacio: ld.id_espacio })
    }

    // ── Metodo de venta de una localidad de mesas (por silla / solo mesa completa / mixto) ──
    const [modalVentaMesas, setModalVentaMesas] = useState(null)
    function abrirVentaMesas(el) {
        const ld = localidades.find(l => l.nombre === el.nombre)
        if (!ld) return
        setModalVentaMesas({ localidad: el.nombre, idLocalidad: ld.id })
    }

    function toggleUnidad(nombre) {
        const existing = mesasSecciones[nombre]
        // Si tiene sección distinta a la actual, rellenar el input y no cambiar nada
        if (existing && existing !== seccionActual.trim()) {
            setSeccionActual(existing)
            return
        }
        setMesasSecciones(prev => {
            const n = { ...prev }
            if (n[nombre] === seccionActual.trim()) delete n[nombre]
            else if (seccionActual.trim()) n[nombre] = seccionActual.trim()
            return n
        })
    }

    function asignarUnidad(nombre) {
        if (!seccionActual.trim()) return
        setMesasSecciones(prev => ({ ...prev, [nombre]: seccionActual.trim() }))
    }

    async function guardarSeccionesAdmin(el) {
        try {
            const ld = localidades.find(l => l.nombre === el.nombre)
            if (!ld) return
            let ma = {}
            try { ma = JSON.parse(ld.mesas_array || '{}') } catch (_) {}
            ma.secciones = mesasSecciones
            ma.orden = mesasOrden
            ma.alineacion = filaAlineacion
            ma.ordenSillas = filaInvertido
            await AxioBoleteria.put('/api/v1/listar_localidades', {
                id: ld.id, nombre: ld.nombre,
                descripcion: ld.descripcion || '', espacio: ld.espacio,
                mesas_array: JSON.stringify(ma)
            })
            setModoSecciones(false)
            setAlert(<SweetAlert success title="Secciones guardadas" onConfirm={() => { setAlert(null); Evento() }} />)
        } catch (_) {
            setAlert(<SweetAlert danger title="Error al guardar" onConfirm={() => setAlert(null)} />)
        }
    }
    const [evento, SetEvento] = useState({
        id: '',
        nombreConcierto: '',
        fechaConcierto: '',
        horaConcierto: '',
        lugarConcierto: '',
        cuidadConcert: '',
        descripcionConcierto: '',
        imagenConcierto: '',
        idUsuario: '',
        estado: '',
        codigoEvento: '',
        fechaCreacion: '',
        "botNumber": '',
        iva: "",
        LocalodadPrecios: []
    })
    const [botLoading, setBotLoading] = useState(false)
    async function Eliminar(e) {

        dispatch(setModal({ nombre: "precios", estado: { ...e } }))
    }
    async function Evento(event) {
        try {
            // [DIAG LOCALIDADES] La cabecera del evento (nombre, lugar, id_espacio...) sale de
            // mikroti (boleteriaAxios), pero la lista de localidades de la pantalla de edicion
            // sale de ms_login (AxioBoleteria). Son 2 backends distintos: si uno responde y el
            // otro no, el evento se ve pero las localidades no (o al reves).
            let { data } = await boleteriaAxios.get("Boleteria/ListaPreciosLocalidades/" + id)

            const cargar = data.data
            const { data: precio } = await AxioBoleteria.get("ListaPreciosLocalidades/" + id)

            // [DIAG LOCALIDADES] Revisar estas 2 lineas en consola al abrir un evento que NO
            // muestra localidades:
            //  - cargar.length === 0  -> mikroti no tiene precios/localidades para este evento
            //  - precio.data vacio/undefined/no-array -> ms_login no devolvio localidades
            //    (esto es lo que alimenta el modal "Editar datos del Evento" via LocalodadPrecios)
            console.log("[DIAG LOCALIDADES] codigoEvento:", id)
            console.log("[DIAG LOCALIDADES] mikroti ListaPreciosLocalidades (cargar):", Array.isArray(cargar) ? cargar.length : cargar, cargar)
            console.log("[DIAG LOCALIDADES] ms_login ListaPreciosLocalidades (precio.data):", Array.isArray(precio?.data) ? precio.data.length : precio?.data, precio?.data)

            // [DIAG LOCALIDADES] BUG: if([]) es truthy, asi que aunque 'cargar' venga vacio
            // se entra igual. Entonces datos[0] es undefined, SetEvento pierde id/lugarConcierto/
            // id_espacio y cargarlocalidad() revienta en 'datos[0].lugarConcierto' -> el catch
            // vacio de mas abajo se lo traga y la lista queda en blanco SIN ningun error visible.
            if (!Array.isArray(cargar) || cargar.length === 0) {
                console.warn("[DIAG LOCALIDADES] 'cargar' vacio: el evento se mostrara sin datos y cargarlocalidad() fallara silenciosamente. Origen probable: mikroti no tiene filas en ListaPreciosLocalidades para este codigoEvento (precios no asignados / espacio cambiado / sync mikroti atrasado).")
            }
            if (!precio || !Array.isArray(precio.data) || precio.data.length === 0) {
                console.warn("[DIAG LOCALIDADES] 'precio.data' vacio/invalido: el modal de edicion recibira LocalodadPrecios vacio y NO listara localidades, aunque la venta si las muestre (la venta las saca del mapa del espacio, no de aca).")
            }

            // Eventos sin localidades (los PROXIMO se crean sin ninguna): mikroti arma la cabecera a partir de
            // las localidades y devuelve vacio, asi que la pantalla quedaba en blanco y "Editar" se abria sin
            // datos (sin id_evento -> no guardaba nada). Se toma el evento directo de la tabla eventos.
            if (!Array.isArray(cargar) || cargar.length === 0) {
                const directo = await ObtenerEventoPorCodigo(id)
                if (directo?.success && directo.data) {
                    SetEvento({ ...directo.data, LocalodadPrecios: Array.isArray(precio?.data) ? precio.data : [] })
                }
                return
            }

            if (cargar) {
                let datos = [...cargar]
                SetEvento({
                    ...datos[0], LocalodadPrecios: precio.data,
                })
                await cargarlocalidad(datos, precio)

            }
        } catch (error) {
            // [DIAG LOCALIDADES] Este catch estaba totalmente mudo. Si algo falla aca
            // (endpoint caido, datos[0] undefined, JSON.parse del mapa, etc.) la pantalla
            // simplemente no muestra localidades y nadie se entera. Log agregado para verlo.
            console.error("[DIAG LOCALIDADES] Evento() fallo, por eso no se listan las localidades:", error)
            //dispatch(setToastes({ show: true, message: 'Hubo un error en el procceso', color: 'bg-danger', estado: 'Error' }))
        }
    }
    async function verdiscrepancia(event) {
        setDiscrepanciaResult({ generacion: null, compras: null, loading: true })
        try {
            const respdiscrepan = await boleteriaAxios.post("Boleteria/analizar/discrepancias", {
                "codigo_evento": event
            })
            const respdiscrepanciag = await boleteriaAxios.post("Boleteria/analizar/discrepancias-generacion", {
                "codigo_evento": event
            })
            const resugeneracion = await boleteriaAxios.post("Boleteria/analizar/compras-evento", {
                "codigo_evento": event
            })
            setDiscrepanciaResult({
                discrepancia: respdiscrepan.data,
                generacion: respdiscrepanciag.data,
                compras: resugeneracion.data,
                loading: false
            })
            console.log("discrepancia", respdiscrepan.data)
            console.log("discrepancia generacion", respdiscrepanciag.data)
            console.log("discrepancia compras", resugeneracion.data)
        } catch (error) {
            setDiscrepanciaResult({discrepancia: null, generacion: null, compras: null, loading: false })
            dispatch(setToastes({ show: true, message: 'Error al obtener la discrepancia', color: 'bg-danger', estado: 'Error' }))
        }
    }

    const renderDiscrepanciaData = (data, titulo) => {
        if (!data) return null
        const rows = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : null
        if (!rows) {
            return (
                <div className="mb-3">
                    <h6 className="font-weight-bold">{titulo}</h6>
                    <pre className="bg-light p-2 rounded" style={{ fontSize: '0.75em', maxHeight: '200px', overflowY: 'auto' }}>
                        {JSON.stringify(data, null, 2)}
                    </pre>
                </div>
            )
        }
        if (rows.length === 0) {
            return (
                <div className="mb-3">
                    <h6 className="font-weight-bold">{titulo}</h6>
                    <p className="text-muted small">Sin resultados</p>
                </div>
            )
        }
        const columns = Object.keys(rows[0])
        return (
            <div className="mb-3">
                <h6 className="font-weight-bold">
                    {titulo} <span className="badge badge-secondary ml-1">{rows.length}</span>
                </h6>
                <div className="table-responsive" style={{ maxHeight: '300px', overflowY: 'auto' }}>
                    <table className="table table-sm table-bordered table-striped mb-0">
                        <thead className="thead-dark">
                            <tr>{columns.map(col => <th key={col} style={{ whiteSpace: 'nowrap' }}>{col}</th>)}</tr>
                        </thead>
                        <tbody>
                            {rows.map((row, i) => (
                                <tr key={i}>
                                    {columns.map(col => <td key={col}>{String(row[col] ?? '')}</td>)}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        )
    }
    
    async function cargarlocalidad(datos, precio) {
        try {
            // [DIAG LOCALIDADES] Puntos de fallo tipicos de esta funcion (todos terminan en
            // "no se ven localidades" porque el catch de abajo esta vacio):
            //  1. datos[0] undefined  -> 'datos[0].lugarConcierto' lanza TypeError
            //  2. datos[0].id_espacio null/0/undefined -> listar_localidades_id_espacio_descripcion
            //     devuelve vacio y 'listo' queda en []
            //  3. infoes[0] undefined -> el nombre del lugar del evento no coincide EXACTO con
            //     ningun espacio (espacio renombrado / con espacios en blanco / mayusculas)
            //  4. filtros[0] undefined -> no hay sillas/asientos generados para ese espacio
            console.log("[DIAG LOCALIDADES] cargarlocalidad -> datos[0]:", datos && datos[0])
            if (!datos || !datos[0]) {
                console.error("[DIAG LOCALIDADES] datos[0] es undefined: mikroti no devolvio la cabecera del evento. No se puede armar la lista de localidades.")
                return
            }
            if (!datos[0].id_espacio) {
                console.error("[DIAG LOCALIDADES] datos[0].id_espacio vacio (", datos[0].id_espacio, "): el evento no tiene espacio asociado, 'listo' quedara vacio y no habra localidades.")
            }

            const { data: espacios } = await AxioBoleteria.get("/api/v1/listar_espacios")

            // FIX LOCALIDADES: antes se resolvia el espacio SOLO por nombre
            // (e.nombre == lugarConcierto). Cuando hay 2 espacios con el mismo nombre en la
            // BD, infoes[0] podia ser el duplicado equivocado (id distinto al del evento) y
            // el filtro de abajo quedaba en [], reventando en filtros[0].id_espacio.
            // Ahora se resuelve por id_espacio (la FK real del evento) y el nombre queda
            // solo como respaldo si el evento no trajera id_espacio.
            // FIX LOCALIDADES (2): las filas de precios pueden traer localidades de OTROS espacios con el mismo nombre
            // (la union es por nombre), asi que datos[0].id_espacio puede ser de otro espacio. Primero se busca el
            // espacio por el lugar del evento entre los espacios de sus filas, luego solo por el lugar, y al final
            // por el id de la primera fila.
            const lugar = String(datos[0].lugarConcierto || "").trim()
            const idsDeFilas = new Set(datos.map((d) => String(d && d.id_espacio)))
            const listaEspacios = Array.isArray(espacios?.data) ? espacios.data : []
            const mismoLugar = listaEspacios.filter((e) => String(e.nombre || "").trim() === lugar)
            let infoes = mismoLugar.filter((e) => idsDeFilas.has(String(e.id)))
            if (infoes.length === 0) infoes = mismoLugar
            if (infoes.length === 0) {
                infoes = listaEspacios.filter((e) => String(e.id) === String(datos[0].id_espacio))
            }
            // Valores de espacio ya resueltos, con respaldo a lo que trae el evento.
            const espacioId = infoes[0]?.id ?? datos[0].id_espacio
            const espacioNombre = infoes[0]?.nombre ?? datos[0].lugarConcierto
            console.log("[DIAG LOCALIDADES] lugarConcierto:", JSON.stringify(datos[0].lugarConcierto), "| id_espacio evento:", datos[0].id_espacio, "-> espacios por nombre:", espacios.data.filter((e) => e.nombre == datos[0].lugarConcierto).length, "| espacio usado:", espacioId, JSON.stringify(espacioNombre))

            SetPrecios(precio.data)
            const { data: disponibles } = await AxioBoleteria.get("/api/v1/listar_localidades_id_espacio_descripcion/" + espacioId)

            const { data: dat } = await AxioBoleteria.get("api/v1/listar_localidades/")
            let listo = dat.data.filter(e => e.id_espacio == espacioId)
            // [DIAG LOCALIDADES] 'listo' = localidades reales del espacio. Si es 0, el espacio
            // no tiene localidades creadas (o el id_espacio no coincide) -> nada que listar.
            console.log("[DIAG LOCALIDADES] localidades del espacio id_espacio=", espacioId, "->", listo.length, listo.map(l => l.nombre))
            setLocalidades(listo)

            let filtros = disponibles.data.filter(e => e.id_espacio == espacioId && e.espacio == espacioNombre).map(el => {

                // FIX LOCALIDADES: si una silla apunta a una localidad que no esta en 'listo'
                // (id_localidades huerfano), antes reventaba con "reading 'nombre'". Ahora
                // devuelve '' y sigue.
                const nombre = listo.filter(e => e.id == el.id_localidades)[0]?.nombre || ''
                return { ...el, nombreLocalidad: nombre }
            })
            setSillasReales(filtros)
            const agrupadoPorLocalidadess = filtros.reduce((acc, item) => {
                if (!acc[item.id_localidades]) {
                    acc[item.id_localidades] = {
                        typo: item.typo,
                        codigoEvento: id,
                        id_localidades: item.id_localidades,
                        localidad: item.nombreLocalidad,
                        id_espacio: item.id_espacio,
                        cantidad: 0
                    }
                }
                acc[item.id_localidades].cantidad += 1;
                return acc;
            }, {});
            // FIX LOCALIDADES: antes usaba filtros[0].id_espacio, que reventaba si 'filtros'
            // venia vacio (evento sin sillas generadas todavia o espacio mal resuelto).
            // Se usa espacioId (ya resuelto por FK del evento), que es el mismo valor.
            const mesasComentadas = await mikroAxios.post("Boleteria/itemlocalidad", {
                "id_localidades": "",
                "espacio": espacioId
            })
             
            SetCometarios(mesasComentadas.data.localidades || [])
            const estadosPermitidos = new Set(["Pendiente", "Ocupado", "pendiente", "ocupado"]);
            const acumuladorPorNombre = filtros.reduce((acc, elemento) => {
                if (!listo.filter(e => e.id == elemento.id_localidades).length == 0) {
                    const nombre = listo.filter(e => e.id == elemento.id_localidades)[0].nombre
                    if (!estadosPermitidos.has(elemento.estado)) {
                        acc[nombre] = (acc[nombre] || 0) + 1;
                    }
                    return acc;
                }
            }, {});
            const acumuladorPorNombres = filtros.reduce((acc, elemento) => {
                if (!listo.filter(e => e.id == elemento.id_localidades).length == 0) {
                    const nombre = listo.filter(e => e.id == elemento.id_localidades)[0].nombre //elemento.id_localidades;
                    acc[nombre] = (acc[nombre] || 0) + 1;
                    return acc;
                }
            }, {});
            //if (!acumuladorPorNombres) return
            
            const resultado = Object.entries(acumuladorPorNombres).map(([nombreMesa, cantidad]) => {
                let id = Object.values(agrupadoPorLocalidadess).find(el => el.localidad == nombreMesa)

                return { nombreMesa, cantidad, localidad: id.id_localidades, espacio: id.id_espacio, typo: id.typo };
            });
            const arrayMesas = Object.entries(acumuladorPorNombre).map(([nombreMesa, cantidad]) => {
                return { nombreMesa, cantidad };
            });

            setGobal(resultado)
            // setGobal(mesasComentadas)
            console.log("localidades:",arrayMesas)
            setDisponible(arrayMesas)

            let localidas = []
            resultado.map(elm => {
                let nuevoObjeto = []
                if (filtros.find(e => e.nombreLocalidad == elm.nombreMesa)) {
                    if (filtros.find(e => e.nombreLocalidad == elm.nombreMesa && e.typo == "mesa")) {
                        filtros.filter(e => e.nombreLocalidad == elm.nombreMesa).forEach(x => {
                            if (!nuevoObjeto.some(e => e.fila == x.fila)) {
                                nuevoObjeto.push({ fila: x.fila, Mesas: [] })
                            }
                        })
                        filtros.filter(e => e.nombreLocalidad == elm.nombreMesa).forEach(x => {
                            let index = nuevoObjeto.findIndex(z => z.fila == x.fila)
                            if (nuevoObjeto[index].Mesas.findIndex(z => z.mesa == x.mesa) == -1) {
                                nuevoObjeto[index].Mesas.push({ mesa: x.mesa, asientos: [] })
                            }
                        })
                        filtros.filter(e => e.nombreLocalidad == elm.nombreMesa).forEach(x => {
                            let index = nuevoObjeto.findIndex(z => z.fila == x.fila)
                            let sillas = nuevoObjeto[index].Mesas.findIndex(y => y.mesa == x.mesa)
                            nuevoObjeto[index].Mesas[sillas].asientos.push({
                                silla: x.silla, estado: x.estado, idsilla: x.id ?? x.idsilla ?? x.id_silla ?? null, cedula: x.cedula, id_registraCompra: x.id_registraCompra ?? x.id_registra_compra
                            })
                        })
                    } else if (filtros.find(e => e.nombreLocalidad == elm.nombreMesa && e.typo == "correlativo")) {
                        nuevoObjeto = [{ total: filtros.filter(e => e.nombreLocalidad == elm.nombreMesa).length }]
                    } else {
                        filtros.filter(f => f.nombreLocalidad == elm.nombreMesa).forEach(x => {
                            if (!nuevoObjeto.some(e => e.fila == x.fila)) {
                                nuevoObjeto.push({ fila: x.fila, asientos: [{ silla: x.silla, estado: x.estado, idsilla: x.id ?? x.idsilla ?? x.id_silla ?? null, cedula: x.cedula, id_registraCompra: x.id_registraCompra ?? x.id_registra_compra }] })
                            }
                            else {
                                let indixe = nuevoObjeto.findIndex(e => e.fila == x.fila)
                                nuevoObjeto[indixe].asientos.push({
                                    silla: x.silla, estado: x.estado, idsilla: x.id ?? x.idsilla ?? x.id_silla ?? null, cedula: x.cedula, id_registraCompra: x.id_registraCompra ?? x.id_registra_compra
                                })
                            }
                        })
                    }
                }
                localidas.push({ nombre: elm.nombreMesa, localidad: nuevoObjeto, typo: filtros.filter(e => e.nombreLocalidad == elm.nombreMesa)[0].typo })
            })
            setEspacio(localidas)
        } catch (error) {
            // [DIAG LOCALIDADES] Catch que estaba vacio: aqui muere el armado de la lista de
            // localidades de la pantalla de edicion sin dejar rastro. Mensajes tipicos:
            //  - "Cannot read properties of undefined (reading 'lugarConcierto')" -> datos[0] undefined
            //  - "Cannot read properties of undefined (reading 'nombre')"          -> listo no tiene la localidad referida por una silla
            //  - "Cannot read properties of undefined (reading 'id')"              -> infoes[0] undefined (lugarConcierto no matchea espacio)
            //  - "Cannot read properties of undefined (reading 'id_espacio')"      -> filtros vacio (sin sillas generadas)
            console.error("[DIAG LOCALIDADES] cargarlocalidad() fallo -> la pantalla de edicion no listara localidades:", error)
        }
    }
    const succesLimit = (me, datos, cedulas, estado, id_registraCompra) => {
        if (useradmin.perfil === 'suscriptores') return;
        
        // Bloquear edición si la silla tiene cédula (está comprada por un cliente)
        if (cedulas && String(cedulas).trim() !== "") {
            dispatch(setToastes({ show: true, message: 'No puedes editar esta silla. Está ocupada por un cliente.', color: 'bg-warning', estado: 'Silla ocupada' }));
            return;
        }
        
        let detal = datos.split("-")[0] + " Stand " + datos.split("-")[2]
        // Modal simple con dos opciones: Disponible u Ocupado (igual que mesas)
        setAlert(
            <SweetAlert
                warning
                style={{ display: "block", marginTop: "-100px" }}
                title={"Cambiar estado de " + detal}
                onConfirm={() => {
                    ActualizarLocalidad({ params: [me], estado: 'Disponible' });
                    setAlert(null)
                }}
                onCancel={() => setAlert(null)}
                confirmBtnBsStyle="success"
                cancelBtnBsStyle="danger"
                confirmBtnText="Disponible"
                cancelBtnText="Ocupado"
                showCancel
                customButtons={
                    <div className="d-flex gap-2 justify-content-center mt-3">
                        <button
                            className="btn btn-primary"
                            onClick={() => setAlert(null)}
                        >
                            Cancelar
                        </button>
                        <button
                            className="btn btn-success"
                            onClick={() => {
                                ActualizarLocalidad({ params: [me], estado: 'Disponible' });
                                setAlert(null)
                            }}
                        >
                            Disponible
                        </button>
                        <button
                            className="btn btn-danger"
                            onClick={() => {
                                ActualizarLocalidad({ params: [me], estado: 'Ocupado' });
                                setAlert(null)
                            }}
                        >
                            Ocupado
                        </button>
                    </div>
                }
            >
                {"de la Silla " + datos.split(" ")[0]}
            </SweetAlert>
        );
    };
    function ActualizarLocalidad({ params, estado }) {
        $.ajax({
            "url": "https://api.t-ickets.com/mikroti/Boleteria/item_localidad",
            "method": "PUT",
            "timeout": 0,
            "headers": {
                "Content-Type": "application/json"
            },
            "data": JSON.stringify({
                "id_localidades": params,
                "estado": estado
            }),
            success: function () {
                Evento();
            },
            error: function () {
                $.alert('Error al enviar el comentario.');
            }
        });
    }
    function withPaidAsOccupied(asientos = []) {
        return asientos.map((silla) => {
            const registro = silla?.id_registraCompra ?? silla?.id_registra_compra
            const isPaid = registro !== null && registro !== undefined && paidRegistroIds.has(String(registro))
            if (!isPaid) return silla
            if (String(silla?.estado || "").toLowerCase() === "ocupado") return silla
            return { ...silla, estado: "Ocupado" }
        })
    }
    async function Obtener_valores() {
        const parcial = (parte) => setReport((prev) => ({ ...prev, ...parte }))
        const lista = (v) => Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : Array.isArray(v?.data?.data) ? v.data.data : []

        // Bloque 1: lo basico del evento (reportes, formas de pago, localidades)
        Promise.all([
            boleteriaAxios.get("Boleteria/canje/" + id),
            boleteriaAxios.get("Boleteria/boletos/" + id),
            boleteriaAxios.post("Boleteria/evento_valor", { "nombre": id }),
            boleteriaAxios.post("Boleteria/evento_user", { "nombre": id }),
            Axiosmikroserdos.get("api/registros_porEvento/" + id),
            boleteriaAxios.post("Boleteria/evento_forma", { "nombre": id }),
        ]).then(([
            { data: boletos_camjeados },
            { data: boletos_boleto },
            { data: boletos_eventos },
            { data: boletos_user },
            { data: datos },
            { data: boletos },
        ]) => {
            parcial({
                canje: Array.isArray(boletos_camjeados?.data) ? boletos_camjeados.data : [],
                boleto: Array.isArray(boletos_boleto?.data) ? boletos_boleto.data : [],
                valores: (Array.isArray(boletos_eventos?.data) ? boletos_eventos.data : []).map(elem => {
                    return {
                        estado: elem.estado_pago,
                        forma_pago: elem.forma_pago,
                        cantidad: elem.cantidad,
                        boleto: elem.boleto,
                        comision_boleto: elem.comision_boleto,
                        iva: elem.iba,
                        subtotal: elem.subtotal,
                        comision_bancaria: elem.comision_bancaria,
                        total: elem.total
                    }
                }),
                uservalor: (Array.isArray(boletos_user?.data) ? boletos_user.data : []).map(elem => {
                    return {
                        operador: elem.operador,
                        estado: elem.estado_pago,
                        forma_pago: elem.forma_pago,
                        cantidad: elem.cantidad,
                        boleto: elem.boleto,
                        comision_boleto: elem.comision_boleto,
                        iva: elem.iba,
                        subtotal: elem.subtotal,
                        comision_bancaria: elem.comision_bancaria,
                        total: elem.total
                    }
                }),
                FormaPago: Array.isArray(datos?.data) ? datos.data : [],
                pagos: Array.isArray(datos?.pagos) ? datos.pagos : [],
                localidades: (Array.isArray(boletos?.data) ? boletos.data : []).map(elem => {
                    return {
                        localidad: elem.localidad,
                        forma_pago: elem.forma_pago,
                        precios: elem.valor,
                        total: elem.Total,
                        cantidad: elem.Cantidad
                    }
                })
            })
        }).catch((error) => logWithCallback(error)).finally(() => setCargandoBase(false))

        // Bloque 2: la factura final (las 3 versiones)
        Promise.all([
            boleteriaAxios.post("Boleteria/factura_localidades_v3", { "nombre": id }).then(r => r.data).catch(() => []),
            boleteriaAxios.post("Boleteria/factura_localidades_v2", { "nombre": id }).then(r => r.data).catch(() => []),
            boleteriaAxios.post("Boleteria/factura_localidades", { "nombre": id }).then(r => r.data).catch(() => []),
        ]).then(([v3, v2, v1]) => {
            parcial({ facturaV3: lista(v3), facturaV2: lista(v2), factura: lista(v1) })
        }).finally(() => setCargandoFactura(false))

        // Bloque 3: extras (descuentos, cortesias, devoluciones): cada uno se suma cuando llega, sin frenar lo demas
        boleteriaAxios.post("Boleteria/factura_localidades_descuentos", { "nombre": id }).then(r => r.data).catch(() => ({ data: [], resumen: null })).then((d) => {
            parcial({ facturaDescuentos: Array.isArray(d?.data) ? d.data : [], facturaDescuentosResumen: d?.resumen || null })
        })
        // Cortesias ($0.00) del evento: cuantas, en que localidades y su valor de catalogo (no se suman a lo cobrado)
        boleteriaAxios.post("Boleteria/factura_localidades_cortesias", { "nombre": id }).then(r => r.data).catch(() => ({ data: [], resumen: null, compras: [] })).then((c) => {
            parcial({
                facturaCortesias: Array.isArray(c?.data) ? c.data : [],
                facturaCortesiasResumen: c?.resumen || null,
                facturaCortesiasCompras: Array.isArray(c?.compras) ? c.compras : [],
            })
        })
        // Boletos de localidades gratis ($0.00) que pidieron los clientes (no se suman a lo cobrado)
        boleteriaAxios.post("Boleteria/factura_localidades_gratis", { "nombre": id }).then(r => r.data).catch(() => ({ data: [], compras: [] })).then((g) => {
            parcial({
                facturaGratis: Array.isArray(g?.data) ? g.data : [],
                facturaGratisCompras: Array.isArray(g?.compras) ? g.compras : [],
            })
        })
        // Devoluciones: compras en estado "Devuelto" (no suman en lo vendido, pero se registran aqui)
        boleteriaAxios.post("Boleteria/factura_localidades_devoluciones", { "nombre": id }).then(r => r.data).catch(() => ({ data: [], resumen: null, compras: [] })).then((d) => {
            parcial({
                facturaDevoluciones: Array.isArray(d?.data) ? d.data : [],
                facturaDevolucionesResumen: d?.resumen || null,
                facturaDevolucionesCompras: Array.isArray(d?.compras) ? d.compras : [],
            })
        })
    }
    function descarga(ids, nombre) {
        if (useradmin.perfil == 'suscriptores') return
        Axiosmikroserdos.get('api/codigoslocalidad/' + ids, {
            responseType: 'blob'  // Important for handling binary data
        })
            .then(response => {

                const url = window.URL.createObjectURL(new Blob([response.data]));
                const link = document.createElement('a');
                link.href = url;
                link.setAttribute('download', nombre.replace(" ", "_") + 'codigos.xlsx');
                document.body.appendChild(link);
                link.click();
                link.parentNode.removeChild(link);
            })
            .catch(error => console.error('There was a problem with the Axios request:', error));

    }
    function descargas(ids, nombre) {
        if (useradmin.perfil == 'suscriptores') return
        Axiosmikroserdos.get('api/descargalocalidad/' + ids, {
            responseType: 'blob'  // Important for handling binary data
        })
            .then(response => {
                const url = window.URL.createObjectURL(new Blob([response.data]));
                const link = document.createElement('a');
                link.href = url;
                link.setAttribute('download', nombre.replace(" ", "_") + 'codigos.xlsx');
                document.body.appendChild(link);
                link.click();
                link.parentNode.removeChild(link);
            })
            .catch(error => console.error('There was a problem with the Axios request:', error));

    }
    function DecargarRegistors() {
        if (useradmin.perfil == 'suscriptores') return
        Axiosmikroserdos.get('api/reporte_evento/' + id, {
            responseType: 'blob'
        }).then(response => {
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', evento.nombreConcierto.replace(" ", "_") + '.xlsx');
            document.body.appendChild(link);
            link.click();
            link.parentNode.removeChild(link);
        console.log("descargando", link);
        console.log("descargando", response);
        console.log("descargando", url);
        
        

        })
            .catch(error => console.error('There was a problem with the Axios request:', error));
console.log("descargando", id);
    }
    const csvOptions = {
        fieldSeparator: ',',
        quoteStrings: '"',
        decimalSeparator: '.',
        showLabels: true,
        useBom: true,
        filename: 'Ticket vendidos',
        useKeysAsHeaders: false,
    };
    const csvExporter = new ExportToCsv(csvOptions);
    const handleExportRows = (rows) => {
        csvExporter.generateCsv(rows.map((row) => row.original));
    };

    const [datas, setDatas] = useState([])
    async function Cambiar(i) {
        if (useradmin.perfil == 'suscriptores') return
        let info = {
            estado: i
        }
        try {
            let parmspro = {
                "id_usuario": 0,
                "id_operador": parseInt(clienteInfo().id),
                ...info
            }
            const { data: update } = await AxioBoleteria.put("/actualizarevento_estado/" + id, { ...parmspro })// ActualizaEstadoLocalidad(id, info)
            if (update.success) {
                hideAlert()
                dispatch(setToastes({ show: true, message: 'Evento actualizado correctamente', color: 'bg-success', estado: 'Exito' }))
                await Evento()
            }
        } catch (error) {

            dispatch(setToastes({ show: true, message: 'Hubo un error intente mas tarde', color: 'bg-danger', estado: 'Error' }))
        }
    }

    // Solo los boletos de ESTE evento. Si el servidor todavia no tiene la ruta nueva, se usa el listado general (como antes).
    const boletosEventoQ = useGetBoletosEventoQuery(id)
    const boletosGeneralQ = useGetBoletosQuery(undefined, { skip: !boletosEventoQ.isError })
    const nuevos = boletosEventoQ.isError ? boletosGeneralQ.data : boletosEventoQ.data
    const boletosloading = boletosEventoQ.isLoading || (boletosEventoQ.isError && boletosGeneralQ.isLoading)
    const cedulaPorRegistro = useMemo(() => {
        const source = Array.isArray(nuevos?.data) ? nuevos.data : []
        return source
            .filter((row) => String(row?.codigoEvento || "") === String(id))
            .reduce((acc, row) => {
                const registro = String(row?.id_registraCompra || "").trim()
                const cedula = String(row?.cedula || "").trim()
                if (registro && cedula && !acc[registro]) {
                    acc[registro] = cedula
                }
                return acc
            }, {})
    }, [nuevos, id])
    const options = {
        title: "Ventas Boletos",
        pieHole: 0.4,
        is3D: false,
        pieSliceText: "labels",

    };
    // Boletos del evento -> lista de abajo y graficos (pastel y barras)
    useEffect(() => {
        if (boletosloading) return
        const delEvento = Array.isArray(nuevos?.data) ? nuevos.data.filter(e => e.codigoEvento == id && e.estado == "Pagado") : []
        setTikes(delEvento)
        const porLocalidad = new Map()
        delEvento.forEach(elm => porLocalidad.set(elm.localidad, (porLocalidad.get(elm.localidad) || 0) + 1))
        setDatas([
            ["Localida", "ganancias"],
            ...Array.from(porLocalidad.entries()).map(([localidad, cantidad]) => [localidad, parseInt(cantidad)])
        ])
    }, [boletosloading, nuevos, id])
    // Reportes y factura: una sola vez al entrar (y cuando cambian precios), ya no se repiten al terminar los boletos
    useEffect(() => {
        (async () => {
            Obtener_valores()
            await Evento()
        })()
    }, [show, (valores.nombre == "precios")])
    const successAlert = (i) => {
        if (useradmin.perfil == 'suscriptores') return
        setAlert(
            <SweetAlert
                warning
                style={{ display: "block", marginTop: "-100px" }}
                title="Estas Seguro?"
                onConfirm={() => Cambiar(i)}
                onCancel={() => cancelDetele()}
                confirmBtnBsStyle="success"
                cancelBtnBsStyle="danger"
                confirmBtnText="Confirmar"
                cancelBtnText="Cancelar"
                showCancel
            >
                Esta deacuerdo en actualizar el estado de este evento
            </SweetAlert>
        );
    };

    const cancelDetele = () => {
        if (useradmin.perfil == 'suscriptores') return
        setAlert(
            <SweetAlert
                danger
                style={{ display: "block", marginTop: "-100px" }}
                title="Cancelado"
                onConfirm={() => hideAlert()}
                onCancel={() => hideAlert()}
                confirmBtnBsStyle="success"
            >
                Se a cancelado la acción
            </SweetAlert>
        );
    };
    function ObtenerContactosquecompraron() {
        if (useradmin.perfil == 'suscriptores') return
        mikroAxios.post("Boleteria/Contactos", {
            "evento": evento.nombreConcierto
        }).then(({ data: salida }) => {

            if (salida.estado && salida.data.length) {
                let nuevos = salida.data.filter(e => e.movil).map(Element => {

                    let nuevos = formatearNumero("" + Element["movil"])
                    return { "contactos": nuevos, "nombreCompleto": Element["nombreCompleto"] }
                }).filter(e => e.contactos)
                var myFile = evento.codigoEvento + "Contactos.xlsx";
                var myWorkSheet = XLSX.utils.json_to_sheet(nuevos);
                var myWorkBook = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(myWorkBook, myWorkSheet, "myWorkSheet");
                XLSX.writeFile(myWorkBook, myFile);
            }
        }).catch(err => {
            logWithCallback(err) 
        })

    }
    function formatearNumero(numero) {
        const regex = /^\+?593\d{9}$/;
        let dato = numero.trim()
        // Comprobar si el número coincide con la expresión regular
        if (regex.test(dato)) {
            return dato.replace("+", "")
        }
        else if (dato.length === 9) {
            return "593" + dato
        } else return undefined;
    }
    let color = {
        "ACTIVO": "success",
        "PROCESO": "secondary",
        "CANCELADO": "danger",
        "FINALIZADO": "dark",
        "PROXIMO": "info"
    }

    const perfilUsuario = String(useradmin?.perfil || '').trim().toLowerCase()
    // Regla de negocio: admin ve todas las paginas; super_admin y otros ven Evento + Factura Final.
    const canViewReportes = perfilUsuario === 'admin' || perfilUsuario === 'super_admin'
    const canViewFormaPago = perfilUsuario === 'admin' || perfilUsuario === 'super_admin' 
    const canViewFacturaFinal = true
    // Mushuc Ticket: la pestana "Reportes" del evento no se muestra (el boton "Reporte" de la pestana Evento sigue).
    // Para volver a mostrarla, poner true.
    const verPestanaReportes = false

    // Diagnóstico: mostrar en consola qué está pasando con los permisos
    useEffect(() => {
        // console.log('[EventoEspecifico] useradmin:', useradmin)
        // console.log('[EventoEspecifico] useradmin.perfil:', useradmin?.perfil)
        // console.log('[EventoEspecifico] perfil normalizado:', perfilUsuario)
        // console.log('[EventoEspecifico] canViewReportes:', canViewReportes)
        // console.log('[EventoEspecifico] canViewFacturaFinal:', canViewFacturaFinal)
        // console.log('[EventoEspecifico] filas factura v3:', Array.isArray(report.facturaV3) ? report.facturaV3.length : 0)
        // console.log('[EventoEspecifico] filas factura v2:', Array.isArray(report.facturaV2) ? report.facturaV2.length : 0)
        // console.log('[EventoEspecifico] filas factura v1:', Array.isArray(report.factura) ? report.factura.length : 0) 
    }, [useradmin, perfilUsuario, canViewReportes, canViewFacturaFinal, report.facturaV3, report.facturaV2, report.factura])

    const parseNumber = (value) => {
        if (value === null || value === undefined) return 0 

        const raw = String(value).trim().replace(/\s+/g, '').replace(/[^0-9,.-]/g, '')
        if (!raw) return 0

        const hasComma = raw.includes(',') 
        const hasDot = raw.includes('.')
        let normalized = raw

        if (hasComma && hasDot) {
            // Choose decimal separator by whichever symbol appears last.
            if (raw.lastIndexOf(',') > raw.lastIndexOf('.')) {
                normalized = raw.replace(/\./g, '').replace(',', '.')
            } else {
                normalized = raw.replace(/,/g, '')
            }
        } else if (hasComma) {
            normalized = raw.replace(',', '.')
        }

        const parsed = parseFloat(normalized)
        return Number.isFinite(parsed) ? parsed : 0
    }

    const readField = (row, candidates = []) => {
        if (!row) return ""
        if (Array.isArray(row)) {
            const mapByPosition = {
                localidad: 1,
                valorUnitario: 2,
                cantidad: 3,
                comision: 4,
                total: 5,
            }
            if (candidates.includes('localidad')) return row[mapByPosition.localidad] || row[0] || ""
            if (candidates.includes('valorUnitario')) return row[mapByPosition.valorUnitario] || 0
            if (candidates.includes('cantidad')) return row[mapByPosition.cantidad] || 0
            if (candidates.includes('comision')) return row[mapByPosition.comision] || 0
            if (candidates.includes('total')) return row[mapByPosition.total] || 0
            return ""
        }

        const keys = Object.keys(row)
        const findKey = (aliases) => keys.find((k) => aliases.includes(k.toLowerCase().trim()))

        if (candidates.includes('localidad')) {
            // factura_localidades uses 'localidad'; fallbacks for other sources
            const key = findKey(['localidad', 'localidad_nombre', 'localidades'])
            return key ? row[key] : ""
        }
        if (candidates.includes('tarifa')) {
            const key = findKey(['tarifa'])
            return key ? row[key] : ""
        }
        if (candidates.includes('valorUnitario')) {
            // factura_localidades uses 'precio_unitario' (valor limpio de ticket_usuarios)
            // fallbacks for older sources
            const key = findKey(['precio_unitario_base', 'precio_unitario', 'localidad_precio', 'valor u.', 'valor u', 'valor_unitario', 'valorunitario', 'precio'])
            return key ? row[key] : 0
        }
        if (candidates.includes('cantidad')) {
            const key = findKey(['cantidad'])
            return key ? row[key] : 0
        }
        if (candidates.includes('subtotalFinal')) {
            // factura_localidades already provides subtotal without commission
            const key = findKey(['subtotal_sin_iva', 'subtotal_sin_comision', 'subtotal'])
            return key ? row[key] : 0
        }
        if (candidates.includes('comision')) {
            const key = findKey(['total_comision_boleto', 'comision total', 'comision', 'comisión total', 'comisión', 'comision_total', 'comisiontotal'])
            return key ? row[key] : 0
        }
        if (candidates.includes('total')) {
            const key = findKey(['total'])
            return key ? row[key] : 0
        }
        return ""
    }

    const buildFacturaDetalle = (rows = [], compactByTarifa = false) => {
        const facturaLocalidades = (Array.isArray(rows) ? rows : []).reduce((acc, row) => {
        const localidad = String(readField(row, ['localidad']) || '').trim()
        const tarifa = String(readField(row, ['tarifa']) || 'NORMAL').trim().toUpperCase() || 'NORMAL'
        const valorUnitario = parseNumber(readField(row, ['valorUnitario']))
        const cantidad = parseNumber(readField(row, ['cantidad']))

        const isHeaderRow = localidad.toLowerCase() === 'localidad' || localidad.toLowerCase() === 'localidades'
        if (isHeaderRow) return acc

        // Prefer backend-computed subtotal_sin_comision from factura_localidades.
        // Fall back to valor * cantidad, or total - comision for older data sources.
        let subtotalSinComision = parseNumber(readField(row, ['subtotalFinal']))
        if (subtotalSinComision <= 0) {
            const comision = parseNumber(readField(row, ['comision']))
            const totalConComision = parseNumber(readField(row, ['total']))
            subtotalSinComision = (valorUnitario > 0 && cantidad > 0)
                ? (valorUnitario * cantidad)
                : Math.max(totalConComision - comision, 0)
        }

        if (!localidad || cantidad <= 0 || subtotalSinComision <= 0) return acc

        const normalizedLocalidadKey = localidad.replace(/\*/g, '').trim().toUpperCase()
        const hasTarifa = !!String(readField(row, ['tarifa']) || '').trim()
        const precioKey = valorUnitario > 0
            ? valorUnitario.toFixed(2)
            : (cantidad > 0 ? (subtotalSinComision / cantidad).toFixed(2) : '0.00')

        const groupKey = compactByTarifa && hasTarifa
            ? `${normalizedLocalidadKey}||${tarifa}`
            : hasTarifa
                ? `${normalizedLocalidadKey}||${tarifa}||${precioKey}`
                : `${normalizedLocalidadKey}||${precioKey}`

        if (!acc[groupKey]) {
            acc[groupKey] = {
                localidad,
                tarifa,
                valorUnitario: valorUnitario > 0 ? valorUnitario : (cantidad > 0 ? subtotalSinComision / cantidad : 0),
                cantidad: 0,
                totalSinIva: 0,
                registrosOrigen: [],
            }
        }

        acc[groupKey].cantidad += cantidad
        acc[groupKey].totalSinIva += subtotalSinComision
        const registrosOrigenFila = Array.isArray(row?.registros_origen) ? row.registros_origen : []
        if (registrosOrigenFila.length > 0) {
            acc[groupKey].registrosOrigen = [...acc[groupKey].registrosOrigen, ...registrosOrigenFila]
        }
        if (compactByTarifa && acc[groupKey].cantidad > 0) {
            acc[groupKey].valorUnitario = acc[groupKey].totalSinIva / acc[groupKey].cantidad
        }

        return acc
    }, {})

        const tarifaOrder = { 'NORMAL': 0, 'DISCAPACIDAD': 1, 'PROMOCION': 2, 'DESCUENTO': 3 }

        return Object.values(facturaLocalidades).sort((a, b) => {
            const locCmp = a.localidad.localeCompare(b.localidad)
            if (locCmp !== 0) return locCmp
            const tarifaCmp = (tarifaOrder[a.tarifa] ?? 999) - (tarifaOrder[b.tarifa] ?? 999)
            if (tarifaCmp !== 0) return tarifaCmp
            return b.valorUnitario - a.valorUnitario
        })
    }

    // const facturaDetalleV3Consolidado = buildFacturaDetalle(report.facturaV3, true)
    // Las ventas de boletos fisicos sin registro tambien son venta del evento: se suman al detalle y a los totales
    const filasSinRegistroEvento = filasSinRegistro(extraFactura.ventasSr)
    const facturaDetalleV3Historico = agregarSinRegistro(buildFacturaDetalle(report.facturaV3, false), filasSinRegistroEvento)
    // const facturaDetalleV2Comparativo = buildFacturaDetalle(report.facturaV2, false)

    // const totalBoletosV3Consolidado = facturaDetalleV3Consolidado.reduce((acc, item) => acc + item.cantidad, 0)
    // const subtotalV3Consolidado = facturaDetalleV3Consolidado.reduce((acc, item) => acc + item.totalSinIva, 0)

    const totalBoletosV3Historico = facturaDetalleV3Historico.reduce((acc, item) => acc + item.cantidad, 0)
    const subtotalV3Historico = facturaDetalleV3Historico.reduce((acc, item) => acc + item.totalSinIva, 0)

    const resumenPorLocalidadV3 = Object.values(
        facturaDetalleV3Historico.reduce((acc, item) => {
            const localidadDisplay = String(item.localidad || '').replace(/^\*/, '').trim()
            const key = localidadDisplay.toUpperCase()
            if (!acc[key]) {
                acc[key] = {
                    localidad: localidadDisplay || String(item.localidad || '').trim(),
                    cantidad: 0,
                    totalSinIva: 0,
                }
            }
            acc[key].cantidad += Number(item.cantidad || 0)
            acc[key].totalSinIva += Number(item.totalSinIva || 0)
            return acc
        }, {})
    ).sort((a, b) => a.localidad.localeCompare(b.localidad))

    // const totalBoletosV2Comparativo = facturaDetalleV2Comparativo.reduce((acc, item) => acc + item.cantidad, 0)
    // const subtotalV2Comparativo = facturaDetalleV2Comparativo.reduce((acc, item) => acc + item.totalSinIva, 0)

    const normalizeIvaMultiplier = (rawIva) => {
        const parsed = parseNumber(rawIva)
        if (!Number.isFinite(parsed) || parsed <= 0) return 0

        // Legacy format from eventos table stores IVA as 1.15 for 15%.
        if (parsed >= 1 && parsed < 2) {
            return Math.max(parsed - 1, 0)
        }

        // If an integer percentage arrives (e.g. 15), convert to decimal.
        if (parsed >= 2) {
            return parsed / 100
        }

        // Decimal percentage already normalized (e.g. 0.15).
        return parsed
    }

    const IVA_MULTIPLIER = normalizeIvaMultiplier(evento?.iva)
    const IVA_PERCENT = Math.round(IVA_MULTIPLIER * 100)

    // const ivaV3Consolidado = ivaRate > 0 ? (subtotalV3Consolidado * ivaRate / 100) : 0
    // const totalV3Consolidado = subtotalV3Consolidado + ivaV3Consolidado

    const ivaV3Historico = IVA_MULTIPLIER > 0 ? (subtotalV3Historico * IVA_MULTIPLIER) : 0
    const totalV3Historico = subtotalV3Historico + ivaV3Historico

    // TOTAL FINAL de arriba es BRUTO (subtotal+iva de registraCompra.subtotal,
    // que nunca se toca cuando hay descuento -- ver descuentos.js). El monto
    // realmente descontado ya se calcula aparte en Factura_Localidades_Descuentos
    // (report.facturaDescuentosResumen), pero nunca se restaba de este total,
    // asi que "TOTAL FINAL" no reflejaba lo que en verdad se cobro. Se resta
    // aca para que el numero final sea el neto real.
    const montoDescontadoV3Historico = Number(report.facturaDescuentosResumen?.monto_descontado_total || 0)
    const totalNetoV3Historico = totalV3Historico - montoDescontadoV3Historico
    // Comisiones de vendedores (gasto interno): se restan en pantalla y en el PDF (solo admin)
    const comisionesVendedoresTotal = extraFactura.comisionTotal
    const totalNetoDespuesComisiones = totalNetoV3Historico - (Number(comisionesVendedoresTotal) || 0)

    // const ivaV2Comparativo = ivaRate > 0 ? (subtotalV2Comparativo * ivaRate / 100) : 0
    // const totalV2Comparativo = subtotalV2Comparativo + ivaV2Comparativo

    const mostrarRegistrosOrigen = (item) => {
        const registros = Array.isArray(item?.registrosOrigen) ? item.registrosOrigen : []
        if (registros.length === 0) {
            setAlert(
                <SweetAlert
                    warning
                    title="Sin detalle"
                    onConfirm={() => hideAlert()}
                    onCancel={() => hideAlert()}
                >
                    No hay registros de origen para esta fila.
                </SweetAlert>
            )
            return
        }

        const agrupado = registros.reduce((acc, row) => {
            const key = `${row.id_registraCompra}||${row.cedula}`
            if (!acc[key]) {
                acc[key] = {
                    id_registraCompra: row.id_registraCompra,
                    cedula: row.cedula,
                    cantidad: 0,
                    subtotal_item: 0,
                }
            }
            acc[key].cantidad += parseNumber(row.cantidad)
            acc[key].subtotal_item += parseNumber(row.subtotal_item)
            return acc
        }, {})

        const rows = Object.values(agrupado)

        setAlert(
            <SweetAlert
                custom
                title={`Registros origen: ${item.localidad} (${item.tarifa})`}
                onConfirm={() => hideAlert()}
                onCancel={() => hideAlert()}
                confirmBtnText="Cerrar"
            >
                <div style={{ maxHeight: '320px', overflowY: 'auto', textAlign: 'left' }}>
                    <table className="table table-sm table-bordered mb-0">
                        <thead>
                            <tr>
                                <th>ID Compra</th>
                                <th>Cédula</th>
                                <th className="text-center">Cantidad</th>
                                <th className="text-center">Subtotal</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row, idx) => (
                                <tr key={`${row.id_registraCompra}||${row.cedula}||${idx}`}>
                                    <td>{row.id_registraCompra}</td>
                                    <td>{row.cedula}</td>
                                    <td className="text-center">{row.cantidad}</td>
                                    <td className="text-center">$ {row.subtotal_item.toFixed(2)}</td>
                                </tr>
                            ))} 
                        </tbody>
                    </table>
                </div>
            </SweetAlert>
        )
    }

    const getImageDataUrl = async (imageUrl) => {
        if (!imageUrl) return null
        try {
            const response = await fetch(imageUrl)
            const blob = await response.blob()
            return await new Promise((resolve) => {
                const reader = new FileReader()
                reader.onloadend = () => resolve(reader.result)
                reader.readAsDataURL(blob)
            })
        } catch (_error) {
            return null
        }
    }

    // Cortesias ($0.00) del evento (aparte de lo vendido)
    const cortesiasEvento = Array.isArray(report.facturaCortesias) ? report.facturaCortesias : []
    const totalCortesiasBoletos = cortesiasEvento.reduce((a, r) => a + Number(r.boletos || 0), 0)
    const totalCortesiasValor = cortesiasEvento.reduce((a, r) => a + Number(r.valor_catalogo || 0), 0)
    const totalCortesiasCompras = Number(report.facturaCortesiasResumen?.compras ?? (report.facturaCortesiasCompras || []).length) || 0

    // Boletos de localidades gratis ($0.00) del evento (aparte de lo vendido)
    const gratisEvento = Array.isArray(report.facturaGratis) ? report.facturaGratis : []
    const gratisCompras = Array.isArray(report.facturaGratisCompras) ? report.facturaGratisCompras : []
    const totalGratisBoletos = gratisEvento.reduce((a, r) => a + Number(r.boletos || 0), 0)

    // Devoluciones (compras en estado "Devuelto"): ya se restaron de lo vendido, aqui solo se registran
    const devolucionesEvento = Array.isArray(report.facturaDevoluciones) ? report.facturaDevoluciones : []
    const resumenDevoluciones = report.facturaDevolucionesResumen || {}
    const totalDevueltosBoletos = devolucionesEvento.reduce((a, r) => a + Number(r.boletos || 0), 0)
    const totalDevueltosValor = devolucionesEvento.reduce((a, r) => a + Number(r.valor || 0), 0)
    const totalDevolucionesCompras = Number(resumenDevoluciones.compras ?? (report.facturaDevolucionesCompras || []).length) || 0
    const totalDevolucionesPersonas = Number(resumenDevoluciones.personas) || 0
    const totalDevuelto = Number(resumenDevoluciones.valor_devuelto) || 0
    const solicitudesResueltas = Number(resumenDevoluciones.solicitudes) || 0
    const entradasResueltas = Number(resumenDevoluciones.entradas_resueltas) || 0
    const solicitudesPorDevolver = Number(resumenDevoluciones.solicitudes_por_devolver) || 0
    const entradasPorDevolver = Number(resumenDevoluciones.entradas_por_devolver) || 0
    const valorPorDevolver = Number(resumenDevoluciones.valor_por_devolver) || 0
    // Resueltas cuya compra aun esta en "Pagado" (se resolvieron antes del estado Devuelto): siguen sumando en lo vendido
    const resueltasSinMarcar = Math.max(0, entradasResueltas - totalDevueltosBoletos)

    const descargarFacturaFinalPDF = async () => {
        // Un evento solo con boletos gratis tambien tiene su PDF (el detalle vendido sale en 0)
        if (facturaDetalleV3Historico.length === 0 && gratisEvento.length === 0) {
            setAlert(
                <SweetAlert
                    warning
                    title="Sin datos"
                    onConfirm={() => hideAlert()}
                    onCancel={() => hideAlert()}
                >
                    No hay ventas ni boletos gratis para generar el PDF.
                </SweetAlert>
            )
            return
        }

        const doc = new jsPDF('p', 'mm', 'a4')
        const pageWidth = doc.internal.pageSize.getWidth()
        const pageHeight = doc.internal.pageSize.getHeight()
        const left = 12
        const right = pageWidth - 12
        let y = 12

        // ── Header: imagen más grande + datos del evento ──────────────────────
        const imgW = 55
        const imgH = 35
        const imageData = await getImageDataUrl(evento?.imagenConcierto)
        if (imageData) {
            try {
                doc.addImage(imageData, 'JPEG', left, y, imgW, imgH)
            } catch (_error) {
                try {
                    doc.addImage(imageData, 'PNG', left, y, imgW, imgH)
                } catch (__error) {
                    // Ignore image errors and continue generating the PDF.
                }
            }
        }

        const textX = imageData ? left + imgW + 6 : left
        doc.setFontSize(16)
        doc.setFont('helvetica', 'bold')
        doc.text('Factura Final de Venta', textX, y + 8)

        doc.setFont('helvetica', 'normal')
        doc.setFontSize(10)
        doc.text(`Evento: ${evento?.nombreConcierto || id}`, textX, y + 15)
        doc.text(`Codigo: ${id}`, textX, y + 21)
        doc.text(`Fecha: ${moment().format('YYYY-MM-DD HH:mm')}`, textX, y + 27)
        doc.text(`IVA: ${IVA_PERCENT}%`, textX, y + 33)

        y += imageData ? imgH + 8 : 28

        // ── Línea separadora ─────────────────────────────────────────────────
        doc.setDrawColor(180, 180, 180)
        doc.line(left, y, right, y)
        y += 6

        // ── Sección 1: DETALLE DEL EVENTO ────────────────────────────────────
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(11)
        doc.setFillColor(44, 62, 80)
        doc.setTextColor(255, 255, 255)
        doc.rect(left, y, right - left, 8, 'F')
        doc.text('DETALLE DEL EVENTO', left + 2, y + 5.5)
        doc.setTextColor(0, 0, 0)
        y += 10

        const drawDetalleHeader = () => {
            doc.setFillColor(220, 220, 220)
            doc.rect(left, y, right - left, 7, 'F')
            doc.setFont('helvetica', 'bold')
            doc.setFontSize(8.5)
            doc.text('Localidad', left + 1, y + 5)
            doc.text('Tarifa', 78, y + 5)
            doc.text('P. Unit.', 103, y + 5)
            doc.text('Cant.', 127, y + 5)
            doc.text('Subtotal', 152, y + 5)
            y += 7
        }

        drawDetalleHeader()
        doc.setFont('helvetica', 'normal')

        facturaDetalleV3Historico.forEach((item, idx) => {
            if (y > pageHeight - 30) {
                doc.addPage()
                y = 12
                drawDetalleHeader()
                doc.setFont('helvetica', 'normal')
            }
            // Filas alternadas
            if (idx % 2 === 0) {
                doc.setFillColor(248, 248, 248)
                doc.rect(left, y, right - left, 6, 'F')
            }
            doc.setFontSize(8.5)
            doc.text(String(item.localidad || '').slice(0, 34), left + 1, y + 4.5)
            doc.text(String(item.tarifa || 'NORMAL').slice(0, 16), 78, y + 4.5)
            doc.text(`$ ${Number(item.valorUnitario || 0).toFixed(2)}`, 103, y + 4.5)
            doc.text(String(item.cantidad || 0), 127, y + 4.5)
            doc.text(`$ ${Number(item.totalSinIva || 0).toFixed(2)}`, 152, y + 4.5)
            y += 6
        })

        // Totales del detalle (pie)
        y += 2
        doc.setDrawColor(180, 180, 180)
        doc.line(left, y, right, y)
        y += 4

        const resumenX = 110
        const resumenW = right - resumenX
        const labelX = resumenX + 2
        const valueX = right - 2

        const drawTotalRow = (label, value, isFinal = false) => {
            if (isFinal) {
                doc.setFillColor(39, 174, 96)
                doc.setTextColor(255, 255, 255)
                doc.rect(resumenX, y - 4.5, resumenW, 7, 'F')
            }
            doc.setFont('helvetica', isFinal ? 'bold' : 'normal')
            doc.setFontSize(isFinal ? 10.5 : 9.5)
            doc.text(`${label}:`, labelX, y)
            doc.text(String(value), valueX, y, { align: 'right' })
            if (isFinal) doc.setTextColor(0, 0, 0)
            y += 7
        }

        const hayComisionesPdf = comisionesVendedoresTotal != null
        const totalRowsCount = (IVA_PERCENT > 0 ? 4 : 3) + (montoDescontadoV3Historico > 0 ? 1 : 0) + 1 + (hayComisionesPdf ? 2 : 0)
        const totalBoxHeight = totalRowsCount * 7
        doc.setDrawColor(200, 200, 200)
        doc.rect(resumenX, y - 4.5, resumenW, totalBoxHeight)
        drawTotalRow('TOTAL BOLETOS', totalBoletosV3Historico)
        drawTotalRow('SUBTOTAL', `$ ${subtotalV3Historico.toFixed(2)}`)
        if (IVA_PERCENT > 0) {
            drawTotalRow(`IVA (${IVA_PERCENT}%)`, `$ ${ivaV3Historico.toFixed(2)}`)
        }
        drawTotalRow('TOTAL FINAL (bruto)', `$ ${totalV3Historico.toFixed(2)}`)
        if (montoDescontadoV3Historico > 0) {
            drawTotalRow('Descuentos aplicados', `- $ ${montoDescontadoV3Historico.toFixed(2)}`)
        }
        drawTotalRow('TOTAL FINAL NETO', `$ ${totalNetoV3Historico.toFixed(2)}`, !hayComisionesPdf)
        if (hayComisionesPdf) {
            drawTotalRow('Comisiones de vendedores', `- $ ${Number(comisionesVendedoresTotal).toFixed(2)}`)
            drawTotalRow('NETO DESPUES DE COMISIONES', `$ ${totalNetoDespuesComisiones.toFixed(2)}`, true)
        }

        // ── Sección 2: TOTALES VENDIDOS POR LOCALIDAD ────────────────────────
        y += 10
        if (y > pageHeight - 60) {
            doc.addPage()
            y = 12
        }

        doc.setFont('helvetica', 'bold')
        doc.setFontSize(11)
        doc.setFillColor(44, 62, 80)
        doc.setTextColor(255, 255, 255)
        doc.rect(left, y, right - left, 8, 'F')
        doc.text('TOTALES VENDIDOS POR LOCALIDAD', left + 2, y + 5.5)
        doc.setTextColor(0, 0, 0)
        y += 10

        // Cabecera tabla resumen
        doc.setFillColor(220, 220, 220)
        doc.rect(left, y, right - left, 7, 'F')
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(8.5)
        const col1X = left + 1
        const col2X = 130
        const col3X = 165
        doc.text('Localidad', col1X, y + 5)
        doc.text('Total boletos', col2X, y + 5)
        doc.text('Total (sin IVA)', col3X, y + 5)
        y += 7

        doc.setFont('helvetica', 'normal')
        resumenPorLocalidadV3.forEach((item, idx) => {
            if (y > pageHeight - 20) {
                doc.addPage()
                y = 12
                // re-dibujar cabecera
                doc.setFillColor(220, 220, 220)
                doc.rect(left, y, right - left, 7, 'F')
                doc.setFont('helvetica', 'bold')
                doc.setFontSize(8.5)
                doc.text('Localidad', col1X, y + 5)
                doc.text('Total boletos', col2X, y + 5)
                doc.text('Total (sin IVA)', col3X, y + 5)
                y += 7
                doc.setFont('helvetica', 'normal')
            }
            if (idx % 2 === 0) {
                doc.setFillColor(248, 248, 248)
                doc.rect(left, y, right - left, 6, 'F')
            }
            doc.setFontSize(8.5)
            doc.text(String(item.localidad || '').slice(0, 50), col1X, y + 4.5)
            doc.text(String(item.cantidad || 0), col2X, y + 4.5)
            doc.text(`$ ${Number(item.totalSinIva || 0).toFixed(2)}`, col3X, y + 4.5)
            y += 6
        })

        // Pie de resumen
        y += 2
        doc.setDrawColor(180, 180, 180)
        doc.line(left, y, right, y)
        y += 4
        doc.setFillColor(39, 174, 96)
        doc.setTextColor(255, 255, 255)
        doc.rect(left, y, right - left, 7, 'F')
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(9.5)
        doc.text('TOTAL GENERAL', col1X, y + 5)
        doc.text(String(totalBoletosV3Historico), col2X, y + 5)
        doc.text(`$ ${subtotalV3Historico.toFixed(2)}`, col3X, y + 5)
        doc.setTextColor(0, 0, 0)

        // ── Sección 3: CORTESÍAS ($0.00) -- no se incluyen en los totales de arriba ──
        const hayCortesiasPdf = cortesiasEvento.length > 0
        if (hayCortesiasPdf) {
            y += 16
            if (y > pageHeight - 50) {
                doc.addPage()
                y = 12
            }
            doc.setFont('helvetica', 'bold')
            doc.setFontSize(11)
            doc.setFillColor(142, 68, 173)
            doc.setTextColor(255, 255, 255)
            doc.rect(left, y, right - left, 8, 'F')
            doc.text('CORTESIAS ($0.00) - NO INCLUIDAS EN LOS TOTALES', left + 2, y + 5.5)
            doc.setTextColor(0, 0, 0)
            y += 10
            doc.setFillColor(220, 220, 220)
            doc.rect(left, y, right - left, 7, 'F')
            doc.setFontSize(8.5)
            doc.text('Localidad', col1X, y + 5)
            doc.text('Cortesias', 105, y + 5)
            doc.text('Compras', 130, y + 5)
            doc.text('Valor de catalogo', 158, y + 5)
            y += 7
            doc.setFont('helvetica', 'normal')
            cortesiasEvento.forEach((item, idx) => {
                if (y > pageHeight - 20) {
                    doc.addPage()
                    y = 12
                }
                if (idx % 2 === 0) {
                    doc.setFillColor(248, 248, 248)
                    doc.rect(left, y, right - left, 6, 'F')
                }
                doc.setFontSize(8.5)
                doc.text(String(item.localidad || '').slice(0, 45), col1X, y + 4.5)
                doc.text(String(item.boletos || 0), 105, y + 4.5)
                doc.text(String(item.compras || 0), 130, y + 4.5)
                doc.text(`$ ${Number(item.valor_catalogo || 0).toFixed(2)}`, 158, y + 4.5)
                y += 6
            })
            y += 2
            doc.setFillColor(142, 68, 173)
            doc.setTextColor(255, 255, 255)
            doc.rect(left, y, right - left, 7, 'F')
            doc.setFont('helvetica', 'bold')
            doc.setFontSize(9.5)
            doc.text('TOTAL CORTESIAS', col1X, y + 5)
            doc.text(String(totalCortesiasBoletos), 105, y + 5)
            doc.text(String(totalCortesiasCompras), 130, y + 5)
            doc.text(`$ ${totalCortesiasValor.toFixed(2)}`, 158, y + 5)
            doc.setTextColor(0, 0, 0)
            doc.setFont('helvetica', 'normal')
            doc.setFontSize(8)
            doc.text('El valor de catalogo es lo que habrian costado al precio normal; no se cobro y no suma al total de la venta.', left, y + 12)
        }

        // ── Sección 4: BOLETOS GRATIS ($0.00) -- no se incluyen en los totales de arriba ──
        if (gratisEvento.length > 0) {
            y += hayCortesiasPdf ? 20 : 16
            if (y > pageHeight - 50) {
                doc.addPage()
                y = 12
            }
            doc.setFont('helvetica', 'bold')
            doc.setFontSize(11)
            doc.setFillColor(22, 130, 120)
            doc.setTextColor(255, 255, 255)
            doc.rect(left, y, right - left, 8, 'F')
            doc.text('BOLETOS GRATIS ($0.00) - NO INCLUIDOS EN LOS TOTALES', left + 2, y + 5.5)
            doc.setTextColor(0, 0, 0)
            y += 10
            doc.setFillColor(220, 220, 220)
            doc.rect(left, y, right - left, 7, 'F')
            doc.setFontSize(8.5)
            doc.text('Localidad', col1X, y + 5)
            doc.text('Boletos', col2X, y + 5)
            doc.text('Pedidos', col3X, y + 5)
            y += 7
            doc.setFont('helvetica', 'normal')
            gratisEvento.forEach((item, idx) => {
                if (y > pageHeight - 20) {
                    doc.addPage()
                    y = 12
                }
                if (idx % 2 === 0) {
                    doc.setFillColor(248, 248, 248)
                    doc.rect(left, y, right - left, 6, 'F')
                }
                doc.setFontSize(8.5)
                doc.text(String(item.localidad || '').slice(0, 50), col1X, y + 4.5)
                doc.text(String(item.boletos || 0), col2X, y + 4.5)
                doc.text(String(item.compras || 0), col3X, y + 4.5)
                y += 6
            })
            y += 2
            doc.setFillColor(22, 130, 120)
            doc.setTextColor(255, 255, 255)
            doc.rect(left, y, right - left, 7, 'F')
            doc.setFont('helvetica', 'bold')
            doc.setFontSize(9.5)
            doc.text('TOTAL BOLETOS GRATIS', col1X, y + 5)
            doc.text(String(totalGratisBoletos), col2X, y + 5)
            doc.text(String(gratisCompras.length), col3X, y + 5)
            doc.setTextColor(0, 0, 0)
        }

        const nombre = String(evento?.nombreConcierto || id).replace(/\s+/g, '_')
        doc.save(`Factura_Final_V3_${nombre}.pdf`)
    }

    const hideAlert = () => {
        setAlert(null);
    };

    const groupedData = report.canje.reduce((acc, curr) => {
        const localidad = curr.localidad;

        if (!acc[localidad]) {
            acc[localidad] = {
                localidad,
                canjeado: 0,
                noCanjeado: 0
            };
        }

        if (curr.canje === "CANJEADO") {
            acc[localidad].canjeado += curr.total;
        } else if (curr.canje === "NO CANJEADO") {
            acc[localidad].noCanjeado += curr.total;
        }

        return acc;
    }, {});
    // Habilita/deshabilita la venta del evento en el bot: escribe (o borra) el
    // numero 0980008000 en eventos.botNumber via mikrotiv2/api/botevent.
    // Antes esto actualizaba la UI de forma optimista y NO revisaba la respuesta:
    // si el POST fallaba (mikrotiv2 caido, timeout, 500...) el boton se veia
    // cambiado pero la BD no, y al recargar volvia atras -> "a veces funciona".
    // Ahora: revisa la respuesta, hace rollback si falla, bloquea el boton
    // mientras corre y avisa con toast.
    const Actualizar = async () => {
        if (useradmin.perfil == 'suscriptores') return
        if (botLoading) return
        const habilitado = String(evento.botNumber || "").trim() === "0980008000"
        const nuevoBot = habilitado ? "" : "0980008000"
        const anterior = evento.botNumber
        const param = {
            "botNumber": nuevoBot,
            "codigoEvento": evento.codigoEvento || id
        }
        setBotLoading(true)
        SetEvento({ ...evento, "botNumber": nuevoBot })
        try {
            const { data } = await Axiosmikroserdos.post("api/botevent", param)
            const ok = data === true
                || data?.success === true
                || data?.estado === true
                || data?.ok === true
                || (typeof data === "string" && /ok|exito|actualiz/i.test(data))
            if (!ok) throw new Error(data?.message || data?.mensaje || "Respuesta no OK de mikrotiv2/api/botevent")
            dispatch(setToastes({
                show: true,
                message: nuevoBot ? "Venta en bot HABILITADA" : "Venta en bot DESHABILITADA",
                color: 'bg-success',
                estado: 'Bot'
            }))
        } catch (err) {
            SetEvento({ ...evento, "botNumber": anterior })
            dispatch(setToastes({
                show: true,
                message: "No se pudo cambiar la venta en bot. Volve a intentar.",
                color: 'bg-danger',
                estado: 'Error'
            }))
            console.error("[botevent] fallo el cambio de botNumber:", err)
        } finally {
            setBotLoading(false)
        }
    }
    return (
        <>{
            <PreciosViews

            />}
            <Modalupdate
                show={show}
                Setshow={setShow}
                evento={evento}
            />
            {alert}
            {verEstadisticas && (
                <EstadisticasEventoModal
                    codigoEvento={id}
                    nombreEvento={evento?.nombreConcierto || id}
                    datas={datas}
                    cargandoLocalidades={boletosloading}
                    onClose={() => setVerEstadisticas(false)}
                />
            )}
            {modalLiberarAsientos && (
                <ModalLiberarAsientos
                    localidad={modalLiberarAsientos.localidad}
                    idLocalidad={modalLiberarAsientos.idLocalidad}
                    idEspacio={modalLiberarAsientos.idEspacio}
                    onClose={() => setModalLiberarAsientos(null)}
                    onSuccess={() => Evento()}
                />
            )}
            {modalVentaMesas && (
                <ModalVentaMesas
                    localidad={modalVentaMesas.localidad}
                    idLocalidad={modalVentaMesas.idLocalidad}
                    onClose={() => setModalVentaMesas(null)}
                />
            )}
            <div className="container-fluid py-3">
                {/* Main Tabs */}
                <div className='col-12'>
                    <ul className="nav nav-tabs">
                        <li className="nav-item">
                            <a className="nav-link active" data-toggle="tab" href="#evento">
                                Evento
                            </a>
                        </li>
                        {canViewReportes && verPestanaReportes && <li className="nav-item ">
                            <a className="nav-link " data-toggle="tab" href="#reportes">
                                Reportes
                            </a>
                        </li>}
                        {canViewFacturaFinal && <li className="nav-item ">
                            <a className="nav-link " data-toggle="tab" href="#factura-final">
                                Factura Final
                            </a>
                        </li>}
                        {esAdminMover && <li className="nav-item ">
                            <a className="nav-link " data-toggle="tab" href="#gastos-evento" onClick={() => setVerGastos(true)}>
                                Gastos
                            </a>
                        </li>}
                    </ul>
                </div>
                <div className="tab-content col-sm-12">
                    <div className="tab-pane active" id="evento">
                        <div className="row mb-3">
                            <div className="col-12 d-flex justify-content-end gap-2">
                                <button className="btn btn-primary" onClick={ObtenerContactosquecompraron}>
                                    <i className="fa fa-user"></i> Contactos
                                </button>
                                <button className="btn btn-primary" onClick={() => usehistory("/admin/Evento")}>
                                    <i className="fa fa-arrow-left"></i> Regresar
                                </button>
                                <button className="btn btn-info" onClick={() => setVerEstadisticas(true)}>
                                    <i className="fa fa-chart-bar"></i> Estadísticas
                                </button>
                                {canViewReportes && <button className="btn btn-success" onClick={DecargarRegistors}>
                                    <i className="fa fa-download"></i> Reporte
                                </button>}
                            </div>
                        </div>
                        {/* Evento Info */}
                        <div className="row mb-3">
                            <div className="col-md-6 mb-2">
                                <h5>
                                    Evento {evento.nombreConcierto}{" "}
                                    <Badge bg={color[evento.estado ? evento.estado : "danger"]}>{evento.estado}</Badge>
                                    {String(evento.botNumber || "").trim() !== "0980008000" ? (
                                        <button className="mx-2 btn btn-success" onClick={Actualizar} disabled={botLoading}>
                                            {botLoading ? "GUARDANDO..." : "HABILITAR VENTA DE BOT"}
                                        </button>
                                    ) : (
                                        <button className="mx-2 btn btn-danger" onClick={Actualizar} disabled={botLoading}>
                                            {botLoading ? "GUARDANDO..." : "DESABILITAR VENTA EN BOT"}
                                        </button>
                                    )}
                                </h5>
                            </div>
                            <div className="col-md-6 d-flex justify-content-end align-items-center gap-2">
                                <button className="btn btn-warning txt-white" onClick={() => successAlert("ACTIVO")}>ACTIVAR</button>
                                <button className="btn btn-secondary txt-white" onClick={() => successAlert("PROCESO")}>PROCESO</button>
                                <button className="btn btn-info txt-white" onClick={() => successAlert("PROXIMO")}>PRÓXIMO</button>
                                {evento.codigoEvento !== "CANCELAR" && (
                                    <button className="btn btn-danger txt-white" onClick={() => successAlert("CANCELADO")}>CANCELAR</button>
                                )}
                                <button className="btn btn-dark txt-white" title="El evento ya terminó (no es cancelado ni está en proceso): sale de las ventas y pasa a Eventos pasados" onClick={() => successAlert("FINALIZADO")}>FINALIZAR</button>
                                <button className="btn btn-outline-primary txt-white" onClick={() => setShowImagenRef(v => !v)}>
                                    Añadir imagen referencial
                                </button>
                            </div>
                        </div>
                        {showImagenRef && (
                            <div className="row mb-3">
                                <div className="col-12 col-md-8">
                                    <div className="card card-body">
                                        <label className="form-label">
                                            Imagen referencial (ej. division por bloques del mapa)
                                        </label>
                                        <div className="d-flex flex-wrap gap-2 mb-2">
                                            <button type="button" className="btn btn-outline-primary btn-sm"
                                                onClick={usarImagenDelEvento}
                                                disabled={guardandoImagenRef || !evento?.imagenConcierto}>
                                                Usar la imagen del evento
                                            </button>
                                            <label className="btn btn-outline-secondary btn-sm mb-0">
                                                Subir una nueva imagen
                                                <input type="file" accept="image/*" className="d-none"
                                                    onChange={(e) => handleUploadImagenReferencial(e.target.files[0])} />
                                            </label>
                                        </div>
                                        {!evento?.imagenConcierto && (
                                            <small className="text-muted d-block mb-2">
                                                Este evento no tiene imagen propia cargada, asi que "Usar la imagen del evento" no esta disponible.
                                            </small>
                                        )}
                                        {(subiendoImagenRef || guardandoImagenRef) && (
                                            <small className="text-muted">
                                                {subiendoImagenRef ? "Subiendo imagen..." : "Guardando..."}
                                            </small>
                                        )}
                                        {urlImagenRef && (
                                            <div className="mt-2">
                                                <label className="form-label">Imagen de bloques activa para este evento</label>
                                                <div className="mb-2">
                                                    <img src={urlImagenRef} alt="Imagen de bloques" className="img-fluid rounded" style={{ maxHeight: 180 }} />
                                                </div>
                                                <div className="input-group">
                                                    <input type="text" className="form-control" readOnly
                                                        value={urlImagenRef} onFocus={(e) => e.target.select()} />
                                                    <button className="btn btn-outline-secondary" onClick={copiarUrlImagenRef}>
                                                        Copiar
                                                    </button>
                                                </div>
                                                <small className="text-muted">
                                                    Ya se guardo para este evento -- el boton "Ver bloques en el mapa" de la pagina publica la va a mostrar automaticamente.
                                                </small>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}
                        {/* Diagnostic Info for Admin */}
                        {/* {perfilUsuario === 'admin' && (
                            <div className="row mb-3 p-2 bg-light border border-info rounded">
                                <div className="col-12">
                                    <small className="text-muted">
                                        <strong>[DEBUG]</strong> Perfil: <code>{useradmin?.perfil || 'undefined'}</code> | 
                                        Reportes: {canViewReportes ? '✓' : '✗'} | 
                                        Factura: {canViewFacturaFinal ? '✓' : '✗'} | 
                                        Filas factura v3: {Array.isArray(report.facturaV3) ? report.facturaV3.length : 0} | 
                                        Filas factura v2: {Array.isArray(report.facturaV2) ? report.facturaV2.length : 0} | 
                                        Filas factura v1: {Array.isArray(report.factura) ? report.factura.length : 0}
                                    </small>
                                </div>
                            </div>
                        )} */}
                        {/* Pie Chart */}
                        <div className="row mb-3">
                            <div className="col-12">
                                {boletosloading ? <CargandoLogo texto="Cargando ventas por localidad" /> : <PiecharViews options={options} datas={datas} />}
                            </div>
                        </div>
                        {/* Sub Tabs */}
                        <div className="card">
                            <div className="card-body p-0">
                                <ul className="nav nav-tabs mb-3">
                                    <li className="nav-item">
                                        <a className="nav-link active" data-toggle="tab" href="#filas">Boletos</a>
                                    </li>
                                    {comentarios.length > 0 && (
                                        <li className="nav-item">
                                            <a className="nav-link" data-toggle="tab" href="#refrencia">Ref: Mesas</a>
                                        </li>
                                    )}
                                    <li className="nav-item">
                                        <a className="nav-link" data-toggle="tab" href="#mesas">Canjeados</a>
                                    </li>
                                    <li className="nav-item d-none">
                                        <a className="nav-link" data-toggle="tab" href="#correlativos">Valores variables</a>
                                    </li>
                                    {canViewFormaPago && (
                                        <li className="nav-item">
                                            <a className="nav-link" data-toggle="tab" href="#listas">Forma de pago</a>
                                        </li>
                                    )}
                                    <li className="nav-item">
                                        <a className="nav-link" data-toggle="tab" href="#localidades">Localidades</a>
                                    </li>
                                    <li className="nav-item">
                                        <a className="nav-link" data-toggle="tab" href="#boletos-fisicos">Boletos físicos</a>
                                    </li>
                                    <li className="nav-item">
                                        <a className="nav-link" data-toggle="tab" href="#descuentos">Descuentos</a>
                                    </li>
                                    <li className="nav-item">
                                        <a className="nav-link" data-toggle="tab" href="#comision-boleto">Comisiones</a>
                                    </li>
                                    {canViewFormaPago && (
                                        <li className="nav-item">
                                            <a className="nav-link" data-toggle="tab" href="#cuadro-precios" onClick={() => setVerCuadroPrecios(true)}>Cuadro de precios</a>
                                        </li>
                                    )}
                                    <li className="nav-item">
                                        <a className="nav-link" data-toggle="tab" href="#canales-venta">Canales y venta por personal</a>
                                    </li>
                                    <li className="nav-item">
                                        <a className="nav-link" data-toggle="tab" href="#localidades-asientos" onClick={() => setVerLocalidadesAsientos(true)}>Localidades y asientos</a>
                                    </li>
                                    <li className="nav-item">
                                        <a className="nav-link" data-toggle="tab" href="#playlist" onClick={() => setVerPlaylist(true)}>Playlist</a>
                                    </li>
                                    <li className="nav-item">
                                        <a className="nav-link" data-toggle="tab" href="#info">Info</a>
                                    </li>
                                </ul>
                                <div className="tab-content">
                                    {/* Boletos */}
                                    <div className="tab-pane fade show active" id="filas">
                                        <div className="card-header pb-2">
                                            <h5>Tickets</h5>
                                        </div>
                                        {boletosloading ? <CargandoLogo texto="Cargando boletos" /> : tickes && (
                                            <MaterialReactTable
                                                columns={ticketsboletos}
                                                data={tickes}
                                                muiTableProps={{ sx: { tableLayout: 'flex' } }}
                                                initialState={{
                                                    columnVisibility: { ciudad: false, concierto: false, protocol: false, link: false, qr: false }
                                                }}
                                                muiTableBodyProps={{
                                                    sx: { columnVisibility: { nombre: false } }
                                                }}
                                                renderDetailPanel={({ row }) => (
                                                    <Box sx={{ display: 'flex flex-column', margin: 'auto', gridTemplateColumns: '1fr 1fr', width: '100%' }}>
                                                        <Typography>ciudad : {row.original.ciudad} </Typography>
                                                        <Typography>Concierto : {row.original.concierto} </Typography>
                                                        <Typography>Protocolo : {row.original.protocolo} </Typography>
                                                        <Typography>link : {row.original.link} </Typography>
                                                        <Typography sx={{ display: 'flex', flexDirection: 'column' }}>QR:
                                                            <QRCodeCanvas value={row.original.qr || ''} size={128} />
                                                        </Typography>
                                                    </Box>
                                                )}
                                                positionToolbarAlertBanner="bottom"
                                                displayColumnDefOptions={{
                                                    'mrt-row-numbers': { enableHiding: true }
                                                }}
                                                renderTopToolbarCustomActions={({ table }) => (
                                                    <Box sx={{ display: 'flex', gap: '1rem', p: '0.5rem', flexWrap: 'wrap' }}>
                                                        {(tickes.length > 0 && (useradmin.perfil !== 'suscriptores')) && (
                                                            <ExportToExcel
                                                                apiData={tickes.map(e => {
                                                                    e.valor.replace(".", ",");
                                                                    return { ...e };
                                                                })}
                                                                fileName={"Boletos: " + evento.nombreConcierto + " " + moment().format('MM/DD/YYYY')}
                                                                label={"Boletos"}
                                                            />
                                                        )}
                                                        <div className="m-2">
                                                            {(useradmin.perfil === 'suscriptores') ? "" : (
                                                                <div className="d-flex">
                                                                    {global.length > 0 && [global[0]].map(ele => (
                                                                        <button className="btn btn-success btn-sm mx-1"
                                                                            key={"codigos-" + ele.espacio}
                                                                            onClick={() => descarga(ele.espacio, evento.nombreConcierto)}>
                                                                            <i className="bi bi-file-earmark-arrow-down-fill"></i> {evento.nombreConcierto} Códigos
                                                                        </button>
                                                                    ))}
                                                                    {global.length > 0 && global.map(ele => (
                                                                        <button className="btn btn-success btn-sm mx-1"
                                                                            key={"codigos-" + ele.localidad}
                                                                            onClick={() => descargas(ele.localidad, ele.nombreMesa)}>
                                                                            <i className="bi bi-file-earmark-arrow-down-fill"></i> {ele.nombreMesa + "-" + ele.localidad} Códigos
                                                                        </button>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </div>
                                                        <Button className="d-none"
                                                            disabled={table.getRowModel().rows.length === 0}
                                                            onClick={() => handleExportRows(table.getRowModel().rows)}
                                                            startIcon={<FileDownloadIcon />}
                                                        >
                                                            Export Filas de página
                                                        </Button>
                                                        <Button className="d-none"
                                                            disabled={
                                                                !table.getIsSomeRowsSelected() && !table.getIsAllRowsSelected()
                                                            }
                                                            onClick={() => handleExportRows(table.getSelectedRowModel().rows)}
                                                            startIcon={<FileDownloadIcon />}
                                                        >
                                                            Export Fila Seleccionada
                                                        </Button>
                                                    </Box>
                                                )}
                                                localization={MRT_Localization_ES}
                                            />
                                        )}
                                        
                                    </div>
                                    {/* Ref: Mesas */}
                                    <div className="tab-pane fade" id="refrencia">
                                        {comentarios.length > 0 && (
                                            <MaterialReactTable
                                                columns={[
                                                    { accessorKey: 'id_registraCompra', header: 'Sugerencia' },
                                                    { accessorKey: 'Localidad', header: 'Localidad' },
                                                    { accessorKey: 'fila', header: 'Fila' },
                                                    { accessorKey: 'silla', header: 'Silla' },
                                                    { accessorKey: 'estado', header: 'Estado' },
                                                    { accessorKey: 'cedula', header: 'Cédula' },
                                                    { accessorKey: 'mesa', header: 'Mesa' },
                                                ]}
                                                initialState={{ density: 'compact' }}
                                                data={comentarios}
                                            />
                                        )}
                                    </div>
                                    {/* Canjeados */}
                                    <div className="tab-pane fade" id="mesas">
                                        <ExtendedForms data={Object.values(groupedData)} />
                                        <table className="table text-end d-none">
                                            <thead>
                                                <tr>
                                                    <th scope="col">Localidad</th>
                                                    <th scope="col">Canjeado</th>
                                                    <th scope="col">No Canjeado</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {report.canje.length > 0 &&
                                                    Object.values(groupedData).map((elem, ind) => (
                                                        <tr key={ind}>
                                                            <td>{elem.localidad}</td>
                                                            <th>{elem.canjeado}</th>
                                                            <td>{elem.noCanjeado}</td>
                                                        </tr>
                                                    ))}
                                                <th>Total:</th>
                                                <th>{report.canje.length > 0 ? Object.values(groupedData).reduce((acc, elem) => acc + parseFloat(elem.canjeado), 0) : 0}</th>
                                                <th>{report.canje.length > 0 ? Object.values(groupedData).reduce((acc, elem) => acc + parseFloat(elem.noCanjeado), 0) : 0}</th>
                                            </tbody>
                                        </table>
                                    </div>
                                    {/* Correlativos */}
                                    <div className="tab-pane fade" id="correlativos">
                                        <table className="table text-center">
                                            <thead>
                                                <tr>
                                                    <th scope="col">Total</th>
                                                    <th scope="col">Cantidad</th>
                                                    <th scope="col">Localidad</th>
                                                    <th scope="col">Precio</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {report.boleto.length > 0 &&
                                                    report.boleto.map((elem, ind) => (
                                                        <tr key={ind}>
                                                            <th>${elem.total}</th>
                                                            <td>{elem.boleto}</td>
                                                            <td>{elem.localidad}</td>
                                                            <td>{elem.valor}</td>
                                                        </tr>
                                                    ))}
                                            </tbody>
                                        </table>
                                    </div>
                                    {/* Forma de pago */}
                                    {canViewFormaPago && (
                                        <div className="tab-pane fade" id="listas">
                                            {cargandoBase ? <CargandoLogo texto="Cargando reportes" /> : <ExtendedForms data={report.valores} />}
                                        </div>
                                    )}
                                    {/* Localidades */}
                                    <div className="tab-pane fade" id="localidades">
                                        <div className="mb-2">
                                            <button onClick={() => Evento(activeTab)} className="btn btn-success">Actualizar</button>
                                            {esAdminMover && global.some((g) => g.typo !== "correlativo") && (
                                                <button type="button" className="btn btn-outline-secondary ms-2" onClick={() => { setMoverInicial(null); setMoverAbierto(true) }}>
                                                    Mover cortesías
                                                </button>
                                            )}
                                        </div>
                                        {esAdminMover && (
                                            <MoverCortesias abierto={moverAbierto} inicial={moverInicial} codigoEvento={id} items={sillasReales} localidades={global.filter((g) => g.typo !== "correlativo")}
                                                onClose={() => setMoverAbierto(false)} onMovido={() => Evento(activeTab)} />
                                        )}
                                        {/* Localidades Nav Tabs */}
                                        <ul className="nav nav-tabs mb-3">
                                            <li className="nav-item">
                                                <a className={`nav-link ${activeTab === "PRECIOS" ? "active" : ""}`} onClick={() => setActiveTab("PRECIOS")}>
                                                    PRECIOS
                                                </a>
                                            </li>
                                            {global.map((el, ind) =>
                                                el.typo !== "correlativo" && (
                                                    <li className="nav-item" key={ind}>
                                                        <a
                                                            className={`nav-link ${activeTab === el.nombreMesa ? "active" : ""}`}
                                                            onClick={() => setActiveTab(el.nombreMesa)}
                                                        >
                                                            {el.nombreMesa}
                                                        </a>
                                                    </li>
                                                )
                                            )}
                                            <li className="nav-item">
                                                <a className={`nav-link ${activeTab === "disponible" ? "active" : ""}`} onClick={() => setActiveTab("disponible")}>
                                                    DISPONIBILIDAD
                                                </a>
                                            </li>
                                        </ul>
                                        {/* Localidades Tab Content */}
                                        <div className="tab-content">
                                            {/* PRECIOS */}
                                            <div className={`tab-pane fade ${activeTab === "PRECIOS" ? "show active" : ""}`} id="PRECIOS">
                                                <div className="d-flex flex-column">
                                                    <Accordion>
                                                        {precios.length > 0 &&
                                                            precios.map((e, i) => (
                                                                <Accordion.Item eventKey={i} key={i}>
                                                                    <Accordion.Header>Localidad: {e.localidad}</Accordion.Header>
                                                                    <Accordion.Body>
                                                                        <div className="d-flex flex-row justify-content-between">
                                                                            <div className="d-flex flex-column">
                                                                                <h5>Precio normal : {e.precio_normal}</h5>
                                                                                <h5>Precio discapacida : {e.precio_discapacidad}</h5>
                                                                                <h5>Precio TC/TD : {e.precio_tarjeta}</h5>
                                                                                <h5>Precio Descuento : {e.precio_descuento}</h5>
                                                                                <h5>Habilitar Cortesia : {e.habilitar_cortesia}</h5>
                                                                                {Number(e.gratis) === 1 && <h5 className="text-success">Gratis: sí (máx. {e.max_gratis_por_persona || 2} por persona)</h5>}
                                                                            </div>
                                                                            <div className="d-flex flex-column">
                                                                                {useradmin.perfil !== 'suscriptores' && (
                                                                                    <button className="btn btn-primary" onClick={() => Eliminar(e)}>
                                                                                        Editar
                                                                                    </button>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    </Accordion.Body>
                                                                </Accordion.Item>
                                                            ))}
                                                    </Accordion>
                                                </div>
                                            </div>
                                            {/* Localidad Mesas/Fila/Correlativo */}
                                            {espacio.map((el, ind) => {
                                                const secciones = getSecciones(el)
                                                const seccionesUnicas = [...new Set(Object.values(secciones))].filter(Boolean)
                                                const alineacionEl = getAlineacion(el)
                                                const ordenSillasEl = getOrdenSillas(el)
                                                return (
                                                <div
                                                    key={ind}
                                                    className={`tab-pane fade ${activeTab === el.nombre ? "show active" : ""}`}
                                                    id={el.nombre}
                                                >
                                                    {/* Botón seccionar — mesa y fila */}
                                                    {(el.typo === 'mesa' || el.typo === 'fila') && (
                                                        <button
                                                            className={`btn btn-sm mb-2 ${modoSecciones && activeTab === el.nombre ? 'btn-warning' : 'btn-outline-secondary'}`}
                                                            onClick={() => abrirEditorSecciones(el)}
                                                        >
                                                            {modoSecciones && activeTab === el.nombre ? 'Cerrar editor'
                                                                : el.typo === 'fila' ? '⊞ Seccionar filas' : '⊞ Seccionar mesas'}
                                                        </button>
                                                    )}
                                                    {/* Liberar asientos ya vendidos/reservados (para poder revenderlos) */}
                                                    {(el.typo === 'mesa' || el.typo === 'fila') && (
                                                        <button
                                                            className="btn btn-sm btn-outline-danger mb-2 ml-2"
                                                            onClick={() => abrirLiberarAsientos(el)}
                                                        >
                                                            🔓 Liberar asientos
                                                        </button>
                                                    )}
                                                    {/* Como se venden las mesas a los clientes: por silla, solo completas o mixto */}
                                                    {el.typo === 'mesa' && (
                                                        <button
                                                            className="btn btn-sm btn-outline-primary mb-2 ml-2"
                                                            onClick={() => abrirVentaMesas(el)}
                                                        >
                                                            🪑 Método de venta
                                                        </button>
                                                    )}

                                                    {/* Editor de secciones — mesa */}
                                                    {el.typo === 'mesa' && modoSecciones && activeTab === el.nombre && (() => {
                                                        const secsUnicas = [...new Set(Object.values(mesasSecciones))].filter(Boolean)
                                                        return (
                                                        <div className="card border-warning mb-3"
                                                            onMouseUp={() => { isDraggingRef.current = false }}
                                                            onMouseLeave={() => { isDraggingRef.current = false }}>
                                                            <div className="card-body p-2">
                                                                <div className="d-flex align-items-center flex-wrap gap-2 mb-2">
                                                                    <strong className="small">Sección activa:</strong>
                                                                    <input type="text" className="form-control form-control-sm" style={{ width: '160px' }}
                                                                        value={seccionActual} onChange={e => setSeccionActual(e.target.value)} placeholder="Ej: Bloque A" />
                                                                    <button className="btn btn-sm btn-success" onClick={() => guardarSeccionesAdmin(el)}>Guardar</button>
                                                                    <button className="btn btn-sm btn-outline-danger" onClick={() => { setModoSecciones(false); setMesasSecciones({}) }}>Cancelar</button>
                                                                </div>
                                                                <small className="text-muted d-block mb-2">
                                                                    Escribe la sección y haz clic o arrastra sobre las mesas. Clic en una mesa asignada rellena el nombre.
                                                                </small>
                                                                <div className="mb-2">
                                                                    {secsUnicas.map((sec, si) => (
                                                                        <span key={sec} className="badge me-1" style={{ backgroundColor: PALETA_SECCIONES[si % PALETA_SECCIONES.length], cursor: 'pointer' }}
                                                                            onClick={() => setSeccionActual(sec)}>{sec}</span>
                                                                    ))}
                                                                </div>
                                                                <small className="text-muted d-block mb-2">
                                                                    Usa ◀ ▶ para cambiar el orden en que se muestran las mesas de una fila.
                                                                </small>
                                                                {el.localidad.map((fila, fi) => {
                                                                    const mesasOrdenadas = ordenarMesas(fila.Mesas, mesasOrden)
                                                                    return (
                                                                    <div key={fi} className="d-flex flex-wrap mb-1" style={{ userSelect: 'none' }}>
                                                                        {mesasOrdenadas.map((mesa, mi) => {
                                                                            const sec = mesasSecciones[mesa.mesa]
                                                                            const si = secsUnicas.indexOf(sec)
                                                                            return (
                                                                                <div key={mi} className="d-flex flex-column align-items-center me-1 mb-1">
                                                                                    <button className="btn btn-sm me-1 mb-1"
                                                                                        style={{ backgroundColor: sec ? PALETA_SECCIONES[si % PALETA_SECCIONES.length] : '#ddd', color: sec ? 'white' : '#444', width: '52px', fontSize: '0.65rem', padding: '2px 0', border: 'none', cursor: 'crosshair' }}
                                                                                        onMouseDown={e => { e.preventDefault(); isDraggingRef.current = true; toggleUnidad(mesa.mesa) }}
                                                                                        onMouseEnter={() => { if (isDraggingRef.current) asignarUnidad(mesa.mesa) }}>
                                                                                        <div>{displayMesaNombre(mesa.mesa)}</div>
                                                                                        {sec && <div style={{ fontSize: '0.55rem', lineHeight: 1 }}>{sec}</div>}
                                                                                    </button>
                                                                                    <div className="d-flex" style={{ gap: '4px' }}>
                                                                                        <button className="btn btn-sm btn-link p-0" disabled={mi === 0}
                                                                                            onClick={() => moverMesaOrden(fila.Mesas, mesa.mesa, -1)} title="Mover a la izquierda">◀</button>
                                                                                        <button className="btn btn-sm btn-link p-0" disabled={mi === mesasOrdenadas.length - 1}
                                                                                            onClick={() => moverMesaOrden(fila.Mesas, mesa.mesa, 1)} title="Mover a la derecha">▶</button>
                                                                                    </div>
                                                                                </div>
                                                                            )
                                                                        })}
                                                                    </div>
                                                                    )
                                                                })}
                                                            </div>
                                                        </div>
                                                        )
                                                    })()}

                                                    {/* Editor de secciones — fila */}
                                                    {el.typo === 'fila' && modoSecciones && activeTab === el.nombre && (() => {
                                                        const secsUnicas = [...new Set(Object.values(mesasSecciones))].filter(Boolean)
                                                        return (
                                                        <div className="card border-warning mb-3"
                                                            onMouseUp={() => { isDraggingRef.current = false }}
                                                            onMouseLeave={() => { isDraggingRef.current = false }}>
                                                            <div className="card-body p-2">
                                                                <div className="d-flex align-items-center flex-wrap gap-2 mb-2">
                                                                    <strong className="small">Sección activa:</strong>
                                                                    <input type="text" className="form-control form-control-sm" style={{ width: '160px' }}
                                                                        value={seccionActual} onChange={e => setSeccionActual(e.target.value)} placeholder="Ej: Zona VIP" />
                                                                    <button className="btn btn-sm btn-success" onClick={() => guardarSeccionesAdmin(el)}>Guardar</button>
                                                                    <button className="btn btn-sm btn-outline-danger" onClick={() => { setModoSecciones(false); setMesasSecciones({}) }}>Cancelar</button>
                                                                </div>
                                                                <small className="text-muted d-block mb-2">
                                                                    Escribe la sección y haz clic o arrastra sobre las filas. Clic en una fila asignada rellena el nombre.
                                                                </small>
                                                                <div className="mb-2">
                                                                    {secsUnicas.map((sec, si) => (
                                                                        <span key={sec} className="badge me-1" style={{ backgroundColor: PALETA_SECCIONES[si % PALETA_SECCIONES.length], cursor: 'pointer' }}
                                                                            onClick={() => setSeccionActual(sec)}>{sec}</span>
                                                                    ))}
                                                                </div>
                                                                <div className="d-flex flex-column gap-1" style={{ userSelect: 'none' }}>
                                                                    {el.localidad.map((fila, fi) => {
                                                                        const sec = mesasSecciones[fila.fila]
                                                                        const si = secsUnicas.indexOf(sec)
                                                                        return (
                                                                            <div key={fi} className="d-flex align-items-center gap-1"
                                                                                onMouseDown={e => { e.preventDefault(); isDraggingRef.current = true; toggleUnidad(fila.fila) }}
                                                                                onMouseEnter={() => { if (isDraggingRef.current) asignarUnidad(fila.fila) }}
                                                                                style={{ cursor: 'crosshair' }}>
                                                                                <div className="d-flex justify-content-center align-items-center rounded-5 text-white"
                                                                                    style={{ height: '28px', minWidth: '28px', fontSize: '0.7rem', fontWeight: 'bold',
                                                                                        backgroundColor: sec ? PALETA_SECCIONES[si % PALETA_SECCIONES.length] : '#888' }}>
                                                                                    {fila.fila}
                                                                                </div>
                                                                                {sec && <span className="badge" style={{ backgroundColor: PALETA_SECCIONES[si % PALETA_SECCIONES.length] }}>{sec}</span>}
                                                                                <div className="btn-group btn-group-sm ms-2" role="group"
                                                                                    onMouseDown={e => e.stopPropagation()}>
                                                                                    <button type="button"
                                                                                        className={"btn " + ((filaAlineacion[fila.fila] || 'centro') === 'izquierda' ? 'btn-primary' : 'btn-outline-secondary')}
                                                                                        title="Alinear a la izquierda"
                                                                                        onClick={e => { e.stopPropagation(); setAlineacionFila(fila.fila, 'izquierda') }}>⬅</button>
                                                                                    <button type="button"
                                                                                        className={"btn " + ((filaAlineacion[fila.fila] || 'centro') === 'centro' ? 'btn-primary' : 'btn-outline-secondary')}
                                                                                        title="Centrar"
                                                                                        onClick={e => { e.stopPropagation(); setAlineacionFila(fila.fila, 'centro') }}>●</button>
                                                                                    <button type="button"
                                                                                        className={"btn " + ((filaAlineacion[fila.fila] || 'centro') === 'derecha' ? 'btn-primary' : 'btn-outline-secondary')}
                                                                                        title="Alinear a la derecha"
                                                                                        onClick={e => { e.stopPropagation(); setAlineacionFila(fila.fila, 'derecha') }}>➡</button>
                                                                                    <button type="button"
                                                                                        className={"btn " + (filaInvertido[fila.fila] ? 'btn-primary' : 'btn-outline-secondary')}
                                                                                        title="Invertir orden de las sillas de esta fila"
                                                                                        onClick={e => { e.stopPropagation(); toggleInvertidoFila(fila.fila) }}>⇄</button>
                                                                                </div>
                                                                            </div>
                                                                        )
                                                                    })}
                                                                </div>
                                                            </div>
                                                        </div>
                                                        )
                                                    })()}

                                                    {/* Mesas agrupadas por sección */}
                                                    {el.typo === 'mesa' && seccionesUnicas.length > 0 && (() => {
                                                        const orden = getOrden(el)
                                                        return (
                                                        <div className="d-flex gap-3 flex-wrap align-items-start">
                                                            {seccionesUnicas.map((sec, si) => (
                                                                <div key={sec} style={{ border: '2px solid #444', borderRadius: '10px', padding: '10px', marginBottom: '8px', background: PALETA_FONDO[si % PALETA_FONDO.length] }}>
                                                                    <div style={{ textAlign: 'center', fontWeight: 'bold', marginBottom: '8px', fontSize: '0.9rem' }}>{sec}</div>
                                                                    {el.localidad.map((fila, fi) => {
                                                                        const mds = ordenarMesas(fila.Mesas.filter(m => secciones[m.mesa] === sec), orden)
                                                                        if (!mds.length) return null
                                                                        return (
                                                                            <div key={fi} className="d-flex mb-1">
                                                                                {mds.map((mesa, mi) => (
                                                                                    <div key={mi}><MesasViews setMapa={() => Evento()} status={mesa.asientos.length} text={mesa.mesa} list={mesa.asientos} cedulaPorRegistro={cedulaPorRegistro} /></div>
                                                                                ))}
                                                                            </div>
                                                                        )
                                                                    })}
                                                                </div>
                                                            ))}
                                                            {el.localidad.some(f => f.Mesas.some(m => !secciones[m.mesa])) && (
                                                                <div>
                                                                    {el.localidad.map((fila, fi) => {
                                                                        const mds = ordenarMesas(fila.Mesas.filter(m => !secciones[m.mesa]), orden)
                                                                        if (!mds.length) return null
                                                                        return (
                                                                            <div key={fi} className="d-flex mb-1">
                                                                                {mds.map((mesa, mi) => (
                                                                                    <div key={mi}><MesasViews setMapa={() => Evento()} status={mesa.asientos.length} text={mesa.mesa} list={mesa.asientos} cedulaPorRegistro={cedulaPorRegistro} /></div>
                                                                                ))}
                                                                            </div>
                                                                        )
                                                                    })}
                                                                </div>
                                                            )}
                                                        </div>
                                                        )
                                                    })()}

                                                    {/* Sin secciones — render normal mesas */}
                                                    {el.typo === 'mesa' && seccionesUnicas.length === 0 &&
                                                        el.localidad.map((e, index) => (
                                                            <div className="d-flex align-items-center mb-2" key={index}>
                                                                <div className="d-flex pb-2">
                                                                    {e.Mesas.length > 0 &&
                                                                        ordenarMesas(e.Mesas, getOrden(el)).map((mesa, i) => (
                                                                            <div key={i}>
                                                                                <MesasViews
                                                                                    setMapa={() => Evento(activeTab)}
                                                                                    status={mesa.asientos.length}
                                                                                    text={mesa.mesa}
                                                                                    list={mesa.asientos}
                                                                                    cedulaPorRegistro={cedulaPorRegistro}
                                                                                />
                                                                            </div>
                                                                        ))}
                                                                </div>
                                                            </div>
                                                        ))}

                                                    {/* Filas con secciones */}
                                                    {el.typo === 'fila' && (() => {
                                                        const totalFilas = el.localidad.length
                                                        return el.localidad.map((e, i) => {
                                                            const sec = secciones[e.fila]
                                                            const si = seccionesUnicas.indexOf(sec)
                                                            const isFirst = i === 0 || secciones[el.localidad[i - 1]?.fila] !== sec
                                                            const isLast  = i === totalFilas - 1 || secciones[el.localidad[i + 1]?.fila] !== sec
                                                            return (
                                                                <div className="d-flex flex-row justify-content-around px-3 p-1" key={"lista" + i}
                                                                    style={{
                                                                        background:   sec ? PALETA_FONDO[si % PALETA_FONDO.length] : 'transparent',
                                                                        borderLeft:   sec ? '3px solid #555' : 'none',
                                                                        borderRight:  sec ? '3px solid #555' : 'none',
                                                                        borderTop:    sec && isFirst ? '3px solid #555' : 'none',
                                                                        borderBottom: sec && isLast  ? '3px solid #555' : 'none',
                                                                        borderRadius: sec ? (isFirst && isLast ? '8px' : isFirst ? '8px 8px 0 0' : isLast ? '0 0 8px 8px' : '0') : '0',
                                                                        paddingTop:   sec && isFirst ? '6px' : undefined,
                                                                    }}>
                                                                    {sec && isFirst && (
                                                                        <div style={{ position: 'absolute', marginTop: '-18px', marginLeft: '30px', fontWeight: 'bold', fontSize: '0.72rem',
                                                                            background: PALETA_FONDO[si % PALETA_FONDO.length], padding: '0 6px', border: '2px solid #555', borderRadius: '4px' }}>
                                                                            {sec}
                                                                        </div>
                                                                    )}
                                                                    <span>
                                                                        <div className="d-flex mx-1 bg-primary text-white justify-content-center align-items-center rounded-5" style={{ height: '25px', width: '25px' }}>
                                                                            <span style={{ fontSize: '0.5em' }}>{e.fila}</span>
                                                                        </div>
                                                                    </span>
                                                                    <div className={'d-flex ml-3 flex-row px-1 align-items-stretch ' + (
                                                                            alineacionEl[e.fila] === 'izquierda' ? 'justify-content-start' :
                                                                            alineacionEl[e.fila] === 'derecha' ? 'justify-content-end' :
                                                                            'justify-content-lg-center'
                                                                        )} style={{ width: '100%' }}>
                                                                        <SillasView
                                                                            mapa={{ ...e, asientos: withPaidAsOccupied(ordenSillasEl[e.fila] ? [...e.asientos].reverse() : e.asientos) }}
                                                                            succesLimit={succesLimit}
                                                                            cedulaPorRegistro={cedulaPorRegistro}
                                                                            onCortesia={esAdminMover ? abrirMoverDesde : undefined}
                                                                            esMovible={esAdminMover ? esSillaMovible : undefined}
                                                                        />
                                                                    </div>
                                                                </div>
                                                            )
                                                        })
                                                    })()}
                                                    {el.typo === 'correlativo' && <div>Aforo {el.localidad[0].total}</div>}
                                                </div>
                                                )
                                            })}
                                            {/* DISPONIBILIDAD */}
                                            <div className={`tab-pane fade ${activeTab === "disponible" ? "show active" : ""}`} id="disponible">
                                                <div className="row">
                                                    <table className="table table-striped">
                                                        <thead>
                                                            <tr>
                                                                <th>Localidad</th>
                                                                <th>Disponible</th>
                                                                <th>Ocupado</th>
                                                                <th>Total</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {dispoible.length > 0 ? dispoible.map(e => (
                                                                <tr key={e.nombreMesa}>
                                                                    <td>{e.nombreMesa}</td>
                                                                    <td>{e.cantidad}</td>
                                                                    <td>{parseInt(global.find(iten => iten.nombreMesa === e.nombreMesa).cantidad) - parseInt(e.cantidad)}</td>
                                                                    <td>{global.find(iten => iten.nombreMesa === e.nombreMesa).cantidad}</td>
                                                                </tr>
                                                            )) : (
                                                                <tr>
                                                                    <td colSpan={4}></td>
                                                                </tr>
                                                            )}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    {/* Boletos fisicos */}
                                    <div className="tab-pane fade" id="boletos-fisicos">
                                        <BoletosFisicosPanel codigoEvento={id} />
                                    </div>
                                    {/* Descuentos */}
                                    <div className="tab-pane fade" id="descuentos">
                                        <DescuentosPanel codigoEvento={id} />
                                    </div>
                                    {/* Comision de boleteria por metodo de pago */}
                                    <div className="tab-pane fade" id="comision-boleto">
                                        <ComisionesEventoPanel codigoEvento={id} />
                                        <ComisionBoletoPanel codigoEvento={id} />
                                    </div>
                                    {/* Cuadro de precios por localidad y metodo de pago (solo admin) */}
                                    {canViewFormaPago && (
                                        <div className="tab-pane fade" id="cuadro-precios">
                                            {verCuadroPrecios && <CuadroPreciosPanel codigoEvento={id} />}
                                        </div>
                                    )}
                                    {/* Canales de venta por localidad y venta por personal sin comisiones */}
                                    <div className="tab-pane fade" id="canales-venta">
                                        <VentaPersonalPanel codigoEvento={id} />
                                    </div>
                                    {/* Cambiar tipo / agregar filas, mesas o sillas / localidades nuevas sin perder ventas */}
                                    <div className="tab-pane fade" id="localidades-asientos">
                                        {verLocalidadesAsientos ? <LocalidadesAsientosPanel codigoEvento={id} /> : null}
                                    </div>
                                    {/* Playlist de Spotify / Apple Music que se escucha en la tarjeta del evento de la pagina */}
                                    <div className="tab-pane fade" id="playlist">
                                        {verPlaylist && <PlaylistPanel codigoEvento={id} />}
                                    </div>
                                    {/* Info */}
                                    <div className="tab-pane fade" id="info">
                                        <div className="row justify-content-center my-5">
                                            <div className="col-12 col-md-6 col-lg-4 col-xl-4">
                                                <a href="#" onClick={() => setOpen(!open)}>
                                                    <div className="container rounded-7 shadow-md px-0">
                                                        <img src={evento.imagenConcierto ? evento.imagenConcierto : ''} className="img-fluid rounded-7 shadow-md" alt="" />
                                                    </div>
                                                </a>
                                                <Collapse in={false}>
                                                    <div className="container mt-4 px-0" id="collapseExample2">
                                                        <div className="card card-body rounded-7 py-5">
                                                            <div className="container">
                                                                <h1 style={{ fontSize: '1.4em' }}><span id="artista" className="fw-bold">{evento.nombreConcierto}</span></h1>
                                                                <h4 style={{ fontSize: '1.4em' }}><span id="tour">{evento.descripcionConcierto}</span></h4>
                                                                <div className="col-12 border border-bottom my-3"></div>
                                                                <p style={{ fontSize: '1.2em' }}><b>Fecha:</b> <span id="fechaEvento">{fechaPorConfirmar(evento) ? `${TEXTO_FECHA_POR_CONFIRMAR} (referencia: ${evento.fechaConcierto})` : evento.fechaConcierto + ' ' + evento.fechaConcierto}</span></p>
                                                                <p style={{ fontSize: '1.2em' }}><b>Lugar:</b> <span id="lugarEvento">{evento.lugarConcierto}</span></p>
                                                                <p style={{ fontSize: '1.2em' }}><b>Hora:</b> <span>{fechaPorConfirmar(evento) ? "Por confirmar" : evento.horaConcierto}</span></p>
                                                                <div>
                                                                    <button className="btn btn-primary fw-bold px-3 py-2 rounded-6" onClick={() => (useradmin.perfil === 'suscriptores') ? "" : setShow(true)}>Editar</button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </Collapse>
                                            </div>
                                            <div className="col-12 col-md-6">
                                                <div className="container mt-4 px-0">
                                                    <div className="card card-body row d-flex flex-row rounded-7 py-5">
                                                        <div className="container col-12 col-md-6">
                                                            <h1 style={{ fontSize: '1.4em' }}><span id="artista" className="fw-bold">{evento.nombreConcierto}</span></h1>
                                                            <h4 style={{ fontSize: '1.4em' }}><span id="tour">{evento.descripcionConcierto}</span></h4>
                                                            <div className="col-12 border border-bottom my-3"></div>
                                                            <p style={{ fontSize: '1.2em' }}><b>Fecha:</b> <span id="fechaEvento">{fechaPorConfirmar(evento) ? `${TEXTO_FECHA_POR_CONFIRMAR} (referencia: ${evento.fechaConcierto})` : evento.fechaConcierto + ' ' + evento.fechaConcierto}</span></p>
                                                            <p style={{ fontSize: '1.2em' }}><b>Lugar:</b> <span id="lugarEvento">{evento.lugarConcierto}</span></p>
                                                            <p style={{ fontSize: '1.2em' }}><b>Hora:</b> <span>{fechaPorConfirmar(evento) ? "Por confirmar" : evento.horaConcierto}</span></p>
                                                            <div></div>
                                                            <button className="btn btn-primary fw-bold px-3 py-2 rounded-6" onClick={() => (useradmin.perfil === 'suscriptores') ? "" : setShow(true)}>Editar</button>
                                                        </div>
                                                    </div>
                                                    <div className="container col-12 col-md-6 rounded-7 px-0">
                                                        <img loading="lazy" src={evento.mapaConcierto} className="img-fluid rounded-7 shadow-md" style={{ height: "350px" }} alt="" />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {perfilUsuario === 'admin' && (
                                    <div className="mt-3 px-2">
                                        <div className="d-flex align-items-center gap-2 mb-2">
                                            <button
                                                className="btn btn-warning"
                                                onClick={() => verdiscrepancia(evento.codigoEvento)}
                                                disabled={discrepanciaResult.loading}
                                            >
                                                {discrepanciaResult.loading ? (
                                                    <><span className="spinner-border spinner-border-sm mr-1" role="status"></span> Analizando...</>
                                                ) : (
                                                    <><i className="fa fa-search mr-1"></i> Discrepancia</>
                                                )}
                                            </button>
                                            {(discrepanciaResult.generacion !== null || discrepanciaResult.compras !== null) && (
                                                <button
                                                    className="btn btn-sm btn-outline-secondary"
                                                    onClick={() => setDiscrepanciaResult({discrepancia: null, generacion: null, compras: null, loading: false })}
                                                >
                                                    <i className="fa fa-times"></i> Cerrar
                                                </button>
                                            )}
                                        </div>
                                        {(discrepanciaResult.generacion !== null || discrepanciaResult.compras !== null || discrepanciaResult.discrepancia !== null) && (
                                            <div className="card border-warning">
                                                <div className="card-header bg-warning text-dark py-2">
                                                    <strong><i className="fa fa-exclamation-triangle mr-1"></i> Resultados de Discrepancia</strong>
                                                </div>
                                                <div className="card-body">
                                                    {renderDiscrepanciaData(discrepanciaResult.discrepancia, "Discrepancias")}
                                                    {renderDiscrepanciaData(discrepanciaResult.generacion, "Discrepancias en Generación")}
                                                    {/* Boletos asignados sin compra (cortesias, empresas, boletos fisicos sincronizados): informativo,
                                                        ya no cuentan como discrepancia */}
                                                    {Array.isArray(discrepanciaResult.generacion?.asignaciones_sin_compra) && discrepanciaResult.generacion.asignaciones_sin_compra.length > 0 ? (
                                                        <div className="mb-3">
                                                            <h6 className="mb-1">Asignaciones sin compra (cortesías / empresas) · {discrepanciaResult.generacion.resumen?.total_asignaciones_sin_compra || 0} boleto(s)</h6>
                                                            <small className="text-muted d-block mb-2">Boletos entregados sin una compra (no son un error). No se cuentan en las discrepancias de arriba.</small>
                                                            <div className="table-responsive">
                                                                <table className="table table-sm">
                                                                    <thead><tr><th>Cédula / nombre</th><th className="text-end">Boletos</th><th>Localidades</th></tr></thead>
                                                                    <tbody>
                                                                        {discrepanciaResult.generacion.asignaciones_sin_compra.map((a) => (
                                                                            <tr key={a.cedula}><td>{a.cedula}</td><td className="text-end">{a.boletos}</td><td><small>{a.localidades}</small></td></tr>
                                                                        ))}
                                                                    </tbody>
                                                                </table>
                                                            </div>
                                                        </div>
                                                    ) : null}
                                                    {renderDiscrepanciaData(discrepanciaResult.compras, "Compras del Evento")}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                    )}

                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Reportes Tab */}
                    {canViewReportes && verPestanaReportes && <div className="tab-pane " id="reportes">
                        <div className="ht-theme-main-dark-auto"></div>
                        <div className="row">
                            <div className="col-12 p-2">
                                <ExtendedForms data={report.valores} />
                            </div>
                            <div className="col-12 p-2">
                                <HotTableView
                                    data={report.uservalor}
                                    preventOverflow="horizontal"
                                    rowHeaders={true}
                                    colHeaders={['operador', 'estado', 'forma_pago', 'CANTIDAD', 'BOLETOS', 'SUBTOTAL',  'TOTAL']}
                                    nestedRows={true}
                                    contextMenu={true}
                                    bindRowsWithHeaders={true}
                                    autoWrapRow={true}
                                    autoWrapCol={true}
                                    height="auto"
                                    licenseKey="non-commercial-and-evaluation"
                                />
                            </div>
                            <div className="col-12 p-2 text-center">
                                {report.FormaPago.length > 0 && (
                                    <HotTableView
                                        data={report.FormaPago}
                                        preventOverflow="horizontal"
                                        rowHeaders={true}
                                        colHeaders={['forma', 'localidad', 'cantidad', 'comision_total']}
                                        nestedRows={true}
                                        contextMenu={true}
                                        bindRowsWithHeaders={true}
                                        autoWrapRow={true}
                                        autoWrapCol={true}
                                        height="auto"
                                        licenseKey="non-commercial-and-evaluation"
                                    />
                                )}
                            </div>
                            <div className="col-12 text-center">
                                {report.pagos.length > 0 && (
                                    <HotTableView
                                        data={report.pagos}
                                        preventOverflow="horizontal"
                                        rowHeaders={true}
                                        colHeaders={['LOCALIDADES', 'LOCALIDAD', 'VALOR U.', 'CANTIDAD', 'COMISION TOTAL', 'TOTAL']}
                                        nestedRows={true}
                                        contextMenu={true}
                                        bindRowsWithHeaders={true}
                                        autoWrapRow={true}
                                        autoWrapCol={true}
                                        height="auto"
                                        licenseKey="non-commercial-and-evaluation"
                                    />
                                )}
                            </div>
                            <div className="col-12 p-2 d-none text-center">
                                <ExtendedForms data={report.localidades} />
                            </div>
                        </div>
                    </div>}

                    {esAdminMover && <div className="tab-pane " id="gastos-evento">
                        {verGastos && <GastosEventoPanel codigoEvento={id} nombreEvento={evento?.nombreConcierto}
                            netoFactura={cargandoFactura || comisionesVendedoresTotal == null ? null : totalNetoDespuesComisiones} />}
                    </div>}

                    {canViewFacturaFinal && <div className="tab-pane " id="factura-final">
                        <div className="row py-3">
                            <div className="col-12">
                                <div className="card">
                                    <div className="card-body">
                                        {cargandoFactura && <CargandoLogo texto="Cargando factura final" />}
                                        <div className="d-flex justify-content-between align-items-center flex-wrap">
                                            <h4 className="mb-1">Factura de Venta Final</h4>
                                            <button
                                                type="button"
                                                className="btn btn-sm btn-primary"
                                                onClick={descargarFacturaFinalPDF}
                                            >
                                                Descargar PDF
                                            </button>
                                        </div>
                                        <small>Evento: {evento.nombreConcierto || id}</small><br />
                                        <small>IVA aplicado a boletos: {IVA_PERCENT > 0 ? `${IVA_PERCENT}%` : 'No aplica'}</small>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="row">
                            {/*
                            <div className="col-12 col-lg-6 mb-3">
                                ... V3 consolidado temporalmente oculto por solicitud ...
                            </div>
                            */}
                            <div className="col-12 mb-3">
                                <div className="card h-100">
                                    <div className="card-body">
                                        <h5 className="mb-2">DETALLE DEL EVENTO</h5>
                                        <div className="table-responsive">
                                            <table className="table table-bordered table-striped mb-0">
                                                <thead>
                                                    <tr>
                                                        <th>Localidad</th>
                                                        <th className="text-center">Tarifa</th>
                                                        <th className="text-center">Precio unitario</th>
                                                        <th className="text-center">Cantidad</th>
                                                        <th className="text-center">Subtotal</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {facturaDetalleV3Historico.length > 0 ? facturaDetalleV3Historico.map((item, idx) => (
                                                        <tr key={`v3h||${item.localidad}||${item.tarifa}||${item.valorUnitario.toFixed(2)}||${idx}`}>
                                                            <td>{item.localidad}</td>
                                                            <td className="text-center">{item.tarifa || 'NORMAL'}</td>
                                                            <td className="text-center">$ {item.valorUnitario.toFixed(2)}</td>
                                                            <td className="text-center">{item.cantidad}</td>
                                                            <td className="text-center">
                                                                $ {item.totalSinIva.toFixed(2)}
                                                                {item.sinRegistro
                                                                    ? <span className="badge bg-secondary ml-2">Sin registro</span>
                                                                    : <button
                                                                        type="button"
                                                                        className="btn btn-sm btn-outline-primary ml-2"
                                                                        onClick={() => mostrarRegistrosOrigen(item)}
                                                                    >
                                                                        Ver registros
                                                                    </button>}
                                                            </td>
                                                        </tr>
                                                    )) : <tr>
                                                        <td colSpan={5} className="text-center text-muted">Sin datos v3 histórico</td>
                                                    </tr>}
                                                </tbody>
                                                <tfoot>
                                                    <tr className="table-secondary">
                                                        <th colSpan={3} className="text-end">TOTAL BOLETOS</th>
                                                        <th className="text-center">{totalBoletosV3Historico}</th>
                                                        <th className="text-center">$ {subtotalV3Historico.toFixed(2)}</th>
                                                    </tr>
                                                    {IVA_PERCENT > 0 && <tr className="table-warning">
                                                        <th colSpan={4} className="text-end">IVA ({IVA_PERCENT}%)</th>
                                                        <th className="text-center">$ {ivaV3Historico.toFixed(2)}</th>
                                                    </tr>}
                                                    <tr>
                                                        <th colSpan={4} className="text-end">TOTAL FINAL (bruto, sin descuentos)</th>
                                                        <th className="text-center">$ {totalV3Historico.toFixed(2)}</th>
                                                    </tr>
                                                    {montoDescontadoV3Historico > 0 && (
                                                        <tr className="text-success">
                                                            <th colSpan={4} className="text-end">Descuentos aplicados</th>
                                                            <th className="text-center">- $ {montoDescontadoV3Historico.toFixed(2)}</th>
                                                        </tr>
                                                    )}
                                                    <tr className="table-success">
                                                        <th colSpan={4} className="text-end">TOTAL FINAL NETO</th>
                                                        <th className="text-center">$ {totalNetoV3Historico.toFixed(2)}</th>
                                                    </tr>
                                                    {comisionesVendedoresTotal != null && (
                                                        <>
                                                            <tr className="text-danger">
                                                                <th colSpan={4} className="text-end">Comisiones de vendedores</th>
                                                                <th className="text-center">- $ {Number(comisionesVendedoresTotal).toFixed(2)}</th>
                                                            </tr>
                                                            <tr className="table-info">
                                                                <th colSpan={4} className="text-end">TOTAL NETO DESPUÉS DE COMISIONES</th>
                                                                <th className="text-center">$ {totalNetoDespuesComisiones.toFixed(2)}</th>
                                                            </tr>
                                                        </>
                                                    )}
                                                </tfoot>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="row">
                            <div className="col-12 mb-3">
                                <div className="card h-100">
                                    <div className="card-body">
                                        <h5 className="mb-2">BOLETOS VENDIDOS CON DESCUENTO</h5>
                                        {report.facturaDescuentosResumen && (
                                            <div className="d-flex flex-wrap gap-3 mb-2" style={{ fontSize: '0.9em' }}>
                                                <span>Sin descuento: <strong>{report.facturaDescuentosResumen.boletos_sin_descuento || 0}</strong> boletos</span>
                                                <span>Con descuento: <strong>{report.facturaDescuentosResumen.boletos_con_descuento || 0}</strong> boletos</span>
                                                <span className="text-success">Descontado: <strong>$ {Number(report.facturaDescuentosResumen.monto_descontado_total || 0).toFixed(2)}</strong></span>
                                            </div>
                                        )}
                                        <div className="table-responsive">
                                            <table className="table table-bordered table-striped mb-0">
                                                <thead>
                                                    <tr>
                                                        <th>Localidad</th>
                                                        <th>Descuento</th>
                                                        <th className="text-center">%</th>
                                                        <th className="text-center">Boletos</th>
                                                        <th className="text-center">Compras</th>
                                                        <th className="text-center">Descontado</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {(report.facturaDescuentos || []).length > 0 ? report.facturaDescuentos.map((r, idx) => (
                                                        <tr key={`fd||${r.localidad}||${r.descuento_nombre || 'sin'}||${idx}`}>
                                                            <td>{r.localidad}</td>
                                                            <td>{r.descuento_nombre || <span className="text-muted">Sin descuento</span>}</td>
                                                            <td className="text-center">{r.descuento_nombre ? `${Number(r.porcentaje)}%` : '—'}</td>
                                                            <td className="text-center">{r.boletos}</td>
                                                            <td className="text-center">{r.compras}</td>
                                                            <td className="text-center text-success">{r.descuento_nombre ? `- $ ${Number(r.monto_descontado).toFixed(2)}` : '—'}</td>
                                                        </tr>
                                                    )) : <tr>
                                                        <td colSpan={6} className="text-center text-muted">Sin ventas para este evento</td>
                                                    </tr>}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {cortesiasEvento.length > 0 && (
                            <div className="row">
                                <div className="col-12 mb-3">
                                    <div className="card h-100">
                                        <div className="card-body">
                                            <h5 className="mb-2">CORTESÍAS ($0.00)</h5>
                                            <div className="d-flex flex-wrap gap-3 mb-2" style={{ fontSize: '0.9em' }}>
                                                <span>Cortesías entregadas: <strong>{totalCortesiasBoletos}</strong></span>
                                                <span>Compras: <strong>{totalCortesiasCompras}</strong></span>
                                                <span>Valor de catálogo: <strong>$ {totalCortesiasValor.toFixed(2)}</strong></span>
                                                <span className="text-muted">No se cobró ni suma al total vendido.</span>
                                            </div>
                                            <div className="table-responsive">
                                                <table className="table table-bordered table-striped mb-0">
                                                    <thead>
                                                        <tr>
                                                            <th>Localidad</th>
                                                            <th className="text-center">Cortesías</th>
                                                            <th className="text-center">Compras</th>
                                                            <th className="text-center">Valor de catálogo</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {cortesiasEvento.map((r, idx) => (
                                                            <tr key={`cort||${r.localidad}||${idx}`}>
                                                                <td>{r.localidad}</td>
                                                                <td className="text-center">{r.boletos}</td>
                                                                <td className="text-center">{r.compras}</td>
                                                                <td className="text-center">$ {Number(r.valor_catalogo || 0).toFixed(2)}</td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                    <tfoot>
                                                        <tr>
                                                            <th>Total</th>
                                                            <th className="text-center">{totalCortesiasBoletos}</th>
                                                            <th className="text-center">{totalCortesiasCompras}</th>
                                                            <th className="text-center">$ {totalCortesiasValor.toFixed(2)}</th>
                                                        </tr>
                                                    </tfoot>
                                                </table>
                                            </div>
                                            {(report.facturaCortesiasCompras || []).length > 0 && (
                                                <details className="mt-2">
                                                    <summary style={{ cursor: 'pointer' }}>Ver quién las registró ({report.facturaCortesiasCompras.length} compras)</summary>
                                                    <div className="table-responsive mt-2">
                                                        <table className="table table-sm table-bordered mb-0">
                                                            <thead>
                                                                <tr>
                                                                    <th>Orden</th>
                                                                    <th>Fecha</th>
                                                                    <th>Cédula</th>
                                                                    <th>Registrada por</th>
                                                                    <th className="text-center">Cortesías</th>
                                                                    <th className="text-center">Valor de catálogo</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                {report.facturaCortesiasCompras.map((c) => (
                                                                    <tr key={`cortc||${c.id}`}>
                                                                        <td>#{c.id}</td>
                                                                        <td>{c.fecha ? moment(c.fecha).format('YYYY-MM-DD HH:mm') : ''}</td>
                                                                        <td>{c.cedula}</td>
                                                                        <td>{c.registrado_por || '—'}</td>
                                                                        <td className="text-center">{c.boletos}</td>
                                                                        <td className="text-center">$ {Number(c.valor_catalogo || 0).toFixed(2)}</td>
                                                                    </tr>
                                                                ))}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </details>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {gratisEvento.length > 0 && (
                            <div className="row">
                                <div className="col-12 mb-3">
                                    <div className="card h-100">
                                        <div className="card-body">
                                            <h5 className="mb-2">BOLETOS GRATIS ($0.00)</h5>
                                            <div className="d-flex flex-wrap gap-3 mb-2" style={{ fontSize: '0.9em' }}>
                                                <span>Boletos entregados: <strong>{totalGratisBoletos}</strong></span>
                                                <span>Pedidos: <strong>{gratisCompras.length}</strong></span>
                                                <span className="text-muted">Localidades gratis pedidas en la página. No se cobró ni suma al total vendido.</span>
                                            </div>
                                            <div className="table-responsive">
                                                <table className="table table-bordered table-striped mb-0">
                                                    <thead>
                                                        <tr>
                                                            <th>Localidad</th>
                                                            <th className="text-center">Boletos</th>
                                                            <th className="text-center">Pedidos</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {gratisEvento.map((r) => (
                                                            <tr key={`grat||${r.localidad}`}>
                                                                <td>{r.localidad}</td>
                                                                <td className="text-center">{r.boletos}</td>
                                                                <td className="text-center">{r.compras}</td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                    <tfoot>
                                                        <tr>
                                                            <th>Total</th>
                                                            <th className="text-center">{totalGratisBoletos}</th>
                                                            <th className="text-center">{gratisCompras.length}</th>
                                                        </tr>
                                                    </tfoot>
                                                </table>
                                            </div>
                                            {gratisCompras.length > 0 && (
                                                <details className="mt-2">
                                                    <summary style={{ cursor: 'pointer' }}>Ver quién los pidió ({gratisCompras.length} pedidos)</summary>
                                                    <div className="table-responsive mt-2">
                                                        <table className="table table-sm table-bordered mb-0">
                                                            <thead>
                                                                <tr>
                                                                    <th>Orden</th>
                                                                    <th>Fecha</th>
                                                                    <th>Cédula</th>
                                                                    <th className="text-center">Boletos</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                {gratisCompras.map((c) => (
                                                                    <tr key={`gratc||${c.id}`}>
                                                                        <td>#{c.id}</td>
                                                                        <td>{c.fecha ? moment(c.fecha).format('YYYY-MM-DD HH:mm') : ''}</td>
                                                                        <td>{c.cedula}</td>
                                                                        <td className="text-center">{c.boletos}</td>
                                                                    </tr>
                                                                ))}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </details>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {(
                            <div className="row">
                                <div className="col-12 mb-3">
                                    <div className="card h-100" style={{ borderLeft: '4px solid #c0392b' }}>
                                        <div className="card-body">
                                            <h5 className="mb-2">DEVOLUCIONES</h5>
                                            <div className="d-flex flex-wrap gap-3 mb-2" style={{ fontSize: '0.9em' }}>
                                                <span>Solicitudes resueltas: <strong>{solicitudesResueltas}</strong></span>
                                                <span>Entradas devueltas: <strong>{totalDevueltosBoletos}</strong></span>
                                                <span>Personas: <strong>{totalDevolucionesPersonas}</strong></span>
                                                <span>Compras: <strong>{totalDevolucionesCompras}</strong></span>
                                                <span>Valor de las entradas: <strong>$ {totalDevueltosValor.toFixed(2)}</strong></span>
                                                <span>Dinero devuelto: <strong>$ {totalDevuelto.toFixed(2)}</strong></span>
                                                <span className="text-muted">Ya están restadas de lo vendido; aquí solo se registran.</span>
                                            </div>
                                            {(solicitudesPorDevolver > 0) && (
                                                <div className="alert alert-warning py-2 mb-2" style={{ fontSize: '0.9em' }}>
                                                    Por devolver todavía: <strong>{solicitudesPorDevolver}</strong> solicitud(es), <strong>{entradasPorDevolver}</strong> entrada(s), <strong>$ {valorPorDevolver.toFixed(2)}</strong>.
                                                </div>
                                            )}
                                            {(resueltasSinMarcar > 0) && (
                                                <div className="alert alert-info py-2 mb-2" style={{ fontSize: '0.9em' }}>
                                                    Hay <strong>{resueltasSinMarcar}</strong> entrada(s) de solicitudes ya resueltas cuya compra sigue en "Pagado" (se resolvieron antes de este estado), por eso todavía suman en lo vendido. Para pasarlas a "Devuelto": Devoluciones → abrir la solicitud → guardar de nuevo el estado Resuelto.
                                                </div>
                                            )}
                                            {devolucionesEvento.length === 0 && solicitudesResueltas === 0 && solicitudesPorDevolver === 0 && (
                                                <p className="text-muted mb-0">Este evento no tiene devoluciones.</p>
                                            )}
                                            {devolucionesEvento.length > 0 && <div className="table-responsive">
                                                <table className="table table-bordered table-striped mb-0">
                                                    <thead>
                                                        <tr>
                                                            <th>Localidad</th>
                                                            <th className="text-center">Entradas devueltas</th>
                                                            <th className="text-center">Compras</th>
                                                            <th className="text-center">Valor de las entradas</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {devolucionesEvento.map((r, idx) => (
                                                            <tr key={`dev||${r.localidad}||${idx}`}>
                                                                <td>{r.localidad}</td>
                                                                <td className="text-center">{r.boletos}</td>
                                                                <td className="text-center">{r.compras}</td>
                                                                <td className="text-center">$ {Number(r.valor || 0).toFixed(2)}</td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                    <tfoot>
                                                        <tr>
                                                            <th>Total</th>
                                                            <th className="text-center">{totalDevueltosBoletos}</th>
                                                            <th className="text-center">{totalDevolucionesCompras}</th>
                                                            <th className="text-center">$ {totalDevueltosValor.toFixed(2)}</th>
                                                        </tr>
                                                    </tfoot>
                                                </table>
                                            </div>}
                                            {(report.facturaDevolucionesCompras || []).length > 0 && (
                                                <details className="mt-2">
                                                    <summary style={{ cursor: 'pointer' }}>Ver las compras devueltas ({report.facturaDevolucionesCompras.length})</summary>
                                                    <div className="table-responsive mt-2">
                                                        <table className="table table-sm table-bordered mb-0">
                                                            <thead>
                                                                <tr>
                                                                    <th>Compra</th>
                                                                    <th>Fecha</th>
                                                                    <th>Cédula</th>
                                                                    <th className="text-center">Entradas</th>
                                                                    <th className="text-center">Valor entradas</th>
                                                                    <th className="text-center">Total pagado</th>
                                                                    <th>Solicitud</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                {report.facturaDevolucionesCompras.map((c) => (
                                                                    <tr key={`devc||${c.id}`}>
                                                                        <td>#{c.id}</td>
                                                                        <td>{c.fecha ? moment(c.fecha).format('YYYY-MM-DD HH:mm') : ''}</td>
                                                                        <td>{c.cedula}</td>
                                                                        <td className="text-center">{c.boletos}</td>
                                                                        <td className="text-center">$ {Number(c.valor_entradas || 0).toFixed(2)}</td>
                                                                        <td className="text-center">$ {Number(c.total_pago || 0).toFixed(2)}</td>
                                                                        <td>{c.solicitud ? `DV${String(c.solicitud).padStart(5, '0')}` : '—'}</td>
                                                                    </tr>
                                                                ))}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </details>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Todos los que entran al evento ven las comisiones de sus vendedores (el backend lo permite
                            a quien tiene acceso al evento; sin acceso al evento solo veria lo suyo) */}
                        <div className="row mt-2">
                            <div className="col-12">
                                <ComisionesVendedoresEventoPanel codigoEvento={id} onDatos={setExtraFactura} />
                            </div>
                        </div>

                        <div className="row mt-2">
                            <div className="col-12">
                                <div className="card">
                                    <div className="card-body">
                                        <h5 className="mb-2">Totales vendidos por localidad</h5>
                                        <div className="table-responsive">
                                            <table className="table table-bordered table-striped mb-0">
                                                <thead>
                                                    <tr>
                                                        <th>Localidad</th>
                                                        <th className="text-center">Total boletos</th>
                                                        <th className="text-center">Total vendido (sin IVA)</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {resumenPorLocalidadV3.length > 0 ? resumenPorLocalidadV3.map((item, idx) => (
                                                        <tr key={`resumen-localidad||${item.localidad}||${idx}`}>
                                                            <td>{item.localidad}</td>
                                                            <td className="text-center">{item.cantidad}</td>
                                                            <td className="text-center">$ {item.totalSinIva.toFixed(2)}</td>
                                                        </tr>
                                                    )) : <tr>
                                                        <td colSpan={3} className="text-center text-muted">Sin datos para resumen por localidad</td>
                                                    </tr>}
                                                </tbody>
                                                <tfoot>
                                                    <tr className="table-secondary">
                                                        <th className="text-end">TOTAL GENERAL</th>
                                                        <th className="text-center">{totalBoletosV3Historico}</th>
                                                        <th className="text-center">$ {subtotalV3Historico.toFixed(2)}</th>
                                                    </tr>
                                                </tfoot>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>




                        {/*
                        <div className="row mt-2">
                            <div className="col-12">
                                <div className="card">
                                    <div className="card-body">
                                        <h5 className="mb-2">Comparativo V2 (abajo)</h5>
                                        <div className="table-responsive">
                                            <table className="table table-bordered table-striped mb-0">
                                                <thead>
                                                    <tr>
                                                        <th>Localidad</th>
                                                        <th className="text-center">Tarifa</th>
                                                        <th className="text-center">Precio unitario</th>
                                                        <th className="text-center">Cantidad</th>
                                                        <th className="text-center">Subtotal</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {facturaDetalleV2Comparativo.length > 0 ? facturaDetalleV2Comparativo.map((item, idx) => (
                                                        <tr key={`v2||${item.localidad}||${item.tarifa}||${item.valorUnitario.toFixed(2)}||${idx}`}>
                                                            <td>{item.localidad}</td>
                                                            <td className="text-center">{item.tarifa || 'NORMAL'}</td>
                                                            <td className="text-center">$ {item.valorUnitario.toFixed(2)}</td>
                                                            <td className="text-center">{item.cantidad}</td>
                                                            <td className="text-center">$ {item.totalSinIva.toFixed(2)}</td>
                                                        </tr>
                                                    )) : <tr>
                                                        <td colSpan={5} className="text-center text-muted">Sin datos v2 para comparar</td>
                                                    </tr>}
                                                </tbody>
                                                <tfoot>
                                                    <tr className="table-secondary">
                                                        <th colSpan={3} className="text-end">TOTAL BOLETOS</th>
                                                        <th className="text-center">{totalBoletosV2Comparativo}</th>
                                                        <th className="text-center">$ {subtotalV2Comparativo.toFixed(2)}</th>
                                                    </tr>
                                                    {ivaRate > 0 && <tr className="table-warning">
                                                        <th colSpan={4} className="text-end">IVA ({ivaRate.toFixed(2)}%)</th>
                                                        <th className="text-center">$ {ivaV2Comparativo.toFixed(2)}</th>
                                                    </tr>}
                                                    <tr className="table-success">
                                                        <th colSpan={4} className="text-end">TOTAL FINAL</th>
                                                        <th className="text-center">$ {totalV2Comparativo.toFixed(2)}</th>
                                                    </tr>
                                                </tfoot>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        */}
                    </div>}
                </div>
            </div>
        </>
    );


}

export default EventoEspecifico