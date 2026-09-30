import React, { useEffect, useState } from "react"
import EcenarioDefView from "views/Components/MapaEcenarios/Ecenariodefalt"
import EcenarioEstaView from "views/Components/MapaEcenarios/Ecenarioestandar"
import { cargarMapa, eliminaMapa, guardarMapar, editarMapa, cargarMapaCustom, editarMapaCustom, eliminarMapaCustom } from "utils/MapaQuery"
import { Form } from "react-bootstrap"
import SweetAlert from "react-bootstrap-sweetalert";
import { useDispatch } from "react-redux"
import { setToastes } from "StoreRedux/Slice/ToastSlice"
import { plantilla } from "utils/constantes"
import { insertLocalidad, getMapacolor, getLocalidadmapa } from "utils/Localidadmap"
import { ListarLocalidadPorEspacio } from "utils/LocalidadesQuery/index.js"
import SvgselectView from "views/Pages/Svgviewa/svgseleccion.js"
import { logWithCallback } from "utilsstile.js/style"
const MapadelocalidadViews = (props) => {
        const { localidaname, mapaset, SetDataloca, ObtenLocalidad, datalocalidad } = props
        const usedispatch = useDispatch()
        const [alert, setAlert] = useState(null);
        const [localidadmap, setselection] = useState({
                id: '',
                name: "",
                color: '#A12121',
        })
        const [timer, settimer] = useState(false)

        const [mapa, setmapa] = useState([])
        const [estadio, SetSelecion] = useState("")
        const [isCustomMap, setIsCustomMap] = useState(false)
        function handelChange(e) {
                setselection({
                        ...localidadmap,
                        [e.name]: e.value
                })

        }
        function agergaraALarray(dato, id, color) {
                settimer(!timer)
                let array = getMapacolor()

                var index = array.findIndex(obj => obj.path == dato);
                if (index == -1) {
                        array.push({ path: dato, id: id, fill: color, espacio: localidaname.id });

                } else {
                        do {
                                array.splice(index, 1);
                                index = array.indexOf({ path: dato, id: id, fill: color, espacio: localidaname.id });
                        } while (index != -1);
                }
                insertLocalidad(array, { path: dato, id: id, fill: color, espacio: localidaname.id })
                cargarcolores()
        }
        async function cargardatosMapa() {
                try {
                        // Antes se traia CON ListarLocalidad("") -- TODA la tabla de
                        // localidades de la plataforma (cientos de filas, ~2-3MB) solo para
                        // despues filtrar por id_espacio en el navegador. Ademas de lento,
                        // esa respuesta gigante podia tardar/fallar justo cuando la pestaña
                        // "Diseñar Mapa" la pedia, dejando "filtrado" vacio aunque las
                        // localidades del espacio SI existieran en la BD -- se veian los
                        // colores ya guardados (vienen de mapas_custom, otra consulta) pero
                        // el combo "Seleccione localidad" salia vacio ("Sin localidades").
                        // ListarLocalidadPorEspacio ya filtra en el backend: mismo shape de
                        // datos (id, nombre, id_espacio, mesas_array, etc.), mucho mas chico
                        // y sin depender de que la tabla completa cargue a tiempo.
                        const listarResp = await ListarLocalidadPorEspacio(localidaname.id)
                        const filtrado = Array.isArray(listarResp?.data) ? listarResp.data : []
                        let map = await cargarMapa()
                        let datos = map.data.filter((e) => e.nombre_espacio == localidaname.nombre)
                        // Verificar custom primero — tiene prioridad sobre el mapa regular
                        const mapCustomResp = await cargarMapaCustom()
                        const datosCustom = (mapCustomResp?.data || []).filter(e => e.nombre_espacio == localidaname.nombre)
                        if (datosCustom.length > 0) {
                                let localidadcolor = []
                                try { localidadcolor = JSON.parse(datosCustom[0].localidad || '[]') } catch (_) {}
                                const obten = filtrado.map((e) => {
                                        const idx = Array.isArray(localidadcolor)
                                                ? localidadcolor.findIndex(item => parseInt(item.id) === parseInt(e.id))
                                                : -1
                                        let dato = JSON.parse(e.mesas_array)
                                        return idx !== -1
                                                ? { id: e.id, nombre: e.nombre, tipo: dato.Typo, color: localidadcolor[idx].color }
                                                : { id: e.id, nombre: e.nombre, tipo: dato.Typo, color: '' }
                                })
                                SetSelecion(datosCustom[0].svg_content)
                                setIsCustomMap(true)
                                sessionStorage.mapa = datosCustom[0].pathmap
                                sessionStorage.localidad = JSON.stringify(obten)
                                setmapa(obten)
                                setselection({ ...localidadmap, id: datosCustom[0].id })
                                $('[href*="mapa"]').removeClass('d-none')
                                setTimeout(function () { cargarcolores() }, 90)
                        } else if (datos.length > 0) {
                                let localidadcolor = JSON.parse(datos[0].localidad)
                                const obten = filtrado.map((e, i) => {
                                        const indexColor = Array.isArray(localidadcolor)
                                                ? localidadcolor.findIndex((item) => parseInt(item.id) === parseInt(e.id))
                                                : -1
                                        if (indexColor !== -1) {
                                                let dato = JSON.parse(e.mesas_array)
                                                return { id: e.id, nombre: e.nombre, tipo: dato.Typo, color: localidadcolor[indexColor].color }
                                        }
                                        else {
                                                let dato = JSON.parse(e.mesas_array)
                                                return { id: e.id, nombre: e.nombre, tipo: dato.Typo, color: '' }
                                        }
                                })
                                SetSelecion(datos[0].nombre_mapa)
                                sessionStorage.mapa = datos[0].pathmap
                                sessionStorage.localidad = JSON.stringify(obten)
                                setmapa(obten)
                                setselection({ ...localidadmap, id: datos[0].id })
                                $('[href*="mapa"]').removeClass('d-none');
                                setTimeout(function () {
                                        cargarcolores()
                                }, 90)
                        } else {
                                const obten = filtrado.map((e, i) => {
                                        let dato = JSON.parse(e.mesas_array)
                                        return { id: e.id, nombre: e.nombre, tipo: dato.Typo, color: '' }
                                })
                                SetSelecion("")
                                setIsCustomMap(false)
                                setmapa(obten)
                                setselection({ id: '', name: "", color: '#A12121' })
                                $('[href*="mapa"]').addClass('d-none')
                                setTimeout(function () { cargarcolores() }, 90)
                        }
                } catch (error) {
                        logWithCallback(error)
                        $('[href*="mapa"]').addClass('d-none');

                }

        }

        function agregarLocalidadFueraMapa() {
                const idLocalidad = parseInt(localidadmap.name)
                if (!idLocalidad) {
                        usedispatch(setToastes({ show: true, message: 'Seleccione una localidad para agregarla fuera del mapa', color: 'bg-warning', estado: 'Advertencia' }))
                        return
                }
                const listado = getLocalidadmapa()
                const index = listado.findIndex((item) => parseInt(item.id) === idLocalidad)
                if (index === -1) {
                        usedispatch(setToastes({ show: true, message: 'No se encontró la localidad seleccionada', color: 'bg-danger', estado: 'Error' }))
                        return
                }

                const nuevo = listado.map((item) => {
                        if (parseInt(item.id) !== idLocalidad) return item
                        return {
                                ...item,
                                color: localidadmap.color,
                                espacio: localidaname.id,
                                fuera_mapa: true
                        }
                })

                sessionStorage.localidad = JSON.stringify(nuevo)
                setmapa(nuevo)
                usedispatch(setToastes({ show: true, message: 'Localidad agregada fuera del mapa correctamente', color: 'bg-success', estado: 'Guardado' }))
        }


        const GuardarMapa = async () => {
                try {
                        if (localidadmap.id == '') {
                                // Antes esto mostraba "Guardado correctamente" y recargaba la pagina
                                // SIN llamar a ningun servicio -- si por alguna razon no se detecto
                                // el mapa asignado a este espacio, el click en "Guardar" fingia exito
                                // y descartaba todo lo clickeado en el mapa sin persistir nada.
                                usedispatch(setToastes({ show: true, message: 'No se detecto un mapa asignado a este espacio. Ve a la pestaña "Seleccionar locación" y asignalo antes de diseñar el mapa.', color: 'bg-danger', estado: 'No se pudo guardar' }))
                                hideAlert()
                        } else if (isCustomMap) {
                                await editarMapaCustom({
                                        "id": String(localidadmap.id),
                                        "mapasvg": "custom",
                                        "nombre_espacio": localidaname.nombre,
                                        "svg_content": estadio,
                                        "pathmap": JSON.stringify(getMapacolor()),
                                        "localidad": JSON.stringify(getLocalidadmapa()),
                                })
                                usedispatch(setToastes({ show: true, message: 'Asignacion de localidades Actualizada correctamente', color: 'bg-success', estado: 'Datos Actualizados' }))
                                hideAlert()
                        } else {
                                await editarMapa({
                                        "id": localidadmap.id,
                                        "mapasvg": estadio,
                                        "nombre_espacio": localidaname.nombre,
                                        "pathmap": JSON.stringify(getMapacolor()),
                                        "localidad": JSON.stringify(getLocalidadmapa()),
                                })
                                usedispatch(setToastes({ show: true, message: 'Asignacion de localidades Actualizada correctamente', color: 'bg-success', estado: 'Datos Actualizados' }))
                                hideAlert()
                        }
                } catch (error) {
                        logWithCallback(error)
                }
        }
        const EliminarMapa = async () => {
                try {
                        if (isCustomMap) {
                                await eliminarMapaCustom(localidadmap.id)
                        } else {
                                await eliminaMapa(localidadmap.id)
                        }
                        await cargardatosMapa()
                        hideAlert()
                } catch (error) {
                        logWithCallback(error)
                }
        }



        function listadecolores() {
                // Antes esta funcion exigia que "nuevo" (sessionStorage.localidad) ya tuviera
                // datos para poder agregar algo nuevo -- imposible la primera vez, porque
                // "Seleccionar locacion" siempre guarda localidad en "[]". Eso hacia que
                // pathmap se llenara al clickear zonas pero "localidad" jamas saliera de "[]".
                // Ahora se arma directamente desde "colores" (pathmap, que si se acumula bien)
                // y el nombre real de cada localidad sale del estado "mapa" (las localidades
                // del espacio), no de la propia lista vieja.
                let colores = getMapacolor()
                const valorDuplicadas = [];
                colores.length > 0 ? colores.forEach(p => {
                        if (p.id !== '' && p.id != null && valorDuplicadas.findIndex(pd => pd.id === p.id) === -1) {
                                let localidadReal = mapa.find((e) => parseInt(e.id) === parseInt(p.id))
                                valorDuplicadas.push({ id: p.id, nombre: localidadReal ? localidadReal.nombre : '', color: p.fill, espacio: localidaname.id });
                        }
                }) : ''
                let nuevo = mapa.map((L) => {
                        let encontrado = valorDuplicadas.find((e) => parseInt(e.id) === parseInt(L.id))
                        if (encontrado) {
                                $("#precios" + L.id).css('background', encontrado.color);
                                return { ...L, color: encontrado.color, espacio: localidaname.id }
                        } else {
                                $("#" + L.id).attr("background-color", '')
                                return L
                        }
                })
                sessionStorage.localidad = JSON.stringify(nuevo)
                setTimeout(function () {
                        setmapa(nuevo)
                }, 90);


        }

        function cargarcolores() {
                let colores = getMapacolor()
                colores.length > 0 ? colores.map((e, i) => {
                        $("#" + e.path).attr("class", "seleccion")
                        // .css sobrescribe fill inline (mayor prioridad que .attr para SVGs con estilos propios)
                        $("#" + e.path).attr("fill", e.fill)
                        $("#" + e.path).css("fill", e.fill)
                }) : ''
                colores.length > 0 ? listadecolores() : ''
        }
        // Antes estos handlers se registraban directo en el cuerpo del componente
        // (fuera de un useEffect). Cada click llama a agergaraALarray, que hace
        // settimer(!timer) para forzar un re-render -- y ese re-render volvia a
        // registrar OTRO handler encima del anterior sin sacar el viejo (nunca
        // habia un $(document).off()). Con varios clicks se apilaban varios
        // handlers sobre el mismo elemento, y como agergaraALarray hace
        // "agregar si no esta / quitar si ya esta", dispararse 2+ veces por el
        // mismo click terminaba cancelandose a si mismo -- zonas que parecian
        // clickeadas pero nunca quedaban realmente guardadas en el pathmap.
        // Se usa un namespace de evento ("click.disenarMapa") para poder
        // sacar exactamente estos handlers sin tocar otros que usen document.
        useEffect(() => {
                function handleNoneClick() {
                        let co = document.getElementById("color").value;
                        let id = document.getElementById("names").value;

                        if (this.classList.contains('none')) {
                                if (id.trim() === "") {
                                        usedispatch(setToastes({ show: true, message: 'Para asignar debe Seleccionar una localidad', color: 'bg-warning', estado: 'Advertencia' }))
                                        return
                                }
                                else {
                                        agergaraALarray(this.getAttribute('id'), id, co)
                                        this.removeAttribute("class", "none")
                                        this.setAttribute("class", "seleccion")
                                        var t = document.createElementNS("http://www.w3.org/2000/svg", "title");
                                        t.setAttribute("id", "titel" + id)
                                        //t.setAttribute("class","card tooltip")
                                        t.textContent = document.getElementById("names").text;
                                        this.append(t);
                                }
                        }
                        return
                }
                function handleSeleccionClick() {
                        if (this.classList.contains('seleccion')) {
                                this.removeAttribute("fill")
                                $(this).css("fill", "")
                                agergaraALarray(this.getAttribute('id'), '', '')
                                this.removeAttribute("class", "seleccion")
                                this.setAttribute("class", "none")
                                $("#titel" + this.getAttribute('id')).remove();
                        }
                }
                $(document).off("click.disenarMapa", ".none").on("click.disenarMapa", ".none", handleNoneClick)
                $(document).off("click.disenarMapa", ".seleccion").on("click.disenarMapa", ".seleccion", handleSeleccionClick)
                return () => {
                        $(document).off("click.disenarMapa", ".none", handleNoneClick)
                        $(document).off("click.disenarMapa", ".seleccion", handleSeleccionClick)
                }
        }, [localidaname, mapa])
        useEffect(() => {

                (async () => {
                        try {
                                await cargardatosMapa()
                        } catch (erro) {
                               logWithCallback(erro)
                        }



                })()

        }, [mapaset, localidaname])

        const Recargarvalores = async () => {
                await cargardatosMapa()
                cargarcolores()
        }
        const successAlert = () => {
                setAlert(
                        <SweetAlert
                                warning
                                style={{ display: "block", marginTop: "-100px" }}
                                title="Confirmar"
                                onConfirm={() => GuardarMapa()}
                                onCancel={() => hideAlert()}
                                confirmBtnBsStyle="success"
                                cancelBtnBsStyle="danger"
                                confirmBtnText={"Si, Guardar"}
                                cancelBtnText="Cancelar"

                                closeAnim={{ name: 'hideSweetAlert', duration: 500 }}
                                showCancel
                        >
                                Estas seguro de {localidadmap.id != '' ? "Actualizar" : "guardar"} la Asignación del mapa
                        </SweetAlert>
                );
        };
        const successElimna = () => {
                setAlert(
                        <SweetAlert
                                warning
                                style={{ display: "block", marginTop: "-100px" }}
                                title="Confirmar"
                                onConfirm={() => EliminarMapa()}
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
                        <div className="d-flex flex-wrap">
                                <div className="container-fluid col-12 col-sm-8 d-flex flex-column " style={{ height: 'auto', width: '100%', overflowX: 'auto' }}>
                                        {mapa.length === 0 && estadio !== "" && (
                                                <div className="alert alert-warning py-2 mb-2" style={{ fontSize: '0.9em' }}>
                                                        <b>Sin localidades.</b> Este espacio no tiene localidades configuradas. Crea localidades en la pestaña de localidades antes de configurar el mapa.
                                                </div>
                                        )}
                                        <div className="d-flex justify-content-center align-items-center pb-2">
                                                <div className="col-6">
                                                        <label className="form-label">Selecione localidad  </label>
                                                        <Form.Select className="form-control" value={localidadmap.name} name="name" id="names" onChange={(e) => handelChange(e.target)}>
                                                                <option value={""}></option>
                                                                {mapa.length > 0 ?
                                                                        mapa.map((e, i) => {
                                                                                return (
                                                                                        <option key={"index" + i} value={e.id} >{e.nombre}</option>
                                                                                )
                                                                        })
                                                                        : ''
                                                                }
                                                        </Form.Select>
                                                </div>
                                                <div className="col-sm">
                                                        <label className="form-label text-white" >.</label>
                                                        <input
                                                                className="form-control form-control-color"
                                                                value={localidadmap.color} name="color" id="color"
                                                                type="color"
                                                                onChange={(e) => handelChange(e.target)}
                                                        />
                                                </div>
                                                <div className="col-sm d-flex flex-column align-items-center" >
                                                        <div>
                                                                <label className="form-label text-white" >.</label>
                                                                {localidadmap.id ?
                                                                        <button className="btn btn-success" onClick={Recargarvalores}  >Recargar mapa</button> : ''}
                                                        </div>
                                                        <div>
                                                                <label className="form-label text-white" >.</label>
                                                                <button className="btn btn-outline-secondary" onClick={agregarLocalidadFueraMapa}>Agregar fuera del mapa</button>
                                                        </div>
                                                        <div>
                                                                <label className="form-label text-white " >.</label>
                                                                {!localidadmap.id ?
                                                                        <button className="btn btn-primary" onClick={successAlert} >Guardar </button> :
                                                                        <button className="btn btn-primary" onClick={successAlert}>Actualizar </button>}
                                                        </div>

                                                </div>
                                        </div>
                                        <div className="d-flex flex-wrap justify-content-center  p-3 ">
                                                {mapa.length > 0 ?
                                                        mapa.map((elm, i) => {

                                                                return (
                                                                        <div className="d-flex flex-row px-3 align-items-center" key={i}  >
                                                                                <div id={"precios" + elm.id} className="mx-1 border  rounded-4" style={{ height: 20, width: 20 }}></div>
                                                                                <span>{elm.nombre}</span>
                                                                        </div>
                                                                )
                                                        }) : ''
                                                }

                                        </div>
                                        <div className="d-flex justify-content-center" >

                                                <SvgselectView text={estadio} />



                                                {/*estadio=="grado"?<EcenarioGradoView localidaname={localidaname}/>:''*/}
                                        </div>

                                </div>
                        </div>
                </>
        )

}
export default MapadelocalidadViews