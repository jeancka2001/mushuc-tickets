/* En el telefono el menu lateral se abre con la clase "nav-open" en <html>. Antes solo se cerraba con el boton o tocando
   fuera: al elegir una opcion la pagina cambiaba pero el menu seguia tapando todo. Se cierra al cambiar de pagina. */
export const cerrarMenuMovil = (doc = document) => {
  try { doc.documentElement.classList.remove("nav-open") } catch (_e) { /* sin documento: nada que cerrar */ }
}
