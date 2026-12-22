import React, { useCallback, useEffect, useState } from "react";
import { Typography } from "@mui/material";
import { useDispatch } from "react-redux";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import { logWithCallback } from "utilsstile.js/style";
import { ObtenerComisionesEvento, GuardarComisionesEvento } from "utils/ConfiguracionPagosQuery";

/* Comisiones del evento (backend: function/comisionesEvento.js, migracion 2026-12-22-comisiones-evento.sql).
   1) Servicio Em. por Boleto: el valor de cada localidad (como siempre), un $ fijo por boleto para todo el evento,
      o un % del precio normal de cada localidad. Con fijo o % el backend lo escribe en cada localidad, asi la
      pagina, el panel, la taquilla y las apps lo cobran sin cambios.
   2) Comision adicional con el nombre que se quiera: $ fijo por boleto o % del subtotal de los boletos.
   Las dos se suman al total sin IVA y sin comision bancaria encima. */
const VACIA = { servicio_tipo: "localidad", servicio_valor: "", comision_extra_nombre: "", comision_extra_tipo: "fijo", comision_extra_valor: "" };

const aTexto = (v) => (v === null || v === undefined ? "" : String(v));

function ComisionesEventoPanel({ codigoEvento }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState(VACIA);
  const [conExtra, setConExtra] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [tocado, setTocado] = useState(false);

  const toast = (message, ok = true) =>
    dispatch(setToastes({ show: true, message, color: ok ? "bg-success" : "bg-danger", estado: ok ? "Listo" : "Error" }));

  const cargar = useCallback(() => {
    if (!codigoEvento) return;
    setCargando(true);
    ObtenerComisionesEvento(codigoEvento)
      .then((resp) => {
        const d = resp?.data || {};
        setForm({
          servicio_tipo: d.servicio_tipo || "localidad",
          servicio_valor: aTexto(d.servicio_valor),
          comision_extra_nombre: aTexto(d.comision_extra_nombre),
          comision_extra_tipo: d.comision_extra_tipo || "fijo",
          comision_extra_valor: aTexto(d.comision_extra_valor),
        });
        setConExtra(!!(d.comision_extra_nombre && Number(d.comision_extra_valor) > 0));
        setTocado(false);
      })
      .catch((err) => {
        logWithCallback(err);
        toast("No se pudieron cargar las comisiones del evento", false);
      })
      .finally(() => setCargando(false));
  }, [codigoEvento]);

  useEffect(() => { cargar(); }, [cargar]);

  const cambiar = (campo) => (e) => {
    setForm((f) => ({ ...f, [campo]: e.target.value }));
    setTocado(true);
  };

  const guardar = async () => {
    setGuardando(true);
    try {
      const data = await GuardarComisionesEvento({
        codigoEvento,
        servicio_tipo: form.servicio_tipo,
        servicio_valor: form.servicio_tipo === "localidad" ? null : form.servicio_valor,
        comision_extra_nombre: conExtra ? form.comision_extra_nombre : "",
        comision_extra_tipo: conExtra ? form.comision_extra_tipo : null,
        comision_extra_valor: conExtra ? form.comision_extra_valor : "",
      });
      if (data?.success) {
        const n = Number(data.localidades_actualizadas || 0);
        toast(n > 0 ? `Comisiones guardadas. Servicio Em. actualizado en ${n} localidad(es).` : "Comisiones guardadas");
        cargar();
      } else {
        toast(data?.message || "No se pudo guardar", false);
      }
    } catch (error) {
      logWithCallback(error);
      toast("No se pudieron guardar las comisiones", false);
    } finally {
      setGuardando(false);
    }
  };

  const ejemploServicio = form.servicio_tipo === "porcentaje"
    ? `Ej.: con ${form.servicio_valor || 0}% un boleto de $20 paga $${(20 * (Number(form.servicio_valor) || 0) / 100).toFixed(2)} de Servicio Em.`
    : form.servicio_tipo === "fijo"
      ? `Todas las localidades cobran $${(Number(form.servicio_valor) || 0).toFixed(2)} por boleto.`
      : "Cada localidad cobra el valor que tiene en \"Editar Precios\".";
  const ejemploExtra = form.comision_extra_tipo === "porcentaje"
    ? `Ej.: con ${form.comision_extra_valor || 0}% una compra de $50 en boletos suma $${(50 * (Number(form.comision_extra_valor) || 0) / 100).toFixed(2)}.`
    : `Ej.: 3 boletos suman $${(3 * (Number(form.comision_extra_valor) || 0)).toFixed(2)}.`;

  return (
    <div className="py-3 border-bottom mb-3">
      <Typography variant="h6" className="mb-2">Comisiones del evento</Typography>
      <Typography variant="body2" className="mb-3">
        Se suman al total que paga el cliente, sin IVA y sin comisión bancaria encima, en la página, el panel de ventas,
        la taquilla y las apps.
      </Typography>

      {cargando && <Typography variant="body2">Cargando...</Typography>}

      {!cargando && (
        <>
          <div className="row g-2 align-items-end mb-1">
            <div className="col-12 col-md-5">
              <label className="form-label mb-1"><b>Servicio Em. por Boleto</b></label>
              <select className="form-select" value={form.servicio_tipo} onChange={cambiar("servicio_tipo")}>
                <option value="localidad">El valor de cada localidad (como siempre)</option>
                <option value="fijo">Valor fijo por boleto ($)</option>
                <option value="porcentaje">Porcentaje del precio del boleto (%)</option>
              </select>
            </div>
            {form.servicio_tipo !== "localidad" && (
              <div className="col-6 col-md-3">
                <label className="form-label mb-1">{form.servicio_tipo === "porcentaje" ? "Porcentaje (%)" : "Valor ($)"}</label>
                <input className="form-control" type="number" min="0" step="0.01" max={form.servicio_tipo === "porcentaje" ? 100 : undefined}
                  value={form.servicio_valor} onChange={cambiar("servicio_valor")} />
              </div>
            )}
          </div>
          <small className="text-muted d-block mb-3">
            {ejemploServicio}
            {form.servicio_tipo !== "localidad" && " Al guardar se reemplaza el Servicio Em. de todas las localidades del evento (y se recalcula si cambias un precio)."}
          </small>

          <label className="d-flex align-items-center gap-2 mb-2" style={{ cursor: "pointer" }}>
            <input type="checkbox" checked={conExtra} onChange={(e) => { setConExtra(e.target.checked); setTocado(true); }} />
            <b>Cobrar una comisión adicional</b>
          </label>
          {conExtra && (
            <>
              <div className="row g-2 align-items-end mb-1">
                <div className="col-12 col-md-5">
                  <label className="form-label mb-1">Nombre que ve el cliente</label>
                  <input className="form-control" maxLength={60} placeholder="Ej.: Fondo de seguridad"
                    value={form.comision_extra_nombre} onChange={cambiar("comision_extra_nombre")} />
                </div>
                <div className="col-6 col-md-4">
                  <label className="form-label mb-1">Cómo se cobra</label>
                  <select className="form-select" value={form.comision_extra_tipo} onChange={cambiar("comision_extra_tipo")}>
                    <option value="fijo">Valor fijo por boleto ($)</option>
                    <option value="porcentaje">Porcentaje del subtotal (%)</option>
                  </select>
                </div>
                <div className="col-6 col-md-3">
                  <label className="form-label mb-1">{form.comision_extra_tipo === "porcentaje" ? "Porcentaje (%)" : "Valor ($)"}</label>
                  <input className="form-control" type="number" min="0" step="0.01" max={form.comision_extra_tipo === "porcentaje" ? 100 : undefined}
                    value={form.comision_extra_valor} onChange={cambiar("comision_extra_valor")} />
                </div>
              </div>
              <small className="text-muted d-block mb-3">{ejemploExtra}</small>
            </>
          )}

          <button className="btn btn-sm btn-success" onClick={guardar} disabled={guardando || !tocado}>
            {guardando ? "Guardando..." : "Guardar comisiones"}
          </button>
        </>
      )}
    </div>
  );
}

export default ComisionesEventoPanel;
