import React from "react"
import "./cintaMushuc.css"

/* Cinta turquesa inclinada con palabras que se desplazan (igual a la de mushucticket.com).
   Solo decoracion: se oculta a los lectores de pantalla y respeta "reducir movimiento". */
const PALABRAS = ["Eventos", "Tradición", "Conexiones", "Entradas", "Expoferia", "Cultura"]

export default function CintaMushuc({ palabras = PALABRAS }) {
    // Se repite la lista para que el desplazamiento sea continuo (la animacion mueve exactamente la mitad)
    const lista = [...palabras, ...palabras, ...palabras, ...palabras]
    return (
        <div className="cinta-mushuc-marco" aria-hidden="true">
        <div className="cinta-mushuc">
            <div className="cinta-mushuc__pista">
                {lista.map((p, i) => (
                    <span key={i} className="cinta-mushuc__item">
                        {p}<span className="cinta-mushuc__punto">✦</span>
                    </span>
                ))}
            </div>
        </div>
        </div>
    )
}
