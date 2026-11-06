import React, { useState } from "react";
import moment from "moment";
import { clienteInfo } from "utils/DatosUsuarioLocalStorag";
import { ReporteVentasUsuario } from "utils/pagos/Queripagos";
import { ReporteComisionesVendedores } from "utils/QueryUser/index";
import { ListarVentasSinRegistro } from "utils/VentasSinRegistroQuery";
import { filaPropia, opcionesEventos, resumenSinRegistroPropio, totalesMiReporte } from "utils/miReporte";

const f2 = (n) => (Number(n) || 0).toFixed(2);
const pct = (n) => (n == null ? "—" : `${n}%`);
const miId = () => {
  try { return clienteInfo()?.id ?? null; } catch (e) { return null; }
};

function Kpi({ label, value, sub }) {
  return (
    <div className="card text-center" style={{ minWidth: 150, flex: 1 }}>
      <div className="card-body p-2">
        <div className="text-muted" style={{ fontSize: 12 }}>{label}</div>
        <div style={{ fontSize: 20, fontWeight: 700 }}>{value}</div>
        {sub != null && <div className="text-muted" style={{ fontSize: 11 }}>{sub}</div>}
      </div>
    </div>
  );
}

function Fila({ titulo, sub, monto, fuerte }) {
  return (
    <div className={`d-flex justify-content-between align-items-center py-1 border-bottom ${fuerte ? "fw-bold" : ""}`}>
      <div>
        <div>{titulo}</div>
        {sub ? <div className="text-muted" style={{ fontSize: 12 }}>{sub}</div> : null}
      </div>
      <div>{monto}</div>
    </div>
  );
}

/* "Mi reporte": solo lo del usuario con sesion (sus ventas, su comision y sus ventas de boletos fisicos sin registro).
   Igual que "Mi Reporte" de la app de ventas. */
export default function MiReporte() {
  const hoy = moment().format("YYYY-MM-DD");
  const inicioMes = moment().startOf("month").format("YYYY-MM-DD");
  const [desde, setDesde] = useState(inicioMes);
  const [hasta, setHasta] = useState(hoy);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [listo, setListo] = useState(false);
  const [fila, setFila] = useState(null);
  const [comision, setComision] = useState(null);
  const [sinRegistro, setSinRegistro] = useState(null);
  // Con 2 o mas eventos donde vendio, se puede elegir cual ver (o todos)
  const [codigoEvento, setCodigoEvento] = useState("");
  const [eventosOpc, setEventosOpc] = useState([]);

  const generar = async (d = desde, h = hasta, ev = codigoEvento) => {
    setCargando(true);
    setError("");
    setListo(false);
    const id = miId();
    try {
      const [ventas, comisiones, sr] = await Promise.all([
        ReporteVentasUsuario(d, h, "", false, ev),
        ReporteComisionesVendedores(d, h, ev).catch(() => null),
        ListarVentasSinRegistro({ fecha_init: d, fecha_fin: h, ...(ev ? { codigoEvento: ev } : {}) }),
      ]);
      if (!ventas || ventas.success !== true) {
        setError((ventas && ventas.message) || "No se pudo generar el reporte");
        setFila(null);
        setComision(null);
        setSinRegistro(null);
      } else {
        const propia = filaPropia(ventas.operadores, id);
        setFila(propia);
        if (!ev) setEventosOpc(opcionesEventos(((propia && propia.eventos) || []).map((e) => e.evento), ventas.eventos_disponibles, sr));
        const filaComision = comisiones && comisiones.success ? (comisiones.data || []).find((c) => Number(c.id) === Number(id)) : null;
        setComision(filaComision || null);
        setSinRegistro(resumenSinRegistroPropio(sr, id));
        setListo(true);
      }
    } catch (e) {
      setError("Error de conexión al generar el reporte");
    } finally {
      setCargando(false);
    }
  };

  const rapido = (d, h) => { setDesde(d); setHasta(h); setCodigoEvento(""); generar(d, h, ""); };
  const cambiarEvento = (ev) => { setCodigoEvento(ev); generar(desde, hasta, ev); };
  const rangos = [
    { label: "Hoy", calc: () => [hoy, hoy] },
    { label: "Ayer", calc: () => { const a = moment().subtract(1, "day").format("YYYY-MM-DD"); return [a, a]; } },
    { label: "Últimos 7 días", calc: () => [moment().subtract(6, "days").format("YYYY-MM-DD"), hoy] },
    { label: "Este mes", calc: () => [inicioMes, hoy] },
  ];

  const t = totalesMiReporte(fila, sinRegistro, comision);
  const hayDatos = !!fila || !!sinRegistro;
  const pendientes = fila ? ["pendiente", "comprobar", "expirado"].reduce((a, k) => ({ compras: a.compras + (fila[k]?.compras || 0), monto: a.monto + (fila[k]?.monto || 0) }), { compras: 0, monto: 0 }) : { compras: 0, monto: 0 };
  const hayComision = !!comision || (sinRegistro && sinRegistro.comisionTotal > 0);

  return (
    <div className="container-fluid p-2" data-testid="mi-reporte">
      <div className="card mb-3">
        <div className="card-body">
          <div className="row g-2 align-items-end">
            <div className="col-6 col-md-3">
              <label className="form-label mb-1">Desde</label>
              <input type="date" className="form-control" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} />
            </div>
            <div className="col-6 col-md-3">
              <label className="form-label mb-1">Hasta</label>
              <input type="date" className="form-control" value={hasta} min={desde} max={hoy} onChange={(e) => setHasta(e.target.value)} />
            </div>
            {eventosOpc.length >= 2 && (
              <div className="col-12 col-md-3">
                <label className="form-label mb-1">Evento</label>
                <select className="form-select" value={codigoEvento} disabled={cargando} onChange={(e) => cambiarEvento(e.target.value)}>
                  <option value="">Todos mis eventos ({eventosOpc.length})</option>
                  {eventosOpc.map((e) => <option key={e.codigo} value={e.codigo}>{e.nombre}</option>)}
                </select>
              </div>
            )}
            <div className="col-12 col-md-3">
              <button className="btn btn-primary" onClick={() => { setCodigoEvento(""); generar(desde, hasta, ""); }} disabled={cargando || !desde || !hasta}>
                {cargando ? "Generando..." : "Generar reporte"}
              </button>
            </div>
          </div>
          <div className="d-flex flex-wrap gap-2 mt-2">
            <span className="text-muted align-self-center" style={{ fontSize: 12 }}>Rango rápido:</span>
            {rangos.map((r) => (
              <button key={r.label} className="btn btn-outline-secondary btn-sm" disabled={cargando} onClick={() => { const [d, h] = r.calc(); rapido(d, h); }}>
                {r.label}
              </button>
            ))}
          </div>
          {error && <div className="alert alert-warning mt-2 mb-0 py-2">{error}</div>}
        </div>
      </div>

      {listo && !hayDatos && <p className="text-muted p-3">No tienes ventas registradas en este rango de fechas.</p>}
      {!listo && !cargando && !error && <p className="text-muted p-3">Elige un rango de fechas y pulsa <b>Generar reporte</b>.</p>}

      {listo && hayDatos && (
        <>
          <div className="d-flex flex-wrap gap-2 mb-3">
            <Kpi label={`Total vendido${sinRegistro ? " (con sin registro)" : ""}`} value={`$ ${f2(t.vendido)}`} />
            <Kpi label="Compras pagadas" value={fila?.pagado?.compras || 0} />
            <Kpi label={`Boletos${sinRegistro ? " (con sin registro)" : ""}`} value={t.boletos} />
            <Kpi label="Comisión de boleto" value={`$ ${f2(fila?.pagado?.comision)}`} />
          </div>

          {hayComision && (
            <div className="card mb-3">
              <div className="card-header"><b>Mi comisión de vendedor</b></div>
              <div className="card-body">
                {comision && <Fila titulo="Directa (mis ventas)" sub={`${pct(comision.comision_porcentaje)} sobre $ ${f2(comision.ventas_propias)}`} monto={`$ ${f2(comision.comision_directa)}`} />}
                {comision && (comision.nivel2 || []).length > 0 && (
                  <Fila titulo="Por vendedores nivel 2 a mi cargo" sub={`${comision.nivel2.length} vendedor(es)`} monto={`$ ${f2(comision.comision_nivel1_total)}`} />
                )}
                {sinRegistro && sinRegistro.comisionTotal > 0 && (
                  <Fila
                    titulo="Ventas sin registro"
                    sub={`${sinRegistro.comisionPropia > 0 ? `${pct(sinRegistro.porcentaje)} sobre mis ventas sin registro` : "Por mis vendedores nivel 2"}${sinRegistro.comisionPropia > 0 && sinRegistro.comisionNivel2 > 0 ? ` + $ ${f2(sinRegistro.comisionNivel2)} por nivel 2` : ""}`}
                    monto={`$ ${f2(sinRegistro.comisionTotal)}`}
                  />
                )}
                <Fila titulo="Total a cobrar" monto={`$ ${f2(t.aCobrar)}`} fuerte />
              </div>
            </div>
          )}

          {pendientes.compras > 0 && (
            <div className="alert alert-info py-2">
              Además tienes {pendientes.compras} compra(s) pendiente(s) o por comprobar por $ {f2(pendientes.monto)}, que no suman al total (aún no están pagadas).
            </div>
          )}

          {sinRegistro && sinRegistro.boletos > 0 && (
            <div className="card mb-3">
              <div className="card-header"><b>Ventas sin registro</b> <span className="text-muted" style={{ fontSize: 12 }}>Boletos físicos vendidos a tu nombre sin cliente. Ya están sumados arriba.</span></div>
              <div className="card-body">
                <Fila titulo={`${sinRegistro.boletos} boletos`} sub={`Sin comisión: $ ${f2(sinRegistro.neto)}`} monto={`$ ${f2(sinRegistro.total)}`} fuerte />
                {sinRegistro.metodos.map((m) => <Fila key={m.metodo} titulo={m.metodo} sub={`${m.boletos} boletos`} monto={`$ ${f2(m.total)}`} />)}
                {sinRegistro.localidades.map((l) => <Fila key={`${l.codigoEvento}|${l.localidad}`} titulo={l.evento} sub={`${l.localidad} · ${l.boletos} boletos`} monto={`$ ${f2(l.total)}`} />)}
              </div>
            </div>
          )}

          <div className="row g-3">
            <div className="col-12 col-md-6">
              <div className="card h-100">
                <div className="card-header"><b>Por método de pago</b></div>
                <div className="card-body">
                  {(fila?.formas_pago || []).length === 0 && <span className="text-muted">Sin datos.</span>}
                  {(fila?.formas_pago || []).map((fp) => <Fila key={fp.forma} titulo={fp.forma} sub={`${fp.compras} compras · ${fp.boletos} boletos`} monto={`$ ${f2(fp.monto)}`} />)}
                </div>
              </div>
            </div>
            <div className="col-12 col-md-6">
              <div className="card h-100">
                <div className="card-header"><b>Por evento</b></div>
                <div className="card-body">
                  {(fila?.eventos || []).length === 0 && <span className="text-muted">Sin datos.</span>}
                  {(fila?.eventos || []).map((ev) => <Fila key={ev.evento} titulo={ev.evento} sub={`${ev.compras} compras · ${ev.boletos} boletos`} monto={`$ ${f2(ev.monto)}`} />)}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
