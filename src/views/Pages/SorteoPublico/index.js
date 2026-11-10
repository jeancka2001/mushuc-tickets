import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { SacarNumero, SorteoPublico, SorteosActivos, mensajeSorteo } from "utils/SorteoQuery";
import { casillasDe, casillasVacias, estadoCasillas, retardoCasilla } from "./casino";
import "./sorteo.css";

/* Pagina publica del sorteo: /sorteo/<codigoEvento> (y /sorteo = lista de sorteos en curso).
   El numero lo elige el servidor al pulsar el boton; aqui solo se muestra con el efecto de casino.
   Solo quien tiene sesion de administrador (con acceso al sorteo del evento) ve el boton. */

const REFRESCO_MS = 10000;
const quiereMenosMovimiento = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (_e) { return false; } };

const fechaLarga = (fecha, hora) => {
    const d = fecha ? new Date(`${String(fecha).slice(0, 10)}T00:00:00`) : null;
    if (!d || isNaN(d.getTime())) return "";
    const dia = d.toLocaleDateString("es-EC", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    return hora ? `${dia} · ${String(hora).slice(0, 5)}` : dia;
};

function Encabezado({ evento, premio }) {
    return (
        <header className="srt-hero">
            {evento?.imagen ? <div className="srt-hero__fondo" style={{ backgroundImage: `url(${evento.imagen})` }} aria-hidden="true" /> : null}
            <div className="srt-hero__contenido">
                {evento?.imagen ? <img className="srt-hero__afiche" src={evento.imagen} alt={evento.nombre || "Evento"} /> : null}
                <div className="srt-hero__texto">
                    <p className="srt-sobretitulo">Sorteo oficial</p>
                    <h1 className="srt-titulo">{evento?.nombre || "Sorteo"}</h1>
                    <p className="srt-detalle">{[evento?.lugar, evento?.ciudad].filter(Boolean).join(" · ")}</p>
                    <p className="srt-detalle">{fechaLarga(evento?.fecha, evento?.hora)}</p>
                    {premio ? <p className="srt-premio"><span>Premio</span>{premio}</p> : null}
                </div>
            </div>
        </header>
    );
}

function ListaSorteos() {
    const [lista, setLista] = useState(null);
    useEffect(() => { SorteosActivos().then((r) => setLista(r?.data || [])).catch(() => setLista([])); }, []);
    return (
        <div className="srt-pagina">
            <div className="srt-lista">
                <p className="srt-sobretitulo">T-ickets</p>
                <h1 className="srt-titulo">Sorteos en curso</h1>
                {lista === null ? <p className="srt-detalle">Cargando…</p> : null}
                {lista && !lista.length ? <p className="srt-detalle">Por ahora no hay sorteos activos.</p> : null}
                <div className="srt-tarjetas">
                    {(lista || []).map((e) => (
                        <Link key={e.codigoEvento} to={`/sorteo/${e.codigoEvento}`} className="srt-tarjeta">
                            {e.imagen ? <img src={e.imagen} alt="" /> : null}
                            <div><strong>{e.nombre}</strong><span>{[e.lugar, e.ciudad].filter(Boolean).join(" · ")}</span></div>
                        </Link>
                    ))}
                </div>
            </div>
        </div>
    );
}

function SorteoDelEvento({ codigoEvento }) {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState("");
    const [resultados, setResultados] = useState([]);
    const [quedan, setQuedan] = useState(null);
    const [casillas, setCasillas] = useState(null);
    const [fijadas, setFijadas] = useState(0);
    const [girando, setGirando] = useState(false);
    const [aviso, setAviso] = useState(null);
    const [errorSacar, setErrorSacar] = useState("");
    const temporizadores = useRef([]);
    const ocupado = useRef(false);

    const limpiar = () => { temporizadores.current.forEach((t) => { clearTimeout(t); clearInterval(t); }); temporizadores.current = []; };
    useEffect(() => limpiar, []);

    const cargar = useCallback(async () => {
        try {
            const r = await SorteoPublico(codigoEvento);
            if (!r?.success) { setError(r?.message || "No se pudo cargar el sorteo"); return; }
            setError("");
            setDatos((previo) => ({ ...(previo || {}), ...r }));
            if (!ocupado.current) { setResultados(r.resultados || []); setQuedan(r.quedan ?? null); }
        } catch (err) {
            setError(mensajeSorteo(err, "No se pudo cargar el sorteo"));
        }
    }, [codigoEvento]);

    useEffect(() => {
        cargar();
        const t = setInterval(() => { if (!ocupado.current && document.visibilityState !== "hidden") cargar(); }, REFRESCO_MS);
        return () => clearInterval(t);
    }, [cargar]);

    const digitos = datos?.digitos || 6;
    const tablero = casillas || casillasVacias(digitos);

    // Muestra el numero casilla por casilla, de izquierda a derecha, con las demas girando
    const revelar = (resultado) => new Promise((resolve) => {
        const meta = casillasDe(resultado.numero, digitos);
        setCasillas(meta);
        if (quiereMenosMovimiento()) { setFijadas(meta.length); resolve(); return; }
        setFijadas(0);
        let fijas = 0;
        const giro = setInterval(() => setCasillas(estadoCasillas(meta, fijas, Math.random)), 70);
        temporizadores.current.push(giro);
        meta.forEach((_c, i) => {
            temporizadores.current.push(setTimeout(() => {
                fijas = i + 1;
                setFijadas(fijas);
                setCasillas(estadoCasillas(meta, fijas, Math.random));
                if (fijas === meta.length) { clearInterval(giro); resolve(); }
            }, retardoCasilla(i, meta.length)));
        });
    });

    const sortear = async () => {
        if (ocupado.current) return;
        ocupado.current = true;
        setGirando(true); setAviso(null); setErrorSacar("");
        try {
            const r = await SacarNumero(codigoEvento);
            if (!r?.success) { setErrorSacar(r?.message || "No se pudo sacar el número"); return; }
            await revelar(r.resultado);
            setAviso(r.resultado);
            setResultados((prev) => [...prev.filter((x) => x.id !== r.resultado.id), r.resultado]);
            setQuedan(r.quedan);
        } catch (err) {
            setErrorSacar(mensajeSorteo(err, "No se pudo sacar el número"));
        } finally {
            ocupado.current = false;
            setGirando(false);
        }
    };

    if (error && !datos) return <div className="srt-pagina"><div className="srt-lista"><h1 className="srt-titulo">Sorteo</h1><p className="srt-detalle">{error}</p><Link className="srt-enlace" to="/sorteo">Ver sorteos en curso</Link></div></div>;
    if (!datos) return <div className="srt-pagina"><div className="srt-lista"><p className="srt-detalle">Cargando sorteo…</p></div></div>;
    if (!datos.activo) {
        return (
            <div className="srt-pagina">
                <Encabezado evento={datos.evento} />
                <main className="srt-cuerpo"><p className="srt-vacio">El sorteo de este evento todavía no está activo.</p></main>
            </div>
        );
    }

    const vendidoSolo = datos.config?.modo === "vendidos";
    const ordenados = [...resultados].sort((a, b) => b.ronda - a.ronda);
    const sinNumeros = quedan === 0;

    return (
        <div className="srt-pagina">
            <Encabezado evento={datos.evento} premio={datos.config?.premio} />
            <main className="srt-cuerpo">
                <section className="srt-escenario" aria-live="polite">
                    <p className="srt-etiqueta">{datos.config?.campo === "codigo" ? "Número del código" : "Número de boleto"}</p>
                    <div className={`srt-tablero${girando ? " srt-tablero--gira" : ""}`} role="img" aria-label={`Número: ${casillas ? casillas.join("") : "aún sin sacar"}`}>
                        {tablero.map((c, i) => (
                            <span key={i} className={`srt-casilla${casillas && i < fijadas ? " srt-casilla--fija" : ""}${c === "-" ? " srt-casilla--vacia" : ""}`}>{c === " " ? " " : c}</span>
                        ))}
                    </div>

                    <div className="srt-mensaje" role="status">
                        {aviso && !girando && aviso.tipo === "ganador" ? (
                            <div className="srt-ganador"><span>¡Tenemos ganador!</span><strong>{aviso.ganador}</strong></div>
                        ) : null}
                        {aviso && !girando && aviso.tipo === "vacio" ? (
                            <div className="srt-vacio-aviso">El boleto <strong>{aviso.numero}</strong> no se vendió. Se vuelve a sortear.</div>
                        ) : null}
                        {girando ? <div className="srt-girando">Sacando número…</div> : null}
                        {errorSacar ? <div className="srt-error">{errorSacar}</div> : null}
                    </div>

                    {datos.puedeSortear ? (
                        <button type="button" className="srt-boton" onClick={sortear} disabled={girando || sinNumeros}>
                            {sinNumeros ? "No quedan números" : girando ? "Sorteando…" : resultados.length ? "Sacar otro número" : "Sacar un número"}
                        </button>
                    ) : (
                        <p className="srt-nota">Solo el organizador puede sacar los números. <Link className="srt-enlace" to="/auth/login">Iniciar sesión</Link></p>
                    )}
                    <p className="srt-nota">
                        {vendidoSolo ? "Participan únicamente los boletos vendidos." : "Participan todos los boletos, vendidos y sin vender."}
                        {quedan !== null ? ` Quedan ${quedan} por salir.` : ""}
                    </p>
                </section>

                <section className="srt-historial">
                    <h2>Números que han salido</h2>
                    {!ordenados.length ? <p className="srt-vacio">Todavía no ha salido ningún número.</p> : (
                        <ol>
                            {ordenados.map((r) => (
                                <li key={r.id} className={r.tipo === "ganador" ? "srt-fila srt-fila--ganador" : "srt-fila"}>
                                    <span className="srt-fila__ronda">{r.ronda}</span>
                                    <span className="srt-fila__numero">{r.numero}</span>
                                    <span className="srt-fila__quien">
                                        {r.tipo === "ganador" ? <strong>{r.ganador}</strong> : <em>No vendido</em>}
                                        {r.localidad ? <small>{r.localidad}</small> : null}
                                    </span>
                                </li>
                            ))}
                        </ol>
                    )}
                </section>
            </main>
        </div>
    );
}

export default function SorteoPagina() {
    const { codigoEvento } = useParams();
    return codigoEvento ? <SorteoDelEvento key={codigoEvento} codigoEvento={String(codigoEvento).toUpperCase()} /> : <ListaSorteos />;
}
