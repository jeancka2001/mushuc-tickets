import { MARCA } from "marca";
import { motivoDeError } from "utils/motivoError"
import AvisoOperadorPago from "views/Components/AvisoOperadorPago"
import React, { useEffect, useRef, useState } from 'react';
import { Modal, Container } from 'react-bootstrap';
import { Salircliente } from 'utils/constantes';
import metodos from "../../../assets/Banco_Internacional_Ecuador.png";
import { ReportarDepositoCompra, EnviarmensajeWhastapp } from "../../../utils/Query";
import { useSelector, useDispatch } from 'react-redux';
import SweetAlert from 'react-bootstrap-sweetalert';
import { setModal } from 'StoreRedux/Slice/SuscritorSlice';
import { GetMetodo } from 'utils/CarritoLocalStorang';
import { GetValores } from 'utils/CarritoLocalStorang';
import { bancos } from 'utils/Imgenesutils';
import { PagoRapido } from 'utils/Querycomnet';
import { setToastes } from 'StoreRedux/Slice/ToastSlice';
import { clienteInfo, getDatosUsuariosLocalStorag } from 'utils/DatosUsuarioLocalStorag';
import ReactGA from 'react-ga4';
import { logWithCallback } from 'utilsstile.js/style';
import { AxioBoleteria } from 'utils/index';
import { Html5Qrcode } from 'html5-qrcode';
import useEnvioCodigoFisico from 'hook/useEnvioCodigoFisico';
import { AsignarFisicosDeVenta, esPersonal, resumenResultados } from 'utils/BoletosFisicosQuery';
let { GUAYAQUIL, numero,
  pacifico, pichincha,
  produbanco, atencion } = bancos
const TRACKING_ID = MARCA.googleAnalytics;
const Reporte = (props) => {

  useEffect(() => { ReactGA.initialize(TRACKING_ID); }, []);
  const {
    setDatoToas, setrepShow, detener, comprar, intervalo,
  } = props
  let usedispatch = useDispatch()
  let evento = sessionStorage.getItem("eventoid")
  let modalshow = useSelector((state) => state.SuscritorSlice.modal)
  const [codigo, setCodigo] = useState("")
  const [alert, setAlert] = useState(null)
  function handelchange(e) {
    setCodigo(e.target.value)
  }
  async function reportarComprobante() {
    if (codigo.length > 4) {
      try {
        const info = await ReportarDepositoCompra(codigo)
        const mensajes = await EnviarmensajeWhastapp(codigo)
        const { msg } = info
        if (msg != null) {
          Salircliente()
          setDatoToas({
            show: true,
            message: 'En breve uno de nuestros colaboradores se comunicar con usted',
            color: 'bg-success',
            estado: 'Se ha Guardado exitosamente su reporte',
          })
          setrepShow(false)
        } else {
          setDatoToas({
            show: true,
            message: 'Hubo un error',
            color: 'bg-success',
            estado: '',
          })
        }

      } catch (error) {
        logWithCallback(error)
      }

    } else {
      setDatoToas({
        show: true,
        message: 'La longitud del código debe ser mayor a 4 dígitos',
        color: 'bg-danger',
        estado: 'Formato ',
      })

    }
  }
  const handlereportColse = () => usedispatch(setModal({ nombre: "", estado: '' }))
  const cerrar = () => {
    setrepShow(false)
    detener()
    hideAlert()
    handlereportColse()
  }

  const succesAlert = () => {
    setAlert(
      <SweetAlert
        style={{ display: "block", marginTop: "-100px" }}


        closeOnClickOutside={false}
        showCancel={false}
        showConfirm={false}
        confirmBtnText="Completar  Compra"
        cancelBtnText="Anular Compra"
        closeAnim={{ name: 'hideSweetAlert', duration: 500 }}

      >
        <div >
          <div className='col-12 pb-3'>
            <img src={atencion} className="img-fluid"
              style={{
                height: 100
              }}
            ></img>


          </div>
          <div>
            <h6 className=' col-9 col-md-12  mx-auto' style={{
              fontWeight: "bold",
              fontSize: "1.0rem"
            }}>¿Quieres abandonar tu proceso de compra?</h6>
            <p> No puedes guardar tu proceso y continuar luego. Si, abandonas perderás tus reservas
            </p>
            <p>  </p>
          </div>


        </div>
        <div className='d-flex  justify-content-around py-4'>
          <div>
            <button className='btn btn-outline-danger  rounded-6' onClick={() => cerrar()}>

              <span style={{
                fontWeight: "bold"
              }}>Anular Compra</span>
            </button>
          </div>
          <div>
            <button className=' btn btn-warning rounded-5' onClick={() => hideAlert()} >
              <span style={{
                fontWeight: "bold"
              }}> Completar Compra</span>
            </button>
          </div>

        </div>

      </SweetAlert>
    )
  }
  const succesAlertBanc = (e) => {
    setAlert(
      <SweetAlert
        warning
        style={{ display: "block", marginTop: "-100px" }}
        title={"Se generara al banco selecionado"}
        onConfirm={() => Confirmar(e)}
        onCancel={() => cerrar()}
        confirmBtnBsStyle="success"
        cancelBtnBsStyle="danger"
        confirmBtnText="Completar  Compra"
        cancelBtnText="Anular Compra"
        closeOnClickOutside={false}
        closeAnim={{ name: 'hideSweetAlert', duration: 500 }}
        showCancel
      >
        Se borraran todos los datos Seleccionados
      </SweetAlert>
    )
  }
  const [inputValue, setInputValue] = useState('');
  const [ticktes, setTickets] = useState([])
  const handleInputChange = (event) => {
    registrarTecleo(event.target.value);
    setInputValue(event.target.value);
  };

  // 'digital' = como siempre. 'fisico' = boleto impreso de antemano: cada
  // codigo tecleado/escaneado se busca contra el inventario de
  // boletos_fisicos. Deposito/Transferencia NUNCA canjean de una (el pago
  // todavia no esta confirmado en este punto) -- el boleto fisico igual
  // queda reservado/asignado, y se canjea despues de aprobar el pago.
  const [tipoBoleto, setTipoBoleto] = useState('digital')
  const [seccionPorCodigo, setSeccionPorCodigo] = useState({})
  const [buscandoCodigo, setBuscandoCodigo] = useState(false)
  const [mostrarCamara, setMostrarCamara] = useState(false)
  const scannerRef = useRef(null)
  const inputTicketsRef = useRef(null)

  const normalizarTexto = (s) => String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim();

  /* Compara lo que trae el boleto impreso (fila_asiento, texto libre)
     contra el asiento real que le corresponde segun el orden en que se
     escaneo. Best-effort por texto. */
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
     agregarlo. Reusa el mismo slot "alert" que succesAlert()/succesAlertBanc(). */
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
     si la busqueda automatica esta apagada). */
  const { registrarTecleo, automatica, cambiarAutomatica, segundosManual } = useEnvioCodigoFisico({
    valor: inputValue, activo: tipoBoleto === 'fisico', enviar: agregarCodigo,
  });
  const quitarCodigo = (codigo) => {
    setTickets(prev => prev.filter(c => c !== codigo))
    setSeccionPorCodigo(prev => { const nuevo = { ...prev }; delete nuevo[codigo]; return nuevo })
  };

  /* Autoenfoca el campo apenas se elige "Boleto físico". */
  useEffect(() => {
    if (tipoBoleto !== 'fisico') return
    const t = setTimeout(() => inputTicketsRef.current?.focus(), 50)
    return () => clearTimeout(t)
  }, [tipoBoleto]);

  /* Abre/cierra el lector de camara. El <div id="reader-fisico-deposito">
     vive siempre en el DOM (oculto con d-none) para que Html5Qrcode tenga
     donde montarse apenas se pide abrir la camara. */
  useEffect(() => {
    if (!mostrarCamara) return
    const scanner = new Html5Qrcode('reader-fisico-deposito')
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

  /* Marca en el inventario los codigos que matchearon una sola seccion --
     NUNCA canjea aqui (Deposito/Transferencia requieren aprobacion manual
     del comprobante antes de considerarse pagados). El canje real se hace
     despues, ya aprobado, con el boton "Canjear boletos" que ya existe. */
  /* Mismo criterio que PagoRapido() en utils/Querycomnet.js para armar
     los ids de asiento (localidades_items.id) de la venta -- se lee
     directo de sessionStorage porque PagoRapido no devuelve esta lista
     en su respuesta. Vacio para localidades correlativas sin mapa. */
  const obtenerAsientosReservados = () => {
    const asientos = sessionStorage.getItem("asientosList") != null
      ? JSON.parse(sessionStorage.getItem("asientosList"))
        .map(e => e.ids ?? e.idsilla ?? e.id_silla ?? null)
        .filter(e => e != null)
      : []
    const correlativos = sessionStorage.getItem("sillascorre") != null
      ? JSON.parse(sessionStorage.getItem("sillascorre"))
      : []
    return [...asientos, ...correlativos]
  };

  // Todos los codigos se asignan a los boletos de la compra (sin canjear: el pago aun no esta confirmado)
  const asignarBoletosFisicosSinCanjear = async (idRegistraCompra) => {
    try {
      const r = await AsignarFisicosDeVenta(idRegistraCompra, ticktes, seccionPorCodigo, obtenerAsientosReservados())
      const fallos = resumenResultados(r)
      if (fallos) usedispatch(setToastes({ show: true, message: `Compra #${idRegistraCompra}: ${fallos}. Corrígelo en el detalle de la orden → Boletos físicos.`, color: 'bg-warning', estado: 'Boletos físicos' }))
    } catch (error) { logWithCallback(error) }
  };
  const handleKeyPress = (event) => {
    if (event.key === 'Enter') {
      if (inputValue != "") {
        agregarCodigo(inputValue)
      }
    }
  };
  const hideAlert = () => {
    setAlert(null)
  }
  // Deposito: mismo estado que arma el flujo de Transferencia para el modal
  // "confirmar" (Modalconfirmacion.js). Antes solo Pichincha guardaba el id
  // de la compra, asi que desde Guayaquil/Produbanco/Pacifico no habia con
  // que subir el comprobante despues.
  const datosDeposito = (idRegistro, valores) => ({
    ...valores,
    id: idRegistro,
    total_pago: valores.total,
    cedula: getDatosUsuariosLocalStorag().cedula,
    forma_pago: "Deposito",
  })
  function Confirmar(e) {
    let user = getDatosUsuariosLocalStorag()
    sessionStorage.setItem("ticktesfisio", JSON.stringify(ticktes))
    let valores = GetValores()
    ReactGA.event({
      category: user.cedula,
      action: "" + e,
      label: "Deposito",
    })
    if (e == "pichincha") {

      PagoRapido("").then(oupt => {
        if (oupt.success) {
          window.gtag('event', 'begin_checkout', {
            transaction_id: "T_" + oupt.idRegistro,  // ID único de la transacción
            value: oupt.valores.subtotal, // Valor total
            tax: oupt.valores.iva,
            affiliation: e, // Nombre de la tienda o sitio
            currency: 'USD', // Moneda
            "event_category": "begin_checkout",
            "event_label": "Modal",
            items: oupt.concierto.map(item => ({
              item_name: item.localidad_nombre,
              item_id: item.id_localidad,
              price: item.localidad_precio,
              item_list_name: item.nombreConcierto,
              quantity: item.cantidad,
              item_category: item.nombreConcierto,
            }))
          });
          window.gtag('event', 'purchase', {
            transaction_id: "T_" + oupt.idRegistro,  // ID único de la transacción
            value: oupt.valores.subtotal, // Valor total
            tax: oupt.valores.iva,
            affiliation: e, // Nombre de la tienda o sitio
            currency: 'USD', // Moneda
            "event_category": "begin_checkout",
            "event_label": "Modal",
            items: oupt.concierto.map(item => ({
              item_name: item.localidad_nombre,
              item_id: item.id_localidad,
              price: item.localidad_precio,
              item_list_name: item.nombreConcierto,
              quantity: item.cantidad,
              item_category: item.nombreConcierto,
            }))
          });

          comprar()
          if (tipoBoleto === 'fisico' && oupt.idRegistro) asignarBoletosFisicosSinCanjear(oupt.idRegistro)

          usedispatch(setModal({
            nombre: e, estado: datosDeposito(oupt.idRegistro, valores)
          }))
          usedispatch(setToastes({
            show: true,
            message: 'Recuerda imprimir los datos de la cuenta y reportar el comprobante al WhatsApp o email indicado, tienes un tiempo 1 hora para reportarlo',
            color: 'bg-success',
            estado: 'Orden de Pago Generada '
          }))
          return
        }
        else {
          usedispatch(setToastes({
            show: true,
            message: motivoDeError(oupt, 'No se generó la orden de pago. Intenta de nuevo.'),
            color: 'bg-warning',
            estado: 'Orden de pago no generada '
          }))
          ReactGA.event({
            category: e,
            action: "DepositoError",
            label: Math.random().toString(36).slice(-10),
          })
        }
        //setrepShow(false)
        logWithCallback(oupt)

      }).catch(error => {
        usedispatch(setToastes({
          show: true,
          message: 'No pudimos confirmar tu orden de pago. Revisa tu conexión y mira en la opción tickets si ya aparece antes de intentar de nuevo.',
          color: 'bg-warning',
          estado: 'Orden de pago sin confirmar'
        }))
        logWithCallback(error)
      })

      return
    }
    if (e == "guayaquil") {
      PagoRapido("").then(oupt => {
        if (oupt.success) {
          comprar()
          if (tipoBoleto === 'fisico' && oupt.idRegistro) asignarBoletosFisicosSinCanjear(oupt.idRegistro)
          window.gtag('event', 'begin_checkout', {
            transaction_id: "T_" + oupt.idRegistro,  // ID único de la transacción
            value: oupt.valores.subtotal, // Valor total
            tax: oupt.valores.iva,
            affiliation: e, // Nombre de la tienda o sitio
            currency: 'USD', // Moneda
            "event_category": "begin_checkout",
            "event_label": "Modal",
            items: oupt.concierto.map(item => ({
              item_name: item.localidad_nombre,
              item_id: item.id_localidad,
              price: item.localidad_precio,
              item_list_name: item.nombreConcierto,
              quantity: item.cantidad,
              item_category: item.nombreConcierto,
            }))
          });
          window.gtag('event', 'purchase', {
            transaction_id: "T_" + oupt.idRegistro,  // ID único de la transacción
            value: oupt.valores.subtotal, // Valor total
            tax: oupt.valores.iva,
            affiliation: "Tienda Online", // Nombre de la tienda o sitio
            currency: 'USD', // Moneda

            items: oupt.concierto.map(item => ({
              item_name: item.localidad_nombre,
              item_id: item.id_localidad,
              price: item.localidad_precio,
              item_list_name: item.nombreConcierto,
              quantity: item.cantidad,
              item_category: e
            }))
          });
          usedispatch(setModal({
            nombre: e, estado: datosDeposito(oupt.idRegistro, valores)
          }))
          usedispatch(setToastes({
            show: true,
            message: 'Recuerda imprimir los datos de la cuenta y reportar el comprobante al WhatsApp o email indicado, tienes un tiempo 1 hora para reportarlo',
            color: 'bg-success',
            estado: 'Orden de Pago Generada '
          }))


          return
        }
        else {
          usedispatch(setToastes({
            show: true,
            message: motivoDeError(oupt, 'No se generó la orden de pago. Intenta de nuevo.'),
            color: 'bg-warning',
            estado: 'Orden de pago no generada '
          }))
          ReactGA.event({
            category: e,
            action: "DepositoError",
            label: Math.random().toString(36).slice(-10),
          })
        }
        //setrepShow(false)
        logWithCallback(oupt)

      }).catch(error => {
        usedispatch(setToastes({
          show: true,
          message: 'No pudimos confirmar tu orden de pago. Revisa tu conexión y mira en la opción tickets si ya aparece antes de intentar de nuevo.',
          color: 'bg-warning',
          estado: 'Orden de pago sin confirmar'
        }))
        logWithCallback(error)
        ReactGA.event({
          category: e,
          action: "DepositoError",
          label: Math.random().toString(36).slice(-10),
        })
      })
      return
    }
    if (e == "produbanco") {
      PagoRapido("").then(oupt => {
        if (oupt.success) {
          comprar()
          if (tipoBoleto === 'fisico' && oupt.idRegistro) asignarBoletosFisicosSinCanjear(oupt.idRegistro)
          /*evento != "9EGM42" && evento != "ANNKV7" ? usedispatch(setModal({
            nombre: e, estado: valores
          })) : usedispatch(setModal({
            nombre: "", estado: ""
          }))*/
          usedispatch(setModal({
            nombre: e, estado: datosDeposito(oupt.idRegistro, valores)
          }))
          usedispatch(setToastes({
            show: true,
            message: 'Recuerda imprimir los datos de la cuenta y reportar el comprobante al WhatsApp o email indicado, tienes un tiempo 1 hora para reportarlo',
            color: 'bg-success',
            estado: 'Orden de Pago Generada '
          }))


          return
        }
        else {
          ReactGA.event({
            category: e,
            action: "DepositoError",
            label: Math.random().toString(36).slice(-10),
          })
          usedispatch(setToastes({
            show: true,
            message: motivoDeError(oupt, 'No se generó la orden de pago. Intenta de nuevo.'),
            color: 'bg-warning',
            estado: 'Orden de pago no generada '
          }))
        }

        //setrepShow(false)
        logWithCallback(oupt)
      }).catch(error => {
        usedispatch(setToastes({
          show: true,
          message: 'No pudimos confirmar tu orden de pago. Revisa tu conexión y mira en la opción tickets si ya aparece antes de intentar de nuevo.',
          color: 'bg-warning',
          estado: 'Orden de pago sin confirmar'
        }))
        logWithCallback(error)
      })
      return
    }
    if (e == "pacifico") {
      PagoRapido("").then(oupt => {
        if (oupt.success) {
          comprar()
          if (tipoBoleto === 'fisico' && oupt.idRegistro) asignarBoletosFisicosSinCanjear(oupt.idRegistro)
          usedispatch(setModal({
            nombre: e, estado: datosDeposito(oupt.idRegistro, valores)
          }))
          usedispatch(setToastes({
            show: true,
            message: 'Recuerda imprimir los datos de la cuenta y reportar el comprobante al WhatsApp o email indicado, tienes un tiempo 1 hora para reportarlo',
            color: 'bg-success',
            estado: 'Orden de Pago Generada '
          }))
          return
        }
        else {
          usedispatch(setToastes({
            show: true,
            message: motivoDeError(oupt, 'No se generó la orden de pago. Intenta de nuevo.'),
            color: 'bg-warning',
            estado: 'Orden de pago no generada '
          }))
          ReactGA.event({
            category: e,
            action: "DepositoError",
            label: Math.random().toString(36).slice(-10),
          })
        }
        logWithCallback(oupt)
      }).catch(error => {
        usedispatch(setToastes({
          show: true,
          message: 'No pudimos confirmar tu orden de pago. Revisa tu conexión y mira en la opción tickets si ya aparece antes de intentar de nuevo.',
          color: 'bg-warning',
          estado: 'Orden de pago sin confirmar'
        }))
        logWithCallback(error)
        ReactGA.event({
          category: e,
          action: "DepositoError",
          label: Math.random().toString(36).slice(-10),
        })
      })
      return
    }
    if (e == "transferencia") {
      PagoRapido("").then(oupt => {
        if (oupt.success) {
          comprar()
          if (tipoBoleto === 'fisico' && oupt.idRegistro) asignarBoletosFisicosSinCanjear(oupt.idRegistro)
          window.gtag('event', 'begin_checkout', {
            transaction_id: "T_" + oupt.idRegistro,  // ID único de la transacción
            value: oupt.valores.subtotal, // Valor total
            tax: oupt.valores.iva,
            affiliation: "Tienda Online", // Nombre de la tienda o sitio
            currency: 'USD', // Moneda

            items: oupt.concierto.map(item => ({
              item_name: item.localidad_nombre,
              item_id: item.id_localidad,
              price: item.localidad_precio,
              item_list_name: item.nombreConcierto,
              quantity: item.cantidad,
              item_category: e
            }))
          });
          window.gtag('event', 'purchase', {
            transaction_id: "T_" + oupt.idRegistro,  // ID único de la transacción
            value: oupt.valores.subtotal, // Valor total
            tax: oupt.valores.iva,
            affiliation: "Tienda Online", // Nombre de la tienda o sitio
            currency: 'USD', // Moneda

            items: oupt.concierto.map(item => ({
              item_name: item.localidad_nombre,
              item_id: item.id_localidad,
              price: item.localidad_precio,
              item_list_name: item.nombreConcierto,
              quantity: item.cantidad,
              item_category: e
            }))
          });
          logWithCallback({oupt, valores})
          let datosPersonal = getDatosUsuariosLocalStorag().cedula
          usedispatch(setModal({ nombre: "confirmar", estado: { id: oupt.idRegistro, total_pago: valores.total, ...valores, cedula: datosPersonal } }))
          usedispatch(setToastes({
            show: true,
            message: 'Recuerda reportar el comprobante al WhatsApp o desde la opción tickets, tienes un tiempo de 2 hora para reportarlo',
            color: 'bg-success',
            estado: 'Orden de Pago Generada '
          }))
          return
        }
        else {
          usedispatch(setToastes({
            show: true,
            message: motivoDeError(oupt, 'No se generó la orden de pago. Intenta de nuevo.'),
            color: 'bg-warning',
            estado: 'Orden de pago no generada '
          }))
          ReactGA.event({
            category: e,
            action: "DepositoError",
            label: Math.random().toString(36).slice(-10),
          })
        }
      }).catch(error => {
        usedispatch(setToastes({
          show: true,
          message: 'No pudimos confirmar tu orden de pago. Revisa tu conexión y mira en la opción tickets si ya aparece antes de intentar de nuevo.',
          color: 'bg-warning',
          estado: 'Orden de pago sin confirmar'
        }))
        ReactGA.event({
          category: "Error" + e,
          action: "Deposito",
          label: Math.random().toString(36).slice(-10),
        })
      })
      return
    }
  }
  return (
    <>
      {alert}
      <Modal
        show={modalshow.nombre == "ModalReporte" ? true : false}
        onHide={succesAlert}
        size={GetMetodo() != "Transferencia" ? "lg" : ""}
        fullscreen={'md-down'}
        centered>
        <Modal.Header className=" d-flex  m-0  bg-dark   justify-content-between align-items-center"        >
          <div className="d-flex  container   justify-content-center text-center" >
            <h4 className=" p-1 text-light "
              style={{
                fontWeight: "bold"
              }}
            >
              {GetMetodo() != "Transferencia" ? "DEPOSITAR A LAS SIGUIENTES CUENTAS" : "TRANSFERIR A LAS SIGUIENTES CUENTAS "}
            </h4>
          </div>
          <div className=" float-left " style={{ marginTop: '-45px' }}>
            <button type="button" className=" text-secondary" onClick={() => clienteInfo() != null ? usedispatch(setModal({ nombre: 'ModalDetalle', estado: '' })) : succesAlert()}>
              X
            </button>
          </div>

        </Modal.Header>
        <Modal.Body>

          <div className="container-fluid px-0">
            {/* Este modal lo usa tambien el CLIENTE en la tienda publica (transferencia/deposito):
                el selector Digital/Fisico solo lo ve el personal (admin y vendedores). Al cliente no
                le aparece y su compra sigue siendo digital (por eso antes se habia comentado). */}
            {esPersonal() && (
              <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                <strong style={{ fontSize: '0.8em' }}>Tipo de boleto:</strong>
                <div className="btn-group btn-group-sm" role="group">
                  <button type="button"
                    className={`btn ${tipoBoleto === 'digital' ? 'btn-primary' : 'btn-outline-primary'}`}
                    onClick={() => setTipoBoleto('digital')}
                  >Digital</button>
                  <button type="button"
                    className={`btn ${tipoBoleto === 'fisico' ? 'btn-primary' : 'btn-outline-primary'}`}
                    onClick={() => setTipoBoleto('fisico')}
                  >Boleto físico</button>
                </div>
              </div>
            )}
            {esPersonal() && tipoBoleto === 'fisico' && (
              <div className="mb-3">
                <small className="text-muted d-block mb-1">
                  <strong>{ticktes.length} de {cantidadFisicaMax()}</strong> boletos escaneados.{' '}
                  Escanea el código con el lector (o cámara) o tecléalo y presiona Enter o <b>Buscar</b>.
                  {buscandoCodigo ? ' Buscando…' : ''} Se canjeará recién cuando se apruebe el pago.
                </small>
                <div className="d-flex gap-2 align-items-center">
                  <input ref={inputTicketsRef} className="numero form-control"
                    type="text"
                    value={inputValue}
                    disabled={ticktes.length >= cantidadFisicaMax()}
                    onChange={handleInputChange}
                    onKeyPress={handleKeyPress}
                    placeholder="código de barras"
                  />
                  <button type="button" className="btn btn-primary text-nowrap" title="Buscar boleto"
                    disabled={!inputValue.trim() || ticktes.length >= cantidadFisicaMax()}
                    onClick={() => agregarCodigo(inputValue.trim())}>
                    <i className="fa fa-search" /> Buscar
                  </button>
                  <button type="button" className="btn btn-outline-primary"
                    disabled={ticktes.length >= cantidadFisicaMax()}
                    onClick={() => setMostrarCamara(v => !v)}>
                    <i className="fa fa-camera" />
                  </button>
                </div>
                <div className="form-check mt-1">
                  <input className="form-check-input" type="checkbox" id="busquedaAutoFisicoDeposito"
                    checked={automatica} onChange={(e) => cambiarAutomatica(e.target.checked)} />
                  <label className="form-check-label" htmlFor="busquedaAutoFisicoDeposito" style={{ fontSize: '0.85em' }}>
                    Buscar solo al dejar de escribir {segundosManual} s (el lector de código siempre busca al instante)
                  </label>
                </div>
                <div className={mostrarCamara ? 'mt-2' : 'd-none'}>
                  <div id="reader-fisico-deposito" style={{ width: '100%', maxWidth: 320 }} />
                  {mostrarCamara && (
                    <button type="button" className="btn btn-sm btn-outline-secondary mt-2"
                      onClick={() => setMostrarCamara(false)}>Cancelar escaneo</button>
                  )}
                </div>
                {ticktes.length > 0 && (
                  <div className="d-flex flex-wrap gap-2 mt-2">
                    {ticktes.map((c, i) => (
                      <span key={i} className="btn btn-secondary btn-sm rounded-pill px-3" title="Quitar" onClick={() => quitarCodigo(c)}>
                        {c}{seccionPorCodigo[c] ? ` · ${seccionPorCodigo[c]}` : ''} <b className="ms-1">×</b>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
            {GetMetodo() != "Transferencia" ?
              <div className='row  flex-wrap-reverse'>
                <div className='col-12 col-md-6 d-flex flex-column align-items-center'>
                  <div className='pt-2 pagos' >
                    <img src={pichincha} className="img-fluid" onClick={() => Confirmar("pichincha")} />
                  </div>
                  <div className='py-2 pagos'>
                    <img src={GUAYAQUIL} className="img-fluid" onClick={() => Confirmar("guayaquil")} />
                  </div>

                  <div className='pagos d-none'>
                    <img src={pacifico} className="img-fluid" onClick={() => Confirmar("pacifico")} />
                  </div>

                  <div className='py-2 pagos d-none'>
                    <img src={produbanco} className="img-fluid" onClick={() => Confirmar("produbanco")} />
                  </div>

                </div>
                <div className='col-12 col-md-6' >
                  <div className='text-center'>
                    <p style={{
                      fontWeight: "bold"
                    }}>Tiempo restante <span className='text-danger'  >{intervalo}</span> </p>
                    <h5>
                      <strong
                      >  Pasos para Compra con Déposito</strong>

                    </h5>
                  </div>
                  <div>
                    <span>
                      <strong>1.</strong>   Dar click sobre la imgen Banco preferido
                    </span>
                  </div>
                  <div>
                    <span>
                      <strong>2.</strong>   Generar la orden de pago
                    </span>
                  </div>
                  <div>
                    <span>
                      <strong> 3.</strong>   Depositar en Ventanilla o corresponsal
                    </span>
                  </div>
                  <div>
                    <span>
                      <strong> 4.</strong> Tomar una foto del comprobante
                    </span>
                  </div>
                  <div>
                    <span>
                      <strong> 5.</strong> Reportar el comprobante
                    </span>
                  </div>
                  <div>
                    <span>
                      <strong> 6.</strong> Tus boletos llegaran al correo registrado
                    </span>
                  </div>
                  <div className='text-center pt-4 pb-0'>
                    <a href={MARCA.pagos.enlaceReporte} className=' nav-link' target="_blank" >
                      <h5 className='text-danger' href={MARCA.pagos.enlaceReporte} target="_blank" > <strong>REPORTAR EL PAGO AL </strong>
                      </h5>
                    </a>
                  </div>
                  <div className='   text-center'>
                    <a href={MARCA.pagos.enlaceReporte} target="_blank">
                      <img src={numero} className=" img-fluid shadow  border rounded-7" style={{
                        width: 270
                      }}></img>
                    </a>
                  </div>
                </div>

              </div>
              : <div className="d-flex flex-wrap px-0 justify-content-center align-items-center" >
                <div className='d-flex px-0'>

                  <h5 className="modal-title pb-3 px-0 text-center " style={{ fontSize: '0.7em' }}>Para completar la compra, deberá transferir el valor total <span className=' border rounded-5 p-1 text-danger'> <strong className='mx-2' style={{ fontSize: '1.5em' }}> ${parseFloat(GetValores().total_con_descuento ?? GetValores().total).toFixed(2)} </strong> </span> <span className=' border rounded-5 p-1 text-danger'> <strong className='mx-2' style={{ fontSize: '1.5em' }}> {intervalo}</strong> </span> Minutos a nombre de:
                    <strong>{MARCA.pagos.titular}</strong> RUC No. <strong>{MARCA.pagos.ruc}</strong>, a una de las siguientes cuentas:</h5>

                </div>
                <AvisoOperadorPago className="mb-2" />
                <div className='d-fex border rounded-5' style={{ width: '90%' }}>
                  <div className='d-flex flex-column  '>
                    <div className='  m-2'>
                      <h4 style={{ fontSize: '0.7em' }}> CUENTA CORRIENTE BANCO DE GUAYAQUIL: {MARCA.pagos.cuentas.guayaquil} </h4>
                    </div>

                    <div className='m-2' >
                      <h4 style={{ fontSize: '0.7em' }}> CUENTA CORRIENTE BANCO PICHINCHA: {MARCA.pagos.cuentas.pichincha} </h4>
                    </div>
                    <div className='m-2 d-none' >
                      <h4 style={{ fontSize: '0.7em' }}> CUENTA CORRIENTE BANCO PACIFICO: {MARCA.pagos.cuentas.pacifico} </h4>
                    </div>
                    <div className='m-2 d-none'>
                      <h4 style={{ fontSize: '0.7em' }}>
                        CUENTA CORRIENTE BANCO PRODUBANCO: {MARCA.pagos.cuentas.produbanco}
                      </h4>

                    </div>
                  </div>

                </div>
                {/* La captura de boletos físicos ahora vive arriba (toggle
                    "Tipo de boleto"), compartida entre Depósito y
                    Transferencia -- se quitó el campo duplicado que había
                    solo aquí. */}
                <div className=' container d-flex   px-0 mx-0 justify-content-between ' style={{ width: '90%' }}>
                  <div className=''>
                    <button className='btn btn-success m-2 ' style={{ fontSize: '0.7em' }} onClick={() => Confirmar("transferencia")} > CONFIMAR TRANSFERENCIA </button>

                  </div>
                  <div>
                    <button className='btn  btn-danger m-2' style={{ fontSize: '0.7em' }} onClick={succesAlert}><span className='text-danger'>......</span>   CANCELAR COMPRA <span className='text-danger'>......</span>  </button>
                  </div>
                </div>
              </div>}


          </div>



        </Modal.Body>

      </Modal>
    </>)

}
export default Reporte