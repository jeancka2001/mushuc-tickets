import { useEffect, useState } from "react"
import MaterialReactTable, { MRT_ColumnDef } from 'material-react-table';
import { MRT_Localization_ES } from 'material-react-table/locales/es';
import { Box, Button, Tooltip, } from '@mui/material';
import IconButton from '@mui/material/IconButton';
import { Delete, Summarize, Visibility, } from '@mui/icons-material';
import { useDispatch, useSelector } from "react-redux";
import { listarRegistropanel } from "utils/pagos/Queripagos";
import { setModal } from "StoreRedux/Slice/SuscritorSlice";
import { clienteInfo } from "utils/DatosUsuarioLocalStorag";
import { useNavigate } from "react-router-dom";
import { eliminarRegistro, anularCompraPendiente } from "utils/pagos/Queripagos";
import { getDatosUsuariosLocalStorag } from "utils/DatosUsuarioLocalStorag";
import SweetAlert from "react-bootstrap-sweetalert";
import { listaRegistrosuscri } from "utils/columnasub";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import moment from "moment";
import { logWithCallback } from "utilsstile.js/style";

export default function ListaderegistroView(props) {
    let { cedula } = props
    let usedispatch = useDispatch()
    let history = useNavigate()
    const [datos, setDatos] = useState([])
    const [alert, setAlert] = useState(null);

    useEffect(() => {
        const fechaActual = new Date();

        // Calcula la fecha límite (hoy menos dos días)
        const fechaLimite = new Date();
        fechaLimite.setDate(fechaActual.getDate() - 1);
        let user = getDatosUsuariosLocalStorag()

        listarRegistropanel({ "cedula": user.cedula }).then(
            e => {
                if (!e.success) {
                    return
                }

                setDatos(e.data)
            }
        ).catch(err =>
            logWithCallback(err)
        )
    }, [])
    function detalle(e) {
        sessionStorage.setItem("Detalleuid", JSON.stringify({ ...e }))
        history.push("/admin/Reporte/" + e.id)
    }
    function abrirModal(row) {
        usedispatch(setModal({ nombre: "confirmar", estado: { ...row } }))
    }

    const refrescarRegistros = () => {
        let user = getDatosUsuariosLocalStorag()
        listarRegistropanel({ "cedula": user.cedula }).then(
            e => {
                if (!e.success) return
                setDatos(e.data)
            }
        ).catch(err => logWithCallback(err))
    }

    const anularCompra = (row) => {
        $.confirm({
            title: 'Desea anular la compra pendiente',
            content: '',
            type: 'orange',
            typeAnimated: true,
            buttons: {
                confirmar: {
                    text: 'Anular compra',
                    btnClass: 'btn-warning',
                    action: function () {
                        anularCompraPendiente({ "id": row.id }).then(ouput => {
                            if (!ouput.success) return $.alert("" + ouput.message)
                            $.alert("Compra anulada correctamente")
                            refrescarRegistros()
                        }).catch(() => {
                            $.alert("Hubo un error al anular la compra")
                        })
                    }
                },
                close: function () {}
            }
        })
    }

    const eliminarregistro = (row) => {

        if (row.forma_pago == "Tarjeta") return
        $.confirm({
            title: 'Desea eliminar el registro de compra ',
            content: '',
            type: 'red',
            typeAnimated: true,
            buttons: {
                tryAgain: {
                    text: 'Eliminar',
                    btnClass: 'btn-red',
                    action: function () {

                        eliminarRegistro({ "id": row.id }).then(ouput => {

                            if (!ouput.success) { return $.alert("" + ouput.message) }
                            listarRegistropanel({ "cedula": cedula }).then(e => {

                                if (e.data) {
                                    setDatos(e.data)
                                    return
                                }

                            }).catch(err => {
                                logWithCallback(err)
                            })
                            $.alert("Registro eliminado correctamente")
                            setTimeout(function () {
                                const fechaActual = new Date();

                                // Calcula la fecha límite (hoy menos dos días)
                                const fechaLimite = new Date();
                                fechaLimite.setDate(fechaActual.getDate() - 1);
                                let user = getDatosUsuariosLocalStorag()

                                listarRegistropanel({ "cedula": user.cedula }).then(
                                    e => {
                                        if (!e.success) {
                                            return
                                        }

                                        setDatos(e.data)
                                    }
                                ).catch(err =>
                                    logWithCallback(err)
                                )
                            }, 1000)
                        }).catch(error => {
                            $.alert("hubo un error no se pudo eliminar este registro")
                        })
                    }
                },
                close: function () {
                }
            }
        });
    }
    function abrirfirma(row) {
        usedispatch(setModal({ nombre: "firma", estado: { ...row } }))
        usedispatch(setModal({ nombre: "", estado: "" }))
        usedispatch(setModal({ nombre: "firma", estado: { ...row } }))
    }
    function abrirvoucher(row) {
        /*usedispatch(setToastes({
            show: true,
            message: "Muy pronto te anunciaremos el canje de los boletos a través de redes",
            color: 'bg-success',
            estado: "Tu boleto ya están pagados"
        }))*/
        if (row.link_pago != null) {
            (row.link_pago.includes('cloud.abitmedia.com')) ? usedispatch(setModal({ nombre: 'pago', estado: row.link_comprobante })) : usedispatch(setModal({ nombre: 'firma', estado: { ...row } }))
        } if (row.link_comprobante) {
            usedispatch(setModal({ nombre: 'pago', estado: row.link_comprobante }))
        }
    }
    return (
        <>
            {datos.length > 0 ?
                <MaterialReactTable
                    columns={listaRegistrosuscri}
                    data={datos}
                    muiTableProps={{
                        sx: {
                            tableLayout: 'flex'
                        }
                    }}
                    enableRowActions
                    positionActionsColumn="last"
                    renderRowActions={({ row }) => {
                        const compra = row.original

                        // Metodos de pasarela que se pagan abriendo un link externo
                        // (link_pago): Tarjeta/Abitmedia, PagoPlux, Payphone, Duna,
                        // Stripe y PayPal -- misma lista que usa el resto de la
                        // pagina (ver Detalleregistro). Deposito se "paga" reportando
                        // el comprobante y Efectivo se cancela en ventanilla.
                        const METODOS_LINK_PAGO = ["Tarjeta", "PagoPlux", "Payphone", "Duna", "Stripe", "PayPal"]
                        const esLinkPago = METODOS_LINK_PAGO.includes(compra.forma_pago)

                        // PAGAR: unicamente compras que siguen Pendientes y tienen
                        // link de pago disponible. Antes la condicion tenia un bug de
                        // precedencia de operadores:
                        //   A && B && C || D   ->   (A && B && C) || D
                        // con D = (forma_pago == "Payphone"), asi que CUALQUIER compra
                        // Payphone (incluso Anulada o ya Pagada) entraba a mostrar
                        // "Pagar", y para Tarjeta el filtro solo excluia Expirado y
                        // Pagado (no Anulado), por eso "Pagar" salia en compras
                        // anuladas y pagadas. Ademas PagoPlux/Duna/Stripe/PayPal
                        // nunca mostraban el boton.
                        const puedePagar = compra.estado_pago == "Pendiente"
                            && esLinkPago
                            && compra.link_pago != null

                        // ANULAR: toda compra Pendiente puede anularse. Junto con
                        // "Pagar" son los dos botones que debe tener una compra
                        // pendiente por link.
                        const puedeAnular = compra.estado_pago == "Pendiente"

                        // REPORTAR PAGO: solo Deposito que todavia no esta cerrado.
                        const puedeReportar = compra.forma_pago == "Deposito"
                            && compra.estado_pago != "Pagado"
                            && compra.estado_pago != "Comprobar"
                            && compra.estado_pago != "Expirado"
                            && compra.estado_pago != "Anulado"

                        // ELIMINAR: compra por link que se quedo sin link_pago y no
                        // llego a pagarse/anularse/expirar (caso "atascado"), para
                        // poder sacarla y volver a comprar.
                        const puedeEliminar = esLinkPago
                            && compra.link_pago == null
                            && compra.estado_pago != "Pendiente"
                            && compra.estado_pago != "Pagado"
                            && compra.estado_pago != "Anulado"
                            && compra.estado_pago != "Expirado"

                        // FIRMAR VOUCHER: compra con Tarjeta ya Pagada que aun no
                        // tiene espacio/localidad asignada.
                        const puedeFirmarVoucher = compra.estado_pago == "Pagado"
                            && compra.forma_pago == "Tarjeta"
                            && (compra.id_espacio_localida == null || compra.id_espacio_localida == 0)

                        // COMPROBAR: solo para el operador (clienteInfo), Deposito sin
                        // comprobante cargado.
                        const puedeComprobar = clienteInfo()
                            && compra.forma_pago == "Deposito"
                            && compra.link_comprobante == null

                        return (
                            <Box sx={{ display: 'flex' }}>
                                {puedeReportar ?
                                    <Tooltip title="Reportar pago" placement="top">
                                        <IconButton
                                            onClick={() => abrirModal(compra)}
                                            color="error"
                                            aria-label="Consolidar"
                                        >
                                            <Summarize />
                                            Reportar pago
                                        </IconButton>
                                    </Tooltip> : ""
                                }
                                {puedePagar ?
                                    <Tooltip title="Pagar" placement="top">
                                        <a className=" btn btn-default btn-sm"
                                            onClick={() => usedispatch(setModal({ nombre: 'pago', estado: compra.link_pago }))}
                                        >
                                            <i className="fa fa-credit-card" ></i> Pagar
                                        </a>
                                    </Tooltip> : ""
                                }
                                {puedeAnular ?
                                    <Tooltip title="Anular compra" placement="top">
                                        <Button
                                            color="warning"
                                            onClick={() => anularCompra(compra)}
                                        >
                                            <Delete /> <span>Anular compra</span>
                                        </Button>
                                    </Tooltip> : ""
                                }
                                {puedeEliminar ?
                                    <Tooltip title="Eliminar" placement="top">
                                        <Button
                                            color="error"
                                            onClick={() => eliminarregistro(compra)}
                                        >
                                            <Delete /> <span>Eliminar</span>
                                        </Button>
                                    </Tooltip> : ""
                                }
                                {puedeFirmarVoucher ?
                                    <a className=" btn btn-default btn-sm "
                                        style={{ fontWeight: "bold" }}
                                        onClick={() => abrirvoucher(compra)}
                                    >
                                        <i className="fa fa-print" > </i>Firmar voucher
                                    </a> : ""
                                }
                                {puedeComprobar ?
                                    <Tooltip title="Comprobar" placement="top">
                                        <IconButton
                                            color="error"
                                            onClick={() => detalle(compra)}
                                        >
                                            <Visibility />
                                        </IconButton>
                                    </Tooltip> : ""
                                }
                            </Box>
                        )
                    }}
                    localization={MRT_Localization_ES}
                /> : ""}



        </>
    )
}