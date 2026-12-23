/* Mushuc Ticket usa el MISMO backend que Tickets Ecuador (api.t-ickets.com/ms_login). Para que el backend sepa que la
   peticion viene de Mushuc (y devuelva solo eventos, compras, chats, usuarios, pixeles... de Mushuc), TODAS las llamadas
   a ese backend llevan la cabecera "x-plataforma: mushuc".

   Se instala una sola vez, antes que nada (primer import de src/index.js), sobre XMLHttpRequest (lo usan todas las
   instancias de axios) y fetch (RTK Query y los fetch sueltos). Solo toca las llamadas a /ms_login: a otros servidores
   (pasarelas, mikroti, etc.) no se les agrega nada, porque una cabecera desconocida podria hacer fallar su CORS. */

export const PLATAFORMA = "mushuc";
const HOST_BACKEND = "api.t-ickets.com";
const RUTA_BACKEND = "/ms_login";

export const esBackendPlataforma = (url) => {
  if (!url) return false;
  try {
    const u = new URL(String(url), window.location.href);
    return u.host === HOST_BACKEND && u.pathname.startsWith(RUTA_BACKEND);
  } catch (_e) {
    return false;
  }
};

export const cabecerasPlataforma = () => ({ "x-plataforma": PLATAFORMA });

export function instalarCabecerasPlataforma() {
  if (typeof window === "undefined" || window.__cabecerasPlataforma) return;
  window.__cabecerasPlataforma = true;

  if (typeof XMLHttpRequest !== "undefined") {
    const abrir = XMLHttpRequest.prototype.open;
    const enviar = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (metodo, url, ...resto) {
      this.__urlPlataforma = url;
      return abrir.call(this, metodo, url, ...resto);
    };
    XMLHttpRequest.prototype.send = function (cuerpo) {
      if (esBackendPlataforma(this.__urlPlataforma)) {
        for (const [k, v] of Object.entries(cabecerasPlataforma())) {
          try { this.setRequestHeader(k, v); } catch (_e) { /* ya enviada: nada que hacer */ }
        }
      }
      return enviar.call(this, cuerpo);
    };
  }

  if (typeof window.fetch === "function") {
    const fetchOriginal = window.fetch;
    window.fetch = function (entrada, opciones) {
      const url = typeof entrada === "string" || entrada instanceof URL ? String(entrada) : entrada && entrada.url;
      if (!esBackendPlataforma(url)) return fetchOriginal.call(this, entrada, opciones);
      const base = (opciones && opciones.headers) || (typeof Request !== "undefined" && entrada instanceof Request ? entrada.headers : undefined);
      const headers = new Headers(base || {});
      for (const [k, v] of Object.entries(cabecerasPlataforma())) headers.set(k, v);
      return fetchOriginal.call(this, entrada, { ...(opciones || {}), headers });
    };
  }
}

instalarCabecerasPlataforma();
