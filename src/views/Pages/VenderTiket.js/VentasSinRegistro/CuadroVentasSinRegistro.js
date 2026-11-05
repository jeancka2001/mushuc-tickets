import React, { useEffect, useState } from "react";
import { ListarVentasSinRegistro } from "utils/VentasSinRegistroQuery";

const f2 = (n) => (Number(n) || 0).toFixed(2);

/* Cuadro de "Ventas sin registro" (boletos fisicos vendidos sin cliente). Va APARTE de los reportes de siempre:
   no cambia sus totales ni sus comisiones. Por vendedor: boletos, subtotal, IVA, total, y su desglose por
   metodo de pago y por localidad. `version` cambia para recargar (p. ej. al generar el reporte). */
export default function CuadroVentasSinRegistro({ desde, hasta, codigoEvento = "", version = 0 }) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const [abierto, setAbierto] = useState({});

  useEffect(() => {
    let vigente = true;
    setError("");
    ListarVentasSinRegistro({ fecha_init: desde, fecha_fin: hasta, ...(codigoEvento ? { codigoEvento } : {}) }).then((r) => {
      if (!vigente) return;
      if (r && r.success) setDatos(r);
      else {
        setDatos(null);
        // Sin migracion o sin permiso: el cuadro simplemente no se muestra
        setError(r && r.sin_migracion ? "" : (r && r.message) || "");
      }
    });
    return () => { vigente = false; };
  }, [desde, hasta, codigoEvento, version]);

  if (error) return <div className="alert alert-warning py-2 my-3">{error}</div>;
  if (!datos) return null;
  const { vendedores = [], totales = {} } = datos;

  return (
    <div className="card my-3" data-testid="cuadro-ventas-sin-registro">
      <div className="card-header d-flex flex-wrap justify-content-between align-items-center">
        <div>
          <b>Ventas sin registro</b>
          <span className="text-muted ms-2" style={{ fontSize: 12 }}>
            Boletos físicos vendidos sin cliente. No están sumados en los reportes de arriba ni incluyen comisiones.
          </span>
        </div>
        <span className="badge bg-secondary">
          {totales.boletos || 0} boletos · $ {f2(totales.total)}
        </span>
      </div>
      <div className="table-responsive">
        <table className="table table-sm table-hover mb-0">
          <thead>
            <tr>
              <th>Vendedor</th>
              <th className="text-end">Registros</th>
              <th className="text-end">Boletos</th>
              <th className="text-end">Subtotal</th>
              <th className="text-end">IVA</th>
              <th className="text-end">Total</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {vendedores.length === 0 && (
              <tr><td colSpan={7} className="text-center text-muted py-3">Sin ventas sin registro en este rango.</td></tr>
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
                  <td className="text-end">
                    <button className="btn btn-link btn-sm p-0" onClick={() => setAbierto((a) => ({ ...a, [v.id_vendedor]: !a[v.id_vendedor] }))}>
                      {abierto[v.id_vendedor] ? "Ocultar detalle" : "Ver detalle"}
                    </button>
                  </td>
                </tr>
                {abierto[v.id_vendedor] && (
                  <tr>
                    <td colSpan={7} className="bg-light">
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
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
