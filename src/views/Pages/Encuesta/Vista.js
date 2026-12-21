import { useEffect, useMemo, useState } from "react";
import { DISENO_BASE, PREFIJO_OTRO, cargarFuente, familia, textoSobre } from "./temas";
import "./encuesta.css";

/* Como se ve una encuesta. La usan la pagina publica (/encuesta/<direccion>) y la vista previa del editor del panel.
   props: encuesta {titulo, descripcion, nombre_evento, diseno, texto_boton, mensaje_final}, preguntas, onEnviar(respuestas) -> Promise<{ok, mensaje}>,
   preview (no envia nada), estado (mensaje de "no disponible" en vez de las preguntas) */

const vacia = (v) => v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length)

function Campo({ p, valor, onCambio }) {
    const otra = !!(p.config && p.config.otra)
    const esOtro = (v) => typeof v === "string" && v.startsWith(PREFIJO_OTRO)
    if (p.tipo === "texto") return <input className="enc-input" type="text" maxLength={500} value={valor || ""} onChange={(e) => onCambio(e.target.value)} placeholder="Tu respuesta" />
    if (p.tipo === "parrafo") return <textarea className="enc-input enc-area" rows={4} maxLength={2000} value={valor || ""} onChange={(e) => onCambio(e.target.value)} placeholder="Tu respuesta" />
    if (p.tipo === "lista") {
        return (
            <select className="enc-input" value={valor || ""} onChange={(e) => onCambio(e.target.value)}>
                <option value="">Elige una opción…</option>
                {p.opciones.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
        )
    }
    if (p.tipo === "una") {
        return (
            <div className="enc-opciones" role="radiogroup">
                {p.opciones.map((o) => (
                    <label key={o} className={`enc-opcion ${valor === o ? "enc-opcion--on" : ""}`}>
                        <input type="radio" name={`p${p.id || p.clave}`} checked={valor === o} onChange={() => onCambio(o)} /><span>{o}</span>
                    </label>
                ))}
                {otra ? (
                    <label className={`enc-opcion enc-opcion--otro ${esOtro(valor) ? "enc-opcion--on" : ""}`}>
                        <input type="radio" name={`p${p.id || p.clave}`} checked={esOtro(valor)} onChange={() => onCambio(PREFIJO_OTRO)} />
                        <span>Otro:</span>
                        <input className="enc-otro" type="text" maxLength={200} value={esOtro(valor) ? valor.slice(PREFIJO_OTRO.length) : ""} onFocus={() => { if (!esOtro(valor)) onCambio(PREFIJO_OTRO) }} onChange={(e) => onCambio(PREFIJO_OTRO + e.target.value)} />
                    </label>
                ) : null}
            </div>
        )
    }
    if (p.tipo === "varias") {
        const lista = Array.isArray(valor) ? valor : []
        const otro = lista.find(esOtro)
        const alternar = (o) => onCambio(lista.includes(o) ? lista.filter((x) => x !== o) : [...lista, o])
        return (
            <div className="enc-opciones">
                {p.opciones.map((o) => (
                    <label key={o} className={`enc-opcion ${lista.includes(o) ? "enc-opcion--on" : ""}`}>
                        <input type="checkbox" checked={lista.includes(o)} onChange={() => alternar(o)} /><span>{o}</span>
                    </label>
                ))}
                {otra ? (
                    <label className={`enc-opcion enc-opcion--otro ${otro !== undefined ? "enc-opcion--on" : ""}`}>
                        <input type="checkbox" checked={otro !== undefined} onChange={() => onCambio(otro !== undefined ? lista.filter((x) => !esOtro(x)) : [...lista, PREFIJO_OTRO])} />
                        <span>Otro:</span>
                        <input className="enc-otro" type="text" maxLength={200} value={otro !== undefined ? otro.slice(PREFIJO_OTRO.length) : ""}
                            onFocus={() => { if (otro === undefined) onCambio([...lista, PREFIJO_OTRO]) }} onChange={(e) => onCambio([...lista.filter((x) => !esOtro(x)), PREFIJO_OTRO + e.target.value])} />
                    </label>
                ) : null}
            </div>
        )
    }
    if (p.tipo === "escala") {
        const { min = 1, max = 5, etiquetaMin, etiquetaMax } = p.config || {}
        const numeros = []
        for (let n = min; n <= max; n += 1) numeros.push(n)
        return (
            <div>
                <div className="enc-escala" role="radiogroup">
                    {numeros.map((n) => <button key={n} type="button" role="radio" aria-checked={Number(valor) === n && valor !== ""} className={`enc-num ${valor !== "" && valor !== undefined && Number(valor) === n ? "enc-num--on" : ""}`} onClick={() => onCambio(n)}>{n}</button>)}
                </div>
                {etiquetaMin || etiquetaMax ? <div className="enc-escala-etq"><span>{etiquetaMin}</span><span>{etiquetaMax}</span></div> : null}
            </div>
        )
    }
    return null
}

export default function Vista({ encuesta, preguntas = [], onEnviar, preview = false, incrustada = false, estado = "activa" }) {
    const d = useMemo(() => ({ ...DISENO_BASE, ...(encuesta?.diseno || {}) }), [encuesta?.diseno])
    const [resp, setResp] = useState({})
    const [errores, setErrores] = useState({})
    const [paso, setPaso] = useState(0)
    const [enviando, setEnviando] = useState(false)
    const [hecho, setHecho] = useState(null) // { mensaje } | null
    const [error, setError] = useState("")

    useEffect(() => { cargarFuente(d.fuente) }, [d.fuente])
    useEffect(() => { if (paso > Math.max(0, preguntas.length - 1)) setPaso(0) }, [preguntas.length, paso])

    const clave = (p) => String(p.id || p.clave)
    const valor = (p) => resp[clave(p)]
    const cambiar = (p, v) => { setResp((r) => ({ ...r, [clave(p)]: v })); setErrores((e) => ({ ...e, [clave(p)]: "" })) }
    // "Otro:" vacio no cuenta como respuesta
    const contestada = (p) => {
        const v = valor(p)
        if (Array.isArray(v)) return v.some((x) => String(x).trim() !== PREFIJO_OTRO.trim())
        return !vacia(v) && String(v).trim() !== PREFIJO_OTRO.trim()
    }
    const revisar = (lista) => {
        const e = {}
        lista.forEach((p) => { if (p.obligatoria && !contestada(p)) e[clave(p)] = "Esta pregunta es obligatoria" })
        setErrores((prev) => ({ ...prev, ...e }))
        return Object.keys(e).length === 0
    }

    const estilo = {
        "--enc-fondo": d.fondoColor, "--enc-primario": d.colorPrimario, "--enc-sobre-primario": textoSobre(d.colorPrimario), "--enc-tarjeta": d.colorTarjeta,
        "--enc-texto": d.colorTexto, "--enc-redondeo": `${d.redondeo}px`, "--enc-oscurecer": d.oscurecer / 100, fontFamily: familia(d.fuente),
        backgroundColor: d.fondoColor,
    }
    const enModoUna = d.modo === "una" && preguntas.length > 1
    const visibles = enModoUna ? [preguntas[paso]].filter(Boolean) : preguntas
    const ultima = !enModoUna || paso >= preguntas.length - 1

    const enviar = async () => {
        if (!revisar(preguntas)) { setError("Faltan preguntas obligatorias por responder."); return }
        setError("")
        if (preview) { setHecho({ mensaje: encuesta?.mensaje_final || "¡Gracias por responder!", simulado: true }); return }
        setEnviando(true)
        const salida = {}
        preguntas.forEach((p) => { if (contestada(p)) salida[clave(p)] = valor(p) })
        try {
            const r = await onEnviar(salida)
            if (r.ok) setHecho({ mensaje: r.mensaje })
            else setError(r.mensaje || "No se pudo enviar. Inténtalo de nuevo.")
        } catch (_e) {
            setError("No se pudo enviar. Revisa tu conexión e inténtalo de nuevo.")
        } finally {
            setEnviando(false)
        }
    }
    const siguiente = () => { if (revisar([preguntas[paso]])) { setPaso(paso + 1); try { window.scrollTo({ top: 0, behavior: "smooth" }) } catch (_e) { /* sin scroll */ } } }

    const sinEncabezado = !d.encabezado && !d.logo
    return (
        <div className={`enc-fondo ${incrustada ? "enc-fondo--previa" : ""}`} style={estilo}>
            {d.fondoImagen ? <div className="enc-fondo__img" style={{ backgroundImage: `url("${d.fondoImagen.replace(/"/g, "%22")}")` }} aria-hidden="true" /> : null}
            <div className="enc-fondo__velo" aria-hidden="true" />
            <main className="enc-contenedor">
                <header className={`enc-cabecera ${sinEncabezado ? "enc-cabecera--simple" : ""}`}>
                    {d.encabezado ? <img className="enc-banner" src={d.encabezado} alt="" /> : null}
                    <div className="enc-cabecera__texto">
                        {d.logo ? <img className="enc-logo" src={d.logo} alt="" /> : null}
                        {encuesta?.nombre_evento ? <p className="enc-evento">{encuesta.nombre_evento}</p> : null}
                        <h1>{encuesta?.titulo || "Encuesta"}</h1>
                        {encuesta?.descripcion ? <p className="enc-descripcion">{encuesta.descripcion}</p> : null}
                    </div>
                </header>

                {estado !== "activa" && !preview ? (
                    <section className="enc-tarjeta enc-aviso">
                        <div className="enc-aviso__icono" aria-hidden="true">{estado === "no_abre" ? "⏳" : estado === "llena" || estado === "respondida" ? "✅" : "🔒"}</div>
                        <h2>{estado === "respondida" ? "Ya respondiste esta encuesta" : estado === "no_abre" ? "Esta encuesta todavía no abre" : estado === "llena" ? "¡Ya tenemos todas las respuestas!" : estado === "cerrada" ? "Esta encuesta ya cerró" : "Esta encuesta no está disponible"}</h2>
                        <p>{estado === "respondida" ? "¡Gracias por participar!" : estado === "no_abre" && encuesta?.abre_en ? `Abre el ${new Date(encuesta.abre_en).toLocaleString("es-EC", { dateStyle: "long", timeStyle: "short" })}.` : "Gracias por tu interés."}</p>
                    </section>
                ) : hecho ? (
                    <section className="enc-tarjeta enc-aviso" aria-live="polite">
                        <div className="enc-aviso__icono" aria-hidden="true">🎉</div>
                        <h2>{hecho.mensaje}</h2>
                        {hecho.simulado ? <p className="enc-suave">(Vista previa: no se guardó nada.)</p> : null}
                    </section>
                ) : (
                    <form onSubmit={(e) => { e.preventDefault(); if (ultima) enviar(); else siguiente() }} noValidate>
                        {enModoUna ? (
                            <div className="enc-progreso" aria-label={`Pregunta ${paso + 1} de ${preguntas.length}`}>
                                <div className="enc-progreso__barra"><span style={{ width: `${((paso + 1) / preguntas.length) * 100}%` }} /></div>
                                <small>{paso + 1} de {preguntas.length}</small>
                            </div>
                        ) : null}
                        {!preguntas.length ? <section className="enc-tarjeta"><p className="enc-suave">Esta encuesta todavía no tiene preguntas.</p></section> : null}
                        {visibles.map((p, i) => (
                            <section key={clave(p)} className={`enc-tarjeta ${errores[clave(p)] ? "enc-tarjeta--error" : ""}`}>
                                <h2 className="enc-pregunta"><span className="enc-num-p">{enModoUna ? paso + 1 : i + 1}.</span> {p.texto}{p.obligatoria ? <em className="enc-obligatoria" title="Obligatoria"> *</em> : null}</h2>
                                {p.ayuda ? <p className="enc-ayuda">{p.ayuda}</p> : null}
                                <Campo p={p} valor={valor(p)} onCambio={(v) => cambiar(p, v)} />
                                {errores[clave(p)] ? <p className="enc-error" role="alert">{errores[clave(p)]}</p> : null}
                            </section>
                        ))}
                        {error ? <p className="enc-error enc-error--grande" role="alert">{error}</p> : null}
                        {preguntas.length ? (
                            <div className="enc-acciones">
                                {enModoUna && paso > 0 ? <button type="button" className="enc-btn enc-btn--suave" onClick={() => setPaso(paso - 1)}>Atrás</button> : <span />}
                                <button type="submit" className="enc-btn" disabled={enviando}>{enviando ? "Enviando…" : ultima ? (encuesta?.texto_boton || "Enviar respuestas") : "Siguiente"}</button>
                            </div>
                        ) : null}
                    </form>
                )}
                <footer className="enc-pie">{preview ? "Vista previa de la encuesta" : "Tus respuestas se guardan de forma segura."}</footer>
            </main>
        </div>
    )
}

