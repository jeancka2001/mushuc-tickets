import React, { useEffect, useMemo, useState } from "react";
import { Typography } from "@mui/material";
import moment from "moment";
import { ReporteComisionesVendedores } from "utils/QueryUser/index";
import { logWithCallback } from "utilsstile.js/style";

/* ---------------------------------------------------------------------------
 * Reporte de comisiones de vendedores, con jerarquia padre/hijo.
 * - "Ventas propias" / "Comision directa": lo que vendio el propio usuario.
 * - "Comision heredada": lo que gana este usuario como PADRE, por las ventas
 *   de sus hijos (si tiene). Se detalla hijo por hijo.
 * Solo cuenta ventas con estado_pago = 'Pagado' (ver
 * User.controller.js ReporteComisionesVendedores). El calculo es un reporte
 * derivado -- no toca el flujo de compra ni lo que ya se cobro.
 * ------------------------------------------------------------------------- */

const f2 = (n) => (Number(n) || 0).toFixed(2);

export default function ReporteComisiones() {
  const hoy = moment().format("YYYY-MM-DD");
  const inicioMes = moment().startOf("month").format("YYYY-MM-DD");

  const [desde, setDesde] = useState(inicioMes);
  const [hasta, setHasta] = useState(hoy);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [datos, setDatos] = useState([]);
  const [expandido, setExpandido] = useState({}); // { [id]: bool } -- detalle por evento

  const generar = async (d = desde, h = hasta) => {
    setCargando(true);
    setError("");
    try {
      const resp = await ReporteComisionesVendedores(d, h);
      if (!resp || resp.success !== true) {
        setError((resp && resp.message) || "No se pudo generar el reporte");
        setDatos([]);
      } else {
        setDatos(Array.isArray(resp.data) ? resp.data : []);
      }
    } catch (e) {
      logWithCallback(e);
      setError("Error de conexion al generar el reporte");
      setDatos([]);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    generar(inicioMes, hoy);
  }, []);

  const aplicarRango = (d, h) => {
    setDesde(d);
    setHasta(h);
    generar(d, h);
  };

  const rangosRapidos = [
    { label: "Hoy", calc: () => [hoy, hoy] },
    { label: "Ultimos 7 dias", calc: () => [moment().subtract(6, "days").format("YYYY-MM-DD"), hoy] },
    { label: "Este mes", calc: () => [inicioMes, hoy] },
  ];

  const totales = useMemo(
    () =>
      datos.reduce(
        (acc, d) => ({
          ventas_propias: acc.ventas_propias + (d.ventas_propias || 0),
          comision_directa: acc.comision_directa + (d.comision_directa || 0),
          comision_heredada_total: acc.comision_heredada_total + (d.comision_heredada_total || 0),
          comision_total: acc.comision_total + (d.comision_total || 0),
        }),
        { ventas_propias: 0, comision_directa: 0, comision_heredada_total: 0, comision_total: 0 }
      ),
    [datos]
  );

  return (
    <div className="container-fluid">
      <Typography variant="h5" className="mb-2">Comisiones de vendedores</Typography>
      <Typography variant="body2" className="mb-3 text-muted">
        Solo cuentan ventas en estado "Pagado". El % se aplica sobre el <strong>precio base</strong> de
        los boletos (sin IVA ni comisión bancaria). La comisión "heredada" es la que gana un vendedor
        como padre, sobre las ventas de sus vendedores hijos (configurable en Usuarios).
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
        <button className="btn btn-sm btn-primary" onClick={() => generar(desde, hasta)} disabled={cargando}>
          {cargando ? "Generando..." : "Generar"}
        </button>
        {rangosRapidos.map((r) => (
          <button key={r.label} className="btn btn-sm btn-outline-secondary"
            onClick={() => { const [d, h] = r.calc(); aplicarRango(d, h); }}>
            {r.label}
          </button>
        ))}
      </div>

      {error && <div className="alert alert-danger py-2">{error}</div>}

      <div className="d-flex flex-wrap gap-3 mb-3" style={{ fontSize: "0.9rem" }}>
        <span>Ventas propias: <strong>${f2(totales.ventas_propias)}</strong></span>
        <span>Comision directa: <strong>${f2(totales.comision_directa)}</strong></span>
        <span>Comision heredada: <strong>${f2(totales.comision_heredada_total)}</strong></span>
        <span>Total a pagar: <strong>${f2(totales.comision_total)}</strong></span>
      </div>

      {!cargando && datos.length === 0 && !error && (
        <Typography variant="body2">No hay comisiones en el rango seleccionado.</Typography>
      )}

      {datos.length > 0 && (
        <div className="table-responsive">
          <table className="table table-sm align-middle">
            <thead>
              <tr>
                <th>Vendedor</th>
                <th>Ventas propias</th>
                <th>% propio</th>
                <th>Comision directa</th>
                <th>Hijos (comision heredada)</th>
                <th>Comision heredada</th>
                <th>Total</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {datos.map((d) => (
                <React.Fragment key={d.id}>
                  <tr>
                    <td>
                      <div className="fw-bold">{d.name}</div>
                      <small className="text-muted">{d.perfil}</small>
                    </td>
                    <td>${f2(d.ventas_propias)} <small className="text-muted">({d.cantidad_ventas_propias})</small></td>
                    <td>{d.comision_porcentaje == null ? "—" : `${d.comision_porcentaje}%`}</td>
                    <td>${f2(d.comision_directa)}</td>
                    <td>
                      {(d.hijos || []).length === 0 ? (
                        <small className="text-muted">—</small>
                      ) : (
                        <small>
                          {d.hijos.map((h) => (
                            <div key={h.id}>
                              {h.name}: ${f2(h.ventas)} × {h.comision_padre_porcentaje}% = ${f2(h.comision_heredada)}
                            </div>
                          ))}
                        </small>
                      )}
                    </td>
                    <td>${f2(d.comision_heredada_total)}</td>
                    <td><strong>${f2(d.comision_total)}</strong></td>
                    <td>
                      {(d.detalle_por_evento || []).length > 0 && (
                        <button
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => setExpandido((ex) => ({ ...ex, [d.id]: !ex[d.id] }))}
                        >
                          {expandido[d.id] ? "Ocultar eventos" : "Ver eventos"}
                        </button>
                      )}
                    </td>
                  </tr>
                  {expandido[d.id] && (
                    <tr>
                      <td colSpan={8} className="bg-light">
                        <div className="p-2">
                          <Typography variant="subtitle2" gutterBottom>
                            Detalle por evento -- de donde sale cada $ de comision de {d.name}
                          </Typography>
                          <table className="table table-sm table-bordered bg-white mb-0">
                            <thead>
                              <tr>
                                <th>Evento</th>
                                <th>Origen</th>
                                <th>Ventas (precio base)</th>
                                <th>Compras</th>
                                <th>%</th>
                                <th>Comision</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(d.detalle_por_evento || []).map((ev, i) => (
                                <tr key={i}>
                                  <td>{ev.evento}</td>
                                  <td>
                                    {ev.origen === "propio"
                                      ? <span className="badge bg-primary">Propio</span>
                                      : <span className="badge bg-info text-dark">Hijo: {ev.hijo_nombre}</span>}
                                  </td>
                                  <td>${f2(ev.monto)}</td>
                                  <td>{ev.cantidad}</td>
                                  <td>{ev.porcentaje}%</td>
                                  <td>${f2(ev.comision)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
