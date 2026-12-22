import React, { useEffect, useMemo, useState } from "react";
import { Typography } from "@mui/material";
import { ObtenerEvento, LocalidadesEvento } from "utils/DisenoBoletoQuery";
import { ListarMetodosPagoActivos } from "utils/ConfiguracionPagosQuery";
import { ObtenerCuadroPrecios, GuardarCuadroPrecios } from "utils/CuadroPreciosQuery";
import { CONFIG_CUADRO_INICIAL, TIPOS_PRECIO_CUADRO, cuadroPrecios, nombreMetodo } from "./cuadroPrecios";
import "./cuadroPrecios.css";

/* Evento > Cuadro de precios (solo admin): lo que paga el cliente por UN boleto en cada localidad y con cada metodo de pago.
   Los valores se calculan con la configuracion actual; aqui solo se elige y se guarda que se muestra (por evento). */

const dinero = (n) => "$ " + (Number(n) || 0).toFixed(2);
const porcentaje = (n) => (Number(n) || 0).toLocaleString("es-EC", { maximumFractionDigits: 2 }) + " %";
const mismaConfig = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function Celda({ valor, pct, nota }) {
  return (
    <td className="text-end text-nowrap">
      <div>{dinero(valor)}</div>
      {pct != null ? <small className="text-muted">{porcentaje(pct)}</small> : null}
      {nota ? <small className="text-muted d-block">{nota}</small> : null}
    </td>
  );
}

export default function CuadroPreciosPanel({ codigoEvento }) {
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [evento, setEvento] = useState(null);
  const [localidades, setLocalidades] = useState([]);
  const [metodos, setMetodos] = useState([]);
  const [guardada, setGuardada] = useState(CONFIG_CUADRO_INICIAL);
  const [config, setConfig] = useState(CONFIG_CUADRO_INICIAL);
  const [tablaLista, setTablaLista] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState(null);

  useEffect(() => {
    let vigente = true;
    (async () => {
      setCargando(true);
      setError("");
      try {
        const [ev, locs, met, cfg] = await Promise.all([
          ObtenerEvento(codigoEvento),
          LocalidadesEvento(codigoEvento),
          ListarMetodosPagoActivos(codigoEvento).catch(() => null),
          ObtenerCuadroPrecios(codigoEvento).catch(() => null),
        ]);
        if (!vigente) return;
        if (!ev?.success || !ev.data) { setError(ev?.message || "No se encontró el evento"); return; }
        setEvento(ev.data);
        setLocalidades(Array.isArray(locs) ? locs : []);
        setMetodos(Array.isArray(met?.data) ? met.data : []);
        setTablaLista(cfg ? cfg.tabla_lista !== false : true);
        const inicial = cfg?.data ? { ...CONFIG_CUADRO_INICIAL, ...cfg.data } : CONFIG_CUADRO_INICIAL;
        setGuardada(inicial);
        setConfig(inicial);
      } catch (_e) {
        if (vigente) setError("No se pudo cargar el cuadro de precios");
      } finally {
        if (vigente) setCargando(false);
      }
    })();
    return () => { vigente = false; };
  }, [codigoEvento]);

  const cuadro = useMemo(() => (evento ? cuadroPrecios({ evento, localidades, metodos, config }) : null), [evento, localidades, metodos, config]);
  const marcados = Array.isArray(config.metodos) ? config.metodos : metodos.map((m) => m.metodo);
  const cambios = !mismaConfig(config, guardada);

  const marcar = (nombre, si) => {
    // se guarda en el orden de la lista de metodos activos
    const nuevos = metodos.map((m) => m.metodo).filter((m) => (m === nombre ? si : marcados.includes(m)));
    setConfig({ ...config, metodos: nuevos });
    setAviso(null);
  };
  const todos = (si) => { setConfig({ ...config, metodos: si ? metodos.map((m) => m.metodo) : [] }); setAviso(null); };

  const guardar = async () => {
    setGuardando(true);
    setAviso(null);
    const cuerpo = { metodos: marcados, tipo_precio: config.tipo_precio || "precio_normal" };
    try {
      const r = await GuardarCuadroPrecios(codigoEvento, cuerpo);
      if (r?.success) {
        const nueva = { ...CONFIG_CUADRO_INICIAL, ...r.data };
        setGuardada(nueva);
        setConfig(nueva);
        setAviso({ tipo: "success", texto: "Configuración guardada para este evento." });
      } else {
        if (r?.tabla_lista === false) setTablaLista(false);
        setAviso({ tipo: "danger", texto: r?.message || "No se pudo guardar" });
      }
    } catch (e) {
      setAviso({ tipo: "danger", texto: e?.response?.status === 403 ? "Solo un administrador puede guardar el cuadro de precios." : "No se pudo guardar, intenta de nuevo." });
    } finally {
      setGuardando(false);
    }
  };

  if (cargando) return <Typography variant="body2" className="py-3">Cargando cuadro de precios…</Typography>;
  if (error) return <div className="alert alert-danger my-3">{error}</div>;

  const conExtra = !!cuadro?.extra_nombre;

  return (
    <div className="py-3 cuadro-precios">
      <Typography variant="h6" className="mb-1">Cuadro de precios</Typography>
      <Typography variant="body2" className="mb-3">
        Lo que paga el cliente por <b>un boleto</b> en cada localidad, según el método de pago. Se calcula con la configuración
        actual: precios de la localidad, IVA del evento, Servicio Em., comisión adicional y el % de cada método para este evento.
      </Typography>

      {!tablaLista && (
        <div className="alert alert-warning py-2">
          Para guardar la configuración falta correr en el servidor la migración <b>2026-12-23-cuadro-precios-evento.sql</b>.
          Mientras tanto el cuadro se ve igual, con todos los métodos.
        </div>
      )}

      <div className="card mb-3">
        <div className="card-body">
          <div className="row g-3">
            <div className="col-12 col-md-4">
              <label className="form-label mb-1" htmlFor="cuadro-tipo-precio"><b>Precio de la localidad</b></label>
              <select id="cuadro-tipo-precio" className="form-select" value={config.tipo_precio}
                onChange={(e) => { setConfig({ ...config, tipo_precio: e.target.value }); setAviso(null); }}>
                {TIPOS_PRECIO_CUADRO.map((t) => <option key={t.clave} value={t.clave}>{t.texto}</option>)}
              </select>
            </div>
            <div className="col-12 col-md-8">
              <div className="d-flex align-items-center gap-2 mb-1 flex-wrap">
                <b>Métodos de pago a mostrar</b>
                <button type="button" className="btn btn-link btn-sm p-0" onClick={() => todos(true)}>Todos</button>
                <span className="text-muted">·</span>
                <button type="button" className="btn btn-link btn-sm p-0" onClick={() => todos(false)}>Ninguno</button>
              </div>
              {metodos.length === 0 ? (
                <small className="text-muted">No hay métodos de pago activos para este evento (Ajustes → Métodos de pago).</small>
              ) : (
                <div className="d-flex flex-wrap gap-3">
                  {metodos.map((m) => (
                    <label key={m.metodo} className="d-flex align-items-center gap-2" style={{ cursor: "pointer" }}>
                      <input type="checkbox" checked={marcados.includes(m.metodo)} onChange={(e) => marcar(m.metodo, e.target.checked)} />
                      {nombreMetodo(m.metodo)} <small className="text-muted">({porcentaje((Number(m.comision_porcentaje) || 0) * 100)})</small>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="d-flex align-items-center gap-2 mt-3 flex-wrap">
            <button type="button" className="btn btn-primary" onClick={guardar} disabled={!cambios || guardando || !tablaLista}>
              {guardando ? "Guardando…" : "Guardar configuración"}
            </button>
            {cambios && (
              <button type="button" className="btn btn-outline-secondary" onClick={() => { setConfig(guardada); setAviso(null); }} disabled={guardando}>
                Deshacer cambios
              </button>
            )}
            {cambios && !guardando && <small className="text-muted">Hay cambios sin guardar.</small>}
          </div>
          {aviso && <div className={`alert alert-${aviso.tipo} py-2 mt-3 mb-0`}>{aviso.texto}</div>}
        </div>
      </div>

      {localidades.length === 0 ? (
        <div className="alert alert-light border">Este evento no tiene localidades con precio.</div>
      ) : marcados.length === 0 ? (
        <div className="alert alert-light border">Marca al menos un método de pago para ver el cuadro.</div>
      ) : (
        cuadro.localidades.map((loc) => (
          <section key={loc.id || loc.nombre} className="mb-4">
            <h6 className="mb-2 fw-bold">
              {loc.nombre}
              {loc.usa_normal && <small className="text-muted fw-normal"> · sin ese precio: se usa el precio normal</small>}
            </h6>
            <div className="table-responsive">
              <table className="table table-sm table-bordered align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Método de pago</th>
                    <th className="text-end">Subtotal</th>
                    <th className="text-end">IVA</th>
                    <th className="text-end">Servicio Em.</th>
                    {conExtra && <th className="text-end">{cuadro.extra_nombre}</th>}
                    <th className="text-end">Comisión del método</th>
                    <th className="text-end">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {loc.filas.map((f) => (
                    <tr key={f.metodo}>
                      <td>{f.nombre}</td>
                      <Celda valor={f.subtotal} />
                      <Celda valor={f.iva} pct={f.iva_pct} />
                      <Celda valor={f.servicio} pct={f.servicio_pct} nota={f.sin_servicio ? "no se cobra con este método" : null} />
                      {conExtra && <Celda valor={f.extra} pct={f.extra_pct} />}
                      <Celda valor={f.banco} pct={f.banco_pct} />
                      <td className="text-end text-nowrap"><b>{dinero(f.total)}</b></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))
      )}

      <small className="text-muted d-block">
        Los % del IVA, Servicio Em. y comisión adicional son sobre el subtotal; la comisión del método es sobre subtotal + IVA.
        No incluye descuentos ni cortesías.
      </small>
    </div>
  );
}
