import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate, useParams } from "react-router-dom"
import { clienteInfo } from "utils/DatosUsuarioLocalStorag";

import MaterialReactTable from 'material-react-table';
import SweetAlert from 'react-bootstrap-sweetalert';
import { useSocket } from '../../../hook/socket'
import { AxioBoleteria, boleteriaAxios, mikroAxios } from "utils/index";
import MesasViews from "../Mesas/Plantillas/indice";
import { SillasView } from "./SillasView.js"
import { logWithCallback } from "utilsstile.js/style";
import { displayMesaNombre } from "utils/constantes";
import MoverCortesias from "./MoverCortesias";
import { esCortesia } from "./moverCortesiasUtil";
const EventoStandView = () => {
    let { id } = useParams()
    let usehistory = useNavigate()
    let useradmin = clienteInfo()
    const [alert, setAlert] = useState(null)
    const [espacio, setEspacio] = useState([])
    const [items, setItem] = useState([])
    const [global, setGobal] = useState([])
    const [activeTab, setActiveTab] = useState("PRECIOS");
    const { connected, emit, on } = useSocket();
    // Mover cortesias de silla (solo admin)
    const esAdminMover = ["admin", "super_admin"].includes(String(useradmin?.perfil || "").trim().toLowerCase())
    const [moverAbierto, setMoverAbierto] = useState(false)
    const [moverInicial, setMoverInicial] = useState(null)

    // ── Secciones ──
    const [localidades, setLocalidades] = useState([])
    const [modoSecciones, setModoSecciones] = useState(false)
    const [seccionActual, setSeccionActual] = useState('')
    const [mesasSecciones, setMesasSecciones] = useState({})
    // Orden visual de mesas dentro de su fila (no altera identidad, solo el orden en que se muestran).
    const [mesasOrden, setMesasOrden] = useState({})

    const PALETA_SECCIONES = ['#c0392b', '#2471a3', '#1e8449', '#d35400', '#7d3c98', '#117a65']
    const PALETA_FONDO    = ['#fce8e8', '#e8f0fc', '#e8fce8', '#fdf5e8', '#f3e8fc', '#e8fcf8']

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

    // Ordena las mesas de una fila según mesasOrden; las que no tienen orden asignado
    // conservan su posición original (por índice) como respaldo.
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
        const existing = getSecciones(el)
        setMesasSecciones(existing)
        setMesasOrden(getOrden(el))
        setSeccionActual('')
        setModoSecciones(prev => !(prev && activeTab === el.nombre))
    }

    function toggleMesaSeccion(mesaNombre) {
        if (!seccionActual.trim()) return
        setMesasSecciones(prev => {
            const n = { ...prev }
            if (n[mesaNombre] === seccionActual) delete n[mesaNombre]
            else n[mesaNombre] = seccionActual
            return n
        })
    }

    async function guardarSeccionesAdmin(el) {
        try {
            const ld = localidades.find(l => l.nombre === el.nombre)
            if (!ld) return
            let ma = {}
            try { ma = JSON.parse(ld.mesas_array || '{}') } catch (_) {}
            ma.secciones = mesasSecciones
            ma.orden = mesasOrden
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

    useEffect(() => {
        on("stand", (msg) => {
            logWithCallback("📩", msg)
            Evento()
        });
    }, []);

    async function Evento() {
        try {
            let { data } = await boleteriaAxios.get("Boleteria/ListaPreciosLocalidades/" + id)

            const cargar = data.data
            const { data: precio } = await AxioBoleteria.get("ListaPreciosLocalidades/" + id)
            if (cargar) {
                let datos = [...cargar]

                await cargarlocalidad(datos, precio)

            }
        } catch (error) {
            //dispatch(setToastes({ show: true, message: 'Hubo un error en el procceso', color: 'bg-danger', estado: 'Error' }))
        }
    }
    async function cargarlocalidad(datos, precio) {
        try {
            const { data: espacios } = await AxioBoleteria.get("/api/v1/listar_espacios")
            let infoes = espacios.data.filter((e) => e.nombre == datos[0].lugarConcierto)
            const { data: disponibles } = await AxioBoleteria.get("/api/v1/listar_localidades_id_espacio_descripcion/" + datos[0].id_espacio)
            const { data: dat } = await AxioBoleteria.get("api/v1/listar_localidades/")
            let listo = dat.data.filter(e => e.id_espacio == datos[0].id_espacio)
            setLocalidades(listo)
            const espacioBase = infoes[0] || null
            let filtros = disponibles.data
                .filter(e => {
                    if (!espacioBase) {
                        return e.id_espacio == datos[0].id_espacio
                    }
                    return e.id_espacio == espacioBase.id && e.espacio == espacioBase.nombre
                })
                .map(el => {
                    const nombre = listo.filter(e => e.id == el.id_localidades)[0].nombre || ''
                    return { ...el, nombreLocalidad: nombre }
                })
            logWithCallback({
                modulo: "EventoStand.cargarlocalidad",
                evento: id,
                lugarConcierto: datos[0].lugarConcierto,
                espacioEncontrado: espacioBase ? espacioBase.nombre : null,
                totalRegistros: filtros.length,
                sillasSinId: filtros.filter((item) => (item.id ?? item.idsilla ?? item.id_silla) == null).length,
            }, "info")
            if (filtros.length === 0) {
                setItem([])
                setGobal([])
                setEspacio([])
                return
            }
            setItem(filtros)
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
            if (!acumuladorPorNombres) return
            const resultado = Object.entries(acumuladorPorNombres).map(([nombreMesa, cantidad]) => {
                let id = Object.values(agrupadoPorLocalidadess).find(el => el.localidad == nombreMesa)
                return { nombreMesa, cantidad, localidad: id.id_localidades, espacio: id.id_espacio, typo: id.typo };
            });
            setGobal(resultado)
            if (resultado.length > 0) {
                setActiveTab(resultado[0].nombreMesa)
            }
            const arrayMesas = Object.entries(acumuladorPorNombre).map(([nombreMesa, cantidad]) => {
                return { nombreMesa, cantidad };
            });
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
                                silla: x.silla, estado: x.estado, idsilla: x.id ?? x.idsilla ?? x.id_silla ?? null, cedula: x.cedula, id_registraCompra: x.id_registraCompra
                            })
                        })
                    } else if (filtros.find(e => e.nombreLocalidad == elm.nombreMesa && e.typo == "correlativo")) {
                        nuevoObjeto = [{ total: filtros.filter(e => e.nombreLocalidad == elm.nombreMesa).length }]
                    } else {
                        filtros.filter(f => f.nombreLocalidad == elm.nombreMesa).forEach(x => {
                            if (!nuevoObjeto.some(e => e.fila == x.fila)) {
                                nuevoObjeto.push({ fila: x.fila, asientos: [{ silla: x.silla, estado: x.estado, idsilla: x.id ?? x.idsilla ?? x.id_silla ?? null, cedula: x.cedula, id_registraCompra: x.id_registraCompra }] })
                            }
                            else {
                                let indixe = nuevoObjeto.findIndex(e => e.fila == x.fila)
                                nuevoObjeto[indixe].asientos.push({
                                    silla: x.silla, estado: x.estado, idsilla: x.id ?? x.idsilla ?? x.id_silla ?? null, cedula: x.cedula, id_registraCompra: x.id_registraCompra
                                })
                            }
                        })
                    }
                }
                localidas.push({ nombre: elm.nombreMesa, localidad: nuevoObjeto, typo: filtros.filter(e => e.nombreLocalidad == elm.nombreMesa)[0].typo })
            })
            setEspacio(localidas)
        } catch (error) {
            logWithCallback({
                modulo: "EventoStand.cargarlocalidad.error",
                evento: id,
                error,
            }, "error")
        }
    }
    // Clic en una cortesia (ocupada con nombre y SIN compra): el admin la puede mover a otra silla libre
    const sillaDe = (idSilla) => items.find((it) => Number(it.id ?? it.idsilla ?? it.id_silla) === Number(idSilla))
    const esSillaMovible = (idSilla) => { const it = sillaDe(idSilla); return !!it && esCortesia(it) }
    const abrirMoverDesde = (idSilla) => {
        const it = sillaDe(idSilla)
        if (!it) return
        setMoverInicial({ idLocalidad: it.id_localidades, idSilla })
        setMoverAbierto(true)
    }
    const succesLimit = (me, datos, cedulas, estado, id_registraCompra) => {
        if (useradmin.perfil === 'suscriptores') return;
        
        // Bloquear edición si la silla tiene cédula (está comprada por un cliente)
        if (cedulas && String(cedulas).trim() !== "") {
            setAlert(
                <SweetAlert
                    warning
                    style={{ display: "block", marginTop: "-100px" }}
                    title="No permitido"
                    onConfirm={() => setAlert(null)}
                    confirmBtnText="Aceptar"
                    confirmBtnBsStyle="warning"
                >
                    No puedes editar esta silla. Está ocupada por un cliente.
                </SweetAlert>
            );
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
                    Actualizar({ params: [me], estado: 'Disponible' });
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
                                Actualizar({ params: [me], estado: 'Disponible' });
                                setAlert(null)
                            }}
                        >
                            Disponible
                        </button>
                        <button
                            className="btn btn-danger"
                            onClick={() => {
                                Actualizar({ params: [me], estado: 'Ocupado' });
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
    }
    function Actualizar({ params, estado, cedula, detalle }) {
        $.ajax({
            //   url: 'https://api.t-ickets.com/mikroti/Boleteria/item_localidad',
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
            success: function (res) {
                $.alert('Comentario enviado correctamente.');

                //  window.location.reload();
            },
            error: function () {
                $.alert('Error al enviar el comentario.');
            }
        });
    }
    useEffect(() => {
        Evento()
    }, [])
    return (<div>
        {alert}
        {esAdminMover && (
            <MoverCortesias abierto={moverAbierto} inicial={moverInicial} items={items} localidades={global.filter((g) => g.typo !== "correlativo")}
                onClose={() => setMoverAbierto(false)} onMovido={() => Evento()} />
        )}
        <div className="tab-pane active" id="localidades">
            <p className="d-none">Estado: {connected ? "🟢 Conectado" : "🔴 Desconectado"}</p>
            {esAdminMover && global.some((g) => g.typo !== "correlativo") && (
                <div className="mb-2 text-end">
                    <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => { setMoverInicial(null); setMoverAbierto(true) }}>
                        Mover cortesías
                    </button>
                </div>
            )}
            {/* Localidades Nav Tabs */}
            <ul className="nav nav-tabs mb-3">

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
            <div className="tab-content">
                {/* PRECIOS */}

                {/* Localidad Mesas/Fila/Correlativo */}
                {espacio.map((el, ind) => {
                    const secciones = getSecciones(el)
                    const seccionesUnicas = [...new Set(Object.values(secciones))].filter(Boolean)
                    return (
                    <div
                        key={ind}
                        className={`tab-pane fade ${activeTab === el.nombre ? "show active" : ""}`}
                        id={el.nombre}
                    >
                        {/* ── Botón Seccionar (solo para mesas) ── */}
                        {el.typo === 'mesa' && (
                            <button
                                className={`btn btn-sm mb-2 ${modoSecciones && activeTab === el.nombre ? 'btn-warning' : 'btn-outline-secondary'}`}
                                onClick={() => abrirEditorSecciones(el)}
                            >
                                {modoSecciones && activeTab === el.nombre ? 'Cerrar editor de secciones' : '⊞ Seccionar mesas'}
                            </button>
                        )}

                        {/* ── Panel editor de secciones ── */}
                        {el.typo === 'mesa' && modoSecciones && activeTab === el.nombre && (
                            <div className="card border-warning mb-3">
                                <div className="card-body p-2">
                                    <div className="d-flex align-items-center flex-wrap gap-2 mb-2">
                                        <strong className="small">Sección activa:</strong>
                                        <input
                                            type="text"
                                            className="form-control form-control-sm"
                                            style={{ width: '160px' }}
                                            value={seccionActual}
                                            onChange={e => setSeccionActual(e.target.value)}
                                            placeholder="Ej: Bloque A"
                                        />
                                        <button className="btn btn-sm btn-success" onClick={() => guardarSeccionesAdmin(el)}>
                                            Guardar secciones
                                        </button>
                                        <button className="btn btn-sm btn-outline-danger" onClick={() => { setModoSecciones(false); setMesasSecciones({}) }}>
                                            Cancelar
                                        </button>
                                    </div>
                                    <small className="text-muted d-block mb-2">
                                        Escribe el nombre de la sección y haz clic en las mesas. Clic de nuevo en la misma mesa para quitarla.
                                    </small>
                                    {/* Leyenda de colores */}
                                    <div className="mb-2">
                                        {[...new Set(Object.values(mesasSecciones))].map((sec, si) => (
                                            <span key={sec} className="badge me-1" style={{ backgroundColor: PALETA_SECCIONES[si % PALETA_SECCIONES.length] }}>
                                                {sec}
                                            </span>
                                        ))}
                                    </div>
                                    {/* Grilla de mesas para asignar sección */}
                                    <small className="text-muted d-block mb-2">
                                        Usa ◀ ▶ para cambiar el orden en que se muestran las mesas de una fila.
                                    </small>
                                    {el.localidad.map((fila, fi) => {
                                        const mesasOrdenadas = ordenarMesas(fila.Mesas, mesasOrden)
                                        return (
                                        <div key={fi} className="d-flex flex-wrap mb-1">
                                            {mesasOrdenadas.map((mesa, mi) => {
                                                const sec = mesasSecciones[mesa.mesa]
                                                const si = [...new Set(Object.values(mesasSecciones))].indexOf(sec)
                                                return (
                                                    <div key={mi} className="d-flex flex-column align-items-center me-1 mb-1">
                                                        <button
                                                            className="btn btn-sm me-1 mb-1"
                                                            style={{
                                                                backgroundColor: sec ? PALETA_SECCIONES[si % PALETA_SECCIONES.length] : '#ddd',
                                                                color: sec ? 'white' : '#444',
                                                                width: '52px', fontSize: '0.65rem',
                                                                padding: '2px 0', border: 'none'
                                                            }}
                                                            onClick={() => toggleMesaSeccion(mesa.mesa)}
                                                        >
                                                            <div>{displayMesaNombre(mesa.mesa)}</div>
                                                            {sec && <div style={{ fontSize: '0.55rem', lineHeight: 1 }}>{sec}</div>}
                                                        </button>
                                                        <div className="d-flex" style={{ gap: '4px' }}>
                                                            <button
                                                                className="btn btn-sm btn-link p-0"
                                                                disabled={mi === 0}
                                                                onClick={() => moverMesaOrden(fila.Mesas, mesa.mesa, -1)}
                                                                title="Mover a la izquierda"
                                                            >◀</button>
                                                            <button
                                                                className="btn btn-sm btn-link p-0"
                                                                disabled={mi === mesasOrdenadas.length - 1}
                                                                onClick={() => moverMesaOrden(fila.Mesas, mesa.mesa, 1)}
                                                                title="Mover a la derecha"
                                                            >▶</button>
                                                        </div>
                                                    </div>
                                                )
                                            })}
                                        </div>
                                        )
                                    })}
                                </div>
                            </div>
                        )}

                        {el.typo === 'mesa' && seccionesUnicas.length > 0 && (() => {
                            const orden = getOrden(el)
                            return (
                            <div className="d-flex gap-3 flex-wrap align-items-start">
                                {seccionesUnicas.map((sec, si) => (
                                    <div key={sec} style={{ border: '2px solid #444', borderRadius: '10px', padding: '10px', marginBottom: '8px', background: PALETA_FONDO[si % PALETA_FONDO.length] }}>
                                        <div style={{ textAlign: 'center', fontWeight: 'bold', marginBottom: '8px', fontSize: '0.9rem', letterSpacing: '0.5px' }}>{sec}</div>
                                        {el.localidad.map((fila, fi) => {
                                            const mds = ordenarMesas(fila.Mesas.filter(m => secciones[m.mesa] === sec), orden)
                                            if (!mds.length) return null
                                            return (
                                                <div key={fi} className="d-flex mb-1">
                                                    {mds.map((mesa, mi) => (
                                                        <div key={mi}>
                                                            <MesasViews setMapa={() => Evento()} status={mesa.asientos.length} text={mesa.mesa} list={mesa.asientos} />
                                                        </div>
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
                                                        <div key={mi}>
                                                            <MesasViews setMapa={() => Evento()} status={mesa.asientos.length} text={mesa.mesa} list={mesa.asientos} />
                                                        </div>
                                                    ))}
                                                </div>
                                            )
                                        })}
                                    </div>
                                )}
                            </div>
                            )
                        })()}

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
                                                    />
                                                </div>
                                            ))}
                                    </div>
                                </div>
                            ))}
                        {el.typo === 'fila' &&
                            el.localidad.map((e, i) => (
                                <div className="d-flex flex-row justify-content-around px-3 p-1" key={"lista" + i}>
                                    <span>
                                        <div className="d-flex mx-1 bg-primary text-white justify-content-center align-items-center rounded-5" style={{ height: '25px', width: '25px' }}>
                                            <span style={{ fontSize: '0.5em' }}>{e.fila}</span>
                                        </div>
                                    </span>
                                    <div className="d-flex ml-3 flex-row px-1 j align-items-stretch" style={{ width: '100%' }}>
                                        <SillasView
                                            mapa={e}
                                            succesLimit={succesLimit}
                                            onCortesia={esAdminMover ? abrirMoverDesde : undefined}
                                            esMovible={esAdminMover ? esSillaMovible : undefined}
                                        />
                                    </div>
                                </div>
                            ))}
                        {el.typo === 'correlativo' && <div>Aforo {el.localidad[0].total}</div>}
                    </div>
                    )
                })}
            </div>
            <div className="tab-content">
                <div className={`tab-pane fade ${activeTab === "PRECIOS" ? "show active" : ""}`} id="PRECIOS">
                    {espacio.length > 0 && espacio.map((el, ind) => (
                        <div
                            key={ind}
                            className={`tab-pane fade ${activeTab === el.nombre ? "show active" : ""}`}
                            id={el.nombre}
                        >
                            {el.typo === 'mesa' &&
                                el.localidad.map((e, index) => (
                                    <div className="d-flex align-items-center mb-2" key={index}>
                                        <div className="d-flex pb-2">
                                            {e.Mesas.length > 0 &&
                                                e.Mesas.map((mesa, i) => (
                                                    <div key={i}>
                                                        <MesasViews
                                                            setMapa={() => console.log("activeTab")}
                                                            status={mesa.asientos.length}
                                                            text={mesa.mesa}
                                                            list={mesa.asientos}
                                                        />
                                                    </div>
                                                ))}
                                        </div>
                                    </div>
                                ))}
                            {el.typo === 'fila' &&
                                el.localidad.map((e, i) => (
                                    <div className="d-flex flex-row justify-content-around px-3 p-1" key={"lista" + i}>
                                        <span>
                                            <div className="d-flex mx-1 bg-primary text-white justify-content-center align-items-center rounded-5" style={{ height: '25px', width: '25px' }}>
                                                <span style={{ fontSize: '0.5em' }}>{e.fila}</span>
                                            </div>
                                        </span>
                                        <div className="d-flex ml-3 flex-row px-1 j align-items-stretch" style={{ width: '100%' }}>
                                            {e.asientos.map((silla, index) => {
                                                let numero = String(silla.silla).split("-")[2];
                                                return (
                                                    <div key={"silla" + index} className={`d-flex  ${silla.estado == "none" ? "bg-none" : "bg-success"}   rounded-5 text-center  justify-content-center align-items-center `}
                                                        style={{ height: '30px', width: '30px', marginLeft: '1px' }} >
                                                        {silla.estado !== "none" && (<div className={'px-3 ' + silla.silla + 'd-flex   text-white justify-content-center  '} >
                                                            <div className="d-flex justify-content-center">
                                                                <span style={{ fontSize: '0.7em' }}>    {numero} </span>
                                                            </div>
                                                        </div>)}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ))}
                            {el.typo === 'correlativo' && <div>Aforo {el.localidad[0].total}</div>}
                        </div>
                    ))}
                </div>
                <div className={`tab-pane fade ${activeTab === "disponible" ? "show active" : ""}`}>
                    <MaterialReactTable
                        columns={[
                            {
                                accessorKey: "concierto",
                                header: "EVENTO",
                                size: 50
                            },
                            {
                                accessorKey: "silla",
                                header: "Numero",
                                size: 50
                            },

                            {
                                accessorKey: "nombreLocalidad",
                                header: "localidad",

                                size: 50
                            },
                            {
                                accessorKey: "id_registraCompra",
                                header: "referencia",
                                sixe: 30
                            },
                            {
                                accessorKey: "cedula",
                                header: "usuario",
                                sixe: 30
                            },
                            {
                                accessorKey: "estado",
                                header: "Estado",
                                sixe: 15
                            },

                        ]}
                        data={items.filter(el => el.estado != "none")}
                        muiTableProps={{ sx: { tableLayout: 'flex' } }}
                        initialState={{
                            columnVisibility: { ciudad: false, concierto: false, protocol: false, link: false, qr: false }
                        }}
                        muiTableBodyProps={{
                            sx: { columnVisibility: { nombre: false } }
                        }}

                        positionToolbarAlertBanner="bottom"
                        displayColumnDefOptions={{
                            'mrt-row-numbers': { enableHiding: true }
                        }}

                    />
                </div>
            </div>
        </div>

    </div>)
}

export default EventoStandView