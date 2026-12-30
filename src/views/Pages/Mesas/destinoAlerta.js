/* Donde se monta el dialogo de una mesa (SweetAlert de Mesas/index.js).
   Se saca del mapa con un portal porque el mapa tiene transform (zoom +/-) y un position:fixed adentro quedaba del
   tamano de la mesa. Pero si el mapa esta dentro de un modal de react-bootstrap (compra del cliente, venta del
   personal, espacios), el modal tiene una trampa de foco (enforceFocus): cualquier elemento FUERA de el que recibe
   el foco se lo devuelve al modal. En document.body el selector "Sillas extra" no se podia abrir (los botones si
   funcionaban porque el clic igual llega). Por eso va adentro del modal abierto (su div.modal, que ocupa toda la
   pantalla y no tiene transform) y, si no hay modal, a document.body como antes. */
export function destinoAlerta() {
    if (typeof document === "undefined") return null
    const abiertos = document.querySelectorAll(".modal.show")
    return abiertos.length ? abiertos[abiertos.length - 1] : document.body
}
