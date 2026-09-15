import React, { useEffect, useMemo, useState } from "react";
import { Typography, Button } from "@mui/material";
import { FileDownload } from "@mui/icons-material";
import moment from "moment";
import * as XLSX from "xlsx";
import FileSaver from "file-saver";
import { ReporteComisionesVendedores, GetEventosDisponiblesUsuario } from "utils/QueryUser/index";
import { logWithCallback } from "utilsstile.js/style";

/* ---------------------------------------------------------------------------
 * Reporte de comisiones de vendedores, con jerarquia de 2 niveles.
 * - Nivel 1: vendedor "raiz". Gana su % propio sobre sus ventas
 *   (comision_directa) MAS lo que le generan sus vendedores nivel 2
 *   (comision_nivel1_total). El total a pagarle es comision_total.
 * - Nivel 2: reporta a un nivel 1. Gana su propio % sobre sus ventas
 *   (comision_directa) y ADEMAS le genera a su nivel 1 un % distinto
 *   (comision_generada_nivel1), configurable por cada nivel 2.
 * Solo cuentan ventas con estado_pago = 'Pagado' (ver
 * User.controller.js ReporteComisionesVendedores). El calculo es un reporte
 * derivado -- no toca el flujo de compra ni lo que ya se cobro.
 * ------------------------------------------------------------------------- */

const f2 = (n) => (Number(n) || 0).toFixed(2);
const pct = (n) => (n == null ? "—" : `${n}%`);

export default function ReporteComisiones() {
  const hoy = moment().format("YYYY-MM-DD");
  const inicioMes = moment().startOf("month").format("YYYY-MM-DD");

  const [desde, setDesde] = useState(inicioMes);
  const [hasta, setHasta] = useState(hoy);
  const [codigoEvento, setCodigoEvento] = useState("");
  const [eventos, setEventos] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [datos, setDatos] = useState([]);
  const [expandido, setExpandido] = useState({}); // { [id]: bool } -- detalle por evento

  const generar = async (d = desde, h = hasta, ev = codigoEvento) => {
    setCargando(true);
    setError("");
    try {
      const resp = await ReporteComisionesVendedores(d, h, ev);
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
    generar(inicioMes, hoy, "");
    GetEventosDisponiblesUsuario()
      .then((resp) => {
        const lista = Array.isArray(resp?.data) ? resp.data : Array.isArray(resp) ? resp : [];
        setEventos(lista);
      })
      .catch((e) => logWithCallback(e));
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

  // Arma el arbol: nivel 1 arriba (con sus propios totales) y, debajo,
  // cada vendedor nivel 2 que le reporta -- en vez de una tabla plana con
  // todo apretado en una celda.
  const arbol = useMemo(() => {
    const porId = new Map(datos.map((d) => [d.id, d]));
    const raices = [];
    const sinGrupo = [];

    for (const d of datos) {
      if (!d.id_nivel1) {
        raices.push({ ...d, _nivel2: [] });
      }
    }
    const raicesPorId = new Map(raices.map((r) => [r.id, r]));

    for (const d of datos) {
      if (d.id_nivel1) {
        const raiz = raicesPorId.get(d.id_nivel1);
        if (raiz) raiz._nivel2.push(d);
        else sinGrupo.push(d); // defensivo: no deberia pasar (ver comentario en el controller)
      }
    }

    raices.sort((a, b) => b.comision_total - a.comision_total);
    return { raices, sinGrupo };
  }, [datos]);

  // Totales generales del rango, desglosados por nivel: lo que se le debe a
  // los nivel 1 (propio + lo que les generan sus nivel 2) por un lado, y lo
  // que se le debe a los nivel 2 (solo su propia comision) por otro -- el
  // total general es la suma de ambos.
  const totales = useMemo(() => {
    const acc = { ventas_propias: 0, total_nivel1: 0, total_nivel2: 0 };
    for (const d of datos) {
      acc.ventas_propias += d.ventas_propias || 0;
      if (d.id_nivel1) acc.total_nivel2 += d.comision_total || 0;
      else acc.total_nivel1 += d.comision_total || 0;
    }
    acc.total_general = acc.total_nivel1 + acc.total_nivel2;
    return acc;
  }, [datos]);

  const exportarExcel = () => {
    if (!datos.length) return;
    const filas = datos
      .slice()
      .sort((a, b) => (a.id_nivel1 || 0) - (b.id_nivel1 || 0) || b.comision_total - a.comision_total)
      .map((d) => ({
        Nivel: d.id_nivel1 ? "Nivel 2" : "Nivel 1",
        Vendedor: d.name,
        "Reporta a": d.id_nivel1 ? (datos.find((x) => x.id === d.id_nivel1)?.name || d.id_nivel1) : "",
        "% propio": d.comision_porcentaje ?? "",
        "Ventas propias": d.ventas_propias,
        "Cant. ventas": d.cantidad_ventas_propias,
        "Comisión propia": d.comision_directa,
        "% para nivel 1": d.comision_nivel1_porcentaje ?? "",
        "Genera a nivel 1": d.id_nivel1 ? d.comision_generada_nivel1 : "",
        "Comisión por nivel 2": d.id_nivel1 ? "" : d.comision_nivel1_total,
        "Total a pagar": d.comision_total,
      }));

    const ws = XLSX.utils.json_to_sheet(filas);
    const wb = { Sheets: { comisiones: ws }, SheetNames: ["comisiones"] };
    const buffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const fileType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8";
    const nombre = `comisiones_${desde}_a_${hasta}${codigoEvento ? "_" + codigoEvento : ""}`;
    FileSaver.saveAs(new Blob([buffer], { type: fileType }), nombre + ".xlsx");
  };

  const renderDetalleEvento = (fila) =>
    expandido[fila.id] && (fila.detalle_por_evento || []).length > 0 && (
      <div className="p-2 bg-light border-top">
        <Typography variant="subtitle2" gutterBottom>
          Detalle por evento -- de donde sale cada $ de comision de {fila.name}
        </Typography>
        <div className="table-responsive">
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
              {fila.detalle_por_evento.map((ev, i) => (
                <tr key={i}>
                  <td>{ev.evento}</td>
                  <td>
                    {ev.origen === "propio" ? (
                      <span className="badge bg-primary">Propio</span>
                    ) : (
                      <span className="badge bg-info text-dark">Nivel 2: {ev.nivel2_nombre}</span>
                    )}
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
      </div>
    );

  return (
    <div className="container-fluid">
      <Typography variant="h5" className="mb-2">Comisiones de vendedores</Typography>
      <Typography variant="body2" className="mb-3 text-muted">
        Solo cuentan ventas en estado "Pagado". El % se aplica sobre el <strong>precio base</strong> de
        los boletos (sin IVA ni comisión bancaria). Un vendedor <strong>nivel 1</strong> gana su % propio
        más lo que le generan sus vendedores <strong>nivel 2</strong> (configurable en Usuarios); cada
        nivel 2 gana su propio % y, además, le da un % distinto a su nivel 1.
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
          <select
            className="form-control form-control-sm"
            style={{ minWidth: 220 }}
            value={codigoEvento}
            onChange={(e) => setCodigoEvento(e.target.value)}
          >
            <option value="">Todos los eventos</option>
            {eventos.map((ev) => (
              <option key={ev.codigoEvento} value={ev.codigoEvento}>
                {ev.nombreConcierto || ev.codigoEvento} ({ev.codigoEvento})
              </option>
            ))}
          </select>
        </div>
        <button className="btn btn-sm btn-primary" onClick={() => generar(desde, hasta, codigoEvento)} disabled={cargando}>
          {cargando ? "Generando..." : "Generar"}
        </button>
        {rangosRapidos.map((r) => (
          <button key={r.label} className="btn btn-sm btn-outline-secondary"
            onClick={() => { const [d, h] = r.calc(); aplicarRango(d, h); }}>
            {r.label}
          </button>
        ))}
        <Button
          variant="contained"
          color="success"
          size="small"
          startIcon={<FileDownload />}
          onClick={exportarExcel}
          disabled={!datos.length}
          sx={{ ml: "auto" }}
        >
          Exportar Excel
        </Button>
      </div>

      {error && <div className="alert alert-danger py-2">{error}</div>}

      {datos.length > 0 && (
        <div className="row g-2 mb-3">
          <div className="col-6 col-md-3">
            <div className="card h-100 border-0 shadow-sm">
              <div className="card-body py-2 px-3">
                <div className="text-muted small text-uppercase">Ventas del rango</div>
                <div className="fs-5 fw-bold">${f2(totales.ventas_propias)}</div>
              </div>
            </div>
          </div>
          <div className="col-6 col-md-3">
            <div className="card h-100 border-0 shadow-sm border-start border-primary border-4">
              <div className="card-body py-2 px-3">
                <div className="text-muted small text-uppercase">Total nivel 1</div>
                <div className="fs-5 fw-bold text-primary">${f2(totales.total_nivel1)}</div>
              </div>
            </div>
          </div>
          <div className="col-6 col-md-3">
            <div className="card h-100 border-0 shadow-sm border-start border-info border-4">
              <div className="card-body py-2 px-3">
                <div className="text-muted small text-uppercase">Total nivel 2</div>
                <div className="fs-5 fw-bold text-info">${f2(totales.total_nivel2)}</div>
              </div>
            </div>
          </div>
          <div className="col-6 col-md-3">
            <div className="card h-100 border-0 shadow-sm border-start border-success border-4">
              <div className="card-body py-2 px-3">
                <div className="text-muted small text-uppercase">Total general a pagar</div>
                <div className="fs-5 fw-bold text-success">${f2(totales.total_general)}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {!cargando && datos.length === 0 && !error && (
        <Typography variant="body2">No hay comisiones en el rango seleccionado.</Typography>
      )}

      {arbol.raices.map((raiz) => (
        <div key={raiz.id} className="card mb-3 shadow-sm border-0 border-start border-primary border-4">
          <div className="card-header bg-white d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div>
              <span className="badge bg-primary me-2">Nivel 1</span>
              <strong>{raiz.name}</strong>
              <small className="text-muted ms-2">{raiz.perfil}</small>
            </div>
            {(raiz.detalle_por_evento || []).length > 0 && (
              <button
                className="btn btn-sm btn-outline-secondary"
                onClick={() => setExpandido((ex) => ({ ...ex, [raiz.id]: !ex[raiz.id] }))}
              >
                {expandido[raiz.id] ? "Ocultar eventos" : "Ver eventos"}
              </button>
            )}
          </div>

          <div className="card-body">
            <div className="row text-center g-2 mb-3">
              <div className="col-6 col-md-3">
                <div className="text-muted small">% propio</div>
                <div className="fw-bold">{pct(raiz.comision_porcentaje)}</div>
              </div>
              <div className="col-6 col-md-3">
                <div className="text-muted small">Ventas propias</div>
                <div className="fw-bold">${f2(raiz.ventas_propias)} <small className="text-muted">({raiz.cantidad_ventas_propias})</small></div>
              </div>
              <div className="col-6 col-md-3">
                <div className="text-muted small">Comisión directa (propia)</div>
                <div className="fw-bold">${f2(raiz.comision_directa)}</div>
              </div>
              <div className="col-6 col-md-3">
                <div className="text-muted small">Comisión por nivel 2</div>
                <div className="fw-bold">${f2(raiz.comision_nivel1_total)}</div>
              </div>
            </div>

            <div className="alert alert-success py-2 px-3 d-inline-block mb-3">
              Total a pagar a {raiz.name}: <strong>${f2(raiz.comision_total)}</strong>
            </div>

            {raiz._nivel2.length > 0 && (
              <div className="table-responsive">
                <table className="table table-sm align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Nivel 2</th>
                      <th>Ventas propias</th>
                      <th>% propio</th>
                      <th>Comisión propia</th>
                      <th>% para nivel 1</th>
                      <th>Genera a nivel 1</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {raiz._nivel2
                      .slice()
                      .sort((a, b) => b.comision_generada_nivel1 - a.comision_generada_nivel1)
                      .map((n2) => (
                        <React.Fragment key={n2.id}>
                          <tr>
                            <td>{n2.name}</td>
                            <td>${f2(n2.ventas_propias)} <small className="text-muted">({n2.cantidad_ventas_propias})</small></td>
                            <td>{pct(n2.comision_porcentaje)}</td>
                            <td>${f2(n2.comision_directa)}</td>
                            <td>{pct(n2.comision_nivel1_porcentaje)}</td>
                            <td>${f2(n2.comision_generada_nivel1)}</td>
                            <td>
                              {(n2.detalle_por_evento || []).length > 0 && (
                                <button
                                  className="btn btn-sm btn-outline-secondary"
                                  onClick={() => setExpandido((ex) => ({ ...ex, [n2.id]: !ex[n2.id] }))}
                                >
                                  {expandido[n2.id] ? "Ocultar" : "Eventos"}
                                </button>
                              )}
                            </td>
                          </tr>
                          {expandido[n2.id] && (
                            <tr>
                              <td colSpan={7} className="p-0">{renderDetalleEvento(n2)}</td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {expandido[raiz.id] && renderDetalleEvento(raiz)}
        </div>
      ))}

      {arbol.sinGrupo.length > 0 && (
        <div className="card mb-3 border-warning">
          <div className="card-header bg-warning-subtle">
            Vendedores nivel 2 sin su nivel 1 visible en este rango/evento
          </div>
          <div className="card-body table-responsive">
            <table className="table table-sm align-middle mb-0">
              <thead>
                <tr>
                  <th>Vendedor</th>
                  <th>Ventas propias</th>
                  <th>% propio</th>
                  <th>Comisión propia</th>
                </tr>
              </thead>
              <tbody>
                {arbol.sinGrupo.map((n2) => (
                  <tr key={n2.id}>
                    <td>{n2.name}</td>
                    <td>${f2(n2.ventas_propias)}</td>
                    <td>{pct(n2.comision_porcentaje)}</td>
                    <td>${f2(n2.comision_directa)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
