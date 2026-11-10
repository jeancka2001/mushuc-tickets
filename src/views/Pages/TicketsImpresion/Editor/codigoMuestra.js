/* Codigo (QR) de muestra con el mismo formato que los reales: 8 caracteres hexadecimales en minuscula (ej. 19884cb9).
   Siempre el mismo para la misma semilla, asi el diseno no cambia solo mientras se edita. */
export function codigoDeMuestra(semilla = "") {
    let h = 2166136261
    for (const c of String(semilla)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0 }
    return h.toString(16).padStart(8, "0").slice(-8)
}
