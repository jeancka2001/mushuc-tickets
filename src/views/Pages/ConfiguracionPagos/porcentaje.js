// fraccion (0.04) <-> texto en % ("4"). En pantalla siempre se escribe el % (4 = 4 %); al backend va la fraccion.
export const aPorcentaje = (fraccion) => {
    const n = Number(fraccion);
    return Number.isFinite(n) ? String(Math.round(n * 100000) / 1000) : "";
};
export const aFraccion = (texto) => {
    const limpio = String(texto ?? "").trim().replace(",", ".");
    if (limpio === "") return null;
    const n = Number(limpio);
    return Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n * 1000) / 100000 : null;
};
