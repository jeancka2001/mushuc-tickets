import React, { useEffect, useState } from "react";
import { Typography } from "@mui/material";
import { ReporteComisionesVendedores } from "utils/QueryUser/index";
import { ListarVentasSinRegistro } from "utils/VentasSinRegistroQuery";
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
 * ------------------------------------------------------------------------- */

const f2 = (n) => (Number(n) || 0).toFixed(2);
const pct = (n) => (n == null ? "—" : `${n}%`);

export default function ComisionesVendedoresEventoPanel({ codigoEvento }) {
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [datos, setDatos] = useState([]);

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
        } else {
          let idSesion = null;
          try { idSesion = clienteInfo()?.id ?? null; } catch (e) { idSesion = null; }
          setDatos(unirComisiones(Array.isArray(resp.data) ? resp.data : [], sr, idSesion));
        }
      })
      .catch((e) => {
        logWithCallback(e);
        setError("Error de conexión al cargar las comisiones");
        setDatos([]);
      })
      .finally(() => setCargando(false));
  }, [codigoEvento]);

  const totalGeneral = datos.reduce((acc, d) => acc + (d.total || 0), 0);

  return (
    <div className="card h-100">
      <div className="card-body">
        <h5 className="mb-2">COMISIONES DE VENDEDORES</h5>
        <Typography variant="body2" className="mb-2 text-muted">
          No forma parte del total de la factura (es un gasto interno, no una reducción del ingreso) ni del PDF
          descargable. Todo el histórico de este evento, sin filtro de fecha. Suma lo vendido con registro y sin registro.
        </Typography>

        {cargando && <Typography variant="body2">Cargando...</Typography>}
        {error && <div className="alert alert-danger py-2">{error}</div>}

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
                    <th className="text-center">Ventas propias</th>
                    <th className="text-center">Total vendido</th>
                    <th className="text-center">% propio</th>
                    <th className="text-center">Comisión propia</th>
                    <th className="text-center">Comisión por nivel 2</th>
                    <th className="text-center">Total a pagar</th>
                  </tr>
                </thead>
                <tbody>
                  {datos
                    .slice()
                    .sort((a, b) => (a.id_nivel1 || 0) - (b.id_nivel1 || 0) || b.total - a.total)
                    .map((d) => (
                      <tr key={d.id}>
                        <td>{d.id_nivel1 ? <span className="ms-3">↳ {d.name}</span> : <strong>{d.name}</strong>}</td>
                        <td>{d.id_nivel1 ? "Nivel 2" : "Nivel 1"}</td>
                        <td className="text-center">
                          ${f2(d.ventas_reg)} <small className="text-muted">({d.cant_reg})</small>
                          {d.ventas_sr > 0 && <div><small className="text-muted">+ ${f2(d.ventas_sr)} sin registro ({d.boletos_sr} boletos)</small></div>}
                        </td>
                        <td className="text-center"><strong>${f2(d.ventas_total)}</strong></td>
                        <td className="text-center">{pct(d.comision_porcentaje)}</td>
                        <td className="text-center">
                          ${f2(d.directa)}
                          {d.directa_sr > 0 && <div><small className="text-muted">${f2(d.directa_reg)} con registro + ${f2(d.directa_sr)} sin registro</small></div>}
                        </td>
                        <td className="text-center">
                          {d.id_nivel1 ? "—" : `$${f2(d.nivel2)}`}
                          {!d.id_nivel1 && d.nivel2_sr > 0 && <div><small className="text-muted">${f2(d.nivel2_reg)} + ${f2(d.nivel2_sr)} sin registro</small></div>}
                        </td>
                        <td className="text-center"><strong>${f2(d.total)}</strong></td>
                      </tr>
                    ))}
                </tbody>
                <tfoot>
                  <tr className="table-secondary">
                    <th colSpan={7} className="text-end">TOTAL A PAGAR A VENDEDORES</th>
                    <th className="text-center">${f2(totalGeneral)}</th>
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
