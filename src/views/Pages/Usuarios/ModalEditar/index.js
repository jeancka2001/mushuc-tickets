import { GuardarUsuarioCortesias, GuardarUsuarioSinComisiones, UsuariosCortesias, UsuariosSinComisiones } from "utils/VentaPersonalQuery";
import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Autocomplete from '@mui/material/Autocomplete';
import { Modal, Toast, Form, FormCheck, Col } from "react-bootstrap";
import { GetRoles } from "utils/Querypanel";
import InputGroup from 'react-bootstrap/InputGroup';

import Select from "react-select";
import { EditUser, CrearUser, GetEventosDisponiblesUsuario, GetUserList } from "utils/QueryUser/index";
import { ListarCatalogoMetodosPago } from "utils/ConfiguracionPagosQuery/index";
import { getUsuario } from "utils/DatosUsuarioLocalStorag";
const EditaruserView = (props) => {
  const options = ['Option 1', 'Option 2'];
  let history = useNavigate()
  let id = useParams()
  const { editShow, SetModalEdit, datosuser, estado, roles, reloadpage } = props
  const rolesDisponibles = Array.isArray(roles) ? roles : []
  const safeReload = () => {
    if (typeof reloadpage === "function") {
      reloadpage()
    }
  }
  const [validate, setValidate] = useState("")
  const [message, setmessage] = useState("");
  const [showtoas, setShowToas] = useState(false);
  const [eventosDisponibles, setEventosDisponibles] = useState([])
  const [errorEventos, setErrorEventos] = useState("")
  // Vendedores existentes para elegir "usuario nivel 1" (comision
  // jerarquica). Se excluye al propio usuario en edicion mas abajo, al
  // armar las opciones.
  const [vendedoresDisponibles, setVendedoresDisponibles] = useState([])
  // Catalogo de metodos de pago configurados (Ajustes > Metodos de Pago),
  // para el checklist "Metodos de pago permitidos". Se lee de ahi (no un
  // listado fijo en el frontend) para que nunca se desactualice.
  const [metodosPagoCatalogo, setMetodosPagoCatalogo] = useState([])
  const [datos, setDatos] = useState({
    name: '',
    perfil: '',
    username: '',
    email: '',
    password: '',
    id: '',
    eventos_asignados: [],
    id_nivel1: null,
    comision_porcentaje: '',
    comision_nivel1_porcentaje: '',
    metodos_pago_permitidos: []
  })

  const isPerfilGlobal = String(datos.perfil || '').toLowerCase() === 'admin'
  // "Vende sin comisiones": la venta por personal de este usuario no cobra los cargos que quite cada
  // evento (Evento > Canales y venta por personal). No aplica a admin / super_admin.
  const puedeVenderSinComisiones = !['admin', 'super_admin'].includes(String(datos.perfil || '').trim().toLowerCase())
  const [sinComisiones, setSinComisiones] = useState(false)
  const [sinComisionesInicial, setSinComisionesInicial] = useState(false)
  const guardarSinComisiones = async (idUsuario) => {
    const valor = puedeVenderSinComisiones && sinComisiones
    if (!idUsuario || valor === sinComisionesInicial) return
    try {
      const r = await GuardarUsuarioSinComisiones(idUsuario, valor)
      if (!r?.success) {
        console.warn("[ModalEditar] venta sin comisiones:", r?.message)
        window.alert(`El usuario se guardó, pero NO se pudo guardar "Vende sin comisiones": ${r?.message || "error"}`)
      }
    } catch (error) {
      console.error("[ModalEditar] no se pudo guardar 'vende sin comisiones'", error)
      window.alert(`El usuario se guardó, pero NO se pudo guardar "Vende sin comisiones": ${error?.response?.data?.message || "revisa tu sesión e intenta de nuevo"}`)
    }
  }

  // "Puede registrar cortesías": entradas sin cobrar ($0.00) desde Vender tickets y la app de venta. admin / super_admin siempre pueden.
  const [puedeCortesias, setPuedeCortesias] = useState(false)
  const [puedeCortesiasInicial, setPuedeCortesiasInicial] = useState(false)
  const guardarCortesias = async (idUsuario) => {
    const valor = puedeVenderSinComisiones && puedeCortesias
    if (!idUsuario || valor === puedeCortesiasInicial) return
    try {
      const r = await GuardarUsuarioCortesias(idUsuario, valor)
      if (!r?.success) {
        window.alert(`El usuario se guardó, pero NO se pudo guardar "Puede registrar cortesías": ${r?.message || "error"}`)
      }
    } catch (error) {
      console.error("[ModalEditar] no se pudo guardar 'puede registrar cortesias'", error)
      window.alert(`El usuario se guardó, pero NO se pudo guardar "Puede registrar cortesías": ${error?.response?.data?.message || "revisa tu sesión e intenta de nuevo"}`)
    }
  }

  // Sistema estrictamente de 2 niveles (ver resolverIdNivel1 en
  // User.controller.js): si este usuario ya es "nivel 1" de otros, no puede
  // a su vez tener su propio nivel 1; y solo se puede elegir como nivel 1 a
  // alguien que hoy es "libre" (sin nivel 1 propio).
  const esNivel1DeOtros = vendedoresDisponibles.some((v) => String(v.id_nivel1) === String(datos.id))
  const opcionesNivel1 = vendedoresDisponibles.filter((v) => String(v.id) !== String(datos.id) && !v.id_nivel1)

  function handelchnge(e) {
    setDatos({
      ...datos,
      [e.name]: e.value
    })

  }

  function handleEventosChange(values) {
    if (!Array.isArray(values)) {
      setDatos({ ...datos, eventos_asignados: [] })
      return
    }

    // Si seleccionan "todos", agregar todos los eventos disponibles
    const tieneTodos = values.some((v) => v.value === "TODOS_EVENTOS")
    
    if (tieneTodos) {
      const eventosSeleccionados = eventosDisponibles.map((item) => ({
        codigoEvento: item.codigoEvento,
        acceso_nivel: "edicion"
      }))
      setDatos({ ...datos, eventos_asignados: eventosSeleccionados })
    } else {
      const eventosSeleccionados = values.map((item) => ({
        codigoEvento: item.value,
        acceso_nivel: "edicion"
      }))
      setDatos({ ...datos, eventos_asignados: eventosSeleccionados })
    }
  }

  async function Editar() {
    // En edición, si la contraseña está vacía, no se envía (no cambia)
    let params = {
      "name": datos.name,
      "email": datos.email,
      "username": datos.username,
      "perfil": datos.perfil,
      "new_password": datos.password,
      "eventos_asignados": datos.eventos_asignados,
      "id_nivel1": datos.id_nivel1 || null,
      "comision_porcentaje": datos.comision_porcentaje === '' ? null : Number(datos.comision_porcentaje),
      "comision_nivel1_porcentaje": datos.comision_nivel1_porcentaje === '' ? null : Number(datos.comision_nivel1_porcentaje),
      "metodos_pago_permitidos": datos.metodos_pago_permitidos
    }

    // Validación: nombre, email, username, perfil son obligatorios
    // Contraseña es opcional si está vacía (no cambiar password)
    // Si tiene valor, debe ser > 7 caracteres
    const passwordActual = typeof datos.password === "string" ? datos.password : ""
    const passwordValida = passwordActual === "" || passwordActual.length >= 7
    const nombresRequeridos = datos.name && datos.email && datos.username && datos.perfil

    if (!passwordValida || !nombresRequeridos) { 
      setValidate("was-validated") 
    }
    else {
      try {
        const targetUserId = datos.id || id.id
        console.log("[ModalEditar][Editar] targetUserId:", targetUserId)
        console.log("[ModalEditar][Editar] payload:", params)
        const editados = await EditUser(targetUserId, params)
        console.log("[ModalEditar][Editar] response:", editados)
        const { success, message } = editados
        if (success) {
          await guardarSinComisiones(targetUserId)
          await guardarCortesias(targetUserId)
          safeReload()
          SetModalEdit(false)
        } else {
          setShowToas(true)
          setmessage(message || "Error al actualizar el usuario")
        }
      } catch (error) {
        setValidate("was-validated")
        setShowToas(true)
        setmessage(error.response?.data?.message || "Error al actualizar el usuario")
        console.error("Error editando usuario:", error)
      }
    }
  }
  async function Crearuser() {
    let params = {
      "name": datos.name,
      "email": datos.email,
      "username": datos.username,
      "perfil": datos.perfil,
      "password": datos.password,
      "eventos_asignados": datos.eventos_asignados
    }

    if (!Object.values(params).every((d) => d)) {
      setValidate("was-validated")
      return true
    }
    else {
      try {
        setValidate("")
        // Campos de comision/nivel 1 son opcionales -- se agregan aparte para
        // no romper la validacion de arriba (Object.values(params).every),
        // que exige que TODO valor sea truthy y null/'' no lo son.
        const paramsConComision = {
          ...params,
          "id_nivel1": datos.id_nivel1 || null,
          "comision_porcentaje": datos.comision_porcentaje === '' ? null : Number(datos.comision_porcentaje),
          "comision_nivel1_porcentaje": datos.comision_nivel1_porcentaje === '' ? null : Number(datos.comision_nivel1_porcentaje),
          "metodos_pago_permitidos": datos.metodos_pago_permitidos
        }
        const useradd = await CrearUser(paramsConComision)
        const { success, message } = useradd
        if (success) {
          await guardarSinComisiones(useradd?.data?.id)
          await guardarCortesias(useradd?.data?.id)
          safeReload()
          SetModalEdit(false)
          history("/admin/usuario")
        }
      } catch (error) {
        setValidate("was-validated")
        setShowToas(true)
        setmessage("Hubo un error Verifique  que el correo no este duplicado")
      }
    }

  }
  // Trae la lista de eventos que el admin logueado puede asignar.
  // OJO: GetEventosDisponiblesUsuario() manda Authorization: Bearer <token>.
  // Si el token no esta / expiro, o el backend responde otra forma, antes
  // esto se quedaba en [] SIN avisar -> el combo "Eventos permitidos" sale vacio.
  const cargarEventosDisponibles = async () => {
    try {
      const tieneToken = !!getUsuario()
      console.log("[ModalUsuario] cargando eventos disponibles. token presente:", tieneToken)
      const response = await GetEventosDisponiblesUsuario()
      console.log("[ModalUsuario] respuesta eventos_disponibles_usuario:", response)

      // Se aceptan varias formas de respuesta por si el backend cambio el shape.
      const lista = Array.isArray(response) ? response
        : Array.isArray(response?.data) ? response.data
        : Array.isArray(response?.data?.eventos) ? response.data.eventos
        : Array.isArray(response?.eventos) ? response.eventos
        : null

      if (lista) {
        console.log("[ModalUsuario] eventos disponibles:", lista.length)
        setEventosDisponibles(lista)
        setErrorEventos(lista.length === 0 ? "El backend no devolvio eventos para asignar." : "")
      } else {
        console.warn("[ModalUsuario] respuesta sin lista de eventos:", response)
        setEventosDisponibles([])
        setErrorEventos(response?.message || "No se pudo leer la lista de eventos.")
      }
    } catch (error) {
      console.error("[ModalUsuario] error cargando eventos disponibles:", error?.response?.status, error?.response?.data || error?.message)
      setEventosDisponibles([])
      setErrorEventos(
        (error?.response?.status === 401 || error?.response?.status === 403)
          ? "Tu sesion no tiene permiso para listar eventos (token invalido o expirado). Vuelve a iniciar sesion."
          : "Error al cargar los eventos disponibles."
      )
    }
  }

  // Trae la lista de usuarios existentes para el combo "Usuario nivel 1"
  // (comision jerarquica). Best-effort: si falla, el combo queda vacio pero
  // no bloquea crear/editar el usuario (el nivel 1 es opcional).
  const cargarVendedoresDisponibles = async () => {
    try {
      const data = await GetUserList()
      setVendedoresDisponibles(Array.isArray(data?.users) ? data.users : [])
    } catch (error) {
      console.error("[ModalUsuario] error cargando vendedores para 'nivel 1':", error)
      setVendedoresDisponibles([])
    }
  }

  // Catalogo de metodos de pago (Ajustes > Metodos de Pago) para el
  // checklist. Best-effort: si falla, el checklist queda vacio pero no
  // bloquea crear/editar (equivale a "sin restriccion" del lado backend).
  const cargarMetodosPagoCatalogo = async () => {
    try {
      const resp = await ListarCatalogoMetodosPago()
      setMetodosPagoCatalogo(Array.isArray(resp?.data) ? resp.data : [])
    } catch (error) {
      console.error("[ModalUsuario] error cargando catalogo de metodos de pago:", error)
      setMetodosPagoCatalogo([])
    }
  }

  // Efecto 1: Cargar eventos disponibles al montar
  useEffect(() => {
    cargarEventosDisponibles()
    cargarVendedoresDisponibles()
    cargarMetodosPagoCatalogo()
  }, [])

  // Efecto 1b: reintentar cada vez que se ABRE el modal, por si la primera
  // carga fallo o el token todavia no estaba listo al cargar la pagina.
  useEffect(() => {
    if (editShow) {
      cargarEventosDisponibles()
      cargarVendedoresDisponibles()
      cargarMetodosPagoCatalogo()
    }
  }, [editShow])

  // Efecto 2: Cargar datos del usuario cuando cambia editShow
  useEffect(() => {
    setDatos({
      name: '',
      perfil: '',
      username: '',
      email: '',
      password: '',
      id: '',
      eventos_asignados: [],
      id_nivel1: null,
      comision_porcentaje: '',
      comision_nivel1_porcentaje: '',
      metodos_pago_permitidos: []
    })
    setValidate("")

    setSinComisiones(false)
    setSinComisionesInicial(false)
    setPuedeCortesias(false)
    setPuedeCortesiasInicial(false)
    if (estado == "update" && datosuser && datosuser.id) {
      UsuariosCortesias()
        .then((r) => {
          const marcado = Array.isArray(r?.ids) && r.ids.includes(Number(datosuser.id))
          setPuedeCortesias(marcado)
          setPuedeCortesiasInicial(marcado)
        })
        .catch(() => {})
      UsuariosSinComisiones()
        .then((r) => {
          const marcado = Array.isArray(r?.ids) && r.ids.includes(Number(datosuser.id))
          setSinComisiones(marcado)
          setSinComisionesInicial(marcado)
        })
        .catch(() => {})
      const eventosAsignadosDelUsuario = Array.isArray(datosuser.eventos_asignados)
        ? datosuser.eventos_asignados.map((item) => ({
            codigoEvento: item.codigoEvento,
            acceso_nivel: item.acceso_nivel || "edicion"
          }))
        : []

      setDatos({
        name: datosuser.name,
        perfil: datosuser.perfil,
        email: datosuser.email,
        username: datosuser.username,
        password: '',
        id: datosuser.id,
        eventos_asignados: eventosAsignadosDelUsuario,
        id_nivel1: datosuser.id_nivel1 || null,
        comision_porcentaje: datosuser.comision_porcentaje == null ? '' : String(datosuser.comision_porcentaje),
        comision_nivel1_porcentaje: datosuser.comision_nivel1_porcentaje == null ? '' : String(datosuser.comision_nivel1_porcentaje),
        metodos_pago_permitidos: Array.isArray(datosuser.metodos_pago_permitidos) ? datosuser.metodos_pago_permitidos : []
      })
    }
    else if (estado !== "update") {
      setDatos({
        name: '',
        perfil: rolesDisponibles.length > 0 ? rolesDisponibles[0].roles : '',
        username: '',
        email: '',
        password: '',
        id: '',
        eventos_asignados: [],
        id_nivel1: null,
        comision_porcentaje: '',
        comision_nivel1_porcentaje: '',
        metodos_pago_permitidos: []
      })
    }
  }, [editShow, datosuser, estado, rolesDisponibles])

  // Efecto 3: Auto-seleccionar todos los eventos SOLO para admin
  useEffect(() => {
    if (datos.perfil && editShow && eventosDisponibles.length > 0) {
      const esPerfilAdmin = String(datos.perfil || '').toLowerCase() === 'admin'
      
      if (esPerfilAdmin && estado === "update") {
        // Para admin en modo update, auto-seleccionar todos
        const eventosSeleccionados = eventosDisponibles.map((item) => ({
          codigoEvento: item.codigoEvento,
          acceso_nivel: "edicion"
        }))
        setDatos((prevDatos) => ({
          ...prevDatos,
          eventos_asignados: eventosSeleccionados
        }))
      }
    }
  }, [datos.perfil, editShow, estado])
  const inputSelect = () => {
    <div>

    </div>
  }

  return (
    <>
      <Modal
        show={editShow}
       
        onHide={() => SetModalEdit(false)}
        //  className="nuevos"
       // style={{
        //   width: "100% !important"
        // }}
      >
        <Modal.Header className=" py-3" >
          <h5>
            {estado == "update" ? " Editar usuario" : "CREAR NUEVO USUARIO"}
          </h5>
          <button type="button" className="close"
            onClick={() => SetModalEdit(false)}>
            X
          </button>
        </Modal.Header>
        <Modal.Body
        >
          <div className="row ">
            <div className="container col-12 ">
              <form className={validate} autoComplete="off">
                <div className="row">
                  <div className="col-md-12">
                    <label className="form-label"><b>Nombres</b></label>
                    <div className="input-group mb-3">
                      <div className="input-group-prepend">
                        <span className="input-group-text"><i className="fas fa-user"></i></span>
                      </div>
                      <input id="name"
                        type="text"
                        value={datos.name}
                        onChange={(e) => handelchnge(e.target)}
                        className="form-control"
                        name="name"
                        autoComplete="off"
                        required />
                      <div className="invalid-feedback">
                        Ingeres un nombre
                      </div>
                    </div>
                  </div>
                </div>

                <div className="row">
                  <div className="col-md-12">
                    <label className="form-label"><b>Correo</b></label>
                    <div className="input-group mb-3">
                      <div className="input-group-prepend">
                        <span className="input-group-text"><i className="fas fa-envelope"></i></span>
                      </div>
                      <input id="email"
                        value={datos.email}
                        type="email"
                        onChange={(e) => handelchnge(e.target)}
                        className="form-control"
                        name="email"
                        autoComplete="off"
                        required />
                      <div className="invalid-feedback">
                        Ingrese un correo
                      </div>

                    </div>
                  </div>
                </div>

                <div className="row">
                  <div className="col-md-6">
                    <label className="form-label"><b>Username</b></label>
                    <div className="input-group mb-3">
                      <div className="input-group-prepend">
                        <span className="input-group-text"><i className="fas fa-user"></i></span>
                      </div>
                      <input id="username"
                        value={datos.username}
                        onChange={(e) => handelchnge(e.target)}
                        type="text"
                        className="form-control"
                        name="username"
                        autoComplete="off"
                        required />
                      <div className="invalid-feedback">
                        Ingrese  un usuario
                      </div>

                    </div>
                  </div>
                  <div className="col-md-6">
                    <label className="form-label"><b>Permiso</b></label>

                    <Form.Select className="form-control" value={datos.perfil} name="perfil" onChange={(e) => handelchnge(e.target)}>
                      <option value={""}></option>
                      {rolesDisponibles.length > 0 ?

                        [...rolesDisponibles,{value:"stand"}].map((e, i) => {
                          return (
                            <option key={"index" + i} value={e.value}>{e.value}</option>
                          )
                        })
                        :
                        ""
                      }
                    </Form.Select>
                    <div className="invalid-feedback">
                      Seleccione un Permiso
                    </div>




                  </div>

                </div>
                <div className="row">
                  <div className="col-md-6 mb-2">
                    <label className="form-label">
                      <b>Usuario nivel 1</b> <small className="text-muted">(opcional, comisión jerárquica -- este usuario pasa a ser "nivel 2" de quien elijas)</small>
                    </label>
                    <Select
                      isClearable
                      isDisabled={esNivel1DeOtros}
                      placeholder={esNivel1DeOtros ? "Ya es nivel 1 de otros usuarios" : "Sin nivel 1 (este usuario es nivel 1)"}
                      options={opcionesNivel1.map((v) => ({ value: v.id, label: v.name || v.username || `#${v.id}` }))}
                      value={(() => {
                        const encontrado = vendedoresDisponibles.find((v) => String(v.id) === String(datos.id_nivel1))
                        return encontrado ? { value: encontrado.id, label: encontrado.name || encontrado.username } : null
                      })()}
                      onChange={(opt) => setDatos({ ...datos, id_nivel1: opt ? opt.value : null })}
                    />
                    {esNivel1DeOtros && (
                      <small className="text-muted d-block mt-1">
                        Este usuario ya tiene vendedores nivel 2 a su cargo, por eso no puede tener su propio nivel 1 (el sistema es de 2 niveles nada más).
                      </small>
                    )}
                  </div>
                  <div className="col-md-3 mb-2">
                    <label className="form-label"><b>% Comisión propia</b></label>
                    <div className="input-group">
                      <input
                        type="number" min="0" max="100" step="0.01"
                        className="form-control"
                        value={datos.comision_porcentaje}
                        onChange={(e) => setDatos({ ...datos, comision_porcentaje: e.target.value })}
                      />
                      <span className="input-group-text">%</span>
                    </div>
                  </div>
                  <div className="col-md-3 mb-2">
                    <label className="form-label"><b>% Para nivel 1</b></label>
                    <div className="input-group">
                      <input
                        type="number" min="0" max="100" step="0.01"
                        className="form-control"
                        disabled={!datos.id_nivel1}
                        value={datos.comision_nivel1_porcentaje}
                        onChange={(e) => setDatos({ ...datos, comision_nivel1_porcentaje: e.target.value })}
                        placeholder={!datos.id_nivel1 ? "Requiere nivel 1" : ""}
                      />
                      <span className="input-group-text">%</span>
                    </div>
                  </div>
                </div>
                <div className="row">
                  <div className="col-md-12 mb-2">
                    <label className="form-label">
                      <b>Métodos de pago permitidos</b>{" "}
                      <small className="text-muted">(controla con cuáles puede vender este usuario)</small>
                    </label>

                    {isPerfilGlobal ? (
                      <small className="text-muted d-block">
                        ✓ Admin/Super Admin ve todos los métodos automáticamente.
                      </small>
                    ) : (
                      <>
                        {metodosPagoCatalogo.length > 0 && (
                          <div className="mb-2">
                            <button
                              type="button"
                              className="btn btn-sm btn-link p-0 me-2"
                              onClick={() => setDatos({ ...datos, metodos_pago_permitidos: metodosPagoCatalogo.map((m) => m.metodo) })}
                            >
                              Marcar todos
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-link p-0 text-danger"
                              onClick={() => setDatos({ ...datos, metodos_pago_permitidos: [] })}
                            >
                              Quitar todos
                            </button>
                          </div>
                        )}
                        <div className="border rounded p-2 d-flex flex-wrap gap-3">
                          {metodosPagoCatalogo.length === 0 && (
                            <small className="text-muted">Cargando métodos de pago...</small>
                          )}
                          {metodosPagoCatalogo.map((m) => (
                            <label key={m.metodo} className="d-flex align-items-center gap-1" style={{ cursor: "pointer", marginBottom: 0 }}>
                              <input
                                type="checkbox"
                                checked={datos.metodos_pago_permitidos.includes(m.metodo)}
                                onChange={(e) => {
                                  const marcado = e.target.checked
                                  setDatos((d) => ({
                                    ...d,
                                    metodos_pago_permitidos: marcado
                                      ? [...d.metodos_pago_permitidos, m.metodo]
                                      : d.metodos_pago_permitidos.filter((x) => x !== m.metodo)
                                  }))
                                }}
                              />
                              <span>
                                {m.metodo}
                                {" "}
                                <small className="text-muted">
                                  ({(Number(m.credenciales?.comision_porcentaje) * 100 || 0).toFixed(2)}% comisión{!m.activo ? " · inactivo" : ""})
                                </small>
                              </span>
                            </label>
                          ))}
                        </div>
                        <small className="text-muted">
                          {datos.metodos_pago_permitidos.length === 0
                            ? "Sin marcar ninguno = ve TODOS los métodos activos (sin restricción)."
                            : `${datos.metodos_pago_permitidos.length} método(s) permitido(s) -- solo vera estos.`}
                        </small>
                      </>
                    )}
                  </div>
                </div>
                {puedeVenderSinComisiones ? (
                  <div className="row">
                    <div className="col-md-12 mb-2">
                      <label className="d-flex align-items-start gap-2" style={{ cursor: "pointer" }}>
                        <input type="checkbox" className="mt-1" checked={sinComisiones} onChange={(e) => setSinComisiones(e.target.checked)} />
                        <span>
                          <b>Vende sin comisiones</b>
                          <small className="text-muted d-block">
                            En la app de venta y en esta página, sus ventas no cobran los cargos que quite cada evento
                            (Evento → "Canales y venta por personal": comisión por boleto, comisión del método de pago, IVA).
                          </small>
                        </span>
                      </label>
                    </div>
                  </div>
                ) : null}
                {puedeVenderSinComisiones ? (
                  <div className="row">
                    <div className="col-md-12 mb-2">
                      <label className="d-flex align-items-start gap-2" style={{ cursor: "pointer" }}>
                        <input type="checkbox" className="mt-1" checked={puedeCortesias} onChange={(e) => setPuedeCortesias(e.target.checked)} />
                        <span>
                          <b>Puede registrar cortesías</b>
                          <small className="text-muted d-block">
                            Puede entregar entradas sin cobrar ($0.00) desde "Vender tickets" y la app de venta. Cada cortesía queda marcada
                            y sale en la Factura Final del evento. Los administradores siempre pueden.
                          </small>
                        </span>
                      </label>
                    </div>
                  </div>
                ) : null}
                <div className="row">
                  <div className="col-md-12 mb-2">
                    <label className="form-label"><b>Eventos permitidos</b></label>
                    
                    {!isPerfilGlobal && (
                      <div className="mb-2">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary me-2"
                          onClick={() => {
                            const eventosSeleccionados = eventosDisponibles.map((item) => ({
                              codigoEvento: item.codigoEvento,
                              acceso_nivel: "edicion"
                            }))
                            setDatos({ ...datos, eventos_asignados: eventosSeleccionados })
                          }}
                        >
                          ✓ Seleccionar Todos
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => {
                            setDatos({ ...datos, eventos_asignados: [] })
                          }}
                        >
                          ✕ Limpiar
                        </button>
                      </div>
                    )}
                    
                    <Select
                      isMulti
                      isDisabled={isPerfilGlobal}
                      placeholder={isPerfilGlobal ? "Admin/Super Admin tiene acceso a todos" : "Seleccione eventos"}
                      options={[
                        !isPerfilGlobal && {
                          value: "TODOS_EVENTOS",
                          label: "📌 TODOS LOS EVENTOS",
                          isFixed: true,
                        },
                        ...eventosDisponibles.map((item) => ({
                          value: item.codigoEvento,
                          label: `${item.nombreConcierto || item.codigoEvento} (${item.codigoEvento})`,
                        }))
                      ].filter(Boolean)}
                      value={datos.eventos_asignados
                        .map((item) => {
                          const encontrado = eventosDisponibles.find((ev) => ev.codigoEvento === item.codigoEvento)
                          return {
                            value: item.codigoEvento,
                            label: encontrado
                              ? `${encontrado.nombreConcierto || encontrado.codigoEvento} (${encontrado.codigoEvento})`
                              : item.codigoEvento,
                          }
                        })}
                      onChange={handleEventosChange}
                      isClearable={!isPerfilGlobal}
                    />
                    <small className="text-muted d-block mt-2">
                      {isPerfilGlobal
                        ? "✓ Admin obtiene todos los eventos automaticamente."
                        : `${datos.eventos_asignados.length} evento(s) seleccionado(s)`
                      }
                    </small>
                    {!isPerfilGlobal && errorEventos ? (
                      <small className="text-danger d-block mt-1">{errorEventos}</small>
                    ) : null}
                  </div>
                </div>
                <div className="row">
                  <div className="col-md-12">
                    <label className="form-label"><b>Password</b></label>
                    <div className="input-group mb-3">
                      <div className="input-group-prepend">
                        <span className="input-group-text"><i className="fas fa-key"></i></span>
                      </div>
                      <input id="password"
                        value={datos.password}
                        onChange={(e) => handelchnge(e.target)}
                        type="password"
                        className="form-control"
                        minLength={7}
                        name="password"
                        autoComplete="new-password"
                        required />
                      <div className="invalid-feedback">
                        La contraseña debe ser mayor de 7 caracteres
                      </div>

                    </div>
                  </div>
                </div>


              </form>
              <div className="d-flex flex-wrap  justify-content-center ">

                {estado == "update" ?
                  <button className="btn btn-success float-right" onClick={Editar}>ACTUALIZAR</button> :
                  <button className="btn btn-success float-right" onClick={Crearuser}>CREAR</button>


                }
              </div>
            </div>
            <div className="col-12 col-md-6 border px-0 pl-2 d-none">
              <div className="col-12  modal-header txt-white py-2  ">
                <h4 className="px-3">    Permisos</h4>

              </div>
              <div className=" col-12 ">
                <div className="row pl-1">
                  <div className=" col-4  px-0">
                    <h6 className="py-2" style={{
                      fontWeight: "bold"
                    }}>Ventas</h6>

                    <label className="d-flex ">
                      <Form.Check
                        type="switch"
                        id="menu"
                        defaultChecked
                      />
                      <span className="ml-1">Acceso Menú</span>
                    </label>
                    <label className="d-flex ">
                      <Form.Check
                        type="switch"
                        id="nuevo"
                        defaultChecked
                      />
                      <span className="ml-1">Nuevo</span>
                    </label>
                    <label className="d-flex ">
                      <Form.Check
                        type="switch"
                        id="elimina"
                        defaultChecked
                      />
                      <span className="ml-1">Eliminar</span>
                    </label>
                    <label className="d-flex ">
                      <Form.Check
                        type="switch"
                        id="editar"
                        defaultChecked
                      />
                      <span className="ml-1">Editar</span>
                    </label>
                  </div>
                  <div className=" col-4 px-0">


                    <h6 className="py-2" style={{

                      fontWeight: "bold"
                    }}>Eventos</h6>

                    <label className="d-flex ">
                      <Form.Check
                        type="switch"
                        id="menu-evento"
                        defaultChecked
                      />
                      <span className="ml-1">Acceso Menú</span>
                    </label>
                    <label className="d-flex ">
                      <Form.Check
                        type="switch"
                        id="nuevo-enveto"
                        defaultChecked
                      />
                      <span className="ml-1">Nuevo</span>
                    </label>
                    <label className="d-flex ">

                      <Form.Check
                        type="switch"
                        id="elimina-evento"
                        defaultChecked
                      />
                      <span className="ml-1">Eliminar</span>
                    </label>
                    <label className="d-flex ">
                      <Form.Check
                        type="switch"
                        id="edita-evento"
                        defaultChecked
                      />
                      <span className="ml-1">Editar</span>
                    </label>
                  </div>
                  <div className=" col-4 px-0">


                    <h6 className="py-2" style={{

                      fontWeight: "bold"
                    }}>Configuración</h6>

                    <label className="d-flex ">
                      <Form.Check
                        type="switch"
                        id="menu-configua"
                        defaultChecked
                      />
                      <span className="ml-1">Acceso Menú</span>
                    </label>
                    <label className="d-flex ">
                      <Form.Check
                        type="switch"
                        id="nuevo-configua"
                        defaultChecked
                      />
                      <span className="ml-1">Nuevo</span>
                    </label>
                    <label className="d-flex ">

                      <Form.Check
                        type="switch"
                        id="elimina-configua"
                        defaultChecked
                      />
                      <span className="ml-1">Eliminar</span>
                    </label>
                    <label className="d-flex ">
                      <Form.Check
                        type="switch"
                        id="edita-configua"
                        defaultChecked
                      />
                      <span className="ml-1">Editar</span>
                    </label>
                    <label className="d-flex ">
                      <Form.Check
                        type="switch"
                        id="ver-configua"
                        defaultChecked
                      />
                      <span className="ml-1">Ver Antena</span>
                    </label>
                    <label className="d-flex ">
                      <Form.Check
                        type="switch"
                        id="Ping-configua"
                        defaultChecked
                      />
                      <span className="ml-1">Ping Antena</span>
                    </label>
                    <label className="d-flex ">
                      <Form.Check
                        type="switch"
                        id="Grafico-configua"
                        defaultChecked
                      />
                      <span className="ml-1">Gráfico</span>
                    </label>
                  </div>
                </div>

              </div>

            </div>
          </div>
        </Modal.Body>

      </Modal>
      <Toast
        onClose={() => setShowToas(false)} show={showtoas} delay={4000} autohide
        className="top-center"
        style={{
          position: 'absolute',
          top: 10,
          right: 10,
          zIndex: 10000
        }}
      >
        <Toast.Header>
          <img src="holder.js/20x20?text=%20" className="rounded mr-2" alt="" />
          <strong className="mr-auto">Hubo un error </strong>
          <small></small>
        </Toast.Header>
        <Toast.Body className="bg-danger text-white" >{message} </Toast.Body>
      </Toast>
    </>

  )
}

export default EditaruserView