/* Logica pura del tablero del sorteo (sin React, para poder probarla).
   El numero ganador sale DIGITO por DIGITO: cada pulsacion del boton hace girar la ficha grande y el digito que cae se coloca en
   su casilla (|2|6| | | |). */

// Caracteres por los que "gira" la ficha: solo digitos, o digitos y letras si el numero es un codigo
export const juegoDeCaracteres = (alfanumerico) => (alfanumerico ? "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ" : "0123456789")

export const caracterAlAzar = (juego, aleatorio = Math.random) => juego[Math.floor(aleatorio() * juego.length)]

// Casillas del tablero: `total` espacios, con los digitos ya sacados al principio ("" = todavia vacia)
export function casillasDeRonda(total, reveladosYa = []) {
    const n = Math.max(Number(total) || 0, reveladosYa.length, 1)
    return Array.from({ length: n }, (_v, i) => (reveladosYa[i] ?? "").toString().trim())
}

// Pone el digito que acaba de caer en su casilla (sin tocar las demas)
export const ponerDigito = (casillas, posicion, digito) => casillas.map((c, i) => (i === posicion ? String(digito).trim() : c))

// Cuanto gira la ficha antes de caer: cada digito un poco mas que el anterior y el ultimo mucho mas (tension)
export const duracionGiro = (posicion, total, base = 1800) => base + posicion * 250 + (posicion === total - 1 ? 1700 : 0)

// Numero completo que quedo en el tablero ("" si falta algun digito)
export const numeroDelTablero = (casillas) => (casillas.every((c) => c !== "") ? casillas.join("") : "")
