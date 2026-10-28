import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Typography } from "@mui/material";
import moment from "moment";
import { PhotoProvider, PhotoView } from "react-photo-view";
import "react-photo-view/dist/react-photo-view.css";
import { ListarComprobantesPago } from "utils/pagos/Queripagos";
import { listarRegistroPorId } from "utils/pagos/Queripagos";
import { GetEventosDisponiblesUsuario } from "utils/QueryUser/index";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import { useDispatch } from "react-redux";
import { logWithCallback } from "utilsstile.js/style";
import GaleriaCasa593 from "./ComprobantesCasa593";

/* ---------------------------------------------------------------------------
 * Auditoria de comprobantes de pago -- pantalla SOLO ADMIN (ver permiso en
 * routesub.js y el check de perfil en el backend, ListarComprobantesPago en
 * RegistraCompra.controller.js). Junta el comprobante principal de cada
 * compra (registraCompra.link_comprobante) y los adicionales
 * (comprobantes_adicionales), para poder revisar visualmente si alguno
 * parece falso.
 *
 * Idea agregada ademas de lo pedido: como la misma imagen de comprobante
 * reciclada en mas de una compra es una señal fuerte de fraude, se marca
 * "Repetido" comparando url_imagen entre todos los comprobantes cargados
 * (calculo local, no pide nada extra al backend) y se puede filtrar para
 * ver solo esos.
 * ------------------------------------------------------------------------- */

const f2 = (n) => (Number(n) || 0).toFixed(2);

// Color por estado -- pedido: verde = aprobado (Pagado), rojo = anulado,
// azul = en comprobar. El resto (Pendiente/Expirado/etc.) queda neutro
// porque no se especifico un color para esos.
const COLOR_ESTADO = {
  pagado: "bg-success",
  anulado: "bg-danger",
  comprobar: "bg-info text-dark",
};
const badgeEstado = (estado) => COLOR_ESTADO[String(estado || "").toLowerCase()] || "bg-secondary";

// Pantalla con dos origenes: los comprobantes de Tickets (como siempre) y los de La Casa 593
export default function ComprobantesPago() {
  const [origen, setOrigen] = useState("tickets");
  const boton = (valor, texto) => (
    <button type="button" className={"btn btn-sm " + (origen === valor ? "btn-primary" : "btn-outline-primary")}
      aria-pressed={origen === valor} onClick={() => setOrigen(valor)}>{texto}</button>
  );
  return (
    <div className="container-fluid">
      <Typography variant="h5" className="mb-2">Comprobantes de pago</Typography>
      <div className="btn-group mb-3" role="group" aria-label="Origen de los comprobantes">
        {boton("tickets", "Tickets")}
        {boton("casa593", "Casa 593")}
      </div>
      {origen === "casa593" ? <GaleriaCasa593 /> : <ComprobantesTickets />}
    </div>
  );
}

function ComprobantesTickets() {
  const history = useNavigate();
  const dispatch = useDispatch();
  const hoy = moment().format("YYYY-MM-DD");
  const inicioMes = moment().startOf("month").format("YYYY-MM-DD");

  const [desde, setDesde] = useState(inicioMes);
  const [hasta, setHasta] = useState(hoy);
  const [codigoEvento, setCodigoEvento] = useState("");
  const [eventos, setEventos] = useState([]);
  const [soloRepetidos, setSoloRepetidos] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [datos, setDatos] = useState([]);
  const [abriendoOrden, setAbriendoOrden] = useState(null); // id_registraCompra en curso

  useEffect(() => {
    GetEventosDisponiblesUsuario()
      .then((resp) => setEventos(Array.isArray(resp?.data) ? resp.data : []))
      .catch(() => setEventos([]));
  }, []);

  const generar = async (d = desde, h = hasta, evt = codigoEvento) => {
    setCargando(true);
    setError("");
    try {
      const resp = await ListarComprobantesPago(d, h, evt);
      if (!resp || resp.success !== true) {
        setError((resp && resp.message) || "No se pudo cargar los comprobantes");
        setDatos([]);
      } else {
        setDatos(Array.isArray(resp.data) ? resp.data : []);
      }
    } catch (e) {
      logWithCallback(e);
      setError("Error de conexion al cargar los comprobantes");
      setDatos([]);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    generar(inicioMes, hoy, "");
  }, []);

  const aplicarRango = (d, h) => {
    setDesde(d);
    setHasta(h);
    generar(d, h, codigoEvento);
  };

  const rangosRapidos = [
    { label: "Hoy", calc: () => [hoy, hoy] },
    { label: "Ultimos 7 dias", calc: () => [moment().subtract(6, "days").format("YYYY-MM-DD"), hoy] },
    { label: "Este mes", calc: () => [inicioMes, hoy] },
  ];

  // url_imagen -> cuantas veces aparece en el rango cargado.
  const conteoPorImagen = useMemo(() => {
    const conteo = new Map();
    datos.forEach((d) => conteo.set(d.url_imagen, (conteo.get(d.url_imagen) || 0) + 1));
    return conteo;
  }, [datos]);

  const datosFiltrados = useMemo(() => {
    if (!soloRepetidos) return datos;
    return datos.filter((d) => (conteoPorImagen.get(d.url_imagen) || 0) > 1);
  }, [datos, soloRepetidos, conteoPorImagen]);

  // Detalleregistro.js (la pantalla de /admin/Reporte/:id) NO trae sus datos
  // del backend usando el :id de la URL -- los lee de
  // sessionStorage["Detalleuid"], que quien navega ahi debe dejar cargado de
  // antemano (mismo patron que Aprobar/index.js, Ventas/index.js, etc.).
  // Antes este boton solo hacia history(...) sin llenar eso, por eso la
  // pantalla llegaba vacia. Aca se trae primero el registro completo
  // (tickets, conciliacion, comentarios, etc.) con listarRegistroPorId y
  // recien despues se navega.
  const irAOrden = async (id) => {
    setAbriendoOrden(id);
    try {
      const resp = await listarRegistroPorId(id);
      const registro = Array.isArray(resp?.data) ? resp.data[0] : null;
      if (!registro) {
        dispatch(setToastes({
          show: true,
          message: "No se pudo cargar la orden #" + id,
          color: "bg-danger",
          estado: "Error",
        }));
        return;
      }
      sessionStorage.setItem("Detalleuid", JSON.stringify(registro));
      history("/admin/Reporte/" + id);
    } catch (e) {
      logWithCallback(e);
      dispatch(setToastes({
        show: true,
        message: "Error al abrir la orden #" + id,
        color: "bg-danger",
        estado: "Error",
      }));
    } finally {
      setAbriendoOrden(null);
    }
  };

  return (
    <div className="container-fluid">
      <Typography variant="body2" className="mb-3 text-muted">
        Todas las imágenes de comprobante subidas (Transferencia/Depósito), para revisar si alguna parece
        falsa. "Repetido" marca una imagen que aparece en más de una compra dentro del rango cargado —
        señal fuerte de comprobante reciclado.
      </Typography>

      <div className="d-flex flex-wrap align-items-end gap-2 mb-3">
        <div>
          <label className="form-label mb-1 d-block">Desde</label>
          <input type="date" className="form-control form-control-sm" value={desde}
            onChange={(e) => setDesde(e.target.value)} />
        </div>
        <div>
          <label className="form-label mb-1 d-block">Hasta</label>
          <input type="date" className="form-control form-control-sm" value={hasta}
            onChange={(e) => setHasta(e.target.value)} />
        </div>
        <div>
          <label className="form-label mb-1 d-block">Evento</label>
          <select className="form-control form-control-sm" style={{ minWidth: 220 }}
            value={codigoEvento} onChange={(e) => setCodigoEvento(e.target.value)}>
            <option value="">Todos los eventos</option>
            {eventos.map((e) => (
              <option key={e.codigoEvento} value={e.codigoEvento}>
                {e.nombreConcierto || e.codigoEvento} ({e.codigoEvento})
              </option>
            ))}
          </select>
        </div>
        <button className="btn btn-sm btn-primary" onClick={() => generar(desde, hasta, codigoEvento)} disabled={cargando}>
          {cargando ? "Buscando..." : "Buscar"}
        </button>
        {rangosRapidos.map((r) => (
          <button key={r.label} className="btn btn-sm btn-outline-secondary"
            onClick={() => { const [d, h] = r.calc(); aplicarRango(d, h); }}>
            {r.label}
          </button>
        ))}
        <div className="form-check ms-2 mb-1">
          <input className="form-check-input" type="checkbox" id="soloRepetidos"
            checked={soloRepetidos} onChange={(e) => setSoloRepetidos(e.target.checked)} />
          <label className="form-check-label" htmlFor="soloRepetidos">
            Solo repetidos
          </label>
        </div>
      </div>

      {error && <div className="alert alert-danger py-2">{error}</div>}

      {!cargando && (
        <Typography variant="body2" className="mb-2 text-muted">
          {datosFiltrados.length} comprobante{datosFiltrados.length === 1 ? "" : "s"}
          {soloRepetidos ? " repetidos" : ""} en el rango seleccionado.
        </Typography>
      )}

      <PhotoProvider>
        <div className="d-flex flex-wrap gap-3">
          {datosFiltrados.map((d, i) => {
            const esRepetido = (conteoPorImagen.get(d.url_imagen) || 0) > 1;
            return (
              <div
                key={d.tipo + "-" + (d.id_comprobante_adicional || d.id_registraCompra) + "-" + i}
                className="card"
                style={{ width: 220, borderColor: esRepetido ? "#dc3545" : undefined }}
              >
                <PhotoView src={d.url_imagen}>
                  <img
                    src={d.url_imagen}
                    alt="comprobante"
                    className="card-img-top"
                    style={{ height: 180, objectFit: "cover", cursor: "pointer" }}
                  />
                </PhotoView>
                <div className="card-body p-2" style={{ fontSize: "0.82rem" }}>
                  <div className="d-flex justify-content-between align-items-start mb-1">
                    <span className={"badge " + (d.tipo === "principal" ? "bg-primary" : "bg-secondary")}>
                      {d.tipo === "principal" ? "Principal" : "Adicional"}
                    </span>
                    {esRepetido && <span className="badge bg-danger">⚠ Repetido</span>}
                  </div>
                  <div><strong>${f2(d.total_pago)}</strong> — {d.forma_pago}</div>
                  <div>{d.cliente_nombre || "Cliente sin nombre"}</div>
                  <div>Cédula: {d.cedula || "—"}</div>
                  <div>N° comprobante: {d.numero_comprobante || "—"}</div>
                  <div className="text-truncate" title={d.evento}>{d.evento}</div>
                  <div className="text-muted">{moment(d.fecha).format("DD/MM/YYYY HH:mm")}</div>
                  <div className="mt-1">
                    <span className={"badge " + badgeEstado(d.estado_pago)}>{d.estado_pago}</span>
                  </div>
                  <button
                    className="btn btn-sm btn-outline-primary w-100 mt-2"
                    onClick={() => irAOrden(d.id_registraCompra)}
                    disabled={abriendoOrden === d.id_registraCompra}
                  >
                    {abriendoOrden === d.id_registraCompra ? "Abriendo..." : `Ver orden #${d.id_registraCompra}`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </PhotoProvider>

      {!cargando && datosFiltrados.length === 0 && !error && (
        <Typography variant="body2" className="mt-3">No hay comprobantes para estos filtros.</Typography>
      )}
    </div>
  );
}
