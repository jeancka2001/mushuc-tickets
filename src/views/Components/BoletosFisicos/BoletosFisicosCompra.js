import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import useEnvioCodigoFisico from "hook/useEnvioCodigoFisico";
import { AsignarBoletosFisicosCompra, BoletosFisicosDeCompra, QuitarBoletoFisicoCompra } from "utils/BoletosFisicosQuery";

/* Detalle de la orden -> "Boletos fisicos": sincroniza los boletos DIGITALES de una compra ya hecha
   (cualquier metodo de pago) con boletos FISICOS impresos. Cada codigo escaneado se asigna al boleto
   elegido o al siguiente que no tiene fisico; su QR pasa a ser el del boleto impreso. */
export default function BoletosFisicosCompra({ idCompra }) {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState(null);
    const [texto, setTexto] = useState("");
    const [destino, setDestino] = useState(null); // id_localidades_items elegido (null = siguiente libre)
    const [elegirSeccion, setElegirSeccion] = useState(null); // { codigo, idItem, secciones }
    const [aviso, setAviso] = useState(null);
    const [ocupado, setOcupado] = useState(false);
    const [camara, setCamara] = useState(false);
    const scannerRef = useRef(null);

    const cargar = async () => {
        try {
            const r = await BoletosFisicosDeCompra(idCompra);
            if (r?.success) { setDatos(r); setError(null); } else setError(r?.message || "No se pudieron cargar los boletos");
        } catch (e) {
            setError(e?.response?.status === 403 ? "Tu usuario no puede asignar boletos físicos" : "No se pudieron cargar los boletos");
        }
    };
    useEffect(() => { if (idCompra) cargar(); }, [idCompra]);

    const libres = (datos?.asientos || []).filter((a) => !a.codigo_barras);
    const lleno = !!datos && libres.length === 0;

    const asignar = async (crudo, seccion) => {
        const codigo = String(crudo || "").trim();
        setTexto("");
        if (!codigo || !datos) return;
        setOcupado(true);
        try {
            const idItem = destino && libres.some((a) => a.id_localidades_items === destino) ? destino : undefined;
            const r = await AsignarBoletosFisicosCompra(idCompra, [{ codigo_barras: codigo, ...(seccion ? { seccion } : {}), ...(idItem ? { id_localidades_items: idItem } : {}) }]);
            const res = r?.resultados?.[0];
            if (res?.ok) {
                setAviso({ tipo: "success", texto: `${codigo} asignado${res.seccion ? ` (${res.seccion})` : ""}` });
                setElegirSeccion(null);
                setDestino(null);
            } else if (res?.secciones?.length) {
                setElegirSeccion({ codigo, secciones: res.secciones });
            } else {
                setAviso({ tipo: "danger", texto: `${codigo}: ${res?.message || r?.message || "no se pudo asignar"}` });
            }
            await cargar();
        } catch (_e) {
            setAviso({ tipo: "danger", texto: "No se pudo asignar el boleto" });
        } finally {
            setOcupado(false);
        }
    };
    const { registrarTecleo, automatica, cambiarAutomatica, segundosManual } = useEnvioCodigoFisico({ valor: texto, activo: !lleno && !ocupado, enviar: asignar });

    const quitar = async (a) => {
        if (!window.confirm(`¿Quitar el boleto físico ${a.codigo_barras}? El boleto digital vuelve a tener su QR original.`)) return;
        try {
            const r = await QuitarBoletoFisicoCompra(idCompra, a.id_localidades_items);
            setAviso(r?.success ? { tipo: "success", texto: `${a.codigo_barras} quitado` } : { tipo: "danger", texto: r?.message || "No se pudo quitar" });
            await cargar();
        } catch (_e) {
            setAviso({ tipo: "danger", texto: "No se pudo quitar el boleto físico" });
        }
    };

    useEffect(() => {
        if (!camara) return undefined;
        const scanner = new Html5Qrcode("lector-fisico-orden");
        scannerRef.current = scanner;
        scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: 250 },
            (leido) => { asignar(leido); setCamara(false); }, () => { /* sigue intentando */ })
            .catch(() => { setAviso({ tipo: "danger", texto: "No se pudo abrir la cámara" }); setCamara(false); });
        return () => {
            scannerRef.current?.stop().then(() => scannerRef.current?.clear()).catch(() => {});
            scannerRef.current = null;
        };
    }, [camara]);

    if (error) return <div className="alert alert-warning mt-3">{error}</div>;
    if (!datos) return <p className="text-muted mt-3">Cargando boletos…</p>;
    if (!datos.total) return <div className="alert alert-info mt-3">Esta compra todavía no tiene boletos (asientos) asignados.</div>;

    return (
        <div className="mt-3">
            <p className="mb-2">
                <strong>{datos.con_fisico} de {datos.total}</strong> boleto(s) con físico.{" "}
                <small className="text-muted">Al asignar un físico, su código pasa a ser el QR del boleto (vale en la puerta). Si lo quitas, vuelve el QR digital.</small>
            </p>

            {!lleno ? (
                <div className="mb-3">
                    <div className="d-flex gap-2 align-items-center flex-wrap">
                        <input className="form-control" style={{ maxWidth: 280 }} type="text" value={texto} disabled={ocupado}
                            placeholder="código del boleto físico"
                            onChange={(e) => { registrarTecleo(e.target.value); setTexto(e.target.value); }}
                            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); asignar(texto); } }} />
                        <button type="button" className="btn btn-primary" disabled={ocupado || !texto.trim()} onClick={() => asignar(texto)}>
                            <i className="fa fa-search" /> Buscar y asignar
                        </button>
                        <button type="button" className="btn btn-outline-primary" onClick={() => setCamara((v) => !v)} title="Escanear con la cámara">
                            <i className="fa fa-camera" />
                        </button>
                        <small className="text-muted">
                            Se asigna a: <b>{destino ? (() => { const a = libres.find((x) => x.id_localidades_items === destino); return a ? `${a.localidad || "Localidad"} · ${a.current || a.silla || a.id_localidades_items}` : "el siguiente libre"; })() : "el siguiente boleto libre"}</b>
                        </small>
                    </div>
                    <div className="form-check mt-1">
                        <input className="form-check-input" type="checkbox" id="fisico-orden-auto" checked={automatica} onChange={(e) => cambiarAutomatica(e.target.checked)} />
                        <label className="form-check-label" htmlFor="fisico-orden-auto" style={{ fontSize: "0.85em" }}>
                            Buscar solo al dejar de escribir {segundosManual} s (el lector de código siempre busca al instante)
                        </label>
                    </div>
                    <div className={camara ? "mt-2" : "d-none"}>
                        <div id="lector-fisico-orden" style={{ width: "100%", maxWidth: 320 }} />
                        {camara && <button type="button" className="btn btn-sm btn-outline-secondary mt-2" onClick={() => setCamara(false)}>Cancelar escaneo</button>}
                    </div>
                </div>
            ) : (
                <div className="alert alert-success py-2">Todos los boletos de esta compra tienen su boleto físico.</div>
            )}

            {elegirSeccion && (
                <div className="alert alert-warning py-2">
                    El código <b>{elegirSeccion.codigo}</b> existe en varias secciones. Elige cuál es:{" "}
                    {elegirSeccion.secciones.map((s) => (
                        <button key={s.seccion} type="button" className="btn btn-sm btn-warning ms-1" disabled={s.estado !== "Disponible" || ocupado}
                            onClick={() => asignar(elegirSeccion.codigo, s.seccion)}>
                            {s.seccion}{s.estado !== "Disponible" ? ` (${s.estado})` : ""}
                        </button>
                    ))}
                    <button type="button" className="btn btn-sm btn-link" onClick={() => setElegirSeccion(null)}>Cancelar</button>
                </div>
            )}
            {aviso && <div className={`alert alert-${aviso.tipo} py-1 px-2`} style={{ fontSize: "0.9em" }}>{aviso.texto}</div>}

            <div className="table-responsive">
                <table className="table table-sm align-middle">
                    <thead>
                        <tr><th>#</th><th>Localidad</th><th>Boleto</th><th>Boleto físico</th><th></th></tr>
                    </thead>
                    <tbody>
                        {datos.asientos.map((a, i) => (
                            <tr key={a.id_localidades_items} className={destino === a.id_localidades_items ? "table-primary" : ""}>
                                <td>{i + 1}</td>
                                <td>{a.localidad || a.id_localidades}</td>
                                <td>{a.current || a.silla || "—"}</td>
                                <td>{a.codigo_barras ? <span className="badge bg-success">{a.codigo_barras}{a.seccion ? ` · ${a.seccion}` : ""}</span> : <span className="text-muted">Sin físico</span>}</td>
                                <td className="text-end">
                                    {a.codigo_barras ? (
                                        <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => quitar(a)}>Quitar</button>
                                    ) : (
                                        <button type="button" className={`btn btn-sm ${destino === a.id_localidades_items ? "btn-primary" : "btn-outline-primary"}`}
                                            onClick={() => setDestino(destino === a.id_localidades_items ? null : a.id_localidades_items)}>
                                            {destino === a.id_localidades_items ? "Asignando aquí" : "Asignar aquí"}
                                        </button>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {datos.sin_asiento?.length > 0 && (
                <small className="text-muted">
                    Físicos de esta compra sin boleto asociado (ventas anteriores): {datos.sin_asiento.map((s) => s.codigo_barras).join(", ")}
                </small>
            )}
        </div>
    );
}
