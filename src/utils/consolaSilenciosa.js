/* En la pagina publicada (build de produccion) no se muestran los mensajes de depuracion en la consola del navegador:
   console.log / info / debug / warn quedan mudos. console.error se deja para poder ver fallas reales.
   En local (npm start) y en las pruebas todo sigue saliendo como siempre.
   El aviso de seguridad (Self-XSS) lo imprime public/js/eventos.js antes de que cargue la app, asi que se mantiene. */
const nada = () => {};

export function silenciarConsola(entorno = process.env.NODE_ENV, consola = typeof console !== "undefined" ? console : null) {
    if (entorno !== "production" || !consola) return false;
    ["log", "info", "debug", "warn"].forEach((m) => { consola[m] = nada; });
    return true;
}

silenciarConsola();
