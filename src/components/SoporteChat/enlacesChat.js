/* Enlace "Mis compras" de un aviso del chat (<sitio>/?compra=ID, ver backend function/avisoCompraAprobada.js).
   Si es del MISMO sitio, el chat lo abre en la misma pestaña: la sesion del cliente vive en sessionStorage y en una pestaña
   nueva el cliente aparecia sin sesion, en la portada. Devuelve el id de la compra o null (enlace normal, otra pestaña). */
export function compraDelEnlace(url, origen = typeof window !== "undefined" ? window.location.origin : "") {
    try {
        const u = new URL(String(url || ""));
        if (!origen || u.origin !== origen || u.pathname !== "/") return null;
        const id = Number(u.searchParams.get("compra"));
        return Number.isInteger(id) && id > 0 ? id : null;
    } catch (_e) {
        return null;
    }
}
