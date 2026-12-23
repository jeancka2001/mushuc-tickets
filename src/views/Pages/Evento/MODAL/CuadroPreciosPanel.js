import React, { useEffect, useMemo, useState } from "react";
import { Typography } from "@mui/material";
import { ObtenerEvento, LocalidadesEvento } from "utils/DisenoBoletoQuery";
import { ListarMetodosPagoActivos } from "utils/ConfiguracionPagosQuery";
import { ObtenerCuadroPrecios, GuardarCuadroPrecios } from "utils/CuadroPreciosQuery";
import { AYUDA_MARCA } from "ayuda/marcaAyuda";
import {
  CONFIG_CUADRO_INICIAL, TIPOS_PRECIO_CUADRO, VISTAS_CUADRO, cuadroPrecios, nombreMetodo, bloquesCuadro, conceptosCuadro, coloresMarca,
} from "./cuadroPrecios";
import { descargarCuadroExcel } from "./cuadroPreciosExcel";
import "./cuadroPrecios.css";

/* Evento > Cuadro de precios (solo admin): lo que paga el cliente por UN boleto en cada localidad y con cada metodo de pago.
   Los valores se calculan con la configuracion actual; aqui solo se elige y se guarda que se muestra (por evento). */

const dinero = (n) => "$ " + (Number(n) || 0).toFixed(2);
const porcentaje = (n) => (Number(n) || 0).toLocaleString("es-EC", { maximumFractionDigits: 2 }) + " %";
const mismaConfig = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const MARCA = coloresMarca(AYUDA_MARCA);

// Valor y debajo su % en letra chica (tabla compacta); la nota va como "no aplica" con el detalle en el title
function Celda({ valor, pct, nota, fondo }) {
  return (
    <td className="text-end text-nowrap" title={nota || undefined} style={fondo ? { backgroundColor: fondo } : undefined}>
      {dinero(valor)}
      {pct != null ? <span className="cuadro-precios__pct">{porcentaje(pct)}</span> : null}
      {nota ? <span className="cuadro-precios__pct">no aplica</span> : null}
    </td>
  );
}

// Una tabla del cuadro (una localidad o un metodo de pago): barra con el titulo y columnas con el color de cada concepto
function TablaBloque({ bloque, conceptos }) {
  return (
    <section className="cuadro-precios__localidad">
      <div className="cuadro-precios__barra" style={{ backgroundColor: MARCA.tinta }}>
        <span className="cuadro-precios__titulo">{bloque.titulo}</span>
        {bloque.notas.length > 0 && <span className="cuadro-precios__notas">{bloque.notas.join(" · ")}</span>}
      </div>
      <div className="table-responsive">
        <table className="table table-sm align-middle mb-0 cuadro-precios__tabla">
          <thead>
            <tr>
              <th className="cuadro-precios__etiqueta">{bloque.columna}</th>
              {conceptos.map((c) => (
                <th key={c.clave} className="text-end" title={c.corto ? c.titulo : undefined}
                  style={c.total ? { backgroundColor: MARCA.acento, color: MARCA.tinta } : { backgroundColor: c.color, color: c.tinta }}>
                  {c.corto || c.titulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {bloque.filas.map((f) => (
              <tr key={f.clave}>
                <td className="cuadro-precios__etiqueta">
                  {f.etiqueta}
                  {f.nota && <span className="cuadro-precios__pct">{f.nota}</span>}
                </td>
                {conceptos.map((c) => (c.total ? (
                  <td key={c.clave} className="text-end text-nowrap cuadro-precios__total" style={{ backgroundColor: MARCA.totalSuave, color: MARCA.tinta }}>
                    <b>{dinero(f.total)}</b>
                  </td>
                ) : (
                  <Celda key={c.clave} valor={f[c.clave]} pct={c.pct ? f[c.pct] : null} fondo={c.suave}
                    nota={c.clave === "servicio" && f.sin_servicio ? "El Servicio Em. no se cobra con este método" : null} />
                )))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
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
  const [errorExcel, setErrorExcel] = useState("");
  const [generando, setGenerando] = useState(false);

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
    const cuerpo = { metodos: marcados, tipo_precio: config.tipo_precio || "precio_normal", vista: config.vista || "localidad" };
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

  const excel = async () => {
    setErrorExcel("");
    setGenerando(true);
    try {
      await descargarCuadroExcel({ cuadro, evento, codigoEvento, tipoPrecio: config.tipo_precio, vista: config.vista || "localidad" });
    } catch (_e) {
      setErrorExcel("No se pudo generar el Excel, intenta de nuevo.");
    } finally {
      setGenerando(false);
    }
  };

  if (cargando) return <Typography variant="body2" className="py-3">Cargando cuadro de precios…</Typography>;
  if (error) return <div className="alert alert-danger my-3">{error}</div>;

  const vista = config.vista || "localidad";
  const conceptos = cuadro ? conceptosCuadro(cuadro) : [];
  const bloques = cuadro ? bloquesCuadro(cuadro, vista) : [];
  const hayCuadro = localidades.length > 0 && marcados.length > 0;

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
              <div className="mb-2"><b>Ver el cuadro</b></div>
              <div className="btn-group btn-group-sm cuadro-precios__vistas mb-3" role="group" aria-label="Ver el cuadro">
                {VISTAS_CUADRO.map((v) => (
                  <React.Fragment key={v.clave}>
                    <input type="radio" className="btn-check" name="cuadro-vista" id={`cuadro-vista-${v.clave}`} autoComplete="off"
                      checked={vista === v.clave} onChange={() => { setConfig({ ...config, vista: v.clave }); setAviso(null); }} />
                    <label className="btn btn-outline-dark" htmlFor={`cuadro-vista-${v.clave}`}>{v.texto}</label>
                  </React.Fragment>
                ))}
              </div>
              <label className="form-label mb-1 d-block" htmlFor="cuadro-tipo-precio"><b>Precio de la localidad</b></label>
              <select id="cuadro-tipo-precio" className="form-select form-select-sm" value={config.tipo_precio}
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
                <div className="d-flex flex-wrap gap-2 gap-md-3 small">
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
          <div className="d-flex align-items-center gap-2 mt-3 flex-wrap cuadro-precios__acciones">
            <button type="button" className="btn btn-primary btn-sm" onClick={guardar} disabled={!cambios || guardando || !tablaLista}>
              {guardando ? "Guardando…" : "Guardar configuración"}
            </button>
            {cambios && (
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => { setConfig(guardada); setAviso(null); }} disabled={guardando}>
                Deshacer cambios
              </button>
            )}
            <button type="button" className="btn btn-success btn-sm" onClick={excel} disabled={!hayCuadro || generando}
              title="Descarga lo que se ve en el cuadro, aunque los cambios no estén guardados">
              {generando ? "Generando Excel…" : "Descargar Excel"}
            </button>
            {cambios && !guardando && <small className="text-muted">Hay cambios sin guardar.</small>}
          </div>
          {aviso && <div className={`alert alert-${aviso.tipo} py-2 mt-3 mb-0`}>{aviso.texto}</div>}
          {errorExcel && <div className="alert alert-danger py-2 mt-3 mb-0">{errorExcel}</div>}
        </div>
      </div>

      {localidades.length === 0 ? (
        <div className="alert alert-light border">Este evento no tiene localidades con precio.</div>
      ) : marcados.length === 0 ? (
        <div className="alert alert-light border">Marca al menos un método de pago para ver el cuadro.</div>
      ) : (
        <div className={`cuadro-precios__grid mb-3 cuadro-precios__grid--${vista}`}>
          {bloques.map((b) => <TablaBloque key={b.clave} bloque={b} conceptos={conceptos} />)}
        </div>
      )}

      <small className="text-muted d-block">
        «no aplica»: el Servicio Em. no se cobra con ese método. Los % del IVA, Servicio Em. y comisión adicional son sobre el subtotal; la comisión del método es sobre subtotal + IVA.
        No incluye descuentos ni cortesías.
      </small>
    </div>
  );
}
