import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AsignarAsientosCompra, RenumerarMesas, VentasDeLocalidad } from "utils/LocalidadesEventoQuery";

/* Evento -> Localidades y asientos -> "Ventas y asientos" de una localidad:
   - Compras con sus boletos y asientos; "Cambiar asientos" para elegir otras sillas en el mapa.
   - Localidades de mesas: numerar las mesas seguidas (A1..A10 en la fila A, A11..A20 en la fila B...).
   Los boletos conservan su QR (es del asiento vendido, que solo cambia de lugar) y, al guardar, el correo de las
   compras pagadas se reenvia solo con los asientos nuevos. */

const numeroDe = (a) => {
    const m = String(a.silla ?? "").match(/(\d+)\s*$/);
    return m ? m[1] : String(a.current ?? "");
};
const mostrarMesa = (m) => String(m || "").split("__")[0];

// Asientos agrupados como en el mapa: [{ titulo, grupos: [{ titulo, asientos }] }]
export function agruparAsientos(asientos, tipo) {
    const orden = (a, b) => String(a).localeCompare(String(b), "es", { numeric: true, sensitivity: "base" });
    const porNumero = (a, b) => Number(numeroDe(a)) - Number(numeroDe(b));
    if (tipo === "correlativo") return [{ titulo: "", grupos: [{ titulo: "", asientos: [...asientos].sort(porNumero) }] }];
    const filas = new Map();
    for (const a of asientos) {
        const f = String(a.fila ?? "");
        if (!filas.has(f)) filas.set(f, new Map());
        const g = tipo === "mesa" ? String(a.mesa ?? "") : "";
        if (!filas.get(f).has(g)) filas.get(f).set(g, []);
        filas.get(f).get(g).push(a);
    }
    return [...filas.keys()].sort(orden).map((f) => ({
        titulo: `Fila ${f}`,
        grupos: [...filas.get(f).keys()].sort(orden).map((g) => ({ titulo: g ? `Mesa ${mostrarMesa(g)}` : "", asientos: filas.get(f).get(g).sort(porNumero) })),
    }));
}

const estiloSilla = (estado) => ({
    minWidth: 34, padding: "2px 6px", margin: 2, fontSize: 12, borderRadius: 6, border: "1px solid transparent",
    ...(estado === "elegido" ? { background: "#0d6efd", color: "#fff" }
        : estado === "ocupado" ? { background: "#dc3545", color: "#fff", opacity: 0.55, cursor: "not-allowed" }
            : { background: "#198754", color: "#fff" }),
});

function SelectorAsientos({ datos, compra, onGuardar, onCancelar, guardando }) {
    const [elegidos, setElegidos] = useState(() => new Set(compra.asientos));
    const necesarios = compra.asientos.length;
    const grupos = useMemo(() => agruparAsientos(datos.asientos, datos.tipo), [datos]);
    const deLaCompra = useMemo(() => new Set(compra.asientos), [compra]);
    const alternar = (a) => {
        setElegidos((prev) => {
            const n = new Set(prev);
            if (n.has(a.id)) n.delete(a.id);
            else if (n.size < necesarios) n.add(a.id);
            return n;
        });
    };
    const factor = Number(datos.factor) || 1;
    return (
        <div className="border rounded p-2 mb-3">
            <div className="d-flex align-items-center gap-2 flex-wrap mb-2">
                <b>Compra {compra.id} · {compra.nombre || compra.cedula}</b>
                <span>Elegidos {elegidos.size} de {necesarios}</span>
                <span className="ms-auto d-flex gap-2">
                    <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setElegidos(new Set())}>Quitar todos</button>
                    <button type="button" className="btn btn-sm btn-secondary" onClick={onCancelar} disabled={guardando}>Cancelar</button>
                    <button type="button" className="btn btn-sm btn-primary" disabled={guardando || elegidos.size !== necesarios}
                        onClick={() => onGuardar([...elegidos])}>{guardando ? "Guardando…" : "Guardar y reenviar boletos"}</button>
                </span>
            </div>
            <small className="text-muted d-block mb-2">
                Toca los asientos que quieres para esta compra (azul = elegido, verde = libre, rojo = de otra compra).
                {factor > 1 && datos.tipo !== "correlativo" ? ` Es x${factor}: elige de ${factor} en ${factor} en la misma ${datos.tipo === "mesa" ? "mesa" : "fila"}.` : ""}
            </small>
            <div style={{ maxHeight: 420, overflow: "auto" }}>
                {grupos.map((f, i) => (
                    <div key={i} className="mb-2">
                        {f.titulo ? <div className="fw-bold small">{f.titulo}</div> : null}
                        <div className="d-flex flex-wrap">
                            {f.grupos.map((g, j) => (
                                <div key={j} className="me-3 mb-1">
                                    {g.titulo ? <div className="small text-muted">{g.titulo}</div> : null}
                                    <div className="d-flex flex-wrap" style={{ maxWidth: datos.tipo === "mesa" ? 220 : "none" }}>
                                        {g.asientos.map((a) => {
                                            const estado = elegidos.has(a.id) ? "elegido" : (a.ocupado && !deLaCompra.has(a.id)) ? "ocupado" : "libre";
                                            return (
                                                <button key={a.id} type="button" title={a.etiqueta} style={estiloSilla(estado)}
                                                    disabled={estado === "ocupado"} onClick={() => alternar(a)}>{numeroDe(a)}</button>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default function VentasLocalidadPanel({ codigoEvento, loc, onVolver, toast }) {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState("");
    const [buscar, setBuscar] = useState("");
    const [cambiando, setCambiando] = useState(null); // compra
    const [guardando, setGuardando] = useState(false);
    const [numeracion, setNumeracion] = useState({ letra: "A", inicio: 1 });
    const [revision, setRevision] = useState(null);

    const cargar = useCallback(() => {
        setError("");
        VentasDeLocalidad(codigoEvento, loc.id_localidades)
            .then((r) => { if (r?.success) setDatos(r); else setError(r?.message || "No se pudieron cargar las ventas"); })
            .catch(() => setError("No se pudieron cargar las ventas"));
    }, [codigoEvento, loc.id_localidades]);
    useEffect(() => { cargar(); }, [cargar]);

    const etiquetas = useMemo(() => new Map((datos?.asientos || []).map((a) => [a.id, a.etiqueta])), [datos]);
    const compras = useMemo(() => {
        const t = buscar.trim().toLowerCase();
        return (datos?.compras || []).filter((c) => !t || String(c.id).includes(t) || String(c.cedula).includes(t) || String(c.nombre).toLowerCase().includes(t));
    }, [datos, buscar]);

    const guardarAsientos = async (ids) => {
        setGuardando(true);
        try {
            const r = await AsignarAsientosCompra(codigoEvento, loc.id_localidades, cambiando.id, ids);
            if (r?.success) {
                toast(r.movidos
                    ? `Asientos cambiados${r.reenviado ? ": los boletos se reenvían al correo con el mismo QR" : " (la compra no está pagada: no se reenvía)"}`
                    : "No había cambios");
                setCambiando(null);
                cargar();
            } else toast(r?.message || "No se pudieron cambiar los asientos", false);
        } catch (_e) { toast("No se pudieron cambiar los asientos", false); } finally { setGuardando(false); }
    };
    const revisarNumeracion = async () => {
        setGuardando(true);
        try {
            const r = await RenumerarMesas(codigoEvento, loc.id_localidades, numeracion, false);
            if (r?.success) setRevision(r); else toast(r?.message || "No se pudo revisar", false);
        } catch (_e) { toast("No se pudo revisar", false); } finally { setGuardando(false); }
    };
    const aplicarNumeracion = async () => {
        const otros = (revision.otrosEventos || []).length ? ` Esta localidad también la usan los eventos ${revision.otrosEventos.join(", ")}: cambia en todos.` : "";
        if (!window.confirm(`¿Renumerar las mesas de "${loc.localidad}"? ${revision.compras} compra(s) cambian de mesa y se les reenvían los boletos.${otros}`)) return;
        setGuardando(true);
        try {
            const r = await RenumerarMesas(codigoEvento, loc.id_localidades, numeracion, true);
            if (r?.success) {
                toast(`Mesas renumeradas: ${r.renombradas} mesas${r.reenviados ? `, ${r.reenviados} compra(s) reenviadas al correo` : ""}`);
                setRevision(null);
                cargar();
            } else toast(r?.message || "No se pudo renumerar", false);
        } catch (_e) { toast("No se pudo renumerar", false); } finally { setGuardando(false); }
    };

    return (
        <div className="border rounded p-3">
            <div className="d-flex align-items-center mb-2 gap-2">
                <h6 className="mb-0">Ventas y asientos · {loc.localidad}</h6>
                <button className="btn btn-sm btn-link ms-auto" onClick={onVolver}>Volver</button>
            </div>
            <small className="text-muted d-block mb-3">
                Cambia los asientos de una compra o el nombre de las mesas. Cada boleto conserva su mismo código QR y, al guardar,
                se reenvía solo al correo del comprador (compras pagadas) con los asientos nuevos.
            </small>
            {error ? <div className="alert alert-warning py-2">{error}</div> : null}
            {!datos ? (!error ? <small className="text-muted">Cargando ventas…</small> : null) : (
                <>
                    {(datos.otrosEventos || []).length ? (
                        <div className="alert alert-info py-2">Esta localidad también la usan los eventos {datos.otrosEventos.join(", ")}: comparten los mismos asientos.</div>
                    ) : null}

                    {datos.tipo === "mesa" && !cambiando ? (
                        <div className="border rounded p-2 mb-3">
                            <b>Numerar las mesas seguidas</b>
                            <small className="text-muted d-block mb-2">
                                Una sola letra y el número sigue de una fila a la otra (fila A: A1…A10, fila B: A11…A20). La fila de cada mesa no cambia.
                            </small>
                            <div className="d-flex align-items-center gap-2 flex-wrap">
                                <span>Letra</span>
                                <input className="form-control form-control-sm" style={{ width: 70 }} maxLength={5} value={numeracion.letra}
                                    onChange={(e) => { setRevision(null); setNumeracion((n) => ({ ...n, letra: e.target.value.toUpperCase() })); }} />
                                <span>Primera mesa</span>
                                <input type="number" min={1} className="form-control form-control-sm" style={{ width: 90 }} value={numeracion.inicio}
                                    onChange={(e) => { setRevision(null); setNumeracion((n) => ({ ...n, inicio: e.target.value })); }} />
                                <button type="button" className="btn btn-sm btn-outline-primary" disabled={guardando} onClick={revisarNumeracion}>Revisar</button>
                                {revision ? (
                                    <button type="button" className="btn btn-sm btn-primary" disabled={guardando || !(revision.renombradas || revision.desactualizados)} onClick={aplicarNumeracion}>
                                        Aplicar y reenviar boletos
                                    </button>
                                ) : null}
                            </div>
                            {revision ? (
                                <div className="mt-2 small">
                                    {revision.renombradas
                                        ? <>Cambian {revision.renombradas} de {revision.mesas} mesas ({revision.asientos} asientos). </>
                                        : <>Las mesas ya tienen esos nombres. </>}
                                    {revision.desactualizados ? <>{revision.desactualizados} boleto(s) vendidos dicen otro asiento que el suyo: se corrigen. </> : null}
                                    {revision.compras ? <>{revision.compras} compra(s) reciben otra vez sus boletos.</> : (!revision.renombradas ? <>No hay nada que cambiar.</> : null)}
                                    <div className="text-muted mt-1">
                                        {revision.nombres.filter((x) => x.de !== x.a).slice(0, 40).map((x) => `${mostrarMesa(x.de)} → ${mostrarMesa(x.a)}`).join(" · ")}
                                        {revision.renombradas > 40 ? " …" : ""}
                                    </div>
                                </div>
                            ) : null}
                        </div>
                    ) : null}

                    {cambiando ? (
                        <SelectorAsientos datos={datos} compra={cambiando} guardando={guardando} onGuardar={guardarAsientos} onCancelar={() => setCambiando(null)} />
                    ) : null}

                    <div className="d-flex align-items-center gap-2 mb-2">
                        <b>Compras ({(datos.compras || []).length})</b>
                        <input className="form-control form-control-sm ms-auto" style={{ maxWidth: 260 }} placeholder="Buscar por nombre, cédula o compra"
                            value={buscar} onChange={(e) => setBuscar(e.target.value)} />
                    </div>
                    <div className="table-responsive" style={{ maxHeight: 480 }}>
                        <table className="table table-sm align-middle">
                            <thead><tr><th>Compra</th><th>Cliente</th><th>Cédula</th><th className="text-end">Boletos</th><th>Asientos</th><th>Pago</th><th /></tr></thead>
                            <tbody>
                                {compras.map((c) => (
                                    <tr key={c.id}>
                                        <td>{c.id}</td>
                                        <td>{c.nombre || "—"}</td>
                                        <td>{c.cedula}</td>
                                        <td className="text-end">{c.asientos.length}</td>
                                        <td><small>{c.asientos.map((id) => etiquetas.get(id)).filter(Boolean).join(", ")}</small></td>
                                        <td><small>{c.estado_pago}</small></td>
                                        <td className="text-end">
                                            {datos.tipo !== "correlativo" ? (
                                                <button className="btn btn-sm btn-outline-primary" disabled={!!cambiando}
                                                    onClick={() => { setCambiando(c); window.scrollTo && window.scrollTo(0, 0); }}>Cambiar asientos</button>
                                            ) : null}
                                        </td>
                                    </tr>
                                ))}
                                {!compras.length ? <tr><td colSpan={7}><small className="text-muted">No hay compras en esta localidad.</small></td></tr> : null}
                            </tbody>
                        </table>
                    </div>
                    {datos.tipo === "correlativo" ? (
                        <small className="text-muted d-block">
                            Es correlativa (sin asientos numerados). Para pasarla a filas o mesas usa «Editar asientos»: los boletos de cada compra
                            quedan juntos en la misma mesa o fila, se reenvían al correo y luego puedes ajustarlos aquí.
                        </small>
                    ) : null}
                </>
            )}
        </div>
    );
}
