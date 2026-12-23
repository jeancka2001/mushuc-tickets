import React, { useEffect, useRef, useState } from 'react';
import { motivoDeError } from "utils/motivoError"
import { Html5Qrcode } from 'html5-qrcode';
import { Modal } from "react-bootstrap";
import { GetValores, GetMetodo } from 'utils/CarritoLocalStorang';
import { LimpiarLocalStore, Limpiarseleccion } from 'utils/CarritoLocalStorang';
import { clearMapa } from 'StoreRedux/Slice/mapaLocalSlice';
import { borrarseleccion } from 'StoreRedux/Slice/sillasSlice';
import { setToastes } from 'StoreRedux/Slice/ToastSlice';
import { useDispatch, useSelector } from 'react-redux';
import { setModal } from 'StoreRedux/Slice/SuscritorSlice';
import SweetAlert from 'react-bootstrap-sweetalert';
import { PagoRapido } from 'utils/Querycomnet';
import { AxioBoleteria } from 'utils/index';
import { clienteInfo } from 'utils/DatosUsuarioLocalStorag';
import { logWithCallback } from 'utilsstile.js/style';
import useEnvioCodigoFisico from 'hook/useEnvioCodigoFisico';
import { AsignarFisicosDeVenta, resumenResultados } from 'utils/BoletosFisicosQuery';

const METODOS_LOCALES = ['Efectivo-Local', 'Tarjeta-Local', 'Cortesia'];

/* ── Boletos físicos (impresos de antemano) ──
   El campo "Agregar Boletos" de este modal ya existia y ya manda cada
   codigo tecleado como `codigo_boletos` en el propio registraCompra
   (ver PagoRapido en utils/Querycomnet.js) -- eso no cambia. Lo que se
   agrega aqui es: (1) un selector Digital/Fisico, (2) cuando es Fisico,
   cada codigo se busca contra el inventario de /api/v1/boletos_fisicos
   (subido desde Admin > Evento) para mostrar que seccion/fila-asiento
   trae, y (3) tras la compra, los codigos que matchearon una sola
   seccion se marcan "Vendido" en ese inventario y se canjea la compra
   automaticamente (el papel ya es la prueba de entrada). Un codigo que
   no matchea ninguna seccion (o matchea varias) igual se agrega a
   codigo_boletos como siempre, solo que no se descuenta del inventario. */

const ModalEfectivo = (param) => {
    let { comprar } = param
    let usedispatch = useDispatch()
    const [suelto, SetSuelto] = useState(0)
    const [spiner, setSpiner] = useState(false)
    const modalshow = useSelector((state) => state.SuscritorSlice.modal)
    const [alert, setAlert] = useState(null)
    const [inputValue, setInputValue] = useState('');
    const [ticktes, setTickets] = useState([])

    // Opciones del modal de confirmación local
    const [mostrarConfirm, setMostrarConfirm] = useState(false)
    const [opcionCanjear, setOpcionCanjear] = useState(false)
    const [opcionEnviarCorreo, setOpcionEnviarCorreo] = useState(false)

    // 'digital' = como siempre. 'fisico' = boleto impreso de antemano:
    // cada codigo tecleado se busca contra el inventario de boletos_fisicos.
    const [tipoBoleto, setTipoBoleto] = useState('digital')

    // Tarjeta física (POS en mano): número de lote y referencia del
    // voucher -- obligatorios, máximo 6 dígitos cada uno. El backend
    // también los valida (por si se llega a saltar esto).
    const [tarjetaLote, setTarjetaLote] = useState('')
    const [tarjetaReferencia, setTarjetaReferencia] = useState('')
    const esTarjetaFisica = GetMetodo() === 'Tarjeta-Local'
    const DIGITOS_TARJETA = /^\d{1,6}$/
    const faltanDatosTarjetaFisica = esTarjetaFisica
        && (!DIGITOS_TARJETA.test(tarjetaLote) || !DIGITOS_TARJETA.test(tarjetaReferencia))
    // codigo -> seccion, solo para los codigos que matchearon UNA sola
    // seccion en el inventario (los que no matchean, o matchean mas de
    // una, no se guardan aqui y por lo tanto no se descuentan del
    // inventario al confirmar -- igual quedan en codigo_boletos).
    const [seccionPorCodigo, setSeccionPorCodigo] = useState({})
    const [buscandoCodigo, setBuscandoCodigo] = useState(false)
    // Escaneo con la camara (html5-qrcode) -- complementa al lector de
    // codigo de barras por teclado y al tecleo manual, que ya funcionan
    // sin esto.
    const [mostrarCamara, setMostrarCamara] = useState(false)
    const scannerRef = useRef(null)
    const inputTicketsRef = useRef(null)

    const handleInputChange = (event) => {
        registrarTecleo(event.target.value);
        setInputValue(event.target.value);
    };

    const normalizarTexto = (s) => String(s || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .trim();

    /* Compara lo que trae el boleto impreso (fila_asiento, texto libre)
       contra el asiento real que le corresponde segun el orden en que se
       escaneo (fila/silla ya separados). Best-effort por texto. */
    const coincideConAsiento = (filaAsiento, asiento) => {
        if (!asiento) return true // sin dato del asiento (correlativo) -- no hay con que comparar
        const texto = normalizarTexto(filaAsiento)
        if (!texto) return false
        const okSilla = !asiento.silla || texto.includes(normalizarTexto(asiento.silla))
        const okFila = !asiento.fila || texto.includes(normalizarTexto(asiento.fila))
        return okSilla && okFila
    };

    const cantidadFisicaMax = () => {
        const n = obtenerAsientosReservados().length
        return n > 0 ? n : 1
    };

    /* Boleto encontrado pero que NO coincide con el asiento que le toca --
       se pide confirmacion explicita (SweetAlert con 2 botones) antes de
       agregarlo. Reusa el mismo slot "alert" que succesAlert(). */
    const confirmarAsientoNoCoincide = (codigo, seccion, filaAsiento) => {
        setAlert(
            <SweetAlert
                warning
                style={{ display: "block", marginTop: "-100px" }}
                title="El boleto no coincide con el asiento"
                closeOnClickOutside={false}
                onConfirm={() => {
                    setSeccionPorCodigo(prev => ({ ...prev, [codigo]: seccion }))
                    usedispatch(setToastes({ show: true, message: 'Boleto agregado igual -- revisa que sea el correcto.', color: 'bg-warning', estado: 'Boleto físico' }))
                    hideAlert()
                }}
                onCancel={() => {
                    setTickets(prev => prev.filter(c => c !== codigo))
                    hideAlert()
                }}
                confirmBtnBsStyle="warning"
                cancelBtnBsStyle="danger"
                confirmBtnText="Está bien"
                cancelBtnText="Salir"
                showCancel
                closeAnim={{ name: 'hideSweetAlert', duration: 500 }}
            >
                Este boleto es de {seccion}{filaAsiento ? ` · ${filaAsiento}` : ''}, pero no coincide con el asiento que le corresponde. ¿Continuar de todas formas?
            </SweetAlert>
        );
    };

    const buscarBoletoFisico = async (codigo, indiceAsiento) => {
        const codigoEvento = sessionStorage.getItem('eventoid')
        if (!codigoEvento) return
        setBuscandoCodigo(true)
        try {
            const { data } = await AxioBoleteria.get('api/v1/boletos_fisicos/buscar', { params: { codigoEvento, codigo_barras: codigo } })
            if (data?.success && Array.isArray(data.data) && data.data.length === 1) {
                const f = data.data[0]
                const asiento = obtenerAsientosReservados()[indiceAsiento]
                if (asiento && !coincideConAsiento(f.fila_asiento, asiento)) {
                    confirmarAsientoNoCoincide(codigo, f.seccion, f.fila_asiento)
                    return
                }
                setSeccionPorCodigo(prev => ({ ...prev, [codigo]: f.seccion }))
                usedispatch(setToastes({ show: true, message: `Boleto encontrado: ${f.seccion}${f.fila_asiento ? ' · ' + f.fila_asiento : ''}`, color: 'bg-success', estado: 'Boleto físico' }))
            } else if (data?.success && Array.isArray(data.data) && data.data.length > 1) {
                usedispatch(setToastes({ show: true, message: `Ese código existe en ${data.data.length} secciones distintas -- se agrega igual, pero no se descuenta del inventario`, color: 'bg-warning', estado: 'Boleto físico' }))
            } else {
                usedispatch(setToastes({ show: true, message: 'No se encontró ese código en el inventario de boletos físicos -- se agrega igual', color: 'bg-warning', estado: 'Boleto físico' }))
            }
        } catch (error) {
            logWithCallback(error)
        } finally {
            setBuscandoCodigo(false)
        }
    };

    const agregarCodigo = (codigo) => {
        if (!codigo) return
        setInputValue("")
        if (ticktes.includes(codigo)) return
        if (ticktes.length >= cantidadFisicaMax()) {
            usedispatch(setToastes({ show: true, message: `Ya escaneaste los ${cantidadFisicaMax()} boletos de esta venta`, color: 'bg-warning', estado: 'Boleto físico' }))
            return
        }
        const indice = ticktes.length
        setTickets(prev => [...prev, codigo])
        if (tipoBoleto === 'fisico') buscarBoletoFisico(codigo, indice)
    };

    /* Auto-envío del codigo fisico (ver hook/useEnvioCodigoFisico): el lector de codigo de
       barras se envia enseguida; lo tecleado a mano espera 3 s (o solo Enter / "Buscar boleto"
       si la busqueda automatica esta apagada). En digital se deja como siempre: solo Enter. */
    const { registrarTecleo, automatica, cambiarAutomatica, segundosManual } = useEnvioCodigoFisico({
        valor: inputValue, activo: tipoBoleto === 'fisico', enviar: agregarCodigo,
    });

    /* Autoenfoca el campo apenas se elige "Boleto físico", para poder
       escanear de inmediato. */
    useEffect(() => {
        if (tipoBoleto !== 'fisico') return
        const t = setTimeout(() => inputTicketsRef.current?.focus(), 50)
        return () => clearTimeout(t)
    }, [tipoBoleto]);

    const handleKeyPress = (event) => {
        if (event.key === 'Enter') {
            if (inputValue != "") {
                agregarCodigo(inputValue)
            }
        }
    };

    /* Abre/cierra el lector de camara. El <div id="reader-fisico"> vive
       siempre en el DOM (oculto con d-none) para que Html5Qrcode tenga
       donde montarse apenas se pide abrir la camara. */
    useEffect(() => {
        if (!mostrarCamara) return
        const scanner = new Html5Qrcode('reader-fisico')
        scannerRef.current = scanner
        scanner.start(
            { facingMode: 'environment' },
            { fps: 10, qrbox: 250 },
            (decodedText) => {
                agregarCodigo(decodedText)
                setMostrarCamara(false)
            },
            () => { /* frame sin codigo -- ignorar, sigue intentando */ }
        ).catch((err) => {
            logWithCallback(err)
            usedispatch(setToastes({ show: true, message: 'No se pudo abrir la cámara', color: 'bg-danger', estado: 'Error' }))
            setMostrarCamara(false)
        })
        return () => {
            scannerRef.current?.stop().then(() => scannerRef.current?.clear()).catch(() => {})
            scannerRef.current = null
        }
    }, [mostrarCamara]);
    function borrar() {
        Limpiarseleccion()
        LimpiarLocalStore()
        usedispatch(setModal({ nombre: "", estado: "" }))
        usedispatch(clearMapa({}))
        usedispatch(borrarseleccion({ estado: "seleccionado" }))
        hideAlert()
        setMostrarConfirm(false)
        setTipoBoleto('digital')
        setSeccionPorCodigo({})
        setTarjetaLote('')
        setTarjetaReferencia('')
    }
    const succesAlert = () => {
        setAlert(
            <SweetAlert
                warning
                style={{ display: "block", marginTop: "-100px" }}
                title="Esta seguro de cancelar la venta"
                closeOnClickOutside={false}
                onConfirm={() => borrar()}
                onCancel={() => hideAlert()}
                confirmBtnBsStyle="success"
                cancelBtnBsStyle="danger"
                confirmBtnText="Si, Borrar"
                cancelBtnText="Cancelar"
                showCancel
                closeAnim={{ name: 'hideSweetAlert', duration: 500 }}
            >
                Desea borrar los datos y continuar
            </SweetAlert>
        );
    }
    const hideAlert = () => {
        setAlert(null)
    }
    function onchange(e) {
        // total_con_descuento = lo que realmente se cobra (igual a total si no
        // hay descuento elegido en la pagina de venta).
        let total = parseFloat(GetValores().total_con_descuento ?? GetValores().total)
        let valor = parseFloat(total) - parseFloat(e.value)
        SetSuelto(valor)
    }

    /** Ejecuta la compra con las opciones elegidas */
    /* Mismo criterio que PagoRapido() en utils/Querycomnet.js para armar
       los ids de asiento (localidades_items.id) de la venta -- se lee
       directo de sessionStorage porque PagoRapido no devuelve esta lista
       en su respuesta. Vacio para localidades correlativas sin mapa. */
    function obtenerAsientosReservados() {
        const asientos = sessionStorage.getItem("asientosList") != null
            ? JSON.parse(sessionStorage.getItem("asientosList"))
                .map(e => e.ids ?? e.idsilla ?? e.id_silla ?? null)
                .filter(e => e != null)
            : []
        const correlativos = sessionStorage.getItem("sillascorre") != null
            ? JSON.parse(sessionStorage.getItem("sillascorre"))
            : []
        return [...asientos, ...correlativos]
    }

    /* Marca en el inventario los codigos que matchearon una sola seccion, y
       canjea la compra completa -- el boleto impreso ya es la prueba de
       entrada, no hace falta otro escaneo en la puerta. Ademas, si se
       conoce el asiento (id_localidades_items), reemplaza el QR REAL de
       ese asiento por el codigo impreso (ver AsignarBoletoFisico en el
       backend) -- asi la app de canje de la puerta reconoce el boleto
       fisico directamente. Se hace best-effort DESPUES de que la compra
       ya quedo registrada: si algo de esto falla no se revierte la venta,
       solo queda sin marcar en el inventario (se puede corregir a mano
       desde Admin > Evento). */
    async function asignarBoletosFisicosYCanjear(idRegistraCompra) {
        const idOperador = clienteInfo() != null ? clienteInfo().id : 0
        // Todos los codigos se asignan a los boletos de la compra (tambien los que no estan en el
        // inventario o no se encontro su seccion): su QR pasa a ser el del boleto impreso.
        try {
            const r = await AsignarFisicosDeVenta(idRegistraCompra, ticktes, seccionPorCodigo, obtenerAsientosReservados())
            const fallos = resumenResultados(r)
            if (fallos) usedispatch(setToastes({ show: true, message: `Compra #${idRegistraCompra}: ${fallos}. Corrígelo en el detalle de la orden → Boletos físicos.`, color: 'bg-warning', estado: 'Boletos físicos' }))
        } catch (error) { logWithCallback(error) }
        try {
            await AxioBoleteria.post('api/v1/canje_boleto', {
                id_registraCompra: idRegistraCompra, canjeado: 'CANJEADO', id_operador: idOperador, id_usuario: 0,
            })
        } catch (error) { logWithCallback(error) }
    }

    function ejecutarCompra(canjear, enviarCorreo) {
        setMostrarConfirm(false)
        setSpiner(true)
        sessionStorage.setItem("ticktesfisio", JSON.stringify(ticktes))
        const esFisico = tipoBoleto === 'fisico'
        PagoRapido("", { canjear: canjear || esFisico, enviarCorreo, tarjetaLote, tarjetaReferencia }).then(ouput => {
            if (ouput.success) {
                usedispatch(setModal({ nombre: "", estado: "" }))
                usedispatch(setToastes({ show: true, message: 'Registro generado exitosamente', color: 'bg-success', estado: "compra guardada" }))
                setSpiner(false)
                if (esFisico && ouput.id) asignarBoletosFisicosYCanjear(ouput.id)
                comprar()
                borrar()
            } else {
                usedispatch(setToastes({ show: true, message: motivoDeError(ouput, 'No se registró la venta. Intenta de nuevo.'), color: 'bg-danger', estado: "Venta no registrada" }))
                setSpiner(false)
            }
        }).catch(err => {
            setSpiner(false)
        })
    }

    /** Al pulsar COBRAR: si es método local muestra confirmación, si no procede directo */
    function creaComprobante() {
        const metodoActual = GetMetodo()
        if (METODOS_LOCALES.includes(metodoActual)) {
            setOpcionCanjear(false)
            setOpcionEnviarCorreo(false)
            setTipoBoleto('digital')
            setSeccionPorCodigo({})
            setMostrarConfirm(true)
            return
        }
        ejecutarCompra(false, false)
    }

    useEffect(() => {
        const handler = function (e) {
            var n = (e = e || window.event).keyCode || e.which,
                t = -1 != "0123456789.".indexOf(String.fromCharCode(n));
            (t = 8 == n || n >= 35 && n <= 40 || 46 == n || t) || (e.returnValue = !1, e.preventDefault && e.preventDefault())
        }
        $(".numero").on("keypress", handler)
        return () => $(".numero").off("keypress", handler)
    }, []);
    function Qitar(e) {
        if (e != "") {
            let arr = ticktes.filter(f => f != e)
            setTickets(arr)
            // Si era un boleto fisico, deja de contarse para descontar del inventario
            setSeccionPorCodigo(prev => { const nuevo = { ...prev }; delete nuevo[e]; return nuevo })
        }
    }
    useEffect(() => {
    }, [modalshow.nombre == "modalpago" ? true : false])

    return (
        <>
            {alert}
            <iframe className='d-none' id="main-iframe" ></iframe>
            <Modal
                show={modalshow.nombre == "modalpago" ? true : false}
                size='lg'
            >
                <Modal.Header className='py-3'>
                    <h5><span className="text-danger" ></span> </h5>
                    <button type="button" className="close"
                        onClick={() => succesAlert()}>
                        ×
                    </button>
                </Modal.Header>
                <Modal.Body>

                    {/* ── Modal de confirmación para métodos locales ── */}
                    {mostrarConfirm ? (
                        <div className="container py-2">
                            <h5 className="text-center fw-bold mb-3">
                                La compra está lista para finalizar
                            </h5>
                            <p className="text-center text-muted mb-4">
                                ¿Desea realizar el canje de las entradas en este momento?
                            </p>

                            {tipoBoleto === 'fisico' && (
                                <p className="text-center text-success mb-3">
                                    <strong>Boleto físico:</strong> se canjeará automáticamente al finalizar (el impreso ya es la entrada).
                                </p>
                            )}

                            <div className="border rounded p-3 mb-3">
                                {tipoBoleto !== 'fisico' && (
                                    <div className="form-check mb-3">
                                        <label className="form-check-label">
                                            <input
                                                type="checkbox"
                                                className="form-check-input"
                                                checked={opcionCanjear}
                                                onChange={e => setOpcionCanjear(e.target.checked)}
                                            />
                                            <span className="form-check-sign"></span>
                                            <strong>Canjear entradas inmediatamente</strong>
                                            <br />
                                            <small className="text-muted" style={{ paddingLeft: '4px' }}>
                                                Marca las entradas como canjeadas al finalizar la compra.
                                            </small>
                                        </label>
                                    </div>
                                )}

                                <div className="form-check">
                                    <label className="form-check-label">
                                        <input
                                            type="checkbox"
                                            className="form-check-input"
                                            checked={opcionEnviarCorreo}
                                            onChange={e => setOpcionEnviarCorreo(e.target.checked)}
                                        />
                                        <span className="form-check-sign"></span>
                                        <strong>Enviar entradas al correo electrónico</strong>
                                        <br />
                                        <small className="text-muted" style={{ paddingLeft: '4px' }}>
                                            Envía las entradas al correo del cliente al finalizar.
                                        </small>
                                    </label>
                                </div>
                            </div>

                            {esTarjetaFisica && faltanDatosTarjetaFisica && (
                                <p className="text-center text-danger mb-3">
                                    Ingresa el número de lote y la referencia de la tarjeta (máximo 6 dígitos cada uno) para poder continuar.
                                </p>
                            )}

                            <div className="d-flex justify-content-around pt-2">
                                <button
                                    className="btn btn-success col-5"
                                    disabled={faltanDatosTarjetaFisica}
                                    onClick={() => ejecutarCompra(opcionCanjear, opcionEnviarCorreo)}
                                >
                                    <i className="fa fa-check mr-1"></i> Sí, Finalizar
                                </button>
                                <button
                                    className="btn btn-danger col-5"
                                    onClick={() => setMostrarConfirm(false)}
                                >
                                    <i className="fa fa-times mr-1"></i> Cancelar
                                </button>
                            </div>
                        </div>
                    ) : (
                        /* ── Contenido normal del modal ── */
                        <div className="container ">
                            <div className='d-flex col-12 justify-content-end align-items-center px-0' >
                                <div><button className='close text-dark' onClick={() => usedispatch(setModal({ nombre: "ModalDetalle", estado: "" }))} >  <i className="bi bi-caret-left-fill"></i>  </button></div>
                            </div>
                            <div className="d-flex flex-column " >
                                <h3 className='text-center'> VALOR EFECTIVO </h3>
                                <div className='container'>
                                    <input className='numero form-control'
                                        type="number"
                                        onChange={(e) => onchange(e.target)}
                                        placeholder='Obtener cambio'
                                    >
                                    </input>
                                </div>
                                <table className="table table-borderless ">
                                    <tbody>
                                        <tr>
                                            <th scope="row"></th>
                                            <td className='text-end' >Subtotal:</td>
                                            <td className='text-center'>${GetValores().subtotal}</td>
                                        </tr>
                                        <tr>
                                            <th scope="row"></th>
                                            <td className='text-end' >Comisión por Boleto:</td>
                                            <td className='text-center'>${GetValores().comision}</td>
                                        </tr>
                                        {parseFloat(GetValores().comision_extra) > 0 && <tr>
                                            <th scope="row"></th>
                                            <td className='text-end' >{GetValores().comision_extra_nombre}:</td>
                                            <td className='text-center'>${GetValores().comision_extra}</td>
                                        </tr>}
                                        <tr>
                                            <th scope="row"></th>
                                            <td className='text-end' >Total:</td>
                                            <td className='text-center'>${(parseFloat(GetValores().total_con_descuento ?? GetValores().total)).toFixed(2)}</td>
                                        </tr>
                                        <tr>
                                            <th scope="row"></th>
                                            <td className='text-end' >Cambio:</td>
                                            <td className='text-center'>${suelto.toFixed(2)}</td>
                                        </tr>
                                    </tbody>
                                </table>

                                <div className="container d-flex flex-column  text-between p-3">
                                    {esTarjetaFisica && (
                                        <div className="row mb-2 g-2">
                                            <div className="col-6">
                                                <label className="text-muted" style={{ fontSize: '0.8em' }}>Número de lote</label>
                                                <input type="text" inputMode="numeric" maxLength={6}
                                                    className="form-control"
                                                    value={tarjetaLote}
                                                    onChange={(e) => setTarjetaLote(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                                    placeholder="Ej: 001234" />
                                            </div>
                                            <div className="col-6">
                                                <label className="text-muted" style={{ fontSize: '0.8em' }}>Referencia</label>
                                                <input type="text" inputMode="numeric" maxLength={6}
                                                    className="form-control"
                                                    value={tarjetaReferencia}
                                                    onChange={(e) => setTarjetaReferencia(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                                    placeholder="Ej: 998877" />
                                            </div>
                                        </div>
                                    )}
                                    {METODOS_LOCALES.includes(GetMetodo()) && (
                                        <div className="row mb-2">
                                            <div className="btn-group" role="group">
                                                <button type="button"
                                                    className={`btn btn-sm ${tipoBoleto === 'digital' ? 'btn-primary' : 'btn-outline-primary'}`}
                                                    onClick={() => setTipoBoleto('digital')}
                                                >Boleto digital</button>
                                                <button type="button"
                                                    className={`btn btn-sm ${tipoBoleto === 'fisico' ? 'btn-primary' : 'btn-outline-primary'}`}
                                                    onClick={() => setTipoBoleto('fisico')}
                                                >Boleto físico</button>
                                            </div>
                                        </div>
                                    )}
                                    <div className='row '>
                                        <strong>{tipoBoleto === 'fisico' ? 'Escanear/ingresar boleto(s) físico(s)' : 'Agregar Boletos'}</strong>
                                        {tipoBoleto === 'fisico' && (
                                            <small className="text-muted mb-1">
                                                <strong>{ticktes.length} de {cantidadFisicaMax()}</strong> boletos escaneados.{' '}
                                                Escanea el código con el lector (o cámara) o tecléalo y presiona Enter o <b>Buscar</b>.
                                                {buscandoCodigo ? ' Buscando…' : ''}
                                            </small>
                                        )}
                                        <div className='container d-flex gap-2 align-items-center'>
                                            <input ref={inputTicketsRef} className='numero form-control'
                                                type="text"
                                                value={inputValue}
                                                disabled={tipoBoleto === 'fisico' && ticktes.length >= cantidadFisicaMax()}
                                                onChange={handleInputChange}
                                                onKeyPress={handleKeyPress}
                                                placeholder={tipoBoleto === 'fisico' ? 'código de barras' : 'ticktes'}
                                            >
                                            </input>
                                            {tipoBoleto === 'fisico' && (
                                                <button type="button" className="btn btn-primary text-nowrap"
                                                    title="Buscar boleto"
                                                    disabled={!inputValue.trim() || ticktes.length >= cantidadFisicaMax()}
                                                    onClick={() => agregarCodigo(inputValue.trim())}>
                                                    <i className="fa fa-search" /> Buscar
                                                </button>
                                            )}
                                            {tipoBoleto === 'fisico' && (
                                                <button type="button" className="btn btn-outline-primary"
                                                    disabled={ticktes.length >= cantidadFisicaMax()}
                                                    onClick={() => setMostrarCamara(v => !v)}>
                                                    <i className="fa fa-camera" />
                                                </button>
                                            )}
                                        </div>
                                        {tipoBoleto === 'fisico' && (
                                            <div className="container form-check mt-1 ms-2">
                                                <input className="form-check-input" type="checkbox" id="busquedaAutoFisico"
                                                    checked={automatica} onChange={(e) => cambiarAutomatica(e.target.checked)} />
                                                <label className="form-check-label" htmlFor="busquedaAutoFisico" style={{ fontSize: '0.85em' }}>
                                                    Buscar solo al dejar de escribir {segundosManual} s (el lector de código siempre busca al instante)
                                                </label>
                                            </div>
                                        )}
                                        {tipoBoleto === 'fisico' && (
                                            <div className={mostrarCamara ? 'container mt-2' : 'd-none'}>
                                                <div id="reader-fisico" style={{ width: '100%', maxWidth: 320 }} />
                                                {mostrarCamara && (
                                                    <button type="button" className="btn btn-sm btn-outline-secondary mt-2"
                                                        onClick={() => setMostrarCamara(false)}>Cancelar escaneo</button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                    {esTarjetaFisica && faltanDatosTarjetaFisica && (
                                        <p className="text-danger text-center mb-2" style={{ fontSize: '0.85em' }}>
                                            Ingresa el número de lote y la referencia de la tarjeta (máximo 6 dígitos cada uno) para poder continuar.
                                        </p>
                                    )}
                                    <div className="d-flex justify-content-center pt-3  p-1">
                                        <button className="btn btn-primary col-12"
                                            disabled={spiner || faltanDatosTarjetaFisica}
                                            onClick={creaComprobante}
                                        >COBRAR</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                </Modal.Body>
                <Modal.Footer>
                    <div className="d-flex flex-wrap" style={{ minHeight: '10px', maxHeight: '150px', overflowY: 'auto', overflowX: 'hide', }}>
                        {ticktes.length > 0 ?
                            ticktes.map(e => {
                                return (<div key={e}>
                                    <li className='  d-flex agregados rounded-5  bg-success justify-content-center align-items-center '
                                        onClick={() => Qitar(e)}
                                        style={{ height: '30px', width: '120px', margin: '1px' }} >
                                        <div className={'d-flex   text-white justify-content-center  '} >
                                            <div className="d-flex  justify-content-center text-center p-2">
                                                <span className="mx-1" style={{ fontSize: '0.8em' }}>{e}</span>
                                                <span title="Quitar" style={{ fontWeight: 'bold', cursor: 'pointer' }}>×</span>
                                            </div>
                                        </div>
                                    </li>
                                </div>)
                            }) : ""
                        }
                    </div>
                </Modal.Footer>
            </Modal>
        </>
    )
}

export default ModalEfectivo;
