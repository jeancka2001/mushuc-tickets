import { useParams, Route, Switch, Redirect } from "react-router-dom";
import React, { useState, useEffect, useRef } from "react"
import MesaiView from "views/Pages/Mesas/Plantillas/indice"
import MesasView from "views/Pages/Mesas"
import { TiendaIten, getVerTienda, EliminarByStora, EliminarsilladeMesa } from "utils/CarritoLocalStorang";
import { Modal } from "react-bootstrap"
import { useDispatch, useSelector } from "react-redux"
import { filtrarlocali, settypo } from "StoreRedux/Slice/mapaLocalSlice";
import { addSillas, deleteSillas, clearSillas, deleteMesa } from "StoreRedux/Slice/sillasSlice"
import { EliminarSillas, AgregarAsiento, VerSillaslist, TotalSelecion } from "utils/CarritoLocalStorang"
import SweetAlert from "react-bootstrap-sweetalert";
//import "./localidas.css"
import { getDatosUsuariosLocalStorag } from "utils/DatosUsuarioLocalStorag";
import { seleccionmapa } from "utils/constantes";
import { enviasilla } from "utils/Querypanelsigui";
import { quitarsilla } from "utils/Querypanelsigui";
import { correlativosadd } from "utils/Querypanelsigui";
import moment from "moment";
import { Verificalocalidad } from "utils/CarritoLocalStorang";
import { setModal } from "StoreRedux/Slice/SuscritorSlice";
import { localidaandespacio } from "utils/Querypanel";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import { updateboletos } from "StoreRedux/Slice/SuscritorSlice";
import { clienteInfo } from "utils/DatosUsuarioLocalStorag";
import { bancos } from "utils/Imgenesutils";
import { Triangle } from "views/Components/Loadable/TriangleTicket";
let { atencion } = bancos
import { setSpinersli } from "StoreRedux/Slice/SuscritorSlice";
import { cargarMapa, cargarMapaCustom } from "utils/MapaQuery";
import SVGView from "./Pages/Svgviewa/svgoptio";
import axios from "axios";

const PALETA_FONDO_MAPA    = ['#fce8e8', '#e8f0fc', '#e8fce8', '#fdf5e8', '#f3e8fc', '#e8fcf8']

export default function LocalidadMApView() {
    let { id, parms } = useParams()
    var mapath = useSelector((state) => state.mapaLocalSlice)
    const usedispatch = useDispatch()
    let [datos, setDatos] = useState("")
    const [secciones, setSecciones] = useState({})
    const [orden, setOrden] = useState({})
    const [alineacionFilas, setAlineacionFilas] = useState({})
    const [ordenSillasFilas, setOrdenSillasFilas] = useState({})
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
    let [colro, colroDatos] = useState({
        color: "",
        id: ""
    })
    const viewref = useRef()
    const sillasetado = (d) => {
        return d.estado.toLowerCase()
    }
    function Cargarlisat() {
        localidaandespacio(id, parms).then(ouput => {

            let nombre = ouput.data[0].espacio

            if (ouput.data.find(e => e.typo == "fila")) {

                usedispatch(settypo({ nombre: "", typo: "fila" }))
                let nuevoObjeto = []
                ouput.data.forEach(x => {
                    if (!nuevoObjeto.some(e => e.fila == x.fila)) {
                        nuevoObjeto.push({ fila: x.fila, asientos: [{ silla: x.silla, estado: x.estado, idsilla: x.id, cedula: x.cedula }] })
                    }
                    else {
                        let indixe = nuevoObjeto.findIndex(e => e.fila == x.fila)
                        nuevoObjeto[indixe].asientos.push({
                            silla: x.silla, estado: x.estado, idsilla: x.id, cedula: x.cedula
                        })
                    }
                })
                usedispatch(filtrarlocali(nuevoObjeto))
            } else if (ouput.data.find(e => e.typo == "mesa")) {
                ;(async () => {
                    try {
                        const o = await cargarMapa()
                        const mapaReg = o.data.filter(e => e.nombre_espacio == nombre)
                        let svgDatos = ''
                        let pathmapData = []
                        if (mapaReg.length > 0) {
                            svgDatos = mapaReg[0].nombre_mapa
                            pathmapData = JSON.parse(mapaReg[0].pathmap || '[]')
                        } else {
                            const oCustom = await cargarMapaCustom()
                            const mapaCustom = (oCustom?.data || []).filter(e => e.nombre_espacio == nombre)
                            if (mapaCustom.length > 0) {
                                svgDatos = mapaCustom[0].svg_content
                                pathmapData = JSON.parse(mapaCustom[0].pathmap || '[]')
                            }
                        }
                        setDatos(svgDatos)
                        usedispatch(settypo({ nombre: "", typo: "mesa" }))
                        let nuevoObjeto = []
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
                            nuevoObjeto[index].Mesas[sillas].asientos.push({
                                silla: x.silla, estado: x.estado, idsilla: x.id, cedula: x.cedula
                            })
                        }) : ''
                        usedispatch(filtrarlocali(nuevoObjeto))
                        const entry = pathmapData.find(e => String(e.id) == String(parms))
                        if (entry) colroDatos({ id: entry.path, color: entry.fill })
                    } catch (_) {}
                })()


            }
            else if (ouput.data.some(e => e.typo == "correlativo")) {
                usedispatch(settypo({ nombre: "", typo: "correlativo" }))
                usedispatch(filtrarlocali(ouput.data.filter(e => e.estado == "disponible")))

            }
        }).catch(err => {
        })
    }
    useEffect(() => {
        Cargarlisat()
        // Cargar secciones de esta localidad
        axios.get(
            `https://api.t-ickets.com/ms_login/api/v1/listar_localidades/${parms}`,
            { headers: { 'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==' } }
        ).then(res => {
            try {
                const row = Array.isArray(res.data?.data) ? res.data.data[0] : res.data?.data
                const ma = JSON.parse(row?.mesas_array || '{}')
                setSecciones(ma.secciones || {})
                setOrden(ma.orden || {})
                setAlineacionFilas(ma.alineacion || {})
                setOrdenSillasFilas(ma.ordenSillas || {})
            } catch (_) {}
        }).catch(() => {})
    }, [])

    function renderizarsvg(o, nombre) {
        //const va = document.getElementById("#mapas" + JSON.parse(o.data.filter(e => e.nombre_espacio == nombre)[0].pathmap).filter(e => e.id == parms)[0].path)
        //let svg = va.getElementsByTagName('svg')[0];       
     
        // va.svg.style.fill = JSON.parse(o.data.filter(e => e.nombre_espacio == nombre)[0].pathmap).filter(e => e.id == parms)[0].fill;
        datos == "" ? "" : $("#mapas" + JSON.parse(o.data.filter(e => e.nombre_espacio == nombre)[0].pathmap).filter(e => e.id == parms)[0].path).attr("fill", JSON.parse(o.data.filter(e => e.nombre_espacio == nombre)[0].pathmap).filter(e => e.id == parms)[0].fill)
        datos == "" ? "" : $("#mapas" + JSON.parse(o.data.filter(e => e.nombre_espacio == nombre)[0].pathmap).filter(e => e.id == parms)[0].path).removeAttr("class")
      
        datos == "" ? "" : $("#mapas" + JSON.parse(o.data.filter(e => e.nombre_espacio == nombre)[0].pathmap).filter(e => e.id == parms)[0].path).attr("fill", JSON.parse(o.data.filter(e => e.nombre_espacio == nombre)[0].pathmap).filter(e => e.id == parms)[0].fill)
        datos == "" ? "" : $("#mapas" + JSON.parse(o.data.filter(e => e.nombre_espacio == nombre)[0].pathmap).filter(e => e.id == parms)[0].path).removeAttr("class")

    }
    return (
        <div style={{
            height: "100%"
        }}>
            <div className="d-flex flex-column justify-content-center align-items-center ">
                {datos == "" ? "" : <div className="h-25 d-none">
                    <SVGView text={datos} fu={colro.id} colo={colro.color} />
                </div>}
                <div className='container-fluid'>
                    <div className='p-5 bg-secondary text-center'>
                        <h5 className='text-white'>ECENARIO</h5>
                    </div>
                </div>

                {mapath.typo == "fila" ?
                    <div className="section m-auto" >
                        {mapath.localidadespecica.length > 0 ?
                            mapath.localidadespecica.map((e, i) => {
                                {
                                    return (
                                        <div className='d-flex  px-3 p-1 justify-content-center ' key={"lista" + i}>
                                            <span className="d-inline-block " disabled >
                                                <div className="d-flex   mx-1 bg-primary text-white justify-content-center align-items-center rounded-5  " style={{ height: '30px', width: '30px' }} >
                                                    <div className="d-flex justify-content-center">
                                                        <span style={{ fontSize: '0.7em' }}>    {e.fila} </span>
                                                    </div>
                                                </div>
                                            </span>
                                            <div className={' d-flex px-1 align-items-stretch ' + (
                                                    alineacionFilas[e.fila] === 'izquierda' ? 'justify-content-start' :
                                                    alineacionFilas[e.fila] === 'derecha' ? 'justify-content-end' :
                                                    'justify-content-lg-center'
                                                )} style={{ width: '100%' }}>
                                                {(ordenSillasFilas[e.fila] ? [...e.asientos].reverse() : e.asientos).map((silla, index) => {
                                                    let numero = index + 1
                                                    return (
                                                        <div key={"silla" + index} id={silla.idsilla}
                                                            className={silla.silla + '  d-flex  ' + sillasetado(silla) + '  rounded-5 sillasfila text-center  justify-content-center align-items-center '}
                                                            style={{ height: '30px', width: '30px', marginLeft: '1px', }}
                                                            onClick={() => Agregarsilla(silla)}
                                                        >
                                                            <div className={'px-3 d-flex   text-white justify-content-center  '} >
                                                                <div className="d-flex justify-content-center">
                                                                    <span style={{ fontSize: '0.7em' }}> {numero} </span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )
                                                })}
                                            </div>
                                        </div>
                                    )
                                }
                            })
                            : ""}
                    </div> : ''}
                {mapath.typo === "mesa" ? (() => {
                    const seccionesUnicas = [...new Set(Object.values(secciones))].filter(Boolean)
                    return (
                    <div className="m-auto">
                        {mapath.localidadespecica.length > 0 && (
                            seccionesUnicas.length > 0 ? (
                                /* ── Vista con secciones ── */
                                <div className="d-flex gap-3 flex-wrap align-items-start justify-content-center px-2">
                                    {seccionesUnicas.map((sec, si) => (
                                        <div key={sec} style={{
                                            border: '2px solid #444', borderRadius: '10px',
                                            padding: '10px', background: PALETA_FONDO_MAPA[si % PALETA_FONDO_MAPA.length]
                                        }}>
                                            <div style={{ textAlign: 'center', fontWeight: 'bold', marginBottom: '8px', fontSize: '0.95rem', letterSpacing: '0.5px' }}>
                                                {sec}
                                            </div>
                                            {mapath.localidadespecica.map((fila, fi) => {
                                                const mds = ordenarMesas(fila.Mesas.filter(m => secciones[m.mesa] === sec), orden)
                                                if (!mds.length) return null
                                                return (
                                                    <div key={fi} className="d-flex mb-1">
                                                        {mds.map((mesa, mi) => (
                                                            <div key={mi}>
                                                                <MesasView status={mesa.asientos.length} text={mesa.mesa} list={mesa.asientos} />
                                                            </div>
                                                        ))}
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    ))}
                                    {/* Mesas sin sección asignada */}
                                    {mapath.localidadespecica.some(f => f.Mesas.some(m => !secciones[m.mesa])) && (
                                        <div>
                                            {mapath.localidadespecica.map((fila, fi) => {
                                                const mds = ordenarMesas(fila.Mesas.filter(m => !secciones[m.mesa]), orden)
                                                if (!mds.length) return null
                                                return (
                                                    <div key={fi} className="d-flex mb-1">
                                                        {mds.map((mesa, mi) => (
                                                            <div key={mi}>
                                                                <MesasView status={mesa.asientos.length} text={mesa.mesa} list={mesa.asientos} />
                                                            </div>
                                                        ))}
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    )}
                                </div>
                            ) : (
                                /* ── Vista normal sin secciones ── */
                                mapath.localidadespecica.map((e, index) => (
                                    <div className='d-flex PX-1 align-items-center' key={index}>
                                        <div className='d-flex pb-2'>
                                            {e.Mesas.length > 0 && ordenarMesas(e.Mesas, orden).map((mesa, i) => (
                                                <div key={i}>
                                                    <MesasView status={mesa.asientos.length} text={mesa.mesa} list={mesa.asientos} />
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))
                            )
                        )}
                    </div>
                    )
                })() : ''}
            </div>
        </div>
    )
}