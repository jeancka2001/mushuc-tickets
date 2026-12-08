import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Loginadmin } from "utils/Querypanel";
import { getUsuario, setDatosUser } from "utils/DatosUsuarioLocalStorag";
import { SacarNumero, SorteoPublico, SorteosActivos, mensajeSorteo } from "utils/SorteoQuery";
import { caracterAlAzar, casillasDeRonda, duracionGiro, juegoDeCaracteres, ponerDigito } from "./casino";
import "./sorteo.css";

/* Pagina publica del sorteo: /sorteo/<codigoEvento> (y /sorteo = lista de sorteos en curso).
   Cada pulsacion del boton saca UN digito del numero ganador: la ficha grande gira, cae el digito y se coloca en su casilla
   (|2|6| | | |). El servidor decide el numero; aqui solo se muestra. La pagina solo muestra el boleto ganador: sin listas ni cantidades. */

const REFRESCO_MS = 10000;
const PAUSA_ANTES_DE_COLOCAR = 700;
const quiereMenosMovimiento = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (_e) { return false; } };
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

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
                <p className="srt-sobretitulo">Mushuc Ticket</p>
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

// Acceso del organizador: solo quien sortea necesita entrar. Es la misma sesion del panel.
function AccesoOrganizador({ onEntro }) {
    const [abierto, setAbierto] = useState(false);
    const [usuario, setUsuario] = useState("");
    const [clave, setClave] = useState("");
    const [cargando, setCargando] = useState(false);
    const [error, setError] = useState("");
    const entrar = async (e) => {
        e.preventDefault();
        setCargando(true); setError("");
        try {
            const r = await Loginadmin({ username: usuario.trim(), password: clave.trim() });
            if (!r?.success || !r.token) { setError("Usuario o contraseña incorrectos."); return; }
            setDatosUser(r.token);
            onEntro();
        } catch (_err) {
            setError("No se pudo iniciar sesión. Intenta de nuevo.");
        } finally {
            setCargando(false);
        }
    };
    if (!abierto) return <button type="button" className="srt-boton" onClick={() => setAbierto(true)}>Iniciar sesión para sortear</button>;
    return (
        <form className="srt-acceso" onSubmit={entrar}>
            <label>Usuario<input value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" autoFocus /></label>
            <label>Contraseña<input type="password" value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="current-password" /></label>
            {error ? <p className="srt-error" role="alert">{error}</p> : null}
            <button type="submit" className="srt-boton" disabled={cargando || !usuario.trim() || !clave.trim()}>{cargando ? "Entrando…" : "Entrar"}</button>
        </form>
    );
}

function SorteoDelEvento({ codigoEvento }) {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState("");
    const [casillas, setCasillas] = useState([]);
    const [ficha, setFicha] = useState("?");
    const [fichaCae, setFichaCae] = useState(false);
    const [girando, setGirando] = useState(false);
    const [resultado, setResultado] = useState(null);
    const [errorSacar, setErrorSacar] = useState("");
    const [ultima, setUltima] = useState(-1);
    const ocupado = useRef(false);
    const montado = useRef(true);
    useEffect(() => () => { montado.current = false; }, []);

    const cargar = useCallback(async () => {
        try {
            const r = await SorteoPublico(codigoEvento);
            if (!montado.current) return;
            if (!r?.success) { setError(r?.message || "No se pudo cargar el sorteo"); return; }
            setError("");
            setDatos(r);
            // Si otra pantalla esta sacando digitos, esta se pone al dia (nunca mientras esta pantalla gira)
            if (!ocupado.current) {
                const total = r.ronda?.total || r.digitos || 6;
                setCasillas(casillasDeRonda(total, r.ronda?.revelados || []));
                setResultado(r.ronda?.completo ? r.ronda.resultado : null);
            }
        } catch (err) {
            if (montado.current) setError(mensajeSorteo(err, "No se pudo cargar el sorteo"));
        }
    }, [codigoEvento]);

    useEffect(() => {
        cargar();
        const t = setInterval(() => { if (!ocupado.current && document.visibilityState !== "hidden") cargar(); }, REFRESCO_MS);
        return () => clearInterval(t);
    }, [cargar]);

    // La ficha grande gira por todos los caracteres y cae en el digito que decidio el servidor
    const girarHasta = async (digito, posicion, total) => {
        const juego = juegoDeCaracteres(datos?.alfanumerico);
        const destino = String(digito).trim() || "-";
        setFichaCae(false);
        if (quiereMenosMovimiento()) { setFicha(destino); return; }
        const fin = Date.now() + duracionGiro(posicion, total);
        while (Date.now() < fin && montado.current) {
            setFicha(caracterAlAzar(juego));
            await esperar(65);
        }
        setFicha(destino);
        setFichaCae(true);
    };

    const sacar = async () => {
        if (ocupado.current) return;
        ocupado.current = true;
        setGirando(true); setErrorSacar("");
        try {
            const r = await SacarNumero(codigoEvento);
            if (!r?.success) { setErrorSacar(r?.message || "No se pudo sacar el número"); return; }
            // Una ronda nueva (la anterior ya estaba completa): se limpia el tablero
            const base = r.posicion === 0 ? casillasDeRonda(r.total) : null;
            if (base) { setCasillas(base); setResultado(null); }
            await girarHasta(r.digito, r.posicion, r.total);
            await esperar(quiereMenosMovimiento() ? 0 : PAUSA_ANTES_DE_COLOCAR);
            setCasillas((prev) => ponerDigito(base || (prev.length === r.total ? prev : casillasDeRonda(r.total)), r.posicion, r.digito));
            setUltima(r.posicion);
            setFicha("?"); setFichaCae(false);
            if (r.completo) { await esperar(quiereMenosMovimiento() ? 0 : 500); setResultado(r.resultado); }
        } catch (err) {
            setErrorSacar(mensajeSorteo(err, "No se pudo sacar el número"));
        } finally {
            ocupado.current = false;
            if (montado.current) setGirando(false);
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

    const hayToken = !!getUsuario();
    const total = casillas.length || datos.digitos || 6;
    const tablero = casillas.length ? casillas : casillasDeRonda(total);
    const llenas = tablero.filter((c) => c !== "").length;
    const rondaCompleta = llenas === tablero.length;
    const textoBoton = girando ? "Sacando…" : rondaCompleta ? "Nuevo sorteo" : llenas === 0 ? "Sacar el primer número" : "Sacar el siguiente número";

    return (
        <div className="srt-pagina">
            <Encabezado evento={datos.evento} premio={datos.config?.premio} />
            <main className="srt-cuerpo" aria-live="polite">
                <section className="srt-escenario">
                    <p className="srt-etiqueta">{datos.config?.campo === "codigo" ? "Número del código" : "Número de boleto"}</p>

                    <div className={`srt-ficha${girando ? " srt-ficha--gira" : ""}${fichaCae ? " srt-ficha--cae" : ""}`} aria-hidden="true">{ficha}</div>

                    <div className="srt-tablero" role="img" aria-label={`Número del sorteo: ${tablero.map((c) => c || "vacío").join(" ")}`}>
                        {tablero.map((c, i) => (
                            <span key={i} className={`srt-casilla${c ? " srt-casilla--fija" : ""}${i === ultima && c ? " srt-casilla--nueva" : ""}`}>{c}</span>
                        ))}
                    </div>

                    <div className="srt-mensaje" role="status">
                        {resultado && !girando && resultado.tipo === "ganador" ? (
                            <div className="srt-ganador"><span>¡Tenemos ganador!</span><strong>{resultado.ganador}</strong></div>
                        ) : null}
                        {resultado && !girando && resultado.tipo === "vacio" ? (
                            <div className="srt-vacio-aviso">El boleto <strong>{resultado.numero}</strong> no se vendió.</div>
                        ) : null}
                        {errorSacar ? <div className="srt-error">{errorSacar}</div> : null}
                    </div>

                    {datos.puedeSortear ? (
                        <button type="button" className="srt-boton" onClick={sacar} disabled={girando}>{textoBoton}</button>
                    ) : hayToken ? (
                        <p className="srt-nota">Tu usuario no tiene permiso para sortear este evento (Admin → Ajustes → Permisos de páginas → Rifa / Sorteo).</p>
                    ) : (
                        <AccesoOrganizador onEntro={cargar} />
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
