import { useCallback, useEffect, useState } from "react"
import { ListarMisCompras, dinero, mensajeCompras } from "utils/ComprasClienteQuery"
import { EventosAsistente } from "utils/AsistenteQuery"
import { FAQ } from "./faqChat"

/* Asistente del chat: menú con botones para quien quiere resolver algo sin esperar a una persona (ver eventos, mis compras, hablar con un asesor).
   No crea tickets: solo consulta. Si no alcanza, "Hablar con un asesor" abre el formulario del chat con el tema y el texto ya llenos. */

const FLECHA = (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
)
const TONO = { ok: "tkc-etq-fin", aviso: "tkc-etq-proc", info: "tkc-etq-ab", error: "tkc-etq-err" }
const fechaCorta = (v) => { const d = v ? new Date(String(v).replace(" ", "T")) : null; return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString("es-EC", { day: "numeric", month: "short", year: "numeric" }) : "" }

export default function AsistenteChat({ sesion, pantalla, setPantalla, onAsesor, onLogin, onCompras, chats, onChats, whatsapp }) {
    const [eventos, setEventos] = useState(null)
    const [compras, setCompras] = useState(null)
    const [error, setError] = useState("")
    const [elegida, setElegida] = useState(null)
    const [faqSel, setFaqSel] = useState(null)

    useEffect(() => {
        if (pantalla !== "eventos" || eventos) return undefined
        let vigente = true
        EventosAsistente().then((l) => { if (vigente) setEventos(l) }).catch(() => { if (vigente) setError("No pudimos cargar los eventos. Inténtalo de nuevo.") })
        return () => { vigente = false }
    }, [pantalla, eventos])

    const cargarCompras = useCallback(async () => {
        if (!sesion) return
        try {
            const r = await ListarMisCompras(sesion)
            if (r?.success) { setCompras(r.compras || []); setError("") } else setError(r?.message || "No pudimos cargar tus compras.")
        } catch (e) { setError(mensajeCompras(e, "No pudimos cargar tus compras.")) }
    }, [sesion])
    useEffect(() => { if (pantalla === "compras" && !compras) cargarCompras() }, [pantalla, compras, cargarCompras])
    useEffect(() => { setError(""); if (pantalla !== "faq") setFaqSel(null) }, [pantalla])

    const irEvento = (codigo) => { window.location.assign(`/?evento=${encodeURIComponent(codigo)}`) }

    const accion = (a) => {
        if (a.tipo === "compras") setPantalla("compras")
        else if (a.tipo === "eventos") setPantalla("eventos")
        else if (a.tipo === "whatsapp") window.open(whatsapp, "_blank", "noopener")
        else onAsesor(a.categoria || "otro", a.mensaje || "")
    }

    if (pantalla === "faq") {
        if (faqSel) {
            return (
                <div className="tkc-cuerpo tkc-listado">
                    <div className="tkc-compra">
                        <strong>{faqSel.icono} {faqSel.titulo}</strong>
                        {faqSel.respuesta.map((t, k) => <p key={k} className="tkc-compra-texto">{t}</p>)}
                    </div>
                    {faqSel.acciones.map((a, k) => (
                        <button key={k} type="button" className={`tkc-boton ${k > 0 ? "tkc-secundario" : ""}`} onClick={() => accion(a)}>{a.texto}</button>
                    ))}
                    <button type="button" className="tkc-link" onClick={() => setFaqSel(null)}>← Otras preguntas</button>
                </div>
            )
        }
        return (
            <div className="tkc-cuerpo tkc-listado">
                <p className="tkc-intro">Toca tu pregunta y te respondemos al instante.</p>
                <ul className="tkc-items">
                    {FAQ.map((f) => (
                        <li key={f.id}>
                            <button type="button" className="tkc-item tkc-faq" onClick={() => setFaqSel(f)}>
                                <span className="tkc-faq-icono">{f.icono}</span><span className="tkc-faq-titulo">{f.titulo}</span>{FLECHA}
                            </button>
                        </li>
                    ))}
                </ul>
                <p className="tkc-ayuda">¿No encuentras lo que buscas? Habla con un asesor desde el menú.</p>
            </div>
        )
    }

    if (pantalla === "eventos") {
        return (
            <div className="tkc-cuerpo tkc-listado">
                <p className="tkc-intro">Estos son los eventos con entradas a la venta. Toca uno para ver los precios y comprar.</p>
                {error && <div className="tkc-error" role="alert">{error}</div>}
                {!eventos && !error && <div className="tkc-vacio">Cargando eventos…</div>}
                {eventos && !eventos.length && <div className="tkc-vacio-grande"><strong>Por ahora no hay eventos a la venta</strong><span>Vuelve pronto o escríbenos si buscas uno en particular.</span></div>}
                <ul className="tkc-items">
                    {(eventos || []).map((e) => (
                        <li key={e.codigoEvento}>
                            <button type="button" className="tkc-item tkc-evento" onClick={() => irEvento(e.codigoEvento)}>
                                {e.imagenConcierto ? <img src={e.imagenConcierto} alt="" loading="lazy" /> : null}
                                <span className="tkc-evento-info">
                                    <strong>{e.nombreConcierto}</strong>
                                    <span>{[fechaCorta(e.fechaConcierto), e.horaConcierto].filter(Boolean).join(" · ")}</span>
                                    <span>{e.lugarConcierto}</span>
                                    {e.estado === "PROCESO" && <em className="tkc-etq tkc-etq-proc">Próximamente</em>}
                                </span>
                                {FLECHA}
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
        )
    }

    if (pantalla === "compras") {
        if (!sesion) {
            return (
                <div className="tkc-cuerpo tkc-sesion">
                    <h3>Inicia sesión para ver tus compras</h3>
                    <p>Así te mostramos solo lo tuyo: estado, método de pago y entradas.</p>
                    <button type="button" className="tkc-boton" onClick={onLogin}>Iniciar sesión</button>
                </div>
            )
        }
        if (elegida) {
            const c = elegida
            return (
                <div className="tkc-cuerpo tkc-listado">
                    <div className="tkc-compra">
                        <div className="tkc-item-cab"><strong>Compra #{c.id}</strong><em className={`tkc-etq ${TONO[c.estado.tono] || "tkc-etq-ab"}`}>{c.estado.titulo}</em></div>
                        <p className="tkc-compra-texto">{c.estado.texto}</p>
                        <dl className="tkc-datos">
                            <dt>Evento</dt><dd>{c.evento || "—"}</dd>
                            <dt>Entradas</dt><dd>{c.items.map((i) => `${i.localidad} × ${i.cantidad}`).join(", ") || c.entradas}</dd>
                            <dt>Pago</dt><dd>{c.metodo.nombre}</dd>
                            <dt>Total</dt><dd>{c.cortesia ? "Cortesía" : dinero(c.total)}</dd>
                            <dt>Fecha</dt><dd>{fechaCorta(c.fecha)}</dd>
                        </dl>
                    </div>
                    <button type="button" className="tkc-boton" onClick={() => onCompras(c.id)}>Ver el detalle completo y mis entradas</button>
                    <button type="button" className="tkc-boton tkc-secundario" onClick={() => onAsesor("pago", `Hola, tengo una consulta sobre mi compra #${c.id}${c.evento ? ` (${c.evento})` : ""}.`)}>Preguntar a un asesor sobre esta compra</button>
                    <button type="button" className="tkc-link" onClick={() => setElegida(null)}>← Mis compras</button>
                </div>
            )
        }
        return (
            <div className="tkc-cuerpo tkc-listado">
                <p className="tkc-intro">Toca una compra para ver su estado y cómo pagaste.</p>
                {error && <div className="tkc-error" role="alert">{error}</div>}
                {!compras && !error && <div className="tkc-vacio">Cargando tus compras…</div>}
                {compras && !compras.length && <div className="tkc-vacio-grande"><strong>Aún no tienes compras</strong><span>Cuando compres entradas las verás aquí.</span></div>}
                <ul className="tkc-items">
                    {(compras || []).slice(0, 15).map((c) => (
                        <li key={c.id}>
                            <button type="button" className="tkc-item" onClick={() => setElegida(c)}>
                                <span className="tkc-item-cab"><strong>{c.evento || `Compra #${c.id}`}</strong><em className={`tkc-etq ${TONO[c.estado.tono] || "tkc-etq-ab"}`}>{c.estado.titulo}</em></span>
                                <span className="tkc-item-msj">#{c.id} · {c.entradas} entrada(s) · {c.metodo.nombre}</span>
                                <span className="tkc-item-pie"><span>{fechaCorta(c.fecha)}</span><span>{c.cortesia ? "Cortesía" : dinero(c.total)}</span></span>
                            </button>
                        </li>
                    ))}
                </ul>
                {compras && compras.length > 0 && <button type="button" className="tkc-boton tkc-secundario" onClick={() => onCompras(0)}>Ver todas mis compras</button>}
            </div>
        )
    }

    // Menú principal del asistente
    return (
        <div className="tkc-menu">
            <p className="tkc-menu-titulo">¿Qué necesitas?</p>
            <button type="button" className="tkc-opcion" onClick={() => setPantalla("eventos")}><span className="tkc-opcion-icono">🎟️</span><span><strong>Ver eventos y comprar</strong><small>Fechas, lugares y precios</small></span>{FLECHA}</button>
            <button type="button" className="tkc-opcion" onClick={() => setPantalla("faq")}><span className="tkc-opcion-icono">❓</span><span><strong>Preguntas frecuentes</strong><small>Entradas, pagos, asientos y más</small></span>{FLECHA}</button>
            <button type="button" className="tkc-opcion" onClick={() => setPantalla("compras")}><span className="tkc-opcion-icono">🧾</span><span><strong>Mis compras</strong><small>Estado, método de pago y entradas</small></span>{FLECHA}</button>
            {sesion && chats?.cuenta > 0 && (
                <button type="button" className="tkc-opcion" onClick={onChats}><span className="tkc-opcion-icono">📨</span><span><strong>Mis chats con soporte ({chats.cuenta})</strong><small>{chats.sinLeer > 0 ? `${chats.sinLeer} con respuesta nueva` : "Conversaciones abiertas y resueltas"}</small></span>{chats.sinLeer > 0 && <i className="tkc-punto" />}{FLECHA}</button>
            )}
            <button type="button" className="tkc-opcion" onClick={() => onAsesor("otro", "")}><span className="tkc-opcion-icono">💬</span><span><strong>Hablar con un asesor</strong><small>Te respondemos en este mismo chat</small></span>{FLECHA}</button>
        </div>
    )
}
