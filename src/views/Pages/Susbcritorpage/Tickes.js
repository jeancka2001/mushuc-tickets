import React, { useEffect, useRef, useState } from "react";
import MaterialReactTable from 'material-react-table';
import { MRT_Localization_ES } from 'material-react-table/locales/es';
import { Box, Button, Chip, Tooltip, Typography } from '@mui/material';
import IconButton from '@mui/material/IconButton';
import { Edit, Delete, Visibility, ContactsOutlined, Share, FileDownload, Send } from '@mui/icons-material';
import SweetAlert from "react-bootstrap-sweetalert";
import { QRCodeCanvas } from 'qrcode.react';
import { useDispatch, useSelector } from "react-redux";
import { setModal } from "StoreRedux/Slice/SuscritorSlice.js";
import { columnsTicket } from "utils/ColumnTabla";
import TableWiev from "./TableFunc.js"
import { buscarcliente } from "utils/Querypanelsigui.js";
import { ListarTikets } from "utils/Querypanel.js";
import CederView from "./Modal/CederView.js";
import ToastViews from "views/Components/TOAST/toast.js";
import { Listarticketporestado } from "utils/userQuery.js";
import { ticketproceso } from "utils/columnasub.js";
import { bancos } from "utils/Imgenesutils.js";
import ModalReporteViews from "views/Components/MODAL/ReportarPago.js";
import moment from "moment";
import { getDatosUsuariosLocalStorag } from "utils/DatosUsuarioLocalStorag.js";
import { registraPagos } from "utils/pagos/Queripagos.js";
import { listarRegistro } from "utils/pagos/Queripagos.js";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";


import ListaderegistroView from "../Flasdeticket/Listaregistro/index.js";
import MisCompras from "./MisCompras.js";
import { ticketsboletos } from "utils/columnasub.js";
import TablasViwe from "layouts/Tablasdoc.js";
import { generaTiketsBingo, generaTiketspdf } from "utils/Querycomnet.js";
import { Triangle } from "views/Components/Loadable/TriangleTicket";
import Inframene from "views/Components/IFrame/index.js";
import { setToastes } from "StoreRedux/Slice/ToastSlice.js";
import axios from "axios";
import { listarRegistropanel } from "utils/pagos/Queripagos.js";
import { logWithCallback } from "utilsstile.js/style.js";
let { cedericon } = bancos

// TabPanel y a11yProps se definen a nivel de modulo a proposito: antes vivian
// dentro de Example() y se recreaban en cada render, asi que React los trataba
// como componentes nuevos y desmontaba/re-montaba TODO el contenido de las
// pestanas en cada render del padre (el contador de la pagina de compra hace
// re-render cada segundo). Eso disparaba de nuevo el fetch de "Reportar Compras"
// una y otra vez ("se recargan muy seguido") y reiniciaba el DataTable de
// Tickets sin que terminara de cargar nunca.
function TabPanel(props) {
    const { children, value, index, ...other } = props;

    return (
        <div
            role="tabpanel"
            hidden={value !== index}
            id={`simple-tabpanel-${index}`}
            aria-labelledby={`simple-tab-${index}`}
            {...other}
        >
            {value === index && (
                <div>
                    <span>{children}</span>
                </div>
            )}
        </div>
    );
}

function a11yProps(index) {
    return {
        id: `simple-tab-${index}`,
        'aria-controls': `simple-tabpanel-${index}`,
    };
}

function Example() {
    let usedispatch = useDispatch()
    const [tiketslist, setTikes] = useState([])
    const [tikesele, setTicket] = useState([])
    const [spiner, setSpiner] = useState("d-none")
    const [rowSelection, setRowSelection] = useState({});
    const tableInstanceRef = useRef(null);
    const [alert, setAlert] = useState(null)
    // Pestana inicial: 4 = "Mis compras" cuando el asistente del chat pide abrir una compra concreta (sessionStorage "tk_compra")
    const [value, setValue] = React.useState(() => { try { return sessionStorage.getItem("tk_compra") ? 4 : 0 } catch (_e) { return 0 } });
    useEffect(() => {
        const alAbrir = () => setValue(4)
        window.addEventListener("tk-abrir-tickets", alAbrir)
        return () => window.removeEventListener("tk-abrir-tickets", alAbrir)
    }, [])

    const handleChange = (event, newValue) => {
        setValue(newValue);
    };

    function generaPDF(datos) {
        

        // HTML base del contenido (sin el QR aún)
        const contentHTML = `
            <div id="boletoContainer" style="text-align: center; padding: 10px; background: white; border-radius: 10px;">
           
            <h4 style="margin-bottom: 10px;">Detalles del Boleto</h4>
            <p style="margin: 0;"><strong>Cédula:</strong> ${datos.cedula}</p>
            <p style="margin: 0;"><strong>Concierto:</strong> ${datos.concierto}</p>
            <p style="margin: 0 0 15px 0;"><strong>Localidad:</strong> ${datos.localidad}</p>
               <p style="margin: 0 0 15px 0;"><strong>consecutivo:</strong> ${datos.id}</p>

            <div id="qrContainer" style="display: flex; justify-content: center; margin-top: 10px;"></div>

            <p style="color: #555; font-size: 0.9em; margin-top: 10px;">
                QR de boleto
            </p>
        </div>
    `;

        $.confirm({
            title: 'Boleto Generado',
            content: contentHTML,
            type: 'green',
            icon: 'fas fa-ticket-alt',
            animation: 'zoom',
            closeAnimation: 'scale',
            buttons: {
                confirm: {
                    text:"Captura",
                    action: function () {
                        capturarBoleto();
                        return false; // evita cerrar el modal
                    }
                },
                cerrar: {
                    text: 'Cerrar',
                    btnClass: 'btn-primary'
                }
            },
            onContentReady: function () {
                // Generar el QR cuando el modal ya está visible
                new QRCode(document.getElementById("qrContainer"), {
                    text: datos.pdf, // el string del campo pdf
                    width: 150,
                    height: 150
                });
            },
            backgroundDismiss: true
        });
      
    }

    function capturarBoleto() {
        const elemento = document.getElementById("boletoContainer");
        html2canvas(elemento, { scale: 2 }).then(canvas => {
            canvas.toBlob(blob => {
                const file = new File([blob], "boleto.png", { type: "image/png" });

                // 🔸 Opción 1: Si el navegador soporta Web Share API (móviles)
                if (navigator.canShare && navigator.canShare({ files: [file] })) {
                    navigator.share({
                        title: "Mi Boleto",
                        text: "Aquí tienes tu boleto con QR 🎫",
                        files: [file],
                    }).catch(err => console.log("Cancelado o error:", err));
                }
                // 🔸 Opción 2: Descargar en navegadores normales
                else {
                    const link = document.createElement("a");
                    link.href = canvas.toDataURL("image/png");
                    link.download = "boleto.png";
                    link.click();
                }
            });
        });
    }
    function mostrarDetalleQR(row) {
        setSpiner("");

        // 🔹 Abrir una nueva pestaña vacía inmediatamente al hacer clic.
        // En celular el navegador puede bloquearla (devuelve null): en ese caso se abre el boleto en la misma pestaña.
        let newWindow = null;
        try { newWindow = window.open('', '_blank'); } catch (e) { newWindow = null; }
        const cerrarVentana = () => { try { if (newWindow && !newWindow.closed) newWindow.close(); } catch (e) { /* nada */ } };

        generaTiketspdf({
            cedula: row.cedula,
            codigoEvento: row.codigoEvento,
            id_ticket_usuarios: row.id
        }).then(output => {
            if (output && output.success && output.link) {
                // 🔹 Actualiza la pestaña con el link real cuando ya tengas el PDF
                const destino = output.link.replace("flash", "api");
                let abierto = false;
                try {
                    if (newWindow && !newWindow.closed) { newWindow.location.href = destino; abierto = true; }
                } catch (e) { abierto = false; }
                if (!abierto) window.location.href = destino;
            } else {
                cerrarVentana(); // cerrar si hubo error
                usedispatch(setToastes({
                    show: true,
                    message: "No te preocupes, tu boleto ya está comprado. El PDF se generará pronto.",
                    color: 'bg-primary',
                    estado: "Hubo un error, intenta más tarde"
                }));
            }
            setSpiner("d-none");
        }).catch(error => {
            cerrarVentana();
            setSpiner("d-none");
            usedispatch(setToastes({
                show: true,
                message: "No te preocupes, tu boleto ya está comprado. El PDF se generará pronto.",
                color: 'bg-primary',
                estado: "Hubo un error, intenta más tarde"
            }));
        });
    }

    function generaBingo(row) {
        setSpiner("")
        generaTiketspdf({
            "cedula": row.cedula,
            "codigoEvento": row.codigoEvento,
            "id_ticket_usuarios": row.id
        }).then(ouput => {
            if (ouput.success) {
                generaTiketsBingo({
                    "cedula": row.cedula,
                    "Codigoevento": row.codigoEvento,
                    "id_ticket_usuarios": row.id,
                    "Bingo": ""
                }, row.id).then(ouputs => {
                    if (ouputs.estado) {
                        window.open(ouputs.link, "_blank");
                        //usedispatch(setModal({ nombre: 'pdfsshowBingo', Bingo: ouputs.data["Bingo"], estado: ouput.link.replace("flash", "api"), }))
                        setSpiner("d-none")
                    }

                }).catch(err => {
                    setSpiner("d-none")
                    usedispatch(setToastes({
                        show: true,
                        message: "No te preocupes tu tabla ya está comprada los pdf se generará pronto, paciencia gracias",
                        color: 'bg-primary',
                        estado: "Hubo un error intenta mas tarder"
                    }))
                })
                //setSpiner("d-none")

            } else {
                usedispatch(setToastes({
                    show: true,
                    message: "No te preocupes tu boleto ya está comprado los pdf se generará pronto, paciencia gracias",
                    color: 'bg-primary',
                    estado: "Hubo un error intenta mas tarder"
                }))
                setSpiner("d-none")
            }

        }).catch(eror => {
            setSpiner("d-none")
            usedispatch(setToastes({
                show: true,
                message: "No te preocupes tu boleto ya está comprado los pdf se generará pronto, paciencia gracias",
                color: 'bg-primary',
                estado: "Hubo un error intenta mas tarder"
            }))
        })
    }

    const abrirceder = (e) => {
        usedispatch(setModal({ nombre: 'ceder', estado: e }))
        hideAlert()
    }
    const hideAlert = () => {
        setAlert(null)
    }
    const successAlert = (e) => {
        setAlert(
            <SweetAlert
                info
                style={{ display: "block", marginTop: "-100px" }}
                title={"Estas Seguro?"}
                onConfirm={() => abrirceder(e)}
                onCancel={() => hideAlert()}
                confirmBtnBsStyle="success"
                cancelBtnBsStyle="danger"
                confirmBtnText="Si, Ceder"
                cancelBtnText="Cancelar"

                closeAnim={{ name: 'hideSweetAlert', duration: 500 }}
                showCancel
            >
                <div className="d-flex flex-row justify-content-center text-center">
                    <div className="d-flex">
                        <h4 style={{ fontSize: '0.9em' }} >
                            Desea ceder este boleto a otro usuario</h4>
                    </div>
                </div>
            </SweetAlert>
        );
    };
    const thead = () => {
        return (
            <thead className="">
                <tr className="border ">
                    <th className="text-center"> Descargar</th>
                    <th  >Concierto</th>
                    <th className="text-xs text-center"  >Boleto</th>

                    <th className="text-xs text-center" >Localidad</th>

                    <th className="text-xs text-center">Fecha</th>
                    <th className="text-xs text-center">Estado</th>
                   

                </tr>
            </thead>
        )

    }
    const color = {
        "reservado": "label label-warning",
        "Disponible": "label label-success"
    }
    let precio = {
        "General": 1,
        "Preferencia": 1,
        "Butacas": 1,
        "Butacas VIP": 1,
        "Ranchenato BOX": 1,
        "SEN2 KBRN": 2,
        "SAUCES BOYZ": 2,
        "TODO O NADA": 1,
        "SEN2-KBRN": 2,
        "SAUCES BOYZ": 2,
        "TODO-O-NADA": 1,
        "participantes-jessi": 0,
        "participante-quito": 0
    }
    const showDatos = () => {
        try {
            return tiketslist.map((item, index) => {

                return (
                    <tr key={index}>
                        <td className="text-center ">
                            <div className=" btn-group  " >
                                {(item.estado_pago == "Pagado") ?
                                    <Tooltip className="" title="Ver Ticket" placement="top">
                                        <a id={item.id} className="generara btn btn-default-su btn-sm text-danger " role="button" data-descarga-boleto={item.id} style={{ cursor: 'pointer' }}>
                                            <i className="fa fa-download  "></i>
                                        </a>
                                    </Tooltip> :
                                    <a
                                        className=" btn btn-default btn-sm btn-disable"
                                        disabled
                                    >
                                        <i className="fa fa-download "></i>
                                    </a>
                                }
                                {item.estado_pago == "Pagado" && item.codigoEvento == "5UY4DT" && item.cedula != "0993379741" ?
                                    <Tooltip className="" title="Ver Tabla" placement="top">
                                        <a className="btn btn-default-su btn-sm text-danger" role="button" data-bingo-boleto={item.id} style={{ cursor: 'pointer' }}>
                                            <i className="fa fa-table"></i>
                                        </a>
                                    </Tooltip> :
                                    ""
                                }
                                {item.estado_pago == "Pagado" && item.pdf != null && item.cedido == "NO" ? <Tooltip title="Ceder ticket" placement="top-start">
                                    <a className=" btn btn-default btn-sm d-none"
                                        onClick={() => successAlert(item)}>
                                        <img src={cedericon}
                                            style={
                                                { height: 20 }
                                            }
                                        />
                                    </a>
                                </Tooltip> :
                                    <a
                                        className=" btn btn-default btn-sm btn-disable d-none"
                                        disabled
                                    >
                                        <img src={cedericon}
                                            style={{ height: 20 }}
                                        />
                                    </a>
                                }
                            </div>

                        </td>
                        <td className="text-xs ">{item.concierto}</td>
                        <td className="text-xs text-center ">#{item.asientos["silla"] == null ? item.id_localidades_items : item.asientos["silla"]}</td>
                        <td className="text-xs text-center">{item.localidad}</td>
                        <td className="text-xs text-center">{item.fechaCreacion}</td>
                        <td className="text-xs text-center">
                            <span className={color[item.estado]}>  {item.estado} </span></td>
                     

                    </tr>
                )
            });
        } catch (error) { }
    }
    const theads = () => {
        return (
            <thead className="">
                <tr className="border ">
                    <th  >#</th>
                    <th  >Concierto</th>
                    <th className="text-xs text-center"  >Boletos</th>
                    <th className="text-xs text-center"  >Cédulas</th>
                    <th className="text-xs text-center">Fecha</th>
                    <th className="text-center"> Aciones</th>
                </tr>
            </thead>
        )
    }
    const ShowFoder = () => {
        try {
            return tikesele.map((item, index) => {

                return (
                    <tr key={index}>
                        <td className="text-xs text-center">{item.id}</td>
                        <td className="text-xs text-center">{item.observacion}</td>
                        <td className="text-xs text-center">Boletos terceros</td>
                        <td className="text-xs text-center ">{item.cedula}</td>
                        <td className="text-xs text-center">{moment(item.fecha).format('L')}</td>
                        <td className="text-center ">
                            <div className=" btn-group  " >
                                <Tooltip className="" title="Ver Compra" placement="top">
                                    <a
                                        className="btn btn-default-su btn-sm text-danger"
                                        href={item.link_external}
                                        target="_blank"
                                    >
                                        <i className="fa fa-print"></i>
                                    </a>
                                </Tooltip>
                            </div>

                        </td>

                    </tr>
                )
            });
        } catch (error) { }
    }

    function Pagar() {
        let valor = Object.keys(rowSelection).length > 0 ? tiketslist.find(e => e.codigoEvento == Object.keys(rowSelection)[0]).detalle : ''
    }
    const Listarfaci = async (parms) => {
        try {
            let { data } = await axios.post("https://api.t-ickets.com/ms_login/get_link_external_tickets", parms, {
                headers: {
                    'Content-Type': 'application/json',
                    'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ=='
                }
            })
            return data
        } catch (error) {
            return error
        }
    }
    // Los botones de descarga/tabla se atienden por delegacion de eventos: DataTables Responsive copia el HTML de la
    // celda a la fila que se despliega con el "+", y esa copia pierde los onClick de React (el boton se veia pero no hacia nada).
    const accionesRef = useRef({})
    accionesRef.current = { lista: tiketslist, descargar: mostrarDetalleQR, bingo: generaBingo }
    useEffect(() => {
        const alHacerClick = (ev) => {
            const objetivo = ev.target && ev.target.closest ? ev.target.closest("[data-descarga-boleto],[data-bingo-boleto]") : null
            if (!objetivo) return
            const esBingo = objetivo.hasAttribute("data-bingo-boleto")
            const id = objetivo.getAttribute(esBingo ? "data-bingo-boleto" : "data-descarga-boleto")
            const item = (accionesRef.current.lista || []).find((t) => String(t.id) === String(id))
            if (!item) return
            ev.preventDefault()
            if (esBingo) accionesRef.current.bingo(item)
            else accionesRef.current.descargar(item)
        }
        document.addEventListener("click", alHacerClick)
        return () => document.removeEventListener("click", alHacerClick)
    }, [])
    useEffect(() => {
        const destinoTab = sessionStorage.getItem("tickets_tab_destino")
        if (destinoTab === "reportar_compras") {
            setValue(2)
            sessionStorage.removeItem("tickets_tab_destino")
        }
        let user = getDatosUsuariosLocalStorag()

        // Los tickets y los registros de compra se piden EN PARALELO. Antes el
        // fetch de tickets (Listarticketporestado) estaba anidado dentro del
        // .then de listarRegistropanel, asi que: (1) los tickets no empezaban a
        // cargar hasta que respondiera el otro request (cascada = lento) y
        // (2) si listarRegistropanel fallaba o devolvia success:false, setTikes
        // no se llamaba nunca y los tickets no aparecian jamas.
        const registrosProm = listarRegistropanel({ "cedula": user.cedula })
            .then(salida => (salida && salida.success ? salida.data : []))
            .catch(err => { logWithCallback(err); return [] })

        Listarticketporestado(user.cedula).then(async ouput => {
            if (!ouput || !ouput.success) {
                return
            }
            const registros = await registrosProm
            let tikets = ouput.data.map(e => {
                const reg = registros.find(f => f.id == e.id_registraCompra)
                return { ...e, estado_pago: reg ? reg.estado_pago : "NO Registro" }
            })
            setTikes(tikets)
        }).catch(err => logWithCallback(err))

        Listarfaci({ "cedula": user.cedula }).then(ouput => {
            if (ouput.success) {
                setTicket([...ouput.data])
            }
        }).catch(err => {
            logWithCallback(err)
        })
    }, [])
    function suma(item) {
        let tikets = tiketslist.find(e => e.codigoEvento == item).detalle.map((f) => { return parseFloat(f.valor) })
        try {
            let valo = tikets.reduce((a, b) => a + b, 0).toFixed(2)
            return valo
        } catch (error) {
        }
    }
    return (
        <>
            {alert}
            <Inframene></Inframene>
            <ModalReporteViews />
            <div className="container-fluid">
                <Tabs value={value} onChange={handleChange}
                    variant="scrollable"
                    scrollButtons="auto"
                    aria-label="scrollable auto tabs example"
                >

                    <Tab className="" value={0} label="Tickets "{...a11yProps(0)} />
                    <Tab value={4} label="Mis compras" {...a11yProps(4)} />
                    <Tab className="d-none" value={1} label="Tickets" {...a11yProps(2)} />
                    <Tab value={2} label="Reportar Compras" {...a11yProps(1)} />
                    <Tab className="" value={3} label="Otras compras  "{...a11yProps(3)} />

                </Tabs>

                <div className=" container-fluid py-2 px-0 ">
                    <TabPanel value={value} index={0} >

                        <TablasViwe
                            number={5}
                            thead={thead}
                            showDatos={showDatos}
                            Titel={"nuevo"}
                            nombre={"tabla_tickets_comprados"}
                        />
                    </TabPanel>
                    <TabPanel value={value} index={1} >

                        <MaterialReactTable
                            columns={ticketsboletos}
                            data={tiketslist}
                            enableRowActions
                            positionActionsColumn="last"
                            renderRowActions={({ row }) => (
                                <Box sx={{ display: 'flex' }}>
                                    {row.original.estado_pago == "Pagado" && row.original.estado != "reservado" && row.original.pdf != null && row.original.forma_pago != "Efectivo-Local" ? <Tooltip className="" title="Ver Ticket" placement="top">
                                        <IconButton
                                            color="primary"
                                            arial-label="Enviar"
                                            disabled={(row.original.cedido == "SI")}
                                            href={row.original.pdf}
                                            target="_black"
                                        >

                                            <FileDownload />

                                        </IconButton>
                                    </Tooltip> : ''}
                                    <Tooltip title="Borrar" placement="top">
                                        <IconButton
                                            className=""
                                            color="error"
                                            aria-label="Bloquear">
                                            <Delete />
                                        </IconButton>
                                    </Tooltip>
                                    {(row.original.estado_pago == "Pagado" || row.original.estado_pago == "Anulado") && row.original.pdf != null && row.original.cedido == "NO" ? <Tooltip title="Ceder ticket" placement="top-start">
                                        <IconButton
                                            color='success'

                                        >
                                            <img src={cedericon}
                                                style={
                                                    {
                                                        height: 30
                                                    }
                                                }
                                            />
                                        </IconButton>
                                    </Tooltip> : ''}
                                    {
                                        <Tooltip
                                            title="Eliminar"
                                            placement="top"
                                        >
                                            <IconButton
                                                color="danger"
                                            >
                                                <Delete />
                                            </IconButton>

                                        </Tooltip>
                                    }
                                </Box>
                            )}
                            localization={MRT_Localization_ES}
                        />

                        <div className=" container pb-3">
                            <div className=" d-flex justify-content-end ">
                                {
                                    Object.keys(rowSelection).length > 0 ? <div className="px-2 col-12 col-md-6 text-end border py-3">
                                        Valor Total de Selección:
                                        {" $" +
                                            suma(Object.keys(rowSelection)[0])}
                                    </div> : ''}
                            </div>
                            <div className="d-flex justify-content-end pt-2">

                                {Object.keys(rowSelection).length > 0 ? <div className=" px-2">
                                    <button className=" btn btn-success"
                                        onClick={Pagar}
                                    >
                                        PAGAR
                                    </button>
                                </div> : ''}
                            </div>
                        </div>
                    </TabPanel>
                    <TabPanel value={value} index={2} >
                        <ListaderegistroView
                            cedula={getDatosUsuariosLocalStorag().cedula}
                        />

                    </TabPanel>

                    <TabPanel value={value} index={4}>
                        <MisCompras />
                    </TabPanel>

                    <TabPanel value={value} index={3}>
                        <TablasViwe
                            number={4}
                            thead={theads}
                            showDatos={ShowFoder}
                            Titel={"OTROS TICKTES"}
                            nombre={"tabla_otras_compras"}
                        />

                    </TabPanel>

                </div>

            </div>
            <div className={spiner}
                style={{
                    display: 'none',
                    position: 'fixed',
                    top: '0',
                    left: '0',
                    width: '100%',
                    height: '100%',
                    backgroundColor: 'rgba(0,0,0,0.5)',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    zIndex: '1000'
                }}
            >

                <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: 'center',
                    borderRadius: '10px',
                    padding: '10px',
                }}>
                    <Triangle
                        height="80"
                        width="80"
                        color="#4fa94d"
                        ariaLabel="triangle-loading"
                        wrapperStyle={{}}
                        wrapperClassName=""
                        visible={true}
                    />
                    <h4 className='text-light'>Cargando  PDF  ...</h4>


                </div>
            </div>
            <div className="card d-none card-primary card-outline text-left " style={{ minHeight: '250px' }} >
                <div className="card-header pb-2">
                    Tikets
                </div>
                <div className="card-body table-responsive">

                </div>

                <div className=" container">


                </div>

            </div>
            <CederView />
        </>
    );
}

// React.memo: Example no recibe props, asi que memoizarlo evita que los
// re-render del padre (IndexFlas hace setState cada segundo por el contador de
// compra) se propaguen aca y reinicien las tablas/fetches de las pestanas.
export default React.memo(Example);