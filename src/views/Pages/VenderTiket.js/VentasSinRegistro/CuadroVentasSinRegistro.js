import React, { useEffect, useState } from "react";
import { AnularVentaSinRegistro, EliminarVentaSinRegistro, ListarVentasSinRegistro } from "utils/VentasSinRegistroQuery";
import { clienteInfo } from "utils/DatosUsuarioLocalStorag";

const f2 = (n) => (Number(n) || 0).toFixed(2);
const esAdminSesion = () => {
  try {
    const p = String(clienteInfo()?.perfil || "").trim().toLowerCase();
    return p === "admin" || p === "super_admin";
  } catch (e) {
    return false;
  }
};

/* Cuadro de "Ventas sin registro" (boletos fisicos vendidos sin cliente). Va APARTE de los reportes de siempre:
   no cambia sus totales ni sus comisiones. Por vendedor: boletos, subtotal, IVA, total, y su desglose por
   metodo de pago y por localidad. `version` cambia para recargar (p. ej. al generar el reporte). */
export default function CuadroVentasSinRegistro({ desde, hasta, codigoEvento = "", version = 0, ocultarSiVacio = false }) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const [abierto, setAbierto] = useState({});
  const [recarga, setRecarga] = useState(0);
  const [aviso, setAviso] = useState(null);
  const admin = esAdminSesion();

  const anular = async (v) => {
    const motivo = window.prompt(`Anular la venta #${v.id} (${v.cantidad} x ${v.localidad}, $ ${f2(v.total)}). Motivo:`, "");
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

  useEffect(() => {
    let vigente = true;
    setError("");
    ListarVentasSinRegistro({ todas: "1", ...(desde && hasta ? { fecha_init: desde, fecha_fin: hasta } : {}), ...(codigoEvento ? { codigoEvento } : {}) }).then((r) => {
      if (!vigente) return;
      if (r && r.success) setDatos(r);
      else {
        setDatos(null);
        // Sin migracion o sin permiso: el cuadro simplemente no se muestra
        setError(r && r.sin_migracion ? "" : (r && r.message) || "");
      }
    });
    return () => { vigente = false; };
  }, [desde, hasta, codigoEvento, version, recarga]);

  if (error) return <div className="alert alert-warning py-2 my-3">{error}</div>;
  if (!datos) return null;
  const { vendedores = [], totales = {} } = datos;
  if (ocultarSiVacio && vendedores.length === 0) return null;

  return (
    <div className="card my-3" data-testid="cuadro-ventas-sin-registro">
      <div className="card-header d-flex flex-wrap justify-content-between align-items-center">
        <div>
          <b>Ventas sin registro</b>
          <span className="text-muted ms-2" style={{ fontSize: 12 }}>
            Boletos físicos vendidos sin cliente. Aparte del resto de ventas en los totales de la factura; sus comisiones ya están sumadas en "Comisiones de vendedores". El subtotal es el precio base (sin IVA ni cargos) y es el que va a la factura final; el total vendido es lo que se cobró. La comisión se calcula sobre el subtotal con el % actual de cada vendedor.
          </span>
        </div>
        <span className="badge bg-secondary">
          {totales.boletos || 0} boletos · $ {f2(totales.total)}
        </span>
      </div>
      {aviso && <div className={`alert alert-${aviso.ok ? "success" : "danger"} py-2 m-2`}>{aviso.texto}</div>}
      <div className="table-responsive">
        <table className="table table-sm table-hover mb-0">
          <thead>
            <tr>
              <th>Vendedor</th>
              <th className="text-end">Registros</th>
              <th className="text-end">Boletos</th>
              <th className="text-end">Subtotal</th>
              <th className="text-end">IVA</th>
              <th className="text-end">Total vendido</th>
              <th className="text-end">% comisión</th>
              <th className="text-end">Comisión</th>
              <th className="text-end">Sin comisiones</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {vendedores.length === 0 && (
              <tr><td colSpan={10} className="text-center text-muted py-3">Sin ventas sin registro en este rango.</td></tr>
            )}
            {vendedores.map((v) => (
              <React.Fragment key={v.id_vendedor}>
                <tr>
                  <td>{v.nombre}</td>
                  <td className="text-end">{v.ventas}</td>
                  <td className="text-end">{v.boletos}</td>
                  <td className="text-end">$ {f2(v.subtotal)}</td>
                  <td className="text-end">$ {f2(v.iva)}</td>
                  <td className="text-end"><b>$ {f2(v.total)}</b></td>
                  <td className="text-end">{v.comision_porcentaje ? `${v.comision_porcentaje}%` : "—"}</td>
                  <td className="text-end">$ {f2(v.comision)}</td>
                  <td className="text-end"><b>$ {f2(v.neto)}</b></td>
                  <td className="text-end">
                    <button className="btn btn-link btn-sm p-0" onClick={() => setAbierto((a) => ({ ...a, [v.id_vendedor]: !a[v.id_vendedor] }))}>
                      {abierto[v.id_vendedor] ? "Ocultar detalle" : "Ver detalle"}
                    </button>
                  </td>
                </tr>
                {abierto[v.id_vendedor] && (
                  <tr>
                    <td colSpan={10} className="bg-light">
                      {v.comision_nivel1 > 0 && (
                        <div className="mb-2" style={{ fontSize: 13 }}>
                          Además genera <b>$ {f2(v.comision_nivel1)}</b> ({v.comision_nivel1_porcentaje}%) de comisión para su nivel 1{v.nivel1 ? `: ${v.nivel1}` : ""}.
                          Comisión total generada: <b>$ {f2(v.comision_total)}</b>.
                        </div>
                      )}
                      <div className="fw-bold mb-1">Ventas registradas</div>
                      <table className="table table-sm mb-3">
                        <tbody>
                          {(datos.ventas || []).filter((x) => Number(x.id_vendedor) === Number(v.id_vendedor)).map((x) => (
                            <tr key={x.id} className={x.estado === "Anulado" ? "text-muted text-decoration-line-through" : ""}>
                              <td>#{x.id}</td><td>{x.fecha_venta}</td><td>{x.localidad}</td><td>{x.metodo_pago}</td>
                              <td className="text-end">{x.cantidad}</td><td className="text-end">$ {f2(x.total)}</td>
                              <td style={{ fontSize: 12 }}>{x.notas || ""}{x.estado === "Anulado" ? ` Anulada${x.motivo_anulacion ? `: ${x.motivo_anulacion}` : ""}` : ""}</td>
                              <td className="text-end">
                                {admin && x.estado === "Activo" && <button className="btn btn-outline-danger btn-sm" onClick={() => anular(x)}>Anular</button>}
                                {admin && x.estado === "Anulado" && <button className="btn btn-outline-secondary btn-sm" onClick={() => eliminar(x)}>Eliminar</button>}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <div className="row g-3">
                        <div className="col-12 col-md-5">
                          <div className="fw-bold mb-1">Por método de pago</div>
                          <table className="table table-sm mb-0">
                            <tbody>
                              {v.metodos.map((m) => (
                                <tr key={m.metodo}><td>{m.metodo}</td><td className="text-end">{m.boletos}</td><td className="text-end">$ {f2(m.total)}</td></tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <div className="col-12 col-md-7">
                          <div className="fw-bold mb-1">Por evento y localidad</div>
                          <table className="table table-sm mb-0">
                            <tbody>
                              {v.localidades.map((l) => (
                                <tr key={`${l.codigoEvento}|${l.localidad}`}>
                                  <td>{l.evento}</td><td>{l.localidad}</td><td className="text-end">{l.boletos}</td><td className="text-end">$ {f2(l.total)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
          {vendedores.length > 0 && (
            <tfoot>
              <tr className="fw-bold">
                <td>Total</td>
                <td className="text-end">{totales.ventas}</td>
                <td className="text-end">{totales.boletos}</td>
                <td className="text-end">$ {f2(totales.subtotal)}</td>
                <td className="text-end">$ {f2(totales.iva)}</td>
                <td className="text-end">$ {f2(totales.total)}</td>
                <td />
                <td className="text-end">$ {f2(totales.comision)}</td>
                <td className="text-end">$ {f2(totales.neto)}</td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
