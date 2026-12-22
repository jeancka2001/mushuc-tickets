import React, { useCallback, useEffect, useState } from "react";
import { Typography } from "@mui/material";
import { useDispatch } from "react-redux";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import { logWithCallback } from "utilsstile.js/style";
import {
  ListarCatalogoMetodosPago,
  ListarMetodosComisionBoletoEvento,
  GuardarMetodosComisionBoletoEvento,
} from "utils/ConfiguracionPagosQuery";

/* Por evento: en que metodos de pago SI se cobra la comision de la
   ticketera (comision_boleto, ~$1 fijo por boleto, configurada por
   evento+localidad en "Editar Precios"). Sin nada marcado = se cobra en
   TODOS los metodos (igual que siempre). Marcar uno o mas restringe el
   cobro SOLO a esos metodos para este evento -- ver
   MS-LOGIN-BOLETERIA/migrations/2026-09-14-comision-boleto-metodos-evento.sql. */
function ComisionBoletoPanel({ codigoEvento }) {
  const dispatch = useDispatch();

  const [metodosCatalogo, setMetodosCatalogo] = useState([]);
  const [seleccionados, setSeleccionados] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [tocado, setTocado] = useState(false);

  const toast = (message, ok = true) =>
    dispatch(setToastes({ show: true, message, color: ok ? "bg-success" : "bg-danger", estado: ok ? "Listo" : "Error" }));

  const cargar = useCallback(() => {
    if (!codigoEvento) return;
    setCargando(true);
    Promise.all([ListarCatalogoMetodosPago(), ListarMetodosComisionBoletoEvento(codigoEvento)])
      .then(([configResp, seleccionResp]) => {
        setMetodosCatalogo(Array.isArray(configResp?.data) ? configResp.data : []);
        setSeleccionados(Array.isArray(seleccionResp?.data) ? seleccionResp.data : []);
        setTocado(false);
      })
      .catch((err) => {
        logWithCallback(err);
        toast("No se pudo cargar la configuración de comisión de boletería", false);
      })
      .finally(() => setCargando(false));
  }, [codigoEvento]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const toggleMetodo = (metodo) => {
    setSeleccionados((prev) =>
      prev.includes(metodo) ? prev.filter((m) => m !== metodo) : [...prev, metodo]
    );
    setTocado(true);
  };

  const guardar = async () => {
    setGuardando(true);
    try {
      const data = await GuardarMetodosComisionBoletoEvento(codigoEvento, seleccionados);
      if (data?.success) {
        toast("Configuración guardada");
        setTocado(false);
      } else {
        toast(data?.message || "No se pudo guardar", false);
      }
    } catch (error) {
      logWithCallback(error);
      toast("No se pudo guardar la configuración", false);
    } finally {
      setGuardando(false);
    }
  };

  const quitarRestriccion = async () => {
    setSeleccionados([]);
    setGuardando(true);
    try {
      const data = await GuardarMetodosComisionBoletoEvento(codigoEvento, []);
      if (data?.success) toast("Restricción quitada: la comisión de boletería se cobra en todos los métodos");
      else toast(data?.message || "No se pudo guardar", false);
    } catch (error) {
      logWithCallback(error);
      toast("No se pudo guardar la configuración", false);
    } finally {
      setGuardando(false);
      setTocado(false);
    }
  };

  return (
    <div className="py-3">
      <Typography variant="h6" className="mb-2">Comisión de boletería por método de pago</Typography>
      <Typography variant="body2" className="mb-3">
        La comisión de la ticketera (el monto fijo configurado en "Editar Precios" de cada localidad,
        normalmente ~$1) se cobra en <b>todos los métodos de pago por defecto</b>. Si necesitas que solo
        se cobre en algunos métodos para este evento (por ejemplo, solo en Efectivo), márcalos abajo — el
        resto dejará de sumarla, quedando solo con su comisión bancaria si aplica.
      </Typography>

      {cargando && <Typography variant="body2">Cargando...</Typography>}

      {!cargando && (
        <>
          <div className="border rounded p-2 d-flex flex-wrap gap-3 mb-2">
            {metodosCatalogo.length === 0 && (
              <small className="text-muted">No hay métodos de pago configurados en Ajustes.</small>
            )}
            {metodosCatalogo.map((m) => (
              <label key={m.metodo} className="d-flex align-items-center gap-2" style={{ cursor: "pointer", marginBottom: 0 }}>
                <input
                  type="checkbox"
                  checked={seleccionados.includes(m.metodo)}
                  onChange={() => toggleMetodo(m.metodo)}
                />
                <span>{m.metodo}{!m.activo && <small className="text-muted"> (inactivo)</small>}</span>
              </label>
            ))}
          </div>

          <small className="text-muted d-block mb-3">
            {seleccionados.length === 0
              ? "Sin restricción: la comisión de boletería se cobra en todos los métodos de este evento."
              : `Restringido: solo ${seleccionados.join(", ")} cobrará(n) la comisión de boletería en este evento.`}
          </small>

          <div className="d-flex gap-2">
            <button className="btn btn-sm btn-success" onClick={guardar} disabled={guardando || !tocado}>
              {guardando ? "Guardando..." : "Guardar"}
            </button>
            {seleccionados.length > 0 && (
              <button className="btn btn-sm btn-outline-secondary" onClick={quitarRestriccion} disabled={guardando}>
                Quitar restricción (cobrar en todos)
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default ComisionBoletoPanel;
