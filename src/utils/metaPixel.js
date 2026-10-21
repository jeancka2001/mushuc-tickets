// Pixel de Meta (Facebook / Instagram) para la pagina publica.
//
// APAGADO hasta que se configure el ID del pixel en el BACKEND (MS-LOGIN, variable META_PIXEL_ID;
// ver function/metaCapi.js). La pagina lo pregunta a /api/v1/meta/config: no hace falta volver a
// compilar el front para activarlo ni para cambiarlo.
//
// Reglas (manejo de datos):
//  - Solo carga si el cliente ACEPTO las cookies de analitica y publicidad en el banner (tickets_cookies_consent).
//    Si despues las rechaza, se le dice a Meta que no use mas sus datos (fbq consent revoke).
//  - Nunca en el panel (/admin, /auth) ni con una sesion del panel abierta (admin / vendedor):
//    las ventas del personal no son compras de anuncios.
//  - El "Purchase" NO se envia desde aqui: muchos pagos se confirman despues (transferencia aprobada,
//    banco, webhooks), cuando el cliente ya cerro la pagina. Lo envia el backend por la API de
//    Conversiones apenas la compra queda pagada, con los datos que se guardan al crearla (datosCompraMeta).
//  - Solo los eventos de este archivo: se apaga la configuracion automatica de Meta (autoConfig), que por
//    defecto registra clics en botones y datos de la pagina por su cuenta.
//  - Un solo pixel para todo el sitio: cada evento lleva el concierto (content_ids = codigoEvento,
//    content_name = nombre), asi en Meta se separan conversiones y publicos por concierto.
//  - Nada de esto puede romper la pagina: cada funcion atrapa sus errores.
import { AxioBoleteria } from "./index";
import { clienteInfo } from "./DatosUsuarioLocalStorag";

// Misma clave que views/Components/Cookies (no se importa de ahi para no traer un componente a utils)
const CLAVE_CONSENTIMIENTO = "tickets_cookies_consent";
const CLAVE_FBCLID = "meta_fbclid";
const MAX_PENDIENTES = 20;

const estado = { config: null, inicio: null, activo: false, pendientes: [] };

const consentimiento = () => {
    try { return (JSON.parse(localStorage.getItem(CLAVE_CONSENTIMIENTO)) || {}).analitica === true; } catch (e) { return false; }
};
const sesionDelPanel = () => {
    try { return clienteInfo() != null; } catch (e) { return false; }
};
const rutaDelPanel = () => /^\/(admin|auth)(\/|$)/i.test(window.location.pathname || "");
const permitido = () => consentimiento() && !sesionDelPanel() && !rutaDelPanel();

// Si el cliente llego desde un anuncio (?fbclid=...), se recuerda en la sesion para atribuir la compra
// aunque navegue dentro de la pagina (React no recarga y el parametro se pierde de la URL).
try {
    const fbclid = new URLSearchParams(window.location.search).get("fbclid");
    if (fbclid) sessionStorage.setItem(CLAVE_FBCLID, JSON.stringify({ fbclid, t: Date.now() }));
} catch (e) { /* sin sessionStorage */ }

// ID del pixel configurado en el backend (null = apagado). Se pide una sola vez.
const pixelConfigurado = () => {
    if (!estado.config) {
        estado.config = AxioBoleteria.get("api/v1/meta/config")
            .then(({ data }) => (data && data.activo && /^\d{5,25}$/.test(String(data.pixelId)) ? String(data.pixelId) : null))
            .catch(() => null);
    }
    return estado.config;
};

// Codigo base oficial de Meta (fbevents.js), cargado de forma asincrona: no frena la pagina.
const cargarScriptMeta = () => {
    /* eslint-disable */
    !function (f, b, e, v, n, t, s) {
        if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) };
        if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0;
        t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s)
    }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    /* eslint-enable */
};

const enviar = (evento, datos, eventId) => {
    if (typeof window.fbq !== "function") return;
    const limpio = {};
    Object.entries(datos || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "" && !(typeof v === "number" && isNaN(v))) limpio[k] = v; });
    if (eventId) window.fbq("track", evento, limpio, { eventID: String(eventId) });
    else window.fbq("track", evento, limpio);
};

// Carga el pixel si esta configurado y permitido. Una sola vez; envia el PageView inicial.
export const iniciarMetaPixel = () => {
    try {
        if (estado.activo) return Promise.resolve(true);
        if (!permitido()) return Promise.resolve(false);
        if (!estado.inicio) {
            estado.inicio = pixelConfigurado().then((pixelId) => {
                if (!pixelId || !permitido()) { estado.inicio = null; return false; }
                cargarScriptMeta();
                window.fbq("consent", "grant");
                // Sin "eventos automaticos" de Meta (clics en botones, datos de la pagina): solo se envian los
                // eventos definidos en este archivo. Tiene que ir ANTES del init.
                window.fbq("set", "autoConfig", false, pixelId);
                window.fbq("init", pixelId);
                window.fbq("track", "PageView");
                estado.activo = true;
                estado.pendientes.splice(0).forEach(([ev, d, id]) => enviar(ev, d, id));
                return true;
            }).catch(() => { estado.inicio = null; return false; });
        }
        return estado.inicio;
    } catch (e) {
        return Promise.resolve(false);
    }
};

// Evento estandar de Meta (ViewContent, AddToCart, InitiateCheckout, AddPaymentInfo, CompleteRegistration...)
export const eventoMeta = (evento, datos = {}, eventId = null) => {
    try {
        if (!permitido()) return;
        if (estado.activo) { enviar(evento, datos, eventId); return; }
        if (estado.pendientes.length < MAX_PENDIENTES) estado.pendientes.push([evento, datos, eventId]);
        iniciarMetaPixel();
    } catch (e) { /* nunca rompe la pagina */ }
};

// Cambio de pagina dentro de React (no hay recarga): PageView. La primera la manda iniciarMetaPixel.
export const paginaVistaMeta = () => {
    try {
        if (!permitido()) return;
        if (estado.activo) window.fbq("track", "PageView");
        else iniciarMetaPixel();
    } catch (e) { /* nunca rompe la pagina */ }
};

// El cliente acepto o rechazo las cookies en el banner
export const actualizarConsentimientoMeta = (acepta) => {
    try {
        if (acepta) {
            if (estado.activo && typeof window.fbq === "function") window.fbq("consent", "grant");
            else iniciarMetaPixel();
            return;
        }
        estado.pendientes = [];
        if (typeof window.fbq === "function") window.fbq("consent", "revoke");
    } catch (e) { /* nunca rompe la pagina */ }
};

const leerCookie = (nombre) => {
    try {
        const m = document.cookie.match(new RegExp("(?:^|; )" + nombre + "=([^;]*)"));
        return m ? decodeURIComponent(m[1]) : "";
    } catch (e) { return ""; }
};

// Datos para que el backend envie el Purchase cuando la compra quede pagada (se mandan al crear la compra).
// null si el pixel esta apagado, no hay permiso de cookies o es una venta del panel.
export const datosCompraMeta = async () => {
    try {
        if (!permitido()) return null;
        if (!(await pixelConfigurado())) return null;
        let fbc = leerCookie("_fbc");
        if (!fbc) {
            const guardado = JSON.parse(sessionStorage.getItem(CLAVE_FBCLID) || "null");
            if (guardado && guardado.fbclid) fbc = `fb.1.${guardado.t}.${guardado.fbclid}`;
        }
        return { fbp: leerCookie("_fbp") || undefined, fbc: fbc || undefined, url: window.location.href };
    } catch (e) {
        return null;
    }
};

// ---------- Atajos con los datos de esta pagina ----------
const numero = (v) => {
    const n = parseFloat(v);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : undefined;
};

// El cliente abre un evento para comprar
export const metaVerEvento = (evento) => {
    if (!evento) return;
    eventoMeta("ViewContent", {
        content_ids: [String(evento.codigoEvento || "")],
        content_name: evento.nombreConcierto,
        content_type: "product",
        currency: "USD",
    });
};

// El cliente confirmo sus entradas y pasa a pagar. items: el carrito (getVerTienda)
export const metaIniciarCompra = (evento, items = []) => {
    const lista = Array.isArray(items) ? items.filter((i) => Number(i && i.cantidad) > 0) : [];
    const cantidad = lista.reduce((a, i) => a + (parseInt(i.cantidad, 10) || 0), 0);
    const valor = lista.reduce((a, i) => a + (parseFloat(i.valor) || 0) * (parseInt(i.cantidad, 10) || 0), 0);
    const datos = {
        content_ids: [String((evento && evento.codigoEvento) || "")],
        content_name: evento && evento.nombreConcierto,
        content_type: "product",
        contents: lista.map((i) => ({ id: `${(evento && evento.codigoEvento) || "evento"}-${i.localidad}`, quantity: parseInt(i.cantidad, 10) || 1 })),
        num_items: cantidad || undefined,
        value: numero(valor) || undefined,
        currency: "USD",
    };
    eventoMeta("AddToCart", datos);
    eventoMeta("InitiateCheckout", datos);
};

// El cliente eligio como pagar y se registra la compra
export const metaInfoPago = (metodo, total, evento) => {
    eventoMeta("AddPaymentInfo", {
        content_ids: [String((evento && evento.codigoEvento) || "")],
        content_category: metodo,
        value: numero(total),
        currency: "USD",
    });
};

// Registro de un cliente nuevo
export const metaRegistro = () => eventoMeta("CompleteRegistration", { status: true });
