import { eventoVigente } from "utils/fechaEvento";
import React, { useEffect, useState } from "react";
import { Card, Col, Row } from "react-bootstrap";
import ModalNewEvento from "./MODAL/ModalnewEvento";
import ModalOrdenarEventos from "./MODAL/ModalOrdenarEventos";
import MaterialReactTable from 'material-react-table';
import { MRT_Localization_ES } from 'material-react-table/locales/es';
import { Box, Typography } from '@mui/material';
import IconButton from '@mui/material/IconButton';
import { Delete, Visibility } from '@mui/icons-material';
import { ListarEventos } from "utils/Querypanel.js";
import SweetAlert from 'react-bootstrap-sweetalert';
import { Columnevento } from "utils/ColumnTabla";
import { EliminarEvento } from "utils/Querypanel";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import 'moment/locale/es';
import { ListaPreciosEvent } from "utils/EventosQuery";
import { clienteInfo, removeDatosUsuario } from "utils/DatosUsuarioLocalStorag";
import { EventosActivos } from "utils/Querypanel";
import { ObtenerEveNtis } from "StoreRedux/Slice/mapaLocalSlice";
import { logWithCallback } from "utilsstile.js/style";
require('moment/locale/es.js')

const EventosViews = () => {
  let history = useNavigate()
  let useradmin = clienteInfo()
  let dispatch = useDispatch()
  let eventoslista = useSelector(state => state.mapaLocalSlice.eventos)
  const [show, setShow] = useState(false)
  const [showProximo, setShowProximo] = useState(false)
  const [showOrdenar, setShowOrdenar] = useState(false)
  //const [eventoslist, setEventos] = useState([])
  const [alert, setAlert] = React.useState(null)
  // "Cargando" solo mientras se piden los eventos: antes dependia de que la lista tuviera algo,
  // y una ticketera sin eventos (Mushuc recien empezando) se quedaba cargando para siempre.
  const [cargandoEventos, setCargandoEventos] = useState(true)
  const perfilUsuario = String(useradmin?.perfil || '').trim().toLowerCase()
  const canCreateEvento = perfilUsuario === 'admin' || perfilUsuario === 'super_admin'

  // Mismo criterio que ya usa Columnevento (utils/ColumnTabla.js) para pintar
  // el badge "FINALIZO": el evento se toma como terminado si ya paso el
  // final de su dia (23:59:59), no la hora exacta del concierto. Se separo
  // aca porque ahora tambien decide en que seccion de la pagina cae el
  // evento, no solo el color del badge.
  // Fecha por confirmar: sigue vigente aunque la fecha guardada ya haya pasado
  const esFinalizado = (evento) => !eventoVigente(evento)

  // 3 secciones pedidas: activos/proximos arriba, en proceso en medio,
  // y abajo "otros" (cancelados + los activos/proximos cuya fecha ya paso,
  // que en la practica son los ya finalizados -- el estado en BD no cambia
  // solo, se sigue viendo "ACTIVO" aunque el evento ya haya ocurrido).
  const seccionActivosProximos = eventoslista.filter((e) => {
    const estado = (e.estado || '').toUpperCase()
    return (estado === 'ACTIVO' || estado === 'PROXIMO') && !esFinalizado(e)
  })
  const seccionProceso = eventoslista.filter((e) => (e.estado || '').toUpperCase() === 'PROCESO')
  const seccionOtros = eventoslista.filter((e) => {
    const estado = (e.estado || '').toUpperCase()
    if (estado === 'CANCELADO' || estado === 'FINALIZADO') return true
    return (estado === 'ACTIVO' || estado === 'PROXIMO') && esFinalizado(e)
  })

  const sorter = (a, b) => {
    // Prioriza eventos con estado 'ACTIVO' (sin importar mayúsculas/minúsculas)
    const estadoA = (a.estado || '').toUpperCase();
    const estadoB = (b.estado || '').toUpperCase();

    if (estadoA === 'ACTIVO' && estadoB !== 'ACTIVO') return -1;
    if (estadoA !== 'ACTIVO' && estadoB === 'ACTIVO') return 1;
    const fechaA = new Date(a.fechaConcierto);
    const fechaB = new Date(b.fechaConcierto);
    return fechaB - fechaA;
  };

  function nuevoevento() {
    if (!canCreateEvento) return
    setShow(true)
  }
  function nuevoEventoProximo() {
    if (!canCreateEvento) return
    setShowProximo(true)
  }
  // Si vence la sesion (JWT), ListarEventos/EventosActivos ya no revientan
  // la promesa -- devuelven {success:false, sesion_expirada:true, ...} (ver
  // Querypanel.js). Antes esto fallaba en silencio: la pagina se quedaba sin
  // actualizar la lista y sin avisar nada, indistinguible de estar lenta.
  const sesionExpiro = (...respuestas) => respuestas.some((r) => r?.sesion_expirada === true)
  const avisarSesionExpirada = () => {
    dispatch(setToastes({
      show: true,
      message: 'Tu sesión expiró. Vuelve a iniciar sesión para ver los eventos.',
      color: 'bg-danger',
      estado: 'Sesión expirada'
    }))
    removeDatosUsuario()
    history("/")
  }
  async function GetEventos() {
    try {
      console.log("[EventosViews][GetEventos] usuario logueado", {
        id: useradmin?.id,
        perfil: useradmin?.perfil,
        username: useradmin?.username,
      })

      // Las 4 consultas son independientes entre si -- antes se pedian una
      // por una con await secuencial (4 round-trips en serie, "se demora
      // mucho" reportado en el panel). Promise.all las dispara juntas.
      const [lista, lsyt, proximos, cancelados, finalizados] = await Promise.all([
        ListarEventos("ACTIVO"),
        EventosActivos("PROCESO"),
        EventosActivos("PROXIMO"),
        EventosActivos("CANCELADO"),
        EventosActivos("FINALIZADO"),
      ])

      console.log("[EventosViews][GetEventos] respuestas", {
        activos: {
          success: lista?.success,
          total: Array.isArray(lista?.data) ? lista.data.length : 0,
          codigos: Array.isArray(lista?.data) ? lista.data.map((e) => e.codigoEvento) : []
        },
        procesoB: {
          success: lsyt?.success,
          total: Array.isArray(lsyt?.data) ? lsyt.data.length : 0,
          codigos: Array.isArray(lsyt?.data) ? lsyt.data.map((e) => e.codigoEvento) : []
        },
        proximos: {
          success: proximos?.success,
          total: Array.isArray(proximos?.data) ? proximos.data.length : 0,
          codigos: Array.isArray(proximos?.data) ? proximos.data.map((e) => e.codigoEvento) : []
        },
        cancelados: {
          success: cancelados?.success,
          total: Array.isArray(cancelados?.data) ? cancelados.data.length : 0,
          codigos: Array.isArray(cancelados?.data) ? cancelados.data.map((e) => e.codigoEvento) : []
        }
      })

      if (sesionExpiro(lista, lsyt, proximos, cancelados, finalizados)) {
        avisarSesionExpirada()
        return
      }

      if (lista.success) {
        const eventosActivos = Array.isArray(lista?.data) ? lista.data : []
        const eventosProceso = Array.isArray(lsyt?.data) ? lsyt.data : []
        const eventosProximos = Array.isArray(proximos?.data) ? proximos.data : []
        const eventosCancelados = Array.isArray(cancelados?.data) ? cancelados.data : []
        const eventosFinalizados = Array.isArray(finalizados?.data) ? finalizados.data : []

        dispatch(ObtenerEveNtis({ eventos: [...eventosActivos.filter((e) => e.codigoEvento != "001"), ...eventosProceso, ...eventosProximos, ...eventosCancelados, ...eventosFinalizados].sort(sorter) }))
      }
    } catch (error) {
      logWithCallback(error)
    } finally {
      setCargandoEventos(false)
    }
  }
  async function Elimna(e) {
    let { codigo, fecha } = e
    var f1 = new Date(fecha);
    var fhoy = new Date();
    if (false) {
      hideAlert()
      dispatch(setToastes({ show: true, message: 'El evento ya no se puede elimnar', color: 'bg-danger', estado: 'Error' }))
    }
    else
      try {
        const elimina = await EliminarEvento(codigo)
        const [lista, lsyt, proximos, cancelados, finalizados] = await Promise.all([
          ListarEventos("ACTIVO"),
          EventosActivos("PROCESO"),
          EventosActivos("PROXIMO"),
          EventosActivos("CANCELADO"),
          EventosActivos("FINALIZADO"),
        ])
        if (sesionExpiro(lista, lsyt, proximos, cancelados, finalizados)) {
          avisarSesionExpirada()
          return
        }
        if (elimina.success) {
          const eventosActivos = Array.isArray(lista?.data) ? lista.data : []
          const eventosProceso = Array.isArray(lsyt?.data) ? lsyt.data : []
          const eventosProximos = Array.isArray(proximos?.data) ? proximos.data : []
          const eventosCancelados = Array.isArray(cancelados?.data) ? cancelados.data : []
          const eventosFinalizados = Array.isArray(finalizados?.data) ? finalizados.data : []
          dispatch(ObtenerEveNtis({ eventos: [...eventosActivos.filter((e) => e.codigoEvento != "001"), ...eventosProceso, ...eventosProximos, ...eventosCancelados, ...eventosFinalizados].sort(sorter) }))
          //setEventos([...lista.data])
          successDelete()
          dispatch(setToastes({ show: true, message: 'Evento Eliminado con éxito', color: 'bg-success', estado: 'Correcto' }))
        }
      } catch (error) {
        dispatch(setToastes({ show: true, message: 'Hubo un error en el procceso', color: 'bg-danger', estado: 'Error' }))
      }
  }
  const successAlert = (e) => {
    setAlert(
      <SweetAlert
        warning
        style={{ display: "block", marginTop: "-100px" }}
        title="Estas Seguro?"
        onConfirm={() => Elimna(e)}
        onCancel={() => cancelDetele()}
        confirmBtnBsStyle="success"
        cancelBtnBsStyle="danger"
        confirmBtnText="Confirmar"
        cancelBtnText="Cancelar"
        showCancel
      >
        Esta seguro de eliminar este evento
      </SweetAlert>
    );
  };
  const successDelete = () => {
    setAlert(
      <SweetAlert
        success
        style={{ display: "block", marginTop: "-100px" }}
        title="Eliminado!"
        onConfirm={() => hideAlert()}
        onCancel={() => hideAlert()}
        confirmBtnBsStyle="success">
        El evento se elimino correctamenta
      </SweetAlert>
    );
  };
  const cancelDetele = () => {
    setAlert(
      <SweetAlert
        danger
        style={{ display: "block", marginTop: "-100px" }}
        title="Cancelado"
        onConfirm={() => hideAlert()}
        onCancel={() => hideAlert()}
        confirmBtnBsStyle="success"
      >Se a cancelado la acción
      </SweetAlert>
    );
  };
  const hideAlert = () => {
    setAlert(null);
  };
  const ListaPrecios = async () => {
    const info = await ListaPreciosEvent();

    //ListaPrecio()
    return info
  }

  // Misma tabla/columnas/acciones de siempre, solo que ahora se llama 3
  // veces (una por seccion) en vez de una sola con eventoslista completo.
  const renderSeccionEventos = (titulo, data) => (
    <div className="card card-primary card-outline text-left mb-4">
      <div className="card-header">{titulo} <span className="badge bg-secondary ml-1">{data.length}</span></div>
      <div className="">
        <MaterialReactTable
          columns={Columnevento}
          enableDensityToggle // Activa el botón de toggle para densidad
          initialState={{
            density: 'compact', // Configuración inicial de densidad
          }}
          data={data}
          state={{ isLoading: cargandoEventos && eventoslista.length == 0 }}
          muiCircularProgressProps={{
            color: 'secondary',
            thickness: 5,
            size: 55,
          }}
          muiSkeletonProps={{
            animation: 'pulse',
            height: 28,
          }}
          muiTableProps={{
            sx: {
              tableLayout: 'flex'
            }
          }}
          enableRowActions
          renderDetailPanel={({ row }) => (
            <Box
              sx={{
                display: 'grid',
                margin: 'auto',
                gridTemplateColumns: '1fr 1fr',
                width: '100%',
              }}
            >
              <Typography>Estado : {esFinalizado(row.original) ? "FINALIZO" : row.original.estado} </Typography>
              <Typography>Ciudad : {row.original.cuidadConcert} </Typography>
              <Typography>Descripción : {row.original.descripcionConcierto} </Typography>
            </Box>
          )}
          renderRowActions={({ row }) => (
            <Box sx={{ display: 'flex' }}>
              {clienteInfo().perfil ? "" : <IconButton
                color="error"
                aria-label="Bloquear"
                onClick={() => successAlert({ codigo: row.original.codigoEvento, fecha: row.original.fechaConcierto })}
              >
                <Delete />
              </IconButton>}
              <IconButton
                color="primary"
                aria-label="Ver"
                onClick={() => row.original.codigoEvento == "M0CONJ" ? history("/admin/Stand/" + row.original.codigoEvento) : useradmin.id == '106' ? history("/admin/Evento/KUOG9N") : history("/admin/Evento/" + row.original.codigoEvento)}
              ><Visibility />
              </IconButton>
            </Box>
          )}
          positionToolbarAlertBanner="bottom"
          localization={MRT_Localization_ES}
        />
      </div>
    </div>
  )
  useEffect(() => {

    (async () => {
      // Independientes entre si (ListaPrecios solo precalienta un cache en
      // sessionStorage que leen OTRAS pantallas; no hace falta esperarlo
      // antes de pedir los eventos de esta pagina).
      await Promise.all([ListaPrecios(), GetEventos()])
    })()
  }, [show])
  return (
    <div className="container-fluid">
      {alert}
      <Row className="d-none">
        <Col lg="3" sm="6">
          <Card className="card-stats">
            <Card.Body>
              <Row>
                <Col xs="5">
                  <div className="icon-big text-center ">
                    <i className="nc-icon nc-chart text-warning"></i>
                  </div>
                </Col>
                <Col xs="7">
                  <div className="numbers">
                    <p className="card-category">Number</p>
                    <Card.Title as="h4">150GB</Card.Title>
                  </div>
                </Col>
              </Row>
            </Card.Body>
            <Card.Footer>
              <hr></hr>
              <div className="stats">
                <i className="fas fa-redo mr-1"></i>
                Update Now
              </div>
            </Card.Footer>
          </Card>
        </Col>
        <Col lg="3" sm="6">
          <Card className="card-stats">
            <Card.Body>
              <Row>
                <Col xs="5">
                  <div className="icon-big text-center ">
                    <i className="nc-icon nc-light-3 text-success"></i>
                  </div>
                </Col>
                <Col xs="7">
                  <div className="numbers">
                    <p className="card-category">Revenue</p>
                    <Card.Title as="h4">$ 1,345</Card.Title>
                  </div>
                </Col>
              </Row>
            </Card.Body>
            <Card.Footer>
              <hr></hr>
              <div className="stats">
                <i className="far fa-calendar-alt mr-1"></i>
                Last day
              </div>
            </Card.Footer>
          </Card>
        </Col>
        <Col lg="3" sm="6">
          <Card className="card-stats">
            <Card.Body>
              <Row>
                <Col xs="5">
                  <div className="icon-big text-center ">
                    <i className="nc-icon nc-vector text-danger"></i>
                  </div>
                </Col>
                <Col xs="7">
                  <div className="numbers">
                    <p className="card-category">Errors</p>
                    <Card.Title as="h4">23</Card.Title>
                  </div>
                </Col>
              </Row>
            </Card.Body>
            <Card.Footer>
              <hr></hr>
              <div className="stats">
                <i className="far fa-clock-o mr-1"></i>
                In the last hour
              </div>
            </Card.Footer>
          </Card>
        </Col>
        <Col lg="3" sm="6">
          <Card className="card-stats">
            <Card.Body>
              <Row>
                <Col xs="5">
                  <div className="icon-big text-center ">
                    <i className="nc-icon nc-favourite-28 text-primary"></i>
                  </div>
                </Col>
                <Col xs="7">
                  <div className="numbers">
                    <p className="card-category">Followers</p>
                    <Card.Title as="h4">+45K</Card.Title>
                  </div>
                </Col>
              </Row>
            </Card.Body>
            <Card.Footer>
              <hr></hr>
              <div className="stats">
                <i className="fas fa-redo mr-1"></i>
                Update now
              </div>
            </Card.Footer>
          </Card>
        </Col>
      </Row>
      <div className="row">
        <div className="col-md-12">
          {canCreateEvento && <button className="btn btn-success" onClick={nuevoevento}><i className="mr-2 fa fa-plus"></i> Nuevo evento</button>}
          {canCreateEvento && <button className="btn btn-outline-success ml-2" onClick={nuevoEventoProximo}><i className="mr-2 fa fa-clock"></i> Evento proximo</button>}
          <button className="btn btn-outline-primary ml-2" onClick={() => setShowOrdenar(true)}><i className="mr-2 fa fa-sort"></i> Ordenar eventos</button>
          <br /><br />

          {renderSeccionEventos("Activos y próximos", seccionActivosProximos)}
          {renderSeccionEventos("En proceso", seccionProceso)}
          {renderSeccionEventos("Otros eventos (finalizados y cancelados)", seccionOtros)}
        </div>
      </div>
      <ModalNewEvento
        show={show}
        Setshow={setShow}
      />
      <ModalNewEvento
        show={showProximo}
        Setshow={setShowProximo}
        modoProximo={true}
      />
      {showOrdenar && (
        <ModalOrdenarEventos
          eventos={eventoslista}
          onClose={() => setShowOrdenar(false)}
          onSuccess={() => GetEventos()}
        />
      )}
    </div>
  )

}
export default EventosViews;