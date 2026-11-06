import React, { useCallback, useEffect, useMemo, useState } from "react";
import moment from "moment";
import { ListarEventos } from "utils/Querypanel";
import {
  AnularVentaSinRegistro,
  EliminarVentaSinRegistro,
  ListarVentasSinRegistro,
  OpcionesVentaSinRegistro,
  RegistrarVentaSinRegistro,
} from "utils/VentasSinRegistroQuery";
import CuadroVentasSinRegistro from "./CuadroVentasSinRegistro";

const f2 = (n) => (Number(n) || 0).toFixed(2);
const lineaVacia = (metodo = "Efectivo") => ({ localidad: "", metodo_pago: metodo, cantidad: "", precio_unitario: "", precio_base: "", codigos: "" });
const codigosDe = (texto) => [...new Set(String(texto || "").split(/[\s,;]+/).map((c) => c.trim()).filter(Boolean))];

// Total de una linea: cantidad x precio final (con IVA)
export const totalLinea = (l) => Math.round((Number(l.cantidad) || 0) * (Number(l.precio_unitario) || 0) * 100) / 100;

// Subtotal de una linea (lo que cuenta para la factura y las comisiones): cantidad x precio base, sin pasar de lo cobrado sin IVA
export const subtotalLinea = (l, iva) => {
  const mult = Number(iva) > 1 ? Number(iva) : 1;
  const porTotal = Math.round((totalLinea(l) / mult) * 100) / 100;
  const base = Number(l.precio_base);
  if (!(base > 0)) return porTotal;
  return Math.min(Math.round(base * (Number(l.cantidad) || 0) * 100) / 100, porTotal);
};

/* Ventas de boletos fisicos SIN registro de cliente (solo admin). Cada linea = metodo de pago + localidad + cantidad
   + precio final (con IVA) editable. No genera boletos. Opcionalmente descuenta esa cantidad de los asientos de la
   localidad y/o marca como vendidos los codigos fisicos indicados. */
export default function VentasSinRegistro() {
  const hoy = moment().format("YYYY-MM-DD");
  const [eventos, setEventos] = useState([]);
  const [codigoEvento, setCodigoEvento] = useState("");
  const [opciones, setOpciones] = useState(null);
  const [vendedor, setVendedor] = useState("");
  const [fecha, setFecha] = useState(hoy);
  const [lineas, setLineas] = useState([lineaVacia()]);
  const [descontar, setDescontar] = useState(false);
  const [notas, setNotas] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const [lista, setLista] = useState(null);
  const [desde, setDesde] = useState(moment().startOf("month").format("YYYY-MM-DD"));
  const [hasta, setHasta] = useState(hoy);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let vigente = true;
    (async () => {
      try {
        const [a, p] = await Promise.all([ListarEventos("ACTIVO"), ListarEventos("PROCESO")]);
        const todos = [...(Array.isArray(a?.data) ? a.data : []), ...(Array.isArray(p?.data) ? p.data : [])];
        if (vigente) setEventos(todos.sort((x, y) => String(x.nombreConcierto).localeCompare(String(y.nombreConcierto))));
      } catch (e) {
        if (vigente) setEventos([]);
      }
    })();
    return () => { vigente = false; };
  }, []);

  useEffect(() => {
    let vigente = true;
    OpcionesVentaSinRegistro(codigoEvento).then((r) => { if (vigente) setOpciones(r); });
    return () => { vigente = false; };
  }, [codigoEvento, version]);

  const cargarLista = useCallback(async () => {
    const r = await ListarVentasSinRegistro({ fecha_init: desde, fecha_fin: hasta, todas: "1", ...(codigoEvento ? { codigoEvento } : {}) });
    setLista(r);
  }, [desde, hasta, codigoEvento]);
  useEffect(() => { cargarLista(); }, [cargarLista, version]);

  // Los usuarios creados despues de abrir la pagina aparecen al abrir el selector
  const recargarVendedores = async () => {
    const r = await OpcionesVentaSinRegistro(codigoEvento);
    if (r && r.success && Array.isArray(r.vendedores)) setOpciones((o) => (o ? { ...o, vendedores: r.vendedores } : r));
  };

  const metodos = opciones?.metodos || [];
  const localidades = opciones?.localidades || [];
  const totalGeneral = useMemo(() => lineas.reduce((a, l) => a + totalLinea(l), 0), [lineas]);
  const boletosGeneral = useMemo(() => lineas.reduce((a, l) => a + (Number(l.cantidad) || 0), 0), [lineas]);
  const subtotalGeneral = useMemo(() => lineas.reduce((a, l) => a + subtotalLinea(l, opciones?.iva), 0), [lineas, opciones]);

  const cambiar = (i, campo, valor) => setLineas((ls) => ls.map((l, k) => {
    if (k !== i) return l;
    const nueva = { ...l, [campo]: valor };
    // Al elegir localidad se propone su precio de lista (editable). El precio base (sin IVA) es siempre el precio normal
    // de la localidad; el precio final es lo que se cobro (suele ser precio + IVA + comision).
    if (campo === "localidad") {
      const loc = localidades.find((x) => x.localidad === valor);
      nueva.precio_base = loc && loc.precio_normal ? String(loc.precio_normal) : "";
      if (!l.precio_unitario && loc && loc.precio_normal) {
        const mult = Number(opciones?.iva) > 1 ? Number(opciones.iva) : 1;
        nueva.precio_unitario = String(Math.round(loc.precio_normal * mult * 100) / 100);
      }
    }
    return nueva;
  }));

  const lineasValidas = lineas.length > 0 && lineas.every((l) => l.localidad && Number(l.cantidad) >= 1 && String(l.precio_unitario) !== "" && Number(l.precio_unitario) >= 0);
  const puedeGuardar = !!codigoEvento && !!vendedor && !!fecha && lineasValidas && !guardando;

  const guardar = async () => {
    setGuardando(true);
    setMensaje(null);
    const r = await RegistrarVentaSinRegistro({
      codigoEvento,
      id_vendedor: Number(vendedor),
      fecha_venta: fecha,
      descontar_asientos: descontar,
      notas: notas.trim() || null,
      lineas: lineas.map((l) => ({
        localidad: l.localidad,
        metodo_pago: l.metodo_pago,
        cantidad: Number(l.cantidad),
        precio_unitario: Number(l.precio_unitario),
        ...(String(l.precio_base) !== "" ? { precio_base: Number(l.precio_base) } : {}),
        codigos: codigosDe(l.codigos),
      })),
    });
    setGuardando(false);
    if (r && r.success) {
      const sinMarcar = (r.data || []).reduce((a, d) => a + (d.codigos_sin_marcar || 0), 0);
      setMensaje({ tipo: "success", texto: `Se registraron ${r.data.length} venta(s).${sinMarcar ? ` ${sinMarcar} código(s) no se marcaron porque no estaban disponibles en el inventario.` : ""}` });
      setLineas([lineaVacia()]);
      setNotas("");
      setVersion((v) => v + 1);
    } else {
      setMensaje({ tipo: "danger", texto: (r && r.message) || "No se pudo registrar" });
    }
  };

  const anular = async (v) => {
    const motivo = window.prompt(`Anular la venta #${v.id} (${v.cantidad} x ${v.localidad}, $ ${f2(v.total)}). Motivo:`, "");
    if (motivo === null) return;
    const r = await AnularVentaSinRegistro(v.id, motivo);
    setMensaje({ tipo: r && r.success ? "success" : "danger", texto: (r && r.message) || "No se pudo anular" });
    setVersion((n) => n + 1);
  };

  const eliminar = async (v) => {
    if (!window.confirm(`Eliminar definitivamente la venta anulada #${v.id}? No se puede deshacer.`)) return;
    const r = await EliminarVentaSinRegistro(v.id);
    setMensaje({ tipo: r && r.success ? "success" : "danger", texto: (r && r.message) || "No se pudo eliminar" });
    setVersion((n) => n + 1);
  };

  if (opciones && opciones.sin_migracion) {
    return <div className="container-fluid p-2"><div className="alert alert-warning">{opciones.message}</div></div>;
  }
  if (opciones && opciones.success === false && !opciones.sin_migracion && opciones.message) {
    return <div className="container-fluid p-2"><div className="alert alert-warning">{opciones.message}</div></div>;
  }

  return (
    <div className="container-fluid p-2">
      <div className="card mb-3">
        <div className="card-header"><b>Ventas sin registro</b> <span className="text-muted" style={{ fontSize: 12 }}>Boletos físicos vendidos sin cliente, a nombre de un vendedor. No generan boletos.</span></div>
        <div className="card-body">
          <div className="row g-2">
            <div className="col-12 col-md-4">
              <label className="form-label mb-1">Evento</label>
              <select className="form-select" value={codigoEvento} onChange={(e) => { setCodigoEvento(e.target.value); setLineas([lineaVacia()]); }}>
                <option value="">Elige un evento</option>
                {eventos.map((e) => <option key={e.codigoEvento} value={e.codigoEvento}>{e.nombreConcierto}</option>)}
              </select>
            </div>
            <div className="col-12 col-md-4">
              <label className="form-label mb-1">Vendedor</label>
              <select className="form-select" value={vendedor} onFocus={recargarVendedores} onChange={(e) => setVendedor(e.target.value)}>
                <option value="">Elige un usuario</option>
                {(opciones?.vendedores || []).map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}
              </select>
            </div>
            <div className="col-6 col-md-2">
              <label className="form-label mb-1">Fecha de venta</label>
              <input type="date" className="form-control" value={fecha} max={hoy} onChange={(e) => setFecha(e.target.value)} />
            </div>
          </div>

          {codigoEvento && (
            <>
              <div className="table-responsive mt-3">
                <table className="table table-sm align-middle">
                  <thead>
                    <tr>
                      <th>Localidad</th><th>Método de pago</th><th style={{ width: 90 }}>Cantidad</th>
                      <th style={{ width: 120 }}>Precio base c/u (sin IVA)</th><th style={{ width: 120 }}>Precio final c/u (cobrado)</th><th className="text-end">Subtotal</th><th className="text-end">Total</th>
                      <th>Códigos físicos (opcional)</th><th />
                    </tr>
                  </thead>
                  <tbody>
                    {lineas.map((l, i) => (
                      <tr key={i}>
                        <td>
                          <select className="form-select form-select-sm" value={l.localidad} onChange={(e) => cambiar(i, "localidad", e.target.value)}>
                            <option value="">Elige</option>
                            {localidades.map((x) => <option key={x.localidad} value={x.localidad}>{x.localidad} (quedan {x.disponibles})</option>)}
                          </select>
                        </td>
                        <td>
                          <select className="form-select form-select-sm" value={l.metodo_pago} onChange={(e) => cambiar(i, "metodo_pago", e.target.value)}>
                            {metodos.map((m) => <option key={m} value={m}>{m}</option>)}
                          </select>
                        </td>
                        <td><input type="number" min="1" step="1" className="form-control form-control-sm" value={l.cantidad} onChange={(e) => cambiar(i, "cantidad", e.target.value)} /></td>
                        <td><input type="number" min="0" step="0.01" className="form-control form-control-sm" value={l.precio_base} onChange={(e) => cambiar(i, "precio_base", e.target.value)} /></td>
                        <td><input type="number" min="0" step="0.01" className="form-control form-control-sm" value={l.precio_unitario} onChange={(e) => cambiar(i, "precio_unitario", e.target.value)} /></td>
                        <td className="text-end">$ {f2(subtotalLinea(l, opciones?.iva))}</td>
                        <td className="text-end">$ {f2(totalLinea(l))}</td>
                        <td><input className="form-control form-control-sm" placeholder="Separados por coma o espacio" value={l.codigos} onChange={(e) => cambiar(i, "codigos", e.target.value)} /></td>
                        <td>
                          {lineas.length > 1 && <button className="btn btn-outline-danger btn-sm" onClick={() => setLineas((ls) => ls.filter((_, k) => k !== i))}>Quitar</button>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="d-flex flex-wrap gap-2 align-items-center">
                <button className="btn btn-outline-secondary btn-sm" onClick={() => setLineas((ls) => [...ls, lineaVacia(ls[ls.length - 1]?.metodo_pago)])}>+ Agregar línea</button>
                <span className="ms-auto"><b>{boletosGeneral}</b> boletos · Subtotal (precio base) <b>$ {f2(subtotalGeneral)}</b> · Total cobrado <b>$ {f2(totalGeneral)}</b></span>
              </div>
              <div className="text-muted mt-1" style={{ fontSize: 12 }}>
                El <b>precio base</b> es el precio normal de la localidad (sin IVA ni comisión): es el que cuenta en la factura final y en las comisiones de los vendedores. El <b>precio final</b> es lo que se cobró. Puedes cambiar el precio base si fue otra tarifa.
              </div>
              <div className="form-check mt-2">
                <input id="vsr-descontar" type="checkbox" className="form-check-input" checked={descontar} onChange={(e) => setDescontar(e.target.checked)} />
                <label htmlFor="vsr-descontar" className="form-check-label">
                  Restar estas cantidades de los asientos de cada localidad (quedan ocupados, sin registro). Déjalo apagado si los asientos ya están marcados de otra forma.
                </label>
              </div>
              <div className="mt-2">
                <input className="form-control form-control-sm" maxLength={255} placeholder="Nota (opcional)" value={notas} onChange={(e) => setNotas(e.target.value)} />
              </div>
              <div className="mt-3">
                <button className="btn btn-primary" disabled={!puedeGuardar} onClick={guardar}>{guardando ? "Guardando..." : "Registrar ventas"}</button>
              </div>
            </>
          )}
          {mensaje && <div className={`alert alert-${mensaje.tipo} mt-3 mb-0 py-2`}>{mensaje.texto}</div>}
        </div>
      </div>

      <div className="card mb-3">
        <div className="card-body">
          <div className="row g-2 align-items-end">
            <div className="col-6 col-md-3"><label className="form-label mb-1">Desde</label><input type="date" className="form-control" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} /></div>
            <div className="col-6 col-md-3"><label className="form-label mb-1">Hasta</label><input type="date" className="form-control" value={hasta} min={desde} max={hoy} onChange={(e) => setHasta(e.target.value)} /></div>
            <div className="col-12 col-md-6 text-muted" style={{ fontSize: 12 }}>La lista usa el evento elegido arriba (o todos si no eliges ninguno).</div>
          </div>
        </div>
      </div>

      {lista && lista.success && (
        <div className="card mb-3">
          <div className="card-header"><b>Registradas</b></div>
          <div className="table-responsive">
            <table className="table table-sm table-hover mb-0">
              <thead>
                <tr><th>#</th><th>Fecha</th><th>Vendedor</th><th>Evento</th><th>Localidad</th><th>Método</th><th className="text-end">Cant.</th><th className="text-end">Precio</th><th className="text-end">Total</th><th>Detalle</th><th /></tr>
              </thead>
              <tbody>
                {(lista.ventas || []).length === 0 && <tr><td colSpan={11} className="text-center text-muted py-3">Sin registros en este rango.</td></tr>}
                {(lista.ventas || []).map((v) => (
                  <tr key={v.id} className={v.estado === "Anulado" ? "text-muted text-decoration-line-through" : ""}>
                    <td>{v.id}</td><td>{v.fecha_venta}</td><td>{v.vendedor}</td><td>{v.evento}</td><td>{v.localidad}</td><td>{v.metodo_pago}</td>
                    <td className="text-end">{v.cantidad}</td><td className="text-end">$ {f2(v.precio_unitario)}</td><td className="text-end">$ {f2(v.total)}</td>
                    <td style={{ fontSize: 12 }}>
                      {v.descontar_asientos ? "Asientos restados · " : ""}{(v.codigos || []).length ? `${v.codigos.length} código(s) · ` : ""}{v.notas || ""}
                      {v.estado === "Anulado" ? ` Anulada${v.motivo_anulacion ? `: ${v.motivo_anulacion}` : ""}` : ""}
                    </td>
                    <td>
                      {v.estado === "Activo" && <button className="btn btn-outline-danger btn-sm" onClick={() => anular(v)}>Anular</button>}
                      {v.estado === "Anulado" && <button className="btn btn-outline-secondary btn-sm" onClick={() => eliminar(v)}>Eliminar</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CuadroVentasSinRegistro desde={desde} hasta={hasta} codigoEvento={codigoEvento} version={version} />
    </div>
  );
}
