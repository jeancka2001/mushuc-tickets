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
import { Obtenerlinkimagen } from "utils/Querypanel";
import { buscarcliente, actualizarImgSuscriptor } from "utils/Querypanelsigui";

const DEFAULT_IMG_SUSCRIPTOR = "https://inbox.send.ec/api/upload?file=image/whatsapp-image-1787769888056.jpg"
export default function ListaderegistroView(props) {
    let { cedula } = props
    let usedispatch = useDispatch()
    let history = useNavigate()
    const [datos, setDatos] = useState([])
    const [alert, setAlert] = useState(null);
    const [imgSuscriptor, setImgSuscriptor] = useState(null)
    const [showMenuFoto, setShowMenuFoto] = useState(false)
    const [subiendoFoto, setSubiendoFoto] = useState(false)

    useEffect(() => {
        let user = getDatosUsuariosLocalStorag()
        if (!user?.cedula) return
        buscarcliente({ cedula: user.cedula, email: '' }).then(res => {
            if (res?.success && res?.data) {
                setImgSuscriptor(res.data.img_suscriptor || null)
            }
        }).catch(err => logWithCallback(err))
    }, [])

    const subirFotoPerfil = async (file) => {
        if (!file) return
        let user = getDatosUsuariosLocalStorag()
        if (!user?.cedula) return
        setShowMenuFoto(false)
        setSubiendoFoto(true)
        try {
            const url = await Obtenerlinkimagen(file)
            if (!url) {
                usedispatch(setToastes({ show: true, message: 'No se pudo subir la imagen', color: 'bg-danger', estado: 'Error' }))
                return
            }
            const resp = await actualizarImgSuscriptor({ cedula: user.cedula, img_suscriptor: url })
            if (resp?.success) {
                setImgSuscriptor(url)
            } else {
                usedispatch(setToastes({ show: true, message: resp?.message || 'No se pudo guardar la imagen', color: 'bg-danger', estado: 'Error' }))
            }
        } catch (error) {
            logWithCallback(error)
            usedispatch(setToastes({ show: true, message: 'No se pudo subir la imagen', color: 'bg-danger', estado: 'Error' }))
        } finally {
            setSubiendoFoto(false)
        }
    }

    const quitarFotoPerfil = async () => {
        let user = getDatosUsuariosLocalStorag()
        if (!user?.cedula) return
        setShowMenuFoto(false)
        setSubiendoFoto(true)
        try {
            const resp = await actualizarImgSuscriptor({ cedula: user.cedula, img_suscriptor: null })
            if (resp?.success) {
                setImgSuscriptor(null)
            } else {
                usedispatch(setToastes({ show: true, message: resp?.message || 'No se pudo quitar la imagen', color: 'bg-danger', estado: 'Error' }))
            }
        } catch (error) {
            logWithCallback(error)
        } finally {
            setSubiendoFoto(false)
        }
    }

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
            <div className="d-flex align-items-center gap-3 mb-3 p-2">
                <div style={{ position: 'relative', width: 72, height: 72 }}>
                    <img
                        src={imgSuscriptor || DEFAULT_IMG_SUSCRIPTOR}
                        alt="Foto de perfil"
                        style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover', border: '1px solid #ddd' }}
                    />
                    <button
                        type="button"
                        onClick={() => setShowMenuFoto(v => !v)}
                        style={{
                            position: 'absolute', bottom: -2, right: -2, width: 26, height: 26,
                            borderRadius: '50%', border: '1px solid #ccc', background: '#fff',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            cursor: 'pointer', padding: 0
                        }}
                        title="Cambiar foto de perfil"
                    >
                        <i className="fa fa-pencil" style={{ fontSize: '0.7em' }}></i>
                    </button>
                    {showMenuFoto && (
                        <div style={{
                            position: 'absolute', top: 78, left: 0, zIndex: 20,
                            background: '#fff', border: '1px solid #ddd', borderRadius: 8,
                            boxShadow: '0 2px 8px rgba(0,0,0,0.15)', minWidth: 160, padding: 4
                        }}>
                            <label className="d-block px-2 py-1 mb-0" style={{ cursor: 'pointer', fontSize: '0.85em' }}>
                                Subir imagen
                                <input type="file" accept="image/*" className="d-none"
                                    onChange={(e) => subirFotoPerfil(e.target.files[0])} />
                            </label>
                            <div className="px-2 py-1" style={{ cursor: 'pointer', fontSize: '0.85em' }}
                                onClick={quitarFotoPerfil}>
                                Quitar imagen
                            </div>
                        </div>
                    )}
                </div>
                {subiendoFoto && <small className="text-muted">Guardando foto...</small>}
            </div>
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
                        return (

                            <Box sx={{ display: 'flex' }}>
                                {row.original.forma_pago == "Deposito" && row.original.estado_pago != "Pagado" && row.original.estado_pago != "Comprobar" && row.original.estado_pago != "Expirado" && row.original.estado_pago != "Anulado" ?
                                    <Tooltip
                                        title="Reportar pago" placement="top"
                                    >
                                        <IconButton
                                            onClick={() => abrirModal(row.original)}
                                            color="error"
                                            aria-label="Consolidar"
                                        >
                                            <Summarize />

                                            Reportar pago
                                        </IconButton>
                                    </Tooltip> :
                                    ""
                                }
                                {row.original.estado_pago == "Pendiente" ?
                                    <Tooltip title="Anular compra" placement="top">
                                        <Button
                                            color="warning"
                                            onClick={() => anularCompra(row.original)}
                                        >
                                            <Delete /> <span>Anular compra</span>
                                        </Button>
                                    </Tooltip> : ""
                                }
                                {row.original.estado_pago != "Expirado" && row.original.estado_pago != "Pagado" && row.original.forma_pago == "Tarjeta" || row.original.forma_pago == "Payphone" ?
                                    row.original.link_pago != null ?
                                        <a className=" btn btn-default btn-sm"
                                            onClick={() => usedispatch(setModal({ nombre: 'pago', estado: row.original.link_pago }))}
                                        >
                                            <i className="fa fa-credit-card" ></i> Pagar
                                        </a>
                                        : (row.original.estado_pago != 'Anulado') ?
                                            <Tooltip
                                                title="Eliminar" placement="top">
                                                <Button
                                                    color="error"
                                                    onClick={() => eliminarregistro(row.original)}
                                                >
                                                    <Delete /> <span>Eliminar</span>
                                                </Button>
                                            </Tooltip> : "" :
                                    (row.original.estado_pago != "Pagado" || row.original.forma_pago != "Tarjeta") ?
                                        "" :
                                        (row.original.id_espacio_localida == null || row.original.id_espacio_localida == 0) ?
                                            <a className=" btn btn-default btn-sm "
                                                style={{
                                                    fontWeight: "bold"
                                                }}
                                                onClick={() => abrirvoucher(row.original)}
                                            >
                                                <i className="fa fa-print" > </i>Firmar voucher
                                            </a> : ""



                                }
                                {clienteInfo() && row.original.forma_pago == "Deposito" && row.original.link_comprobante == null ?
                                    <Tooltip
                                        title="Comprobar" placement="top"
                                    >
                                        <IconButton
                                            color="error"
                                            onClick={() => detalle(row.original)}
                                        >
                                            <Visibility />
                                        </IconButton>
                                    </Tooltip> : ""}


                            </Box>
                        )
                    }}
                    localization={MRT_Localization_ES}
                /> : ""}



        </>
    )
}