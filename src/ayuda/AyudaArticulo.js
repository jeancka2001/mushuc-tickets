import React from "react"
import { Link } from "react-router-dom"

/* Un tema de ayuda ya preparado (ayuda.js prepararTema). El texto solo admite **negrita**. */

export function TextoAyuda({ texto }) {
    const partes = String(texto || "").split(/(\*\*[^*]+\*\*)/g)
    return (
        <>
            {partes.map((p, i) => (p.startsWith("**") && p.endsWith("**") && p.length > 4 ? <strong key={i}>{p.slice(2, -2)}</strong> : <React.Fragment key={i}>{p}</React.Fragment>))}
        </>
    )
}

export default function AyudaArticulo({ tema, relacionados = [], irA, alElegir, compacto = false }) {
    if (!tema) return null
    const Titulo = compacto ? "h4" : "h2"
    return (
        <article className={"ayuda-articulo" + (compacto ? " ayuda-articulo--compacto" : "")}>
            <p className="ayuda-articulo__seccion">{tema.seccion}</p>
            <Titulo className="ayuda-articulo__titulo">{tema.titulo}</Titulo>
            <p className="ayuda-articulo__resumen">{tema.resumen}</p>
            {tema.quien ? <p className="ayuda-articulo__quien">Lo puede hacer: {tema.quien}</p> : null}

            <ol className="ayuda-pasos">
                {tema.pasos.map((p, i) => (
                    <li key={i}><TextoAyuda texto={p} /></li>
                ))}
            </ol>

            {tema.notas.length ? (
                <div className="ayuda-notas">
                    <h3 className="ayuda-notas__titulo">Ten en cuenta</h3>
                    <ul>
                        {tema.notas.map((n, i) => (
                            <li key={i}><TextoAyuda texto={n} /></li>
                        ))}
                    </ul>
                </div>
            ) : null}

            {irA ? (
                <Link className="btn ayuda-ir" to={irA}>Ir a la página</Link>
            ) : null}

            {relacionados.length ? (
                <div className="ayuda-relacionados">
                    <h3 className="ayuda-notas__titulo">También te puede servir</h3>
                    <ul>
                        {relacionados.map((r) => (
                            <li key={r.id}>
                                {alElegir ? (
                                    <button type="button" className="ayuda-enlace" onClick={() => alElegir(r)}>{r.titulo}</button>
                                ) : (
                                    <Link className="ayuda-enlace" to={"/admin/Ayuda/" + r.id}>{r.titulo}</Link>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
            ) : null}
        </article>
    )
}
