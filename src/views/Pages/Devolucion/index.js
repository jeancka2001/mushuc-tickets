import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { DevolucionPublica, DevolucionesActivas, SolicitarDevolucion, VerificarCompra, mensajeDevolucion } from "utils/DevolucionQuery";
import "./devolucion.css";

/* Pagina publica de devolucion: /devolucion/<codigoEvento> (y /devolucion = eventos con devolucion habilitada).
   1) El cliente pone su identificacion y el servidor revisa si tiene entradas pagadas en ese evento.
   2) Solo si compro, se piden sus datos y los de la cuenta donde se le devolvera el dinero. */

const dinero = (n) => `$ ${Number(n || 0).toFixed(2)}`
const FORM_VACIO = {
    nombre: "", email: "", telefono: "", titular_cuenta: "", cedula_titular: "", banco: "", tipo_cuenta: "",
    numero_cuenta: "", confirmar_cuenta: "", observacion: "", acepta: false,
}
const fechaLarga = (fecha, hora) => {
    const d = fecha ? new Date(`${String(fecha).slice(0, 10)}T00:00:00`) : null
    if (!d || isNaN(d.getTime())) return ""
    const dia = d.toLocaleDateString("es-EC", { day: "numeric", month: "long", year: "numeric" })
    return hora ? `${dia} · ${String(hora).slice(0, 5)}` : dia
}

export function Cabecera({ evento }) {
    return (
        <header className="dev-cabecera">
            {evento?.imagen ? <div className="dev-cabecera__fondo" style={{ backgroundImage: `url("${String(evento.imagen).replace(/"/g, "%22")}")` }} aria-hidden="true" /> : null}
            <div className="dev-cabecera__interior">
                {evento?.imagen ? <img src={evento.imagen} alt={evento.nombre || "Evento"} className="dev-cabecera__img" /> : null}
                <div>
                    <p className="dev-etiqueta">Solicitud de devolución</p>
                    <h1>{evento?.nombre || "Devolución"}</h1>
                    <p className="dev-suave">{[evento?.lugar, evento?.ciudad].filter(Boolean).join(" · ")}</p>
                    <p className="dev-suave">{fechaLarga(evento?.fecha, evento?.hora)}</p>
                </div>
            </div>
        </header>
    )
}

// Aviso fijo: las devoluciones toman tiempo y el cliente debe saberlo antes y despues de enviar su solicitud
function AvisoPaciencia({ compacto = false }) {
    return (
        <p className={`dev-paciencia${compacto ? " dev-paciencia--compacto" : ""}`} role="note">
            <strong>Pedimos tu paciencia.</strong> Las devoluciones suelen demorar un poco más de lo habitual porque cada una se revisa y se procesa con cuidado.
            Una vez registrada tu solicitud no necesitas volver a enviarla: nosotros nos encargamos. ¡Gracias por tu comprensión!
        </p>
    )
}

function Lista() {
    const [lista, setLista] = useState(null)
    useEffect(() => { DevolucionesActivas().then((r) => setLista(r?.data || [])).catch(() => setLista([])) }, [])
    return (
        <div className="dev-pagina">
            <main className="dev-cuerpo dev-cuerpo--angosto">
                <h1>Devoluciones</h1>
                {lista === null ? <p className="dev-suave">Cargando…</p> : null}
                {lista && !lista.length ? <p className="dev-suave">No hay devoluciones habilitadas en este momento.</p> : null}
                {(lista || []).map((e) => (
                    <Link key={e.codigoEvento} to={`/devolucion/${e.codigoEvento}`} className="dev-tarjeta-evento">
                        {e.imagen ? <img src={e.imagen} alt="" /> : null}
                        <span><strong>{e.nombre}</strong><small>{[e.lugar, e.ciudad].filter(Boolean).join(" · ")}</small></span>
                    </Link>
                ))}
            </main>
        </div>
    )
}

function Campo({ id, label, ayuda, children }) {
    return (
        <div className="dev-campo">
            <label htmlFor={id}>{label}</label>
            {children}
            {ayuda ? <small>{ayuda}</small> : null}
        </div>
    )
}

function DevolucionEvento({ codigoEvento }) {
    const [info, setInfo] = useState(null)
    const [errorCarga, setErrorCarga] = useState("")
    const [cedula, setCedula] = useState("")
    const [verificando, setVerificando] = useState(false)
    const [resultado, setResultado] = useState(null)
    const [mensaje, setMensaje] = useState("")
    const [form, setForm] = useState(FORM_VACIO)
    const [enviando, setEnviando] = useState(false)
    const [error, setError] = useState("")
    const [listo, setListo] = useState(null)

    useEffect(() => {
        DevolucionPublica(codigoEvento)
            .then((r) => (r?.success ? setInfo(r) : setErrorCarga(r?.message || "No se pudo cargar la página")))
            .catch((err) => setErrorCarga(mensajeDevolucion(err, "No se pudo cargar la página")))
    }, [codigoEvento])

    const cambiar = (campo) => (e) => setForm({ ...form, [campo]: e.target.type === "checkbox" ? e.target.checked : e.target.value })
    const soyElTitular = (e) => {
        setForm(e.target.checked ? { ...form, titular_cuenta: form.nombre, cedula_titular: cedula } : { ...form, titular_cuenta: "", cedula_titular: "" })
    }

    const verificar = async (e) => {
        e.preventDefault()
        setVerificando(true); setMensaje(""); setResultado(null); setError("")
        try {
            const r = await VerificarCompra(codigoEvento, cedula.trim())
            if (!r?.success) { setMensaje(r?.message || "No se pudo verificar"); return }
            if (!r.compro) { setMensaje(r.message); return }
            setResultado(r)
        } catch (err) {
            setMensaje(mensajeDevolucion(err, "No se pudo verificar. Intenta de nuevo en un momento."))
        } finally {
            setVerificando(false)
        }
    }

    const enviar = async (e) => {
        e.preventDefault()
        setEnviando(true); setError("")
        try {
            const r = await SolicitarDevolucion(codigoEvento, { ...form, cedula: cedula.trim() })
            if (!r?.success) { setError(r?.message || "No se pudo enviar la solicitud"); return }
            setListo(r)
        } catch (err) {
            setError(mensajeDevolucion(err, "No se pudo enviar la solicitud. Intenta de nuevo."))
        } finally {
            setEnviando(false)
        }
    }

    const otraCedula = () => { setResultado(null); setMensaje(""); setCedula(""); setForm(FORM_VACIO); setError("") }

    if (errorCarga) return <div className="dev-pagina"><main className="dev-cuerpo dev-cuerpo--angosto"><h1>Devolución</h1><p className="dev-suave">{errorCarga}</p><Link to="/devolucion">Ver devoluciones habilitadas</Link></main></div>
    if (!info) return <div className="dev-pagina"><main className="dev-cuerpo dev-cuerpo--angosto"><p className="dev-suave">Cargando…</p></main></div>

    // Devolucion apagada: esa pagina no existe para el publico (no se muestra el evento); solo se ofrece la lista de las que si estan habilitadas
    if (info.apagada) return <div className="dev-pagina"><main className="dev-cuerpo dev-cuerpo--angosto"><h1>Esta página no está disponible</h1><p className="dev-suave">No hay devoluciones habilitadas para este evento.</p><Link to="/devolucion">Ver devoluciones habilitadas</Link></main></div>

    return (
        <div className="dev-pagina">
            <Cabecera evento={info.evento} />
            <main className="dev-cuerpo">
                {!info.activa ? (
                    <section className="dev-panel">
                        <h2>{info.vencida ? "El plazo terminó" : "Devoluciones no habilitadas"}</h2>
                        <p>{info.vencida ? "El plazo para solicitar la devolución de este evento ya terminó." : "Este evento no tiene devoluciones habilitadas por ahora."}</p>
                    </section>
                ) : listo ? (
                    <section className="dev-panel dev-panel--ok" aria-live="polite">
                        <h2>Solicitud registrada</h2>
                        <p>Guarda tu código: <strong className="dev-codigo">{listo.codigo}</strong></p>
                        <p>{listo.cantidad} entrada(s) · valor de las entradas {dinero(listo.valor)}</p>
                        <p>{listo.banco}, cuenta {listo.cuenta}</p>
                        {listo.documentos_por_correo ? <p className="dev-aviso" role="status">📩 Te enviamos un correo a <strong>{form.email}</strong> con los documentos que debes firmar y el enlace para devolverlos. Revisa también la carpeta de correo no deseado.</p> : null}
                        <p className="dev-suave">Revisaremos tus datos y haremos la transferencia a esa cuenta. {info.instrucciones ? "" : "Te contactaremos si hace falta algo más."}</p>
                        {info.instrucciones ? <p className="dev-instrucciones">{info.instrucciones}</p> : null}
                        <AvisoPaciencia compacto />
                    </section>
                ) : (
                    <>
                        {info.motivo || info.instrucciones ? (
                            <section className="dev-panel">
                                {info.motivo ? <p className="dev-motivo">{info.motivo}</p> : null}
                                {info.instrucciones ? <p className="dev-instrucciones">{info.instrucciones}</p> : null}
                                {info.fecha_limite ? <p className="dev-suave">Puedes solicitarla hasta el {fechaLarga(info.fecha_limite)}.</p> : null}
                            </section>
                        ) : null}

                        <AvisoPaciencia />

                        <section className="dev-panel">
                            <h2>1. Verifica tu compra</h2>
                            <form onSubmit={verificar} className="dev-fila">
                                <Campo id="dev-cedula" label="Cédula, RUC o pasaporte de quien compró" ayuda="La identificación con la que se hizo la compra.">
                                    <input id="dev-cedula" inputMode="numeric" autoComplete="off" value={cedula} disabled={!!resultado} maxLength={20}
                                        onChange={(e) => setCedula(e.target.value.replace(/\s/g, ""))} />
                                </Campo>
                                {resultado ? (
                                    <button type="button" className="dev-btn dev-btn--suave" onClick={otraCedula}>Usar otra identificación</button>
                                ) : (
                                    <button type="submit" className="dev-btn" disabled={verificando || cedula.trim().length < 5}>{verificando ? "Verificando…" : "Verificar"}</button>
                                )}
                            </form>
                            {mensaje ? <p className="dev-aviso" role="alert">{mensaje}</p> : null}
                            {resultado ? (
                                <div className="dev-compro">
                                    <p><strong>Encontramos tu compra{resultado.nombre_oculto ? ` (${resultado.nombre_oculto})` : ""}.</strong></p>
                                    <p className="dev-grande">{resultado.cantidad} entrada(s) pagada(s)</p>
                                    {resultado.compras.map((c, i) => (
                                        <dl className="dev-montos" key={i}>
                                            {resultado.compras.length > 1 ? <div className="dev-montos__titulo"><dt>Compra {i + 1}</dt><dd /></div> : null}
                                            <div><dt>Fecha de la compra</dt><dd>{c.fecha}</dd></div>
                                            <div><dt>Valor de las entradas</dt><dd>{dinero(c.valor)}</dd></div>
                                        </dl>
                                    ))}
                                    {resultado.compras.length > 1
                                        ? <dl className="dev-montos"><div className="dev-montos__total"><dt>Total de las entradas</dt><dd>{dinero(resultado.valor)}</dd></div></dl> : null}
                                </div>
                            ) : null}
                        </section>

                        {resultado && resultado.solicitud ? (
                            <section className="dev-panel" aria-live="polite">
                                <h2>Ya tienes una solicitud</h2>
                                <p>Código <strong className="dev-codigo">{resultado.solicitud.codigo}</strong> · estado: <strong>{resultado.solicitud.estado === "Devuelta" ? "Resuelto" : resultado.solicitud.estado}</strong> · registrada el {resultado.solicitud.fecha}.</p>
                                {resultado.solicitud.estado === "Documentos recibidos"
                                    ? <p className="dev-suave">Ya recibimos tus documentos. Nuestro equipo los está revisando; te avisaremos cuando se haga la devolución.</p>
                                    : resultado.solicitud.estado === "Datos incorrectos"
                                    ? <p className="dev-aviso">Hubo un problema con tus datos o con la cuenta. Escríbenos indicando tu código para corregirlo y poder hacer la devolución.</p>
                                    : resultado.solicitud.estado === "Devuelta"
                                        ? <p className="dev-suave">Tu devolución ya fue resuelta. Si no la ves reflejada en tu cuenta, escríbenos indicando tu código.</p>
                                        : <p className="dev-suave">Si necesitas corregir algún dato, escríbenos indicando ese código.</p>}
                            </section>
                        ) : null}

                        {resultado && !resultado.solicitud ? (
                            <section className="dev-panel">
                                <h2>2. Tus datos y la cuenta para la devolución</h2>
                                <form onSubmit={enviar} noValidate>
                                    <h3>Tus datos</h3>
                                    <div className="dev-rejilla">
                                        <Campo id="dev-nombre" label="Nombres y apellidos"><input id="dev-nombre" autoComplete="name" value={form.nombre} onChange={cambiar("nombre")} maxLength={255} /></Campo>
                                        <Campo id="dev-email" label="Correo electrónico"><input id="dev-email" type="email" autoComplete="email" value={form.email} onChange={cambiar("email")} maxLength={255} /></Campo>
                                        <Campo id="dev-tel" label="Celular"><input id="dev-tel" type="tel" inputMode="tel" autoComplete="tel" value={form.telefono} onChange={cambiar("telefono")} maxLength={20} /></Campo>
                                    </div>

                                    <h3>Cuenta donde se devolverá el dinero</h3>
                                    <label className="dev-check">
                                        <input type="checkbox" checked={!!form.titular_cuenta && form.titular_cuenta === form.nombre && form.cedula_titular === cedula} onChange={soyElTitular} />
                                        La cuenta es mía
                                    </label>
                                    <div className="dev-rejilla">
                                        <Campo id="dev-titular" label="Nombre del titular de la cuenta"><input id="dev-titular" value={form.titular_cuenta} onChange={cambiar("titular_cuenta")} maxLength={255} /></Campo>
                                        <Campo id="dev-ced-tit" label="Cédula / RUC del titular"><input id="dev-ced-tit" inputMode="numeric" value={form.cedula_titular} onChange={cambiar("cedula_titular")} maxLength={20} /></Campo>
                                        <Campo id="dev-banco" label="Banco o cooperativa">
                                            <select id="dev-banco" value={form.banco} onChange={cambiar("banco")}>
                                                <option value="">Elige…</option>
                                                {(info.bancos || []).map((b) => <option key={b} value={b}>{b}</option>)}
                                            </select>
                                        </Campo>
                                        <Campo id="dev-tipo" label="Tipo de cuenta">
                                            <select id="dev-tipo" value={form.tipo_cuenta} onChange={cambiar("tipo_cuenta")}>
                                                <option value="">Elige…</option>
                                                {(info.tipos_cuenta || []).map((t) => <option key={t} value={t}>{t}</option>)}
                                            </select>
                                        </Campo>
                                        <Campo id="dev-cuenta" label="Número de cuenta"><input id="dev-cuenta" inputMode="numeric" autoComplete="off" value={form.numero_cuenta} onChange={cambiar("numero_cuenta")} maxLength={24} /></Campo>
                                        <Campo id="dev-cuenta2" label="Confirma el número de cuenta"><input id="dev-cuenta2" inputMode="numeric" autoComplete="off" value={form.confirmar_cuenta} onChange={cambiar("confirmar_cuenta")} maxLength={24}
                                            onPaste={(e) => e.preventDefault()} /></Campo>
                                    </div>
                                    <Campo id="dev-obs" label="Comentario (opcional)" ayuda="Cualquier detalle que debamos saber sobre tu devolución."><textarea id="dev-obs" rows={3} value={form.observacion} onChange={cambiar("observacion")} maxLength={1000} /></Campo>

                                    <label className="dev-check">
                                        <input type="checkbox" checked={form.acepta} onChange={cambiar("acepta")} />
                                        Confirmo que los datos son correctos y que la devolución se hará a esta cuenta.
                                    </label>
                                    {error ? <p className="dev-aviso" role="alert">{error}</p> : null}
                                    <button type="submit" className="dev-btn dev-btn--grande" disabled={enviando || !form.acepta}>{enviando ? "Enviando…" : "Enviar solicitud"}</button>
                                </form>
                            </section>
                        ) : null}
                    </>
                )}
            </main>
        </div>
    )
}

export default function DevolucionPagina() {
    const { codigoEvento } = useParams()
    return codigoEvento ? <DevolucionEvento key={codigoEvento} codigoEvento={String(codigoEvento).toUpperCase()} /> : <Lista />
}
