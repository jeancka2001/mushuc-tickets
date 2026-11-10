/* Logica pura del tablero tipo casino (sin React, para poder probarla). */

export const esNumerico = (valor) => /^\d+$/.test(String(valor ?? ""))

// Caracteres por los que "gira" cada casilla: solo digitos si el numero es numerico, digitos y letras si es un codigo
export const juegoDeCaracteres = (valor) => (esNumerico(valor) ? "0123456789" : "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ")

// Casillas que muestra el tablero: las del sorteo (digitos) o mas si el numero es mas largo.
// Un numero (de boleto) mas corto se rellena con ceros a la izquierda; un codigo no se toca.
export function casillasDe(numero, digitos) {
    const texto = String(numero ?? "").toUpperCase()
    const n = Math.max(Number(digitos) || 0, texto.length, 1)
    return esNumerico(texto) ? texto.padStart(n, "0").split("") : texto.padEnd(n, " ").split("")
}

export const casillasVacias = (digitos) => Array.from({ length: Math.max(Number(digitos) || 6, 1) }, () => "-")

// Casillas que ya se fijaron cuando van `fijadas` casillas (de izquierda a derecha); el resto sigue girando
export function estadoCasillas(meta, fijadas, aleatorio) {
    const juego = juegoDeCaracteres(meta.join(""))
    return meta.map((c, i) => (i < fijadas ? c : juego[Math.floor(aleatorio() * juego.length)]))
}

// Milisegundos que tarda en fijarse cada casilla: va creciendo hacia la ultima para dar tension
export const retardoCasilla = (indice, total, base = 900) => base + indice * 420 + (indice === total - 1 ? 900 : 0)

// Nombre bonito del boleto para el mensaje
export const textoNumero = (resultado) => String(resultado?.numero ?? "")
