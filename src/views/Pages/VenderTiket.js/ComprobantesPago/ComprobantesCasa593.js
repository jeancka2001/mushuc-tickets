import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Typography } from "@mui/material";
import moment from "moment";
import { PhotoProvider, PhotoView } from "react-photo-view";
import "react-photo-view/dist/react-photo-view.css";
import { ComprobantesCasa593 } from "utils/Casa593AdminQuery";
import { ESTADOS_ORDEN } from "views/Pages/Casa593/comunes";

/* ---------------------------------------------------------------------------
 * Comprobantes de pago -> Casa 593: las fotos de comprobante de las ordenes de
 * votos de La Casa 593, con su estado, igual que la galeria de Tickets.
 * Marca "Repetido" cuando el N° de comprobante tambien esta en otra orden o
 * compra, o cuando la misma foto aparece en mas de una orden. "Cuenta Speed" =
 * pago a una cuenta de otra empresa (Computecnicsnet): tarda en llegar y se
 * verifica a mano. Con "Ver orden" se abre la orden en el panel de La Casa 593.
 * ------------------------------------------------------------------------- */

const COLOR_ESTADO = {
  ACREDITADO: "bg-success",
  PAGADO: "bg-success",
  EN_REVISION: "bg-info text-dark",
  ANULADA: "bg-danger",
  ERROR_ACREDITAR: "bg-danger",
  MONTO_NO_COINCIDE: "bg-danger",
  PENDIENTE: "bg-secondary",
};
const f2 = (n) => (Number(n) || 0).toFixed(2);

export default function GaleriaCasa593() {
  const history = useNavigate();
  const hoy = moment().format("YYYY-MM-DD");
  const inicioMes = moment().startOf("month").format("YYYY-MM-DD");
  const [desde, setDesde] = useState(inicioMes);
  const [hasta, setHasta] = useState(hoy);
  const [estado, setEstado] = useState("");
  const [soloRepetidos, setSoloRepetidos] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [datos, setDatos] = useState([]);

  const generar = async (d = desde, h = hasta, e = estado) => {
    setCargando(true);
    setError("");
    try {
      const resp = await ComprobantesCasa593({ desde: d, hasta: h, estado: e });
      if (!resp || resp.success !== true) {
        setError((resp && resp.message) || "No se pudo cargar los comprobantes de La Casa 593");
        setDatos([]);
      } else {
        setDatos(Array.isArray(resp.data) ? resp.data : []);
      }
    } catch (err) {
      setError(err?.response?.status === 403 ? "No tienes acceso a La Casa 593 (Ajustes > Permisos de páginas)" : "Error de conexión al cargar los comprobantes");
      setDatos([]);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    generar(inicioMes, hoy, "");
  }, []);

  const rangosRapidos = [
    { label: "Hoy", calc: () => [hoy, hoy] },
    { label: "Ultimos 7 dias", calc: () => [moment().subtract(6, "days").format("YYYY-MM-DD"), hoy] },
    { label: "Este mes", calc: () => [inicioMes, hoy] },
  ];
  const esRepetido = (d) => !!d.comprobante_repetido || !!d.foto_repetida;
  const filtrados = useMemo(() => (soloRepetidos ? datos.filter(esRepetido) : datos), [datos, soloRepetidos]);

  const verOrden = (id) => {
    try { sessionStorage.setItem("casa593_abrir_orden", id); } catch (_e) { /* sin sessionStorage: se abre la lista */ }
    history("/admin/Casa593");
  };

  return (
    <>
      <Typography variant="body2" className="mb-3 text-muted">
        Fotos de comprobante de las compras de votos de La Casa 593 y su estado. "Repetido" marca un N° de comprobante que también está en otra
        orden o compra, o la misma foto en más de una orden. "Cuenta Speed" es un pago a una cuenta de otra empresa: no se aprueba solo, verifícalo en el banco.
      </Typography>

      <div className="d-flex flex-wrap align-items-end gap-2 mb-3">
        <div>
          <label className="form-label mb-1 d-block" htmlFor="casaDesde">Desde</label>
          <input id="casaDesde" type="date" className="form-control form-control-sm" value={desde} onChange={(e) => setDesde(e.target.value)} />
        </div>
        <div>
          <label className="form-label mb-1 d-block" htmlFor="casaHasta">Hasta</label>
          <input id="casaHasta" type="date" className="form-control form-control-sm" value={hasta} onChange={(e) => setHasta(e.target.value)} />
        </div>
        <div>
          <label className="form-label mb-1 d-block" htmlFor="casaEstado">Estado</label>
          <select id="casaEstado" className="form-control form-control-sm" style={{ minWidth: 200 }} value={estado} onChange={(e) => setEstado(e.target.value)}>
            <option value="">Todos los estados</option>
            {Object.entries(ESTADOS_ORDEN).map(([k, v]) => <option key={k} value={k}>{v.texto}</option>)}
          </select>
        </div>
        <button className="btn btn-sm btn-primary" onClick={() => generar(desde, hasta, estado)} disabled={cargando}>
          {cargando ? "Buscando..." : "Buscar"}
        </button>
        {rangosRapidos.map((r) => (
          <button key={r.label} className="btn btn-sm btn-outline-secondary"
            onClick={() => { const [d, h] = r.calc(); setDesde(d); setHasta(h); generar(d, h, estado); }}>
            {r.label}
          </button>
        ))}
        <div className="form-check ms-2 mb-1">
          <input className="form-check-input" type="checkbox" id="soloRepetidosCasa" checked={soloRepetidos} onChange={(e) => setSoloRepetidos(e.target.checked)} />
          <label className="form-check-label" htmlFor="soloRepetidosCasa">Solo repetidos</label>
        </div>
      </div>

      {error && <div className="alert alert-danger py-2">{error}</div>}
      {!cargando && !error && (
        <Typography variant="body2" className="mb-2 text-muted">
          {filtrados.length} comprobante{filtrados.length === 1 ? "" : "s"}{soloRepetidos ? " repetidos" : ""} en el rango seleccionado.
        </Typography>
      )}

      <PhotoProvider>
        <div className="d-flex flex-wrap gap-3">
          {filtrados.map((d) => (
            <div key={d.orden_id} className="card" style={{ width: 220, borderColor: esRepetido(d) ? "#dc3545" : undefined }}>
              <PhotoView src={d.comprobante_url}>
                <img src={d.comprobante_url} alt="comprobante" className="card-img-top" style={{ height: 180, objectFit: "cover", cursor: "pointer" }} />
              </PhotoView>
              <div className="card-body p-2" style={{ fontSize: "0.82rem" }}>
                <div className="d-flex justify-content-between align-items-start mb-1 flex-wrap gap-1">
                  <span className="badge bg-primary">Casa 593</span>
                  {esRepetido(d) && (
                    <span className="badge bg-danger" title={d.comprobante_repetido || "La misma foto está en más de una orden"}>⚠ Repetido</span>
                  )}
                  {d.cuenta_externa && <span className="badge bg-warning text-dark" title="Pago a una cuenta de COMPUTECNICSNET S.A. (otra empresa): se verifica a mano">Cuenta Speed</span>}
                </div>
                <div><strong>${f2(d.monto)}</strong> — {d.paquete_nombre || "Paquete"}</div>
                <div>{d.nombre || "Cliente sin nombre"}</div>
                <div className="text-truncate" title={d.telefono || d.correo}>{d.telefono || d.correo || "—"}</div>
                <div>N° comprobante: {d.numero_comprobante || "—"}</div>
                {d.comprobante_repetido && <div className="text-danger" style={{ fontSize: "0.75rem" }}>Ya está en {d.comprobante_repetido}</div>}
                <div className="text-muted">{d.comprobante_ec ? moment(d.comprobante_ec).format("DD/MM/YYYY HH:mm") : "—"}</div>
                <div className="mt-1">
                  <span className={"badge " + (COLOR_ESTADO[d.estado] || "bg-secondary")}>{ESTADOS_ORDEN[d.estado]?.texto || d.estado}</span>
                </div>
                <button className="btn btn-sm btn-outline-primary w-100 mt-2" onClick={() => verOrden(d.orden_id)}>Ver orden {d.orden_id}</button>
              </div>
            </div>
          ))}
        </div>
      </PhotoProvider>

      {!cargando && filtrados.length === 0 && !error && <Typography variant="body2" className="mt-3">No hay comprobantes para estos filtros.</Typography>}
    </>
  );
}
