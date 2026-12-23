import React, { useState } from "react"
import { MARCA } from "marca"
import logoFeria from "assets/marca/expo-feria-septima.svg"
import "./promoFeria.css"

/* Franja arriba de la pagina que lleva a www.mushucticket.com, donde se compran los stands de la feria.
   Usa los colores de esa pagina para que se reconozca la misma promocion. Se puede cerrar (vuelve en la
   proxima visita) y desaparece sola desde la fecha "hasta" de MARCA.promoFeria. */
const CLAVE_CERRADA = "promoFeriaCerrada"

export function promoVigente(promo, hoy = new Date()) {
    if (!promo || !promo.activo || !promo.url) return false
    if (!promo.hasta) return true
    const fin = new Date(promo.hasta + "T00:00:00-05:00")
    return isNaN(fin) ? true : hoy < fin
}

const leerCerrada = () => {
    try { return sessionStorage.getItem(CLAVE_CERRADA) === "1" } catch (e) { return false }
}

export default function PromoFeria({ promo = MARCA.promoFeria }) {
    const [cerrada, setCerrada] = useState(leerCerrada)
    if (cerrada || !promoVigente(promo)) return null

    const cerrar = () => {
        try { sessionStorage.setItem(CLAVE_CERRADA, "1") } catch (e) { /* sin almacenamiento: solo se oculta ahora */ }
        setCerrada(true)
    }

    return (
        <aside className="promo-feria" aria-label={promo.titulo}>
            <a className="promo-feria__enlace" href={promo.url} target="_blank" rel="noopener noreferrer">
                <img className="promo-feria__logo" src={logoFeria} alt="" width="52" height="52" />
                <span className="promo-feria__texto">
                    <strong className="promo-feria__titulo">{promo.titulo}</strong>
                    <span className="promo-feria__detalle">
                        <span className="promo-feria__fechas">{promo.fechas}</span>
                        <span className="promo-feria__mensaje">{promo.mensaje}</span>
                    </span>
                </span>
                <span className="promo-feria__boton">{promo.boton} <span aria-hidden="true">→</span></span>
            </a>
            <button type="button" className="promo-feria__cerrar" onClick={cerrar} aria-label="Cerrar promoción de la feria">×</button>
        </aside>
    )
}
