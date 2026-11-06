import React, { useEffect, useState } from "react";
import { Typography } from "@mui/material";
import { ReporteComisionesVendedores } from "utils/QueryUser/index";
import { AnularVentaSinRegistro, EliminarVentaSinRegistro, ListarVentasSinRegistro } from "utils/VentasSinRegistroQuery";
import { clienteInfo } from "utils/DatosUsuarioLocalStorag";
import { unirComisiones } from "utils/comisionesUnidas";
import { logWithCallback } from "utilsstile.js/style";

/* ---------------------------------------------------------------------------
 * Seccion aparte de "BOLETOS VENDIDOS CON DESCUENTO", dentro de Factura de
 * Venta Final: cuanto se le debe a cada vendedor (jerarquia nivel1/nivel2,
 * ver ReporteComisiones/index.js) por las ventas de ESTE evento -- SOLO
 * admin. No se resta del TOTAL FINAL de la factura a proposito: el
 * descuento es plata que el cliente nunca pago (reduce el ingreso real del
 * evento), la comision de un vendedor es un gasto interno (el cliente pago
 * completo, la empresa le paga una parte a quien vendio) -- mezclarlas
 * confundiria ingreso con nomina. Tampoco entra en el PDF descargable: ese
 * PDF puede terminar en manos del organizador del evento, que no deberia
 * ver la estructura interna de comisiones de vendedores. La ve todo usuario con acceso al evento.
 *
 * Cada vendedor es UNA fila (ventas con registro + ventas sin registro juntas); "Ver detalles" separa las ventas
 * normales y las sin registro con sus comisiones, y deja anular/eliminar las ventas sin registro (solo admin).
 * ------------------------------------------------------------------------- */

const f2 = (n) => (Number(n) || 0).toFixed(2);
const pct = (n) => (n == null ? "—" : `${n}%`);
const esAdminSesion = () => {
  try {
    const p = String(clienteInfo()?.perfil || "").trim().toLowerCase();
    return p === "admin" || p === "super_admin";
  } catch (e) {
    return false;
  }
};

/* Una linea del detalle: titulo a la izquierda, monto a la derecha */
function Linea({ titulo, sub, monto, fuerte }) {
  return (
    <div className={`d-flex justify-content-between border-bottom py-1 ${fuerte ? "fw-bold" : ""}`}>
      <div>{titulo}{sub ? <div className="text-muted" style={{ fontSize: 12 }}>{sub}</div> : null}</div>
      <div>{monto}</div>
    </div>
  );
}

// onDatos({ ventasSr, comisionTotal }): la factura final lo usa para sumar las ventas sin registro y restar las comisiones.
// Solo el admin ve TODAS las ventas sin registro y todas las comisiones; para otros usuarios no se manda nada (totales de siempre).
export default function ComisionesVendedoresEventoPanel({ codigoEvento, onDatos }) {
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [datos, setDatos] = useState([]);
  const [ventasSr, setVentasSr] = useState([]);
  const [abierto, setAbierto] = useState({});
  const [recarga, setRecarga] = useState(0);
  const [aviso, setAviso] = useState(null);
  const admin = esAdminSesion();

  useEffect(() => {
    if (!codigoEvento) return;
    setCargando(true);
    setError("");
    // Ventas con registro + ventas sin registro (boletos fisicos) en una sola fila por vendedor
    Promise.all([
      ReporteComisionesVendedores(undefined, undefined, codigoEvento),
      ListarVentasSinRegistro({ todas: "1", codigoEvento }).catch(() => null),
    ])
      .then(([resp, sr]) => {
        if (!resp || resp.success !== true) {
          setError((resp && resp.message) || "No se pudo cargar las comisiones");
          setDatos([]);
          setVentasSr([]);
        } else {
          let idSesion = null;
          try { idSesion = clienteInfo()?.id ?? null; } catch (e) { idSesion = null; }
          const unidas = unirComisiones(Array.isArray(resp.data) ? resp.data : [], sr, idSesion);
          const ventas = sr && sr.success ? (sr.ventas || []) : [];
          setDatos(unidas);
          setVentasSr(ventas);
          if (onDatos) {
            onDatos(esAdminSesion()
              ? { ventasSr: ventas, comisionTotal: Math.round(unidas.reduce((a, d) => a + (d.total || 0), 0) * 100) / 100 }
              : { ventasSr: [], comisionTotal: null });
          }
        }
      })
      .catch((e) => {
        logWithCallback(e);
        setError("Error de conexión al cargar las comisiones");
        setDatos([]);
        setVentasSr([]);
      })
      .finally(() => setCargando(false));
  }, [codigoEvento, recarga]);

  const anular = async (v) => {
    const motivo = window.prompt(`Anular la venta sin registro #${v.id} (${v.cantidad} x ${v.localidad}, $ ${f2(v.total)}). Motivo:`, "");
    if (motivo === null) return;
    const r = await AnularVentaSinRegistro(v.id, motivo);
    setAviso({ ok: !!(r && r.success), texto: (r && r.message) || "No se pudo anular" });
    setRecarga((n) => n + 1);
  };
  const eliminar = async (v) => {
    if (!window.confirm(`Eliminar definitivamente la venta anulada #${v.id}? No se puede deshacer.`)) return;
    const r = await EliminarVentaSinRegistro(v.id);
    setAviso({ ok: !!(r && r.success), texto: (r && r.message) || "No se pudo eliminar" });
    setRecarga((n) => n + 1);
  };

  const totalGeneral = datos.reduce((acc, d) => acc + (d.total || 0), 0);

  return (
    <div className="card h-100">
      <div className="card-body">
        <h5 className="mb-2">COMISIONES DE VENDEDORES</h5>
        <Typography variant="body2" className="mb-2 text-muted">
          Se resta al final de la factura en pantalla ("Total neto después de comisiones"; solo lo ve el admin), pero no
          aparece en el PDF descargable. Todo el histórico de este evento, sin filtro de fecha. Suma lo vendido con registro y sin registro;
          en "Ver detalles" se separa cada una.
        </Typography>

        {cargando && <Typography variant="body2">Cargando...</Typography>}
        {error && <div className="alert alert-danger py-2">{error}</div>}
        {aviso && <div className={`alert alert-${aviso.ok ? "success" : "danger"} py-2`}>{aviso.texto}</div>}

        {!cargando && !error && datos.length === 0 && (
          <Typography variant="body2" className="text-muted">Ningún vendedor generó comisión en este evento.</Typography>
        )}

        {!cargando && datos.length > 0 && (
          <>
            <div className="table-responsive">
              <table className="table table-sm table-bordered mb-2">
                <thead>
                  <tr>
                    <th>Vendedor</th>
                    <th>Nivel</th>
                    <th className="text-center">Total vendido</th>
                    <th className="text-center">% propio</th>
                    <th className="text-center">Total a pagar</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {datos
                    .slice()
                    .sort((a, b) => (a.id_nivel1 || 0) - (b.id_nivel1 || 0) || b.total - a.total)
                    .map((d) => {
                      const misVentasSr = ventasSr.filter((x) => Number(x.id_vendedor) === Number(d.id));
                      return (
                        <React.Fragment key={d.id}>
                          <tr>
                            <td>{d.id_nivel1 ? <span className="ms-3">↳ {d.name}</span> : <strong>{d.name}</strong>}</td>
                            <td>{d.id_nivel1 ? "Nivel 2" : "Nivel 1"}</td>
                            <td className="text-center">${f2(d.ventas_total)}</td>
                            <td className="text-center">{pct(d.comision_porcentaje)}</td>
                            <td className="text-center"><strong>${f2(d.total)}</strong></td>
                            <td className="text-center">
                              <button className="btn btn-outline-secondary btn-sm" onClick={() => setAbierto((a) => ({ ...a, [d.id]: !a[d.id] }))}>
                                {abierto[d.id] ? "Ocultar detalles" : "Ver detalles"}
                              </button>
                            </td>
                          </tr>
                          {abierto[d.id] && (
                            <tr>
                              <td colSpan={6} className="bg-light">
                                <div className="row g-3">
                                  <div className="col-12 col-lg-6">
                                    <div className="fw-bold mb-1">Ventas normales (con registro)</div>
                                    <Linea titulo="Vendido" sub={`${d.cant_reg} compra(s)`} monto={`$${f2(d.ventas_reg)}`} />
                                    <Linea titulo="Comisión propia" sub={pct(d.comision_porcentaje)} monto={`$${f2(d.directa_reg)}`} />
                                    {!d.id_nivel1 && <Linea titulo="Comisión por nivel 2" monto={`$${f2(d.nivel2_reg)}`} />}
                                    <Linea titulo="Subtotal comisiones" monto={`$${f2(d.directa_reg + d.nivel2_reg)}`} fuerte />
                                  </div>
                                  <div className="col-12 col-lg-6">
                                    <div className="fw-bold mb-1">Ventas sin registro (boletos físicos)</div>
                                    {d.ventas_sr > 0 || d.nivel2_sr > 0 ? (
                                      <>
                                        <Linea titulo="Vendido" sub={`${d.boletos_sr} boleto(s)`} monto={`$${f2(d.ventas_sr)}`} />
                                        <Linea titulo="Comisión propia" sub={`${pct(d.comision_porcentaje)} sobre el subtotal sin IVA`} monto={`$${f2(d.directa_sr)}`} />
                                        {!d.id_nivel1 && <Linea titulo="Comisión por nivel 2" monto={`$${f2(d.nivel2_sr)}`} />}
                                        <Linea titulo="Subtotal comisiones" monto={`$${f2(d.directa_sr + d.nivel2_sr)}`} fuerte />
                                        {d.sr && d.sr.comision_nivel1 > 0 && (
                                          <div className="text-muted mt-1" style={{ fontSize: 12 }}>
                                            Además genera ${f2(d.sr.comision_nivel1)} ({d.sr.comision_nivel1_porcentaje}%) para su nivel 1{d.sr.nivel1 ? `: ${d.sr.nivel1}` : ""}.
                                          </div>
                                        )}
                                      </>
                                    ) : (
                                      <div className="text-muted">Sin ventas sin registro.</div>
                                    )}
                                  </div>
                                </div>
                                <div className="mt-2 text-end fw-bold">Total a pagar: ${f2(d.total)}</div>

                                {misVentasSr.length > 0 && (
                                  <div className="mt-2">
                                    <div className="fw-bold mb-1">Ventas sin registro</div>
                                    <div className="table-responsive">
                                      <table className="table table-sm mb-0">
                                        <tbody>
                                          {misVentasSr.map((x) => (
                                            <tr key={x.id} className={x.estado === "Anulado" ? "text-muted text-decoration-line-through" : ""}>
                                              <td>#{x.id}</td><td>{x.fecha_venta}</td><td>{x.localidad}</td><td>{x.metodo_pago}</td>
                                              <td className="text-end">{x.cantidad}</td><td className="text-end">${f2(x.total)}</td>
                                              <td style={{ fontSize: 12 }}>{x.notas || ""}{x.estado === "Anulado" ? ` Anulada${x.motivo_anulacion ? `: ${x.motivo_anulacion}` : ""}` : ""}</td>
                                              <td className="text-end">
                                                {admin && x.estado === "Activo" && <button className="btn btn-outline-danger btn-sm" onClick={() => anular(x)}>Anular</button>}
                                                {admin && x.estado === "Anulado" && <button className="btn btn-outline-secondary btn-sm" onClick={() => eliminar(x)}>Eliminar</button>}
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                </tbody>
                <tfoot>
                  <tr className="table-secondary">
                    <th colSpan={4} className="text-end">TOTAL A PAGAR A VENDEDORES</th>
                    <th className="text-center">${f2(totalGeneral)}</th>
                    <th />
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
