import React, { useEffect, useState } from "react";
import { ResumenVentasDescuentos } from "utils/DescuentosEventoQuery";
import { logWithCallback } from "utilsstile.js/style";

/* Bloque para el tab "Reportes" del evento: separa las ventas PAGADAS en
   normales (sin descuento) vs con descuento, con el $ cobrado y el $
   descontado, mas el desglose por tipo de descuento. Datos:
   MS-LOGIN-BOLETERIA GET /api/v1/evento_descuentos/resumen_ventas. */

const money = (n) => `$${Number(n || 0).toFixed(2)}`;

function DescuentosResumenVentas({ codigoEvento }) {
  const [data, setData] = useState(null);
  const [estado, setEstado] = useState("loading"); // loading | ok | error

  useEffect(() => {
    if (!codigoEvento) return;
    let vivo = true;
    setEstado("loading");
    ResumenVentasDescuentos(codigoEvento)
      .then((resp) => {
        if (!vivo) return;
        if (resp?.success) {
          setData(resp);
          setEstado("ok");
        } else {
          setEstado("error");
        }
      })
      .catch((err) => {
        logWithCallback(err);
        if (vivo) setEstado("error");
      });
    return () => {
      vivo = false;
    };
  }, [codigoEvento]);

  if (estado === "loading") {
    return <div className="text-muted small p-2">Cargando resumen de descuentos…</div>;
  }
  if (estado === "error") {
    return <div className="text-danger small p-2">No se pudo cargar el resumen de descuentos.</div>;
  }

  const r = data.resumen || {};
  const porTipo = data.por_tipo || [];

  return (
    <div className="card">
      <div className="card-header py-2">
        <strong>Ventas: normales vs con descuento</strong>{" "}
        <span className="text-muted small">(solo compras pagadas)</span>
      </div>
      <div className="card-body p-2">
        <div className="table-responsive">
          <table className="table table-sm mb-2">
            <thead>
              <tr>
                <th>Tipo de venta</th>
                <th className="text-end">Compras</th>
                <th className="text-end">Cobrado</th>
                <th className="text-end">Descontado</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Sin descuento</td>
                <td className="text-end">{r.compras_sin_descuento || 0}</td>
                <td className="text-end">{money(r.total_sin_descuento)}</td>
                <td className="text-end">—</td>
              </tr>
              <tr>
                <td>Con descuento</td>
                <td className="text-end">{r.compras_con_descuento || 0}</td>
                <td className="text-end">{money(r.total_con_descuento)}</td>
                <td className="text-end text-success">− {money(r.descuento_total)}</td>
              </tr>
              <tr className="fw-bold border-top">
                <td>Total</td>
                <td className="text-end">{r.compras_todas || 0}</td>
                <td className="text-end">{money(r.total_todas)}</td>
                <td className="text-end text-success">− {money(r.descuento_total)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {porTipo.length > 0 && (
          <div className="table-responsive">
            <div className="small text-muted mb-1">Por tipo de descuento</div>
            <table className="table table-sm mb-0">
              <thead>
                <tr>
                  <th>Descuento</th>
                  <th className="text-end">%</th>
                  <th className="text-end">Compras</th>
                  <th className="text-end">Cobrado</th>
                  <th className="text-end">Descontado</th>
                </tr>
              </thead>
              <tbody>
                {porTipo.map((t) => (
                  <tr key={t.id}>
                    <td>{t.nombre}</td>
                    <td className="text-end">{Number(t.porcentaje)}%</td>
                    <td className="text-end">{t.compras}</td>
                    <td className="text-end">{money(t.total_cobrado)}</td>
                    <td className="text-end text-success">− {money(t.descuento_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default DescuentosResumenVentas;
