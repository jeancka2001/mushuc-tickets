import { Form } from "react-bootstrap"
import { ProvinciasMap } from "utils/Mapassvg"
import { useState, useEffect, useMemo } from "react"
import { cargarMapa, guardarMapar, eliminaMapa, editarMapa, cargarMapaCustom, guardarMapaCustom, editarMapaCustom, eliminarMapaCustom } from "utils/MapaQuery"
import SweetAlert from "react-bootstrap-sweetalert";
import { useDispatch } from "react-redux"
import { setToastes } from "StoreRedux/Slice/ToastSlice"
import { logWithCallback } from "utilsstile.js/style";
const OpctionLocalidadView = (props) => {
        const { localidaname, datalocalidad, SetDataloca } = props
        let usedispatch = useDispatch()
        const [ciudadname, setCiudad] = useState([])
        const [provincia, setProvincia] = useState("")
        const [mapaselet, setMapaselec] = useState("")
        const [alert, setAlert] = useState(null);
        const [mapaRegstro, setMaparegistro] = useState({
                id: "",
                localidad: [],
                nombre_espacio: "",
                nombre_mapa: "",
                pathmap: []
        })
        const [customTemplates, setCustomTemplates] = useState([])
        // Filtro por provincia SOLO para "Mapas subidos" -- separado del filtro
        // de la grilla de mapas hardcodeados (HandelProvincia/isotope) porque
        // esos usan el catalogo fijo ProvinciasMap, mientras que un mapa subido
        // puede tener cualquier provincia que el admin haya escrito al cargarlo.
        const [filtroProvinciaCustom, setFiltroProvinciaCustom] = useState("")
        const provinciasCustomDisponibles = useMemo(
                () => [...new Set(customTemplates.map((t) => t.provincia).filter(Boolean))].sort(),
                [customTemplates]
        )
        const customTemplatesFiltrados = useMemo(
                () => filtroProvinciaCustom ? customTemplates.filter((t) => t.provincia === filtroProvinciaCustom) : customTemplates,
                [customTemplates, filtroProvinciaCustom]
        )
        const [selectedCustomId, setSelectedCustomId] = useState(null)
        const [selectedCustomTemplate, setSelectedCustomTemplate] = useState(null)
        const [customMapaRegistro, setCustomMapaRegistro] = useState({ id: '', nombre_mapa: '', svg_content: '' })
        const [isCustomSelected, setIsCustomSelected] = useState(false)
        async function getMapa() {
                try {
                        // Las 2 consultas son independientes -- antes se pedian una por una
                        // con await secuencial (2 round-trips en serie), lo que hacia mas
                        // lenta la carga de esta pantalla cuantos mas mapas hubiera guardados.
                        // Promise.all las dispara juntas.
                        const [mapas, customResp] = await Promise.all([cargarMapa(), cargarMapaCustom()])
                        let datos = mapas.data.filter((e) => e.nombre_espacio == localidaname.nombre)

                        const allCustom = customResp?.data || []
                        setCustomTemplates(allCustom.filter((e) => !e.nombre_espacio || e.nombre_espacio === ''))

                        // Custom tiene prioridad sobre regular (puede haber datos legacy con ambos)
                        const assignedCustom = allCustom.filter((e) => e.nombre_espacio == localidaname.nombre)
                        if (assignedCustom.length > 0) {
                                setCustomMapaRegistro({ ...assignedCustom[0] })
                                setSelectedCustomId(assignedCustom[0].id)
                                setSelectedCustomTemplate({ ...assignedCustom[0] })
                                setIsCustomSelected(true)
                                $('[href*="mapa"]').removeClass('d-none');
                        } else if (datos.length > 0) {
                                setMaparegistro({ ...datos[0] })
                                filterNames(datos[0].nombre_mapa.split("-")[0])
                                setMapaselec(datos[0].nombre_mapa.split("-")[0])
                                $('[href*="mapa"]').removeClass('d-none');
                                $("#" + datos[0].nombre_mapa).addClass("seleccionmap")
                        } else {
                                setMaparegistro({
                                        id: "",
                                        localidad: [],
                                        nombre_espacio: "",
                                        nombre_mapa: "",
                                        pathmap: []
                                })
                                setCustomMapaRegistro({ id: '', nombre_mapa: '', svg_content: '' })
                                $('[href*="mapa"]').addClass('d-none');
                        }
                } catch (error) {
                        logWithCallback(error)
                }
        }
        function HandelProvincia(e) {
                let Valor = []
                let provincias = e.value ? "." + e.value : ""
                let NewArrai = ProvinciasMap.filter((f) => f.provincia === e.value)
                setProvincia(provincias)
                $('.grid').isotope({
                        filter: provincias
                });
                NewArrai.length > 0 ? NewArrai[0].mapas.map((e) => {
                        if (Valor.findIndex(pd => pd.ciudad === e.ciudad) === -1) {
                                Valor.push({ ciudad: e.ciudad })
                        }
                }) : []
                setCiudad(Valor)
        }
        function HandelCiudad(e) {
                let ciudad = e.value ? "." + e.value : provincia
                //setVoter(ciudad)
                $('.grid').isotope({
                        filter: ciudad
                });
        }
        const filterNames = (nombre) => {
                $('.grid').isotope({
                        filter: function () {
                                var name = $(this).find('.nombre').text();
                                
                                return (name.indexOf(nombre.toLowerCase()) > -1);
                        }
                })
        };
        const GuardarSeleccion = async () => {
                if (!mapaselet && !selectedCustomId) {
                        return
                }
                if (isCustomSelected && selectedCustomId) {
                        const valores = {
                                mapasvg: selectedCustomTemplate.nombre_mapa,
                                nombre_espacio: localidaname.nombre,
                                svg_content: selectedCustomTemplate.svg_content,
                                // Se propaga tambien a la copia del espacio -- asi cada fila
                                // queda autocontenida (no depende de que la plantilla original
                                // siga existiendo) y puede mostrar una miniatura con colores
                                // reales mas adelante si hiciera falta.
                                svg_original: selectedCustomTemplate.svg_original || selectedCustomTemplate.svg_content,
                                pathmap: JSON.stringify([]),
                                localidad: JSON.stringify([]),
                        }
                        try {
                                // Eliminar mapa regular anterior si existe para evitar conflicto de prioridad
                                if (mapaRegstro.id !== '') {
                                        try { await eliminaMapa(mapaRegstro.id) } catch (_) {}
                                }
                                if (customMapaRegistro.id === '') {
                                        let datos = await guardarMapaCustom(valores)
                                        if (datos.success) {
                                                usedispatch(setToastes({ show: true, message: 'Asignacion de localidades Guardadas correctamente', color: 'bg-success', estado: 'Datos Guardado' }))
                                                await getMapa()
                                                SetDataloca({ typo: '', nombre: '', description: '', id: '', array: '' })
                                                window.location.reload()
                                                hideAlert()
                                        } else {
                                                usedispatch(setToastes({ show: true, message: 'Hubo un error', color: 'bg-danger', estado: 'No se Guardo el mapa' }))
                                        }
                                        hideAlert()
                                } else {
                                        // Antes se mostraba "Actualizada correctamente" y se recargaba
                                        // la pagina SIN revisar la respuesta del servicio -- si
                                        // editarMapaCustom fallaba (ver catch generico en
                                        // utils/MapaQuery/index.js, que devuelve {success:false} sin
                                        // tirar excepcion), el admin igual veia el mensaje de exito y
                                        // no habia forma de notar que en realidad no se guardo nada.
                                        const datos = await editarMapaCustom({ ...valores, id: '' + customMapaRegistro.id })
                                        if (datos?.success) {
                                                usedispatch(setToastes({ show: true, message: 'Asignacion de localidades Actualizada correctamente', color: 'bg-success', estado: 'Datos Actualizados' }))
                                                await getMapa()
                                                hideAlert()
                                                SetDataloca({ typo: '', nombre: '', description: '', id: '', array: '' })
                                                window.location.reload()
                                        } else {
                                                usedispatch(setToastes({ show: true, message: datos?.message || 'No se pudo actualizar el mapa', color: 'bg-danger', estado: 'Hubo un error' }))
                                                hideAlert()
                                        }
                                }
                        } catch (error) {
                                usedispatch(setToastes({ show: true, message: 'No se pudo completar la accción', color: 'bg-danger', estado: 'Hubo un error' }))
                                hideAlert()
                        }
                        return
                }
                let valores = {
                        "mapasvg": mapaselet + "-" + Math.random().toString(36).slice(-10),
                        "nombre_espacio": localidaname.nombre,
                        "pathmap": JSON.stringify([]),
                        "localidad": JSON.stringify([]),
                }
                try {
                        // Eliminar mapa custom anterior si existe para evitar conflicto de prioridad
                        if (customMapaRegistro.id !== '') {
                                try { await eliminarMapaCustom(customMapaRegistro.id) } catch (_) {}
                        }
                        if (mapaRegstro.id == '') {
                                let datos = await guardarMapar(valores)
                                if (datos.success) {
                                        usedispatch(setToastes({ show: true, message: 'Asignacion de localidades Guardadas correctamente', color: 'bg-success', estado: 'Datos Guardado' }))
                                        await getMapa()
                                        SetDataloca({
                                                typo: '',
                                                nombre: '',
                                                description: '',
                                                id: '',
                                                array: ''
                                        })
                                        //$('[href*="mapa"]').removeClass('d-none');
                                        window.location.reload()
                                        hideAlert()
                                }
                                else
                                        usedispatch(setToastes({ show: true, message: 'Hubo un error', color: 'bg-danger', estado: 'No se Guardo el mapa' }))
                                hideAlert()

                        }
                        else {
                                // Mismo caso que editarMapaCustom: revisar la respuesta antes de
                                // avisar "Actualizada correctamente" y recargar la pagina.
                                const updatedatos = await editarMapa({ ...valores, id: "" + mapaRegstro.id })
                                if (updatedatos?.success) {
                                        usedispatch(setToastes({ show: true, message: 'Asignacion de localidades Actualizada correctamente', color: 'bg-success', estado: 'Datos Actualizados' }))
                                        await getMapa()
                                        hideAlert()
                                        SetDataloca({
                                                typo: '',
                                                nombre: '',
                                                description: '',
                                                id: '',
                                                array: ''
                                        })
                                        window.location.reload()
                                } else {
                                        usedispatch(setToastes({ show: true, message: updatedatos?.message || 'No se pudo actualizar el mapa', color: 'bg-danger', estado: 'Hubo un error' }))
                                        hideAlert()
                                }
                        }
                } catch (error) {

                        usedispatch(setToastes({ show: true, message: 'No se pudo completar la accción', color: 'bg-danger', estado: 'Hubo un error' }))
                        hideAlert()
                }

        }
        const EliminarMapados = async () => {
                try {
                        if (isCustomSelected && customMapaRegistro.id !== '') {
                                await eliminarMapaCustom(customMapaRegistro.id)
                        } else {
                                let eliminar = await eliminaMapa(mapaRegstro.id)
                        }
                        await getMapa()
                        hideAlert()
                        setMapaselec("")
                        setSelectedCustomId(null)
                        setIsCustomSelected(false)
                        setSelectedCustomTemplate(null)
                        filterNames("e")
                } catch (error) {

                        usedispatch(setToastes({ show: true, message: 'No se pudo completar la accción', color: 'bg-danger', estado: 'Hubo un error' }))

                        hideAlert()
                }

        }
        useEffect(() => {
                (async () => {
                        await getMapa()
                })()

        }, [localidaname])
        const AlerGuarda = () => {
                setAlert(
                        <SweetAlert
                                warning
                                style={{ display: "block", marginTop: "-100px" }}
                                title="Confirmar"
                                onConfirm={() => GuardarSeleccion()}
                                onCancel={() => hideAlert()}
                                confirmBtnBsStyle="success"
                                cancelBtnBsStyle="danger"
                                confirmBtnText={"Si, Guardar"}
                                cancelBtnText="Cancelar"

                                closeAnim={{ name: 'hideSweetAlert', duration: 500 }}
                                showCancel
                        >
                                Estas seguro de {(mapaRegstro.id !== '' || customMapaRegistro.id !== '') ? "Actualizar ,perderas el registro anterior" : "guardar la Selecccion del mapa"}
                        </SweetAlert>
                );
        };
        const Elimna = () => {
                setAlert(
                        <SweetAlert
                                warning
                                style={{ display: "block", marginTop: "-100px" }}
                                title="Confirmar"
                                onConfirm={() => EliminarMapados()}
                                onCancel={() => hideAlert()}
                                confirmBtnBsStyle="success"
                                cancelBtnBsStyle="danger"
                                confirmBtnText="Si, Elimniar"
                                cancelBtnText="Cancelar"

                                closeAnim={{ name: 'hideSweetAlert', duration: 500 }}
                                showCancel
                        >
                                Estas seguro de eliminar el mapa creado
                        </SweetAlert>
                );
        };
        const hideAlert = () => {
                setAlert(null);
        };
        return (
                <>
                        {alert}
                        <h4 className=" text-capitalize"> {mapaselet ? "Mapa Selecionado: " + mapaselet : (selectedCustomTemplate ? "Mapa Selecionado: " + selectedCustomTemplate.nombre_mapa : 'Lista de Mapas')} </h4>
                        <div className="row">

                                <div className="col-12" >
                                        <div className="d-flex flex-wrap"
                                        >
                                                <div>
                                                        <Form.Select className="form-control" name="provincia"
                                                                onChange={(e) => HandelProvincia(e.target)}
                                                        >
                                                                <option value={""}>Selecione una Provincias</option>
                                                                {ProvinciasMap.length > 0 ?
                                                                        ProvinciasMap.map((e, i) => {
                                                                                return (
                                                                                        <option key={"index" + i} value={e.provincia} >{e.provincia}</option>
                                                                                )
                                                                        })
                                                                        : ''
                                                                }
                                                        </Form.Select>
                                                </div>
                                                <div className=" px-3">

                                                        <Form.Select className="form-control" name="ciudad"
                                                                disabled={!(ciudadname.length > 0)}
                                                                onChange={(e) => HandelCiudad(e.target)}
                                                        >
                                                                <option value={""}>Seleccione una ciudad</option>
                                                                {ciudadname.length > 0 ?
                                                                        ciudadname.map((e, i) => {
                                                                                return (
                                                                                        <option key={"index" + i} value={e.ciudad} >{e.ciudad}</option>
                                                                                )

                                                                        }) : ''
                                                                }


                                                        </Form.Select>

                                                </div>
                                                <div className="col-4">
                                                        <Form.Control
                                                                placeholder="Ingrese nombre"
                                                                onChange={(e) => filterNames(e.target.value)}
                                                                type="text"
                                                        >

                                                        </Form.Control>

                                                </div>
                                                <div className="col-sm  d-flex flex-row"  >
                                                        <button className="btn btn-primary mx-3"
                                                                disabled={!(mapaselet || selectedCustomId)}
                                                                onClick={AlerGuarda}> {
                                                                        (!mapaRegstro.id && !customMapaRegistro.id) ? "Guardar" : "Actualizar"} </button>
                                                        {
                                                                (mapaRegstro.id || customMapaRegistro.id) ?
                                                                        <button className="btn btn-danger " onClick={Elimna} >Eliminar</button> : ''}
                                                </div>
                                        </div>


                                </div>
                                <div className="col-12  pt-3">
                                        <div className="grid d-flex flex-wrap">
                                                {
                                                        ProvinciasMap.length > 0 ?
                                                                ProvinciasMap.map((provincias, i) =>
                                                                        provincias.mapas.length > 0 ?
                                                                                provincias.mapas.map((mapa, i) => {
                                                                                        return (
                                                                                                <div id={mapa.nombre}
                                                                                                        onClick={() => { setMapaselec(mapa.nombre); setSelectedCustomId(null); setIsCustomSelected(false); setSelectedCustomTemplate(null) }}
                                                                                                        className={"border rounded-2 text-center   m-3 esquema grid-item element-item transition justify-content-center  " + mapa.ciudad + " " + provincias.provincia} key={"pla" + i} style={{ width: "200px", height: '250px' }} >

                                                                                                        <h4 className="nombre text-capitalize d-none " style={{ fontSize: '0.9em' }} >{mapa.nombre}</h4>
                                                                                                        <div style={{ alignItems: 'stretch', lineHeight: '1', fontSize: '0.9em' }} >
                                                                                                                <h4 className="nombre text-capitalize pb-0 pt-2 " style={{ fontSize: '1.0em' }}


                                                                                                                >{mapa.nombre}</h4>
                                                                                                                <span className="text-capitalize " style={{ fontSize: '1.2em' }} >

                                                                                                                        {mapa.ciudad}
                                                                                                                </span>
                                                                                                        </div>

                                                                                                        <div >{mapa.plantilla}</div>

                                                                                                </div>

                                                                                        )
                                                                                }) : ''

                                                                )
                                                                : ''
                                                }
                                        </div>



                                </div>
                                {customTemplates.length > 0 && (
                                        <div className="col-12 pt-3">
                                                <h5>Mapas subidos</h5>
                                                {provinciasCustomDisponibles.length > 0 && (
                                                        <div className="mb-2" style={{ maxWidth: '260px' }}>
                                                                <Form.Select
                                                                        className="form-control form-control-sm"
                                                                        value={filtroProvinciaCustom}
                                                                        onChange={(e) => setFiltroProvinciaCustom(e.target.value)}
                                                                >
                                                                        <option value="">Todas las provincias</option>
                                                                        {provinciasCustomDisponibles.map((p) => (
                                                                                <option key={p} value={p}>{p}</option>
                                                                        ))}
                                                                </Form.Select>
                                                        </div>
                                                )}
                                                <div className="d-flex flex-wrap">
                                                        {customTemplatesFiltrados.map((tpl) => (
                                                                <div
                                                                        key={tpl.id}
                                                                        onClick={() => { setSelectedCustomId(tpl.id); setSelectedCustomTemplate(tpl); setIsCustomSelected(true); setMapaselec(''); $('.seleccionmap').removeClass('seleccionmap') }}
                                                                        className={`border rounded-2 text-center m-3 transition justify-content-center ${selectedCustomId === tpl.id ? 'seleccionmap' : 'esquema'}`}
                                                                        style={{ width: '200px', height: '250px', cursor: 'pointer', borderColor: selectedCustomId === tpl.id ? '#198754' : undefined, borderWidth: selectedCustomId === tpl.id ? '3px' : undefined, overflow: 'hidden' }}
                                                                >
                                                                        <div style={{ lineHeight: '1', fontSize: '0.9em' }}>
                                                                                <h4 className="text-capitalize pb-0 pt-1" style={{ fontSize: '1.0em' }}>{tpl.nombre_mapa}</h4>
                                                                                <span style={{ fontSize: '0.75em', color: '#666' }}>
                                                                                        {tpl.ciudad || tpl.provincia ? [tpl.ciudad, tpl.provincia].filter(Boolean).join(', ') : 'Personalizado'}
                                                                                </span>
                                                                        </div>
                                                                        <div style={{ width: '100%', height: '185px', overflow: 'hidden' }}
                                                                                // svg_content ya tiene la clase "none" (isvg.css la fuerza a
                                                                                // gris, pensado para la pantalla de diseño). Para la miniatura
                                                                                // se usa svg_original (colores reales); si el mapa se guardo
                                                                                // antes de que existiera esta columna, cae a svg_content.
                                                                                dangerouslySetInnerHTML={{ __html: tpl.svg_original || tpl.svg_content }} />
                                                                </div>
                                                        ))}
                                                        {customTemplatesFiltrados.length === 0 && (
                                                                <p className="text-muted">Ningun mapa subido coincide con esa provincia.</p>
                                                        )}
                                                </div>
                                        </div>
                                )}


                        </div>

                </>
        )
}

export default OpctionLocalidadView