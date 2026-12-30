import React, { useCallback, useEffect, useState } from "react";
import { Typography } from "@mui/material";
import { useDispatch } from "react-redux";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import { AplicarDiseno, CrearLocalidadEvento, GuardarOpcionCompra, LocalidadesDelEvento, RevisarDiseno } from "utils/LocalidadesEventoQuery";
import { letraMesas, numerarSeguidas, siguienteMesaSeguida } from "utils/numeracionMesas";
import { puedoVer } from "utils/permisosPaginas";
import VentasLocalidadPanel from "./VentasLocalidadPanel";

/* Evento -> "Localidades y asientos". Cambia los asientos de una localidad que ya esta a la venta sin crear otro
   evento ni perder ventas: cambiar de tipo (correlativo, filas, mesas), agregar filas/mesas/sillas o quitar
   asientos libres, y crear localidades nuevas. Siempre se revisa antes de aplicar; el backend no deja quitar
   asientos vendidos, reservados o impresos, y al cambiar de tipo los reubica en orden conservando su QR. */

const TIPOS = [
    { valor: "correlativo", texto: "Correlativo (sin numerar)" },
    { valor: "fila", texto: "Numerada por filas" },
    { valor: "mesa", texto: "Numerada por mesas" },
];
const textoTipo = (t) => (TIPOS.find((x) => x.valor === t) || { texto: t || "—" }).texto;

// A, B ... Z, AA, AB ...
export const letra = (n) => {
    let s = "";
    let x = n;
    do { s = String.fromCharCode(65 + (x % 26)) + s; x = Math.floor(x / 26) - 1; } while (x >= 0);
    return s;
};
const siguienteLetra = (usadas) => {
    const set = new Set(usadas.map((u) => String(u).toUpperCase()));
    for (let i = 0; i < 2000; i++) if (!set.has(letra(i))) return letra(i);
    return `F${usadas.length + 1}`;
};
const numeroFinal = (texto) => { const m = String(texto || "").match(/(\d+)\s*$/); return m ? Number(m[1]) : 0; };
const mostrarMesa = (m) => String(m || "").split("__")[0];

// Diseno editable a partir del real (con "ocupados" para no dejar borrar lo vendido). factor = boletos por precio
const disenoInicial = (tipo, actual) => {
    const factor = (actual && actual.factor) || 1;
    if (actual && actual.tipo === tipo) return JSON.parse(JSON.stringify(actual));
    return { ...disenoBase(tipo, actual), factor };
};
const disenoBase = (tipo, actual) => {
    const total = actual ? (actual.tipo === "correlativo" ? actual.cantidad
        : (actual.filas || []).reduce((s, f) => s + (f.sillas || (f.mesas || []).reduce((a, m) => a + m.sillas, 0)), 0)) : 0;
    if (tipo === "correlativo") return { tipo, cantidad: total || 100 };
    if (tipo === "fila") return { tipo, filas: [{ fila: "A", sillas: 10 }] };
    return { tipo, filas: [{ fila: "A", mesas: [{ mesa: "A1", sillas: 6 }] }] };
};
// Lo que se manda al backend (sin "ocupados")
const limpiarDiseno = (d) => ({
    ...(d.tipo === "correlativo" ? { tipo: d.tipo, cantidad: Number(d.cantidad) }
        : d.tipo === "fila" ? { tipo: d.tipo, filas: d.filas.map((f) => ({ fila: f.fila, sillas: Number(f.sillas) })) }
            : { tipo: d.tipo, filas: d.filas.map((f) => ({ fila: f.fila, mesas: f.mesas.map((m) => ({ mesa: m.mesa, sillas: Number(m.sillas) })) })) }),
    factor: Number(d.factor) || 1,
});
// Con x2 (o x3...) en numeradas: mesas / filas cuyas sillas no se pueden repartir en pares completos
export const gruposIncompletos = (d) => {
    const f = Number(d.factor) || 1;
    if (f <= 1 || d.tipo === "correlativo") return [];
    if (d.tipo === "fila") return d.filas.filter((x) => Number(x.sillas) % f !== 0).map((x) => `fila ${x.fila}`);
    return d.filas.flatMap((x) => x.mesas.filter((m) => Number(m.sillas) % f !== 0).map((m) => `mesa ${mostrarMesa(m.mesa)}`));
};
const FACTORES = [
    { valor: 1, texto: "1 boleto por precio (normal)" },
    { valor: 2, texto: "2 por 1 precio (x2)" },
    { valor: 3, texto: "3 por 1 precio (x3)" },
    { valor: 4, texto: "4 por 1 precio (x4)" },
];
export const totalAsientos = (d) => (d.tipo === "correlativo" ? Number(d.cantidad) || 0
    : d.tipo === "fila" ? d.filas.reduce((s, f) => s + (Number(f.sillas) || 0), 0)
        : d.filas.reduce((s, f) => s + f.mesas.reduce((a, m) => a + (Number(m.sillas) || 0), 0), 0));

// ---------- Editor del diseno (correlativo / filas / mesas) ----------
export function EditorDiseno({ diseno, setDiseno, existentes }) {
    const [agregar, setAgregar] = useState({ filas: 1, sillas: 10, mesas: 1, sillasMesa: 6 });
    // Mesas nuevas: por fila (B1, B2...) o seguidas con una letra (A11, A12... despues de A10)
    const [seguida, setSeguida] = useState({ activa: false, letra: "A" });
    const esNuevaFila = (fila) => !(existentes && existentes.has(`F|${String(fila).toUpperCase()}`));
    const esNuevaMesa = (mesa) => !(existentes && existentes.has(`M|${String(mesa).toUpperCase()}`));
    const cambiar = (fn) => setDiseno((d) => { const c = JSON.parse(JSON.stringify(d)); fn(c); return c; });
    const num = (v) => Math.max(0, parseInt(v, 10) || 0);
    const ag = (campo) => (e) => setAgregar((a) => ({ ...a, [campo]: e.target.value }));

    if (diseno.tipo === "correlativo") {
        return (
            <div className="d-flex align-items-center gap-2 flex-wrap">
                <label className="mb-0">Cantidad de entradas</label>
                <input type="number" min={1} className="form-control form-control-sm" style={{ width: 140 }} value={diseno.cantidad}
                    onChange={(e) => cambiar((d) => { d.cantidad = num(e.target.value); })} />
                {diseno.ocupados ? <small className="text-muted">{diseno.ocupados} vendidas / reservadas (no puede quedar con menos)</small> : null}
            </div>
        );
    }

    if (diseno.tipo === "fila") {
        const agregarFilas = () => cambiar((d) => {
            for (let i = 0; i < num(agregar.filas); i++) d.filas.push({ fila: siguienteLetra(d.filas.map((f) => f.fila)), sillas: num(agregar.sillas) || 1 });
        });
        return (
            <div>
                <table className="table table-sm align-middle mb-2">
                    <thead><tr><th>Fila</th><th style={{ width: 130 }}>Sillas</th><th>Vendidas</th><th /></tr></thead>
                    <tbody>
                        {diseno.filas.map((f, i) => (
                            <tr key={i}>
                                <td>
                                    {esNuevaFila(f.fila)
                                        ? <input className="form-control form-control-sm" style={{ width: 90 }} value={f.fila} onChange={(e) => cambiar((d) => { d.filas[i].fila = e.target.value; })} />
                                        : <b>{f.fila}</b>}
                                </td>
                                <td><input type="number" min={1} className="form-control form-control-sm" value={f.sillas}
                                    onChange={(e) => cambiar((d) => { d.filas[i].sillas = num(e.target.value); })} /></td>
                                <td>{f.ocupados ? <span className="badge bg-warning text-dark">{f.ocupados}</span> : <small className="text-muted">0</small>}</td>
                                <td className="text-end">
                                    <button type="button" className="btn btn-sm btn-outline-danger" disabled={!!f.ocupados || diseno.filas.length === 1}
                                        title={f.ocupados ? "Tiene asientos vendidos" : "Quitar fila"} onClick={() => cambiar((d) => { d.filas.splice(i, 1); })}>Quitar</button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                <div className="d-flex align-items-center gap-2 flex-wrap">
                    <span>Agregar</span>
                    <input type="number" min={1} className="form-control form-control-sm" style={{ width: 80 }} value={agregar.filas} onChange={ag("filas")} />
                    <span>fila(s) de</span>
                    <input type="number" min={1} className="form-control form-control-sm" style={{ width: 80 }} value={agregar.sillas} onChange={ag("sillas")} />
                    <span>sillas</span>
                    <button type="button" className="btn btn-sm btn-outline-primary" onClick={agregarFilas}>Agregar filas</button>
                </div>
            </div>
        );
    }

    // Mesas
    const todasLasMesas = () => diseno.filas.flatMap((f) => f.mesas.map((m) => m.mesa));
    const mesasNuevas = (d, fila, cantidad, sillas) => {
        const usadas = new Set(d.filas.flatMap((f) => f.mesas.map((m) => String(m.mesa).toUpperCase())));
        let n = fila.mesas.reduce((mx, m) => Math.max(mx, numeroFinal(mostrarMesa(m.mesa))), 0);
        for (let i = 0; i < cantidad; i++) {
            let nombre;
            if (seguida.activa) nombre = siguienteMesaSeguida([...usadas], seguida.letra);
            else do { nombre = `${fila.fila}${++n}`; } while (usadas.has(nombre.toUpperCase()));
            usadas.add(nombre.toUpperCase());
            fila.mesas.push({ mesa: nombre, sillas });
        }
    };
    return (
        <div>
            {diseno.filas.map((f, i) => {
                const vendidasFila = f.mesas.reduce((s, m) => s + (m.ocupados || 0), 0);
                return (
                    <div key={i} className="border rounded p-2 mb-2">
                        <div className="d-flex align-items-center gap-2 mb-2">
                            <span>Fila</span>
                            {f.mesas.every((m) => esNuevaMesa(m.mesa)) && esNuevaFila(f.fila)
                                ? <input className="form-control form-control-sm" style={{ width: 90 }} value={f.fila} onChange={(e) => cambiar((d) => { d.filas[i].fila = e.target.value; })} />
                                : <b>{f.fila}</b>}
                            <button type="button" className="btn btn-sm btn-outline-danger ms-auto" disabled={!!vendidasFila || diseno.filas.length === 1}
                                title={vendidasFila ? "Tiene asientos vendidos" : "Quitar fila"} onClick={() => cambiar((d) => { d.filas.splice(i, 1); })}>Quitar fila</button>
                        </div>
                        <table className="table table-sm align-middle mb-2">
                            <thead><tr><th>Mesa</th><th style={{ width: 130 }}>Sillas</th><th>Vendidas</th><th /></tr></thead>
                            <tbody>
                                {f.mesas.map((m, j) => (
                                    <tr key={j}>
                                        <td>
                                            {esNuevaMesa(m.mesa)
                                                ? <input className="form-control form-control-sm" style={{ width: 110 }} value={m.mesa} onChange={(e) => cambiar((d) => { d.filas[i].mesas[j].mesa = e.target.value; })} />
                                                : <b>{mostrarMesa(m.mesa)}</b>}
                                        </td>
                                        <td><input type="number" min={1} className="form-control form-control-sm" value={m.sillas}
                                            onChange={(e) => cambiar((d) => { d.filas[i].mesas[j].sillas = num(e.target.value); })} /></td>
                                        <td>{m.ocupados ? <span className="badge bg-warning text-dark">{m.ocupados}</span> : <small className="text-muted">0</small>}</td>
                                        <td className="text-end">
                                            <button type="button" className="btn btn-sm btn-outline-danger" disabled={!!m.ocupados || f.mesas.length === 1}
                                                title={m.ocupados ? "Tiene asientos vendidos" : "Quitar mesa"} onClick={() => cambiar((d) => { d.filas[i].mesas.splice(j, 1); })}>Quitar</button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <div className="d-flex align-items-center gap-2 flex-wrap">
                            <span>Agregar</span>
                            <input type="number" min={1} className="form-control form-control-sm" style={{ width: 70 }} value={agregar.mesas} onChange={ag("mesas")} />
                            <span>mesa(s) de</span>
                            <input type="number" min={1} className="form-control form-control-sm" style={{ width: 70 }} value={agregar.sillasMesa} onChange={ag("sillasMesa")} />
                            <span>sillas a la fila {f.fila}</span>
                            <button type="button" className="btn btn-sm btn-outline-primary"
                                onClick={() => cambiar((d) => mesasNuevas(d, d.filas[i], num(agregar.mesas), num(agregar.sillasMesa) || 1))}>Agregar mesas</button>
                        </div>
                    </div>
                );
            })}
            <button type="button" className="btn btn-sm btn-outline-primary"
                onClick={() => cambiar((d) => {
                    const fila = { fila: siguienteLetra(d.filas.map((x) => x.fila)), mesas: [] };
                    d.filas.push(fila);
                    mesasNuevas(d, fila, num(agregar.mesas) || 1, num(agregar.sillasMesa) || 1);
                })}>
                Agregar fila de mesas
            </button>
            <div className="d-flex align-items-center gap-2 flex-wrap mt-2">
                <label className="d-flex align-items-center gap-1 mb-0">
                    <input type="checkbox" checked={seguida.activa} onChange={(e) => setSeguida((s) => ({ ...s, activa: e.target.checked }))} />
                    Mesas nuevas con numeración seguida
                </label>
                {seguida.activa ? <>
                    <span>letra</span>
                    <input className="form-control form-control-sm" style={{ width: 70 }} maxLength={5} value={seguida.letra}
                        onChange={(e) => setSeguida((s) => ({ ...s, letra: e.target.value.toUpperCase() }))} />
                    <button type="button" className="btn btn-sm btn-outline-primary"
                        disabled={!diseno.filas.some((f) => f.mesas.some((m) => esNuevaMesa(m.mesa)))}
                        onClick={() => cambiar((d) => {
                            d.filas = numerarSeguidas(d.filas, { letra: seguida.letra, clave: "mesas", renombrar: esNuevaMesa });
                        })}>Renumerar las mesas nuevas</button>
                </> : null}
            </div>
            <small className="text-muted d-block mt-1">
                {todasLasMesas().length} mesas.
                {seguida.activa ? ` Las mesas nuevas se llaman ${letraMesas(seguida.letra)}1, ${letraMesas(seguida.letra)}2… y siguen después de la más alta (fila A: ${letraMesas(seguida.letra)}1–${letraMesas(seguida.letra)}10, fila B: ${letraMesas(seguida.letra)}11–${letraMesas(seguida.letra)}20). La fila no cambia.` : ""}
                {existentes && existentes.size ? " Las mesas que ya existen conservan su nombre." : ""}
            </small>
        </div>
    );
}

// ---------- Opciones de compra de una localidad (Individual + promociones con las mismas sillas) ----------
const OPCION_VACIA = { nombre: "", precio: "", factor: 2, activo: true };
export function OpcionesCompra({ codigoEvento, loc, disponibles, toast, onCambio }) {
    const [lista, setLista] = useState(() => (loc.modalidades || []).map((m) => ({ ...m })));
    const [nueva, setNueva] = useState(OPCION_VACIA);
    const [guardando, setGuardando] = useState(null);
    const numerada = loc.tipo !== "correlativo";
    const guardar = async (op, clave) => {
        if (!String(op.nombre || "").trim()) return toast("Escribe el nombre de la opción", false);
        if (!(Number(op.precio) > 0)) return toast("Escribe el precio de la opción", false);
        setGuardando(clave);
        try {
            const r = await GuardarOpcionCompra(codigoEvento, loc.id_localidades, {
                ...(op.id ? { id: op.id } : {}), nombre: String(op.nombre).trim(), precio: Number(op.precio), factor: Number(op.factor) || 1, activo: op.activo !== false,
            });
            if (r?.success) { toast("Opción guardada"); if (!op.id) setNueva(OPCION_VACIA); onCambio(); }
            else toast(r?.message || "No se pudo guardar", false);
        } catch (_e) { toast("No se pudo guardar", false); } finally { setGuardando(null); }
    };
    const cambiar = (i, campo, valor) => setLista((l) => l.map((x, j) => (j === i ? { ...x, [campo]: valor } : x)));
    const fila = (op, onChange, accion, clave) => (
        <tr key={clave}>
            <td><input className="form-control form-control-sm" placeholder="Ej. Promo 2x1" value={op.nombre} onChange={(e) => onChange("nombre", e.target.value)} /></td>
            <td style={{ width: 120 }}><input type="number" min={0} step="0.01" className="form-control form-control-sm" value={op.precio} onChange={(e) => onChange("precio", e.target.value)} /></td>
            <td style={{ width: 150 }}>
                <select className="form-select form-select-sm" value={Number(op.factor) || 1} onChange={(e) => onChange("factor", Number(e.target.value))}>
                    {FACTORES.map((f) => <option key={f.valor} value={f.valor}>{f.valor === 1 ? "1 entrada" : `${f.valor} ${numerada ? "sillas" : "entradas"}`}</option>)}
                </select>
            </td>
            <td className="text-center"><input type="checkbox" checked={op.activo !== false} onChange={(e) => onChange("activo", e.target.checked)} /></td>
            <td className="text-end"><button className="btn btn-sm btn-success" disabled={guardando === clave} onClick={accion}>{guardando === clave ? "..." : op.id ? "Guardar" : "Agregar"}</button></td>
        </tr>
    );
    if (!disponibles) {
        return <div className="alert alert-warning py-2">Falta correr la migración <b>2026-10-16-localidad-modalidades.sql</b> para usar opciones de compra.</div>;
    }
    return (
        <div>
            <p className="small text-muted mb-2">
                Al elegir <b>{loc.localidad}</b> el comprador escoge <b>Individual</b> (${Number(loc.precio_normal || 0).toFixed(2)} c/u, el precio normal) o una de estas
                opciones, siempre con las <b>mismas sillas</b> de la localidad. {numerada ? "Con 2 o más sillas por precio, se eligen de la misma mesa o fila." : ""}
                {" "}Vale en la página y en la app de venta; cada entrada tiene su QR.
            </p>
            <table className="table table-sm align-middle">
                <thead><tr><th>Opción</th><th>Precio $</th><th>Por precio</th><th className="text-center">Activa</th><th /></tr></thead>
                <tbody>
                    {lista.map((op, i) => fila(op, (c, v) => cambiar(i, c, v), () => guardar(op, `op-${op.id}`), `op-${op.id}`))}
                    {fila(nueva, (c, v) => setNueva((n) => ({ ...n, [c]: v })), () => guardar(nueva, "nueva"), "nueva")}
                </tbody>
            </table>
        </div>
    );
}

// ---------- Resultado de la revision ----------
function Revision({ r }) {
    if (!r) return null;
    const cambioTipo = r.tipoAnterior !== r.tipoNuevo;
    return (
        <div className={`alert ${r.conflictos && r.conflictos.length ? "alert-danger" : "alert-info"} py-2 mt-3 mb-2`}>
            {cambioTipo ? <div>Cambia de <b>{textoTipo(r.tipoAnterior)}</b> a <b>{textoTipo(r.tipoNuevo)}</b>.</div> : null}
            <div>
                Se mantienen <b>{r.mantener}</b> asientos · se agregan <b>{r.agregar}</b> · se quitan <b>{r.quitar}</b> libres
                {r.mover ? <> · se reubican <b>{r.mover}</b> vendidos/reservados</> : null} · total <b>{r.total}</b>.
            </div>
            {r.movidos && r.movidos.length ? (
                <details className="mt-1">
                    <summary>Ver reubicaciones (conservan su compra y su QR)</summary>
                    <ul className="mb-0 small">{r.movidos.map((m) => <li key={m.id}>{m.de} → {m.a}</li>)}</ul>
                </details>
            ) : null}
            {(r.conflictos || []).map((c, i) => <div key={i} className="fw-bold">⚠ {c}</div>)}
            {r.otrosEventos && r.otrosEventos.length ? (
                <div className="fw-bold text-danger">⚠ Esta localidad también la usa {r.otrosEventos.join(", ")}: el cambio afecta a esos eventos.</div>
            ) : null}
        </div>
    );
}

// ---------- Panel ----------
function LocalidadesAsientosPanel({ codigoEvento }) {
    const dispatch = useDispatch();
    const [lista, setLista] = useState(null);
    const [error, setError] = useState("");
    const [editando, setEditando] = useState(null); // { loc, diseno } | { nueva: true, diseno, nombre, ... }
    const [revision, setRevision] = useState(null);
    const [ocupado, setOcupado] = useState(false);

    const toast = (message, ok = true) =>
        dispatch(setToastes({ show: true, message, color: ok ? "bg-success" : "bg-danger", estado: ok ? "Listo" : "Error" }));

    const [modalidadesDisponibles, setModalidadesDisponibles] = useState(true);
    const cargar = useCallback((despues) => {
        if (!codigoEvento) return;
        setError("");
        LocalidadesDelEvento(codigoEvento)
            .then((r) => {
                if (r?.success) {
                    setLista(r.data || []);
                    setModalidadesDisponibles(r.modalidadesDisponibles !== false);
                    if (typeof despues === "function") despues(r.data || []);
                } else { setLista([]); setError(r?.message || "No se pudieron cargar las localidades"); }
            })
            .catch(() => { setLista([]); setError("No se pudieron cargar las localidades"); });
    }, [codigoEvento]);
    useEffect(() => { cargar(); }, [cargar]);

    const setDiseno = (fn) => { setRevision(null); setEditando((e) => ({ ...e, diseno: typeof fn === "function" ? fn(e.diseno) : fn })); };
    const editar = (loc) => { setRevision(null); setEditando({ loc, diseno: disenoInicial(loc.tipo, loc.diseno) }); };
    const verOpciones = (loc) => { setRevision(null); setEditando({ opciones: true, loc }); };
    const verVentas = (loc) => { setRevision(null); setEditando({ ventas: true, loc }); };
    // Quien solo tiene "Ventas y asientos" (vendedores, organizadores) no ve los botones de editar la localidad.
    // "Agregar o quitar sillas y mesas" (evento_sillas): solo "Editar asientos", sin cambiar el tipo ni los boletos por precio
    // (el backend tambien lo verifica). Los dos necesitan el evento asignado al usuario.
    const completo = puedoVer("evento_localidades") || puedoVer("tickets");
    const soloSillas = !completo && puedoVer("evento_sillas");
    const limitado = !completo && (soloSillas || puedoVer("evento_ventas_asientos"));
    const verVentasAsientos = !soloSillas || puedoVer("evento_ventas_asientos");
    const nueva = () => { setRevision(null); setEditando({ nueva: true, nombre: "", descripcion: "", precio: "", comision: "1", diseno: disenoInicial("correlativo", null) }); };
    const cambiarTipo = (tipo) => setDiseno(disenoInicial(tipo, editando.loc ? editando.loc.diseno : null));

    const existentes = editando && editando.loc ? new Set([
        ...((editando.loc.diseno.filas || []).map((f) => `F|${String(f.fila).toUpperCase()}`)),
        ...((editando.loc.diseno.filas || []).flatMap((f) => (f.mesas || []).map((m) => `M|${String(m.mesa).toUpperCase()}`))),
    ]) : new Set();

    const revisar = async () => {
        setOcupado(true);
        try {
            const r = await RevisarDiseno(codigoEvento, editando.loc.id_localidades, limpiarDiseno(editando.diseno));
            if (r?.success || r?.conflictos) setRevision(r); else toast(r?.message || "No se pudo revisar", false);
        } catch (_e) { toast("No se pudo revisar", false); } finally { setOcupado(false); }
    };
    const aplicar = async () => {
        if (!window.confirm(`¿Aplicar los cambios a "${editando.loc.localidad}"? Se modifican los asientos a la venta.`)) return;
        setOcupado(true);
        try {
            const r = await AplicarDiseno(codigoEvento, editando.loc.id_localidades, limpiarDiseno(editando.diseno));
            if (r?.success) {
                toast(r.aplicado ? `Localidad actualizada${r.reenviados ? `: ${r.reenviados} compra(s) reciben otra vez sus boletos con los asientos nuevos` : ""}` : "No había cambios");
                setEditando(null); setRevision(null); cargar();
            }
            else { setRevision(r?.conflictos ? r : null); toast(r?.message || "No se pudo aplicar", false); }
        } catch (_e) { toast("No se pudo aplicar", false); } finally { setOcupado(false); }
    };
    const crear = async () => {
        const e = editando;
        if (!e.nombre.trim()) return toast("Escribe el nombre de la localidad", false);
        if (!(Number(e.precio) >= 0) || e.precio === "") return toast("Escribe el precio", false);
        setOcupado(true);
        try {
            const r = await CrearLocalidadEvento(codigoEvento, { nombre: e.nombre.trim(), descripcion: e.descripcion.trim(), diseno: limpiarDiseno(e.diseno),
                precio_normal: Number(e.precio), comision_boleto: Number(e.comision || 0) });
            if (r?.success) {
                toast(r.enMapa === false
                    ? `Localidad creada, pero el evento no tiene mapa: en la página no se verá (sí en la app de venta)`
                    : `Localidad "${e.nombre.trim()}" creada con ${r.asientos} asientos: ya se vende`, r.enMapa !== false);
                setEditando(null); cargar();
            }
            else toast(r?.message || "No se pudo crear la localidad", false);
        } catch (_e) { toast("No se pudo crear la localidad", false); } finally { setOcupado(false); }
    };

    if (!lista) return <div className="py-3"><small className="text-muted">Cargando localidades…</small></div>;

    return (
        <div className="py-3">
            <Typography variant="h6" className="mb-1">Localidades y asientos del evento</Typography>
            <Typography variant="body2" className="text-muted mb-3">
                Cambia una localidad sin crear otro evento: pasarla de correlativo a filas o mesas (o al revés), agregar filas, mesas o
                sillas, o quitar asientos libres. Los asientos vendidos, reservados o impresos nunca se borran: al cambiar de tipo se
                pasan a los primeros asientos (los de una misma compra juntos en la misma mesa o fila), conservan su compra y su QR,
                y sus boletos se reenvían al correo con el asiento nuevo. Siempre verás el resumen antes de aplicar.
                En «Ventas y asientos» puedes cambiar los asientos de cada compra o numerar las mesas seguidas.
            </Typography>
            {error ? <div className="alert alert-warning py-2">{error}</div> : null}

            {!editando ? (
                <>
                    <div className="table-responsive mb-3">
                        <table className="table table-sm align-middle">
                            <thead><tr><th>Localidad</th><th>Tipo</th><th className="text-end">Asientos</th><th className="text-end">Vendidos / reservados</th><th /></tr></thead>
                            <tbody>
                                {lista.map((l) => (
                                    <tr key={l.id_localidades}>
                                        <td>{l.localidad}</td>
                                        <td>{textoTipo(l.tipo)}{Number(l.diseno && l.diseno.factor) > 1 ? <span className="badge bg-primary ms-1">x{l.diseno.factor}</span> : null}</td>
                                        <td className="text-end">{l.asientos}</td>
                                        <td className="text-end">{l.ocupados}</td>
                                        <td className="text-end text-nowrap">
                                            {!limitado || soloSillas ? (
                                                <button className="btn btn-sm btn-outline-primary" onClick={() => editar(l)}>{soloSillas ? "Agregar o quitar sillas" : "Editar asientos"}</button>
                                            ) : null}
                                            {!limitado ? <>
                                                <button className="btn btn-sm btn-outline-secondary ms-1" onClick={() => verOpciones(l)}>
                                                    Opciones de compra{(l.modalidades || []).filter((m) => m.activo).length ? ` (${(l.modalidades || []).filter((m) => m.activo).length})` : ""}
                                                </button>
                                            </> : null}
                                            {verVentasAsientos ? <button className="btn btn-sm btn-outline-success ms-1" onClick={() => verVentas(l)}>Ventas y asientos</button> : null}
                                        </td>
                                    </tr>
                                ))}
                                {!lista.length ? <tr><td colSpan={5}><small className="text-muted">El evento no tiene localidades.</small></td></tr> : null}
                            </tbody>
                        </table>
                    </div>
                    {!limitado ? <button className="btn btn-sm btn-success" onClick={nueva} disabled={!lista.length}>Nueva localidad</button> : null}
                </>
            ) : editando.ventas ? (
                <VentasLocalidadPanel codigoEvento={codigoEvento} loc={editando.loc} toast={toast} onVolver={() => { setEditando(null); cargar(); }} />
            ) : editando.opciones ? (
                <div className="border rounded p-3">
                    <div className="d-flex align-items-center mb-2 gap-2">
                        <h6 className="mb-0">Opciones de compra · {editando.loc.localidad}</h6>
                        <button className="btn btn-sm btn-link ms-auto" onClick={() => setEditando(null)}>Volver</button>
                    </div>
                    <OpcionesCompra key={`${editando.loc.id_localidades}-${(editando.loc.modalidades || []).length}`} codigoEvento={codigoEvento} loc={editando.loc}
                        disponibles={modalidadesDisponibles} toast={toast} onCambio={() => cargar((datosNuevos) => {
                            const l = datosNuevos.find((x) => x.id_localidades === editando.loc.id_localidades);
                            if (l) setEditando({ opciones: true, loc: l });
                        })} />
                </div>
            ) : (
                <div className="border rounded p-3">
                    <div className="d-flex align-items-center mb-2 gap-2 flex-wrap">
                        <h6 className="mb-0">{editando.nueva ? "Nueva localidad" : `Editar asientos · ${editando.loc.localidad}`}</h6>
                        <button className="btn btn-sm btn-link ms-auto" onClick={() => { setEditando(null); setRevision(null); }}>Volver</button>
                    </div>
                    {editando.nueva ? (
                        <div className="row g-2 mb-3">
                            <div className="col-md-4"><label className="form-label mb-0 small">Nombre</label>
                                <input className="form-control form-control-sm" value={editando.nombre} onChange={(e) => setEditando({ ...editando, nombre: e.target.value })} /></div>
                            <div className="col-md-4"><label className="form-label mb-0 small">Descripción</label>
                                <input className="form-control form-control-sm" value={editando.descripcion} onChange={(e) => setEditando({ ...editando, descripcion: e.target.value })} /></div>
                            <div className="col-md-2"><label className="form-label mb-0 small">Precio $</label>
                                <input type="number" min={0} step="0.01" className="form-control form-control-sm" value={editando.precio} onChange={(e) => setEditando({ ...editando, precio: e.target.value })} /></div>
                            <div className="col-md-2"><label className="form-label mb-0 small">Comisión boleto $</label>
                                <input type="number" min={0} step="0.01" className="form-control form-control-sm" value={editando.comision} onChange={(e) => setEditando({ ...editando, comision: e.target.value })} /></div>
                            <small className="text-muted">Se crea en el mismo espacio del evento y aparece en la lista de localidades de la página. Para dibujarla
                                en el mapa usa Espacios → Diseñar mapa; los demás precios se ajustan en la pestaña Localidades.</small>
                        </div>
                    ) : null}
                    <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
                        <label className="mb-0">Tipo</label>
                        <select className="form-select form-select-sm" style={{ width: 260 }} value={editando.diseno.tipo} onChange={(e) => cambiarTipo(e.target.value)} disabled={soloSillas}>
                            {TIPOS.map((t) => <option key={t.valor} value={t.valor}>{t.texto}</option>)}
                        </select>
                        <label className="mb-0 ms-md-3">Boletos por precio</label>
                        <select className="form-select form-select-sm" style={{ width: 230 }} value={Number(editando.diseno.factor) || 1} disabled={soloSillas}
                            onChange={(e) => setDiseno((d) => ({ ...d, factor: Number(e.target.value) }))}>
                            {FACTORES.map((f) => <option key={f.valor} value={f.valor}>{f.texto}</option>)}
                        </select>
                        {soloSillas ? (
                            <small className="text-muted">Tu usuario puede agregar o quitar sillas, mesas o filas libres. El tipo y los boletos por precio los cambia un administrador.</small>
                        ) : null}
                        {editando.loc && editando.diseno.tipo !== editando.loc.tipo ? (
                            <small className="text-warning">Cambio de tipo: los {editando.loc.ocupados} vendidos/reservados se reubican en los primeros asientos (los de una misma compra juntos) y las compras pagadas reciben otra vez sus boletos al correo, con el mismo QR.</small>
                        ) : null}
                    </div>
                    {Number(editando.diseno.factor) > 1 ? (
                        <div className="alert alert-info py-2">
                            {editando.diseno.tipo === "correlativo"
                                ? <>Cada precio da <b>{editando.diseno.factor} entradas</b>.</>
                                : <>Se venden de <b>{editando.diseno.factor} en {editando.diseno.factor} sillas en la misma {editando.diseno.tipo === "mesa" ? "mesa" : "fila"}</b> por un precio
                                    (en la página y en la app de venta).</>}
                            {" "}Cada entrada tiene su QR.
                            {gruposIncompletos(editando.diseno).length ? (
                                <div className="text-danger mt-1">
                                    ⚠ No se pueden vender completas: {gruposIncompletos(editando.diseno).join(", ")} (sus sillas no son múltiplo de {editando.diseno.factor}).
                                </div>
                            ) : null}
                        </div>
                    ) : null}
                    <EditorDiseno diseno={editando.diseno} setDiseno={setDiseno} existentes={editando.nueva ? null : existentes} />
                    <div className="mt-2"><small className="text-muted">Total: {totalAsientos(editando.diseno)} asientos</small></div>
                    <Revision r={revision} />
                    <div className="d-flex gap-2 mt-2">
                        {editando.nueva ? (
                            <button className="btn btn-sm btn-success" disabled={ocupado} onClick={crear}>{ocupado ? "Creando..." : "Crear localidad"}</button>
                        ) : (
                            <>
                                <button className="btn btn-sm btn-outline-primary" disabled={ocupado} onClick={revisar}>{ocupado ? "Revisando..." : "Revisar cambios"}</button>
                                <button className="btn btn-sm btn-success" onClick={aplicar}
                                    disabled={ocupado || !revision || (revision.conflictos && revision.conflictos.length > 0)}>Aplicar cambios</button>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default LocalidadesAsientosPanel;
