import React, { useState } from "react";
import { Modal } from "react-bootstrap";
import { useDispatch } from "react-redux";
import { setModal } from "StoreRedux/Slice/SuscritorSlice";
import { clearMapa } from "StoreRedux/Slice/mapaLocalSlice";
import { borrarseleccion } from "StoreRedux/Slice/sillasSlice";
import { LimpiarLocalStore, Limpiarseleccion, getVerTienda } from "utils/CarritoLocalStorang";
import { getDatosUsuariosLocalStorag } from "utils/DatosUsuarioLocalStorag";
import { Metodos } from "utils/constantes";
import { PagoRapido } from "utils/Querycomnet";
import { FORMA_PAGO_GRATIS, estadoCarritoGratis, maximoGratis } from "utils/localidadGratis";
import "./BoletosGratis.css";

/* Boletos gratis en la pagina (localidades marcadas como gratis en Evento > Precios > Editar):
   - PasoBoletosGratis: va en lugar de "Seleccione la forma de pago" cuando el carrito tiene localidades gratis. Si
     tambien hay localidades pagadas avisa que se piden aparte; si todo es gratis, sigue a los datos del comprador
     con el metodo "Gratis".
   - ModalBoletosGratis: va en lugar del modal de pago: boton "Obtener boletos gratis" (PagoRapido con el metodo
     "Gratis"); el backend revisa que todo sea gratis y el maximo por persona, deja la compra pagada y manda los
     boletos al correo. */

const lineas = (items) => (Array.isArray(items) ? items : []).filter(Boolean).map((it, i) => ({
    clave: `${it.localidad || "loc"}-${i}`,
    localidad: it.localidad || (it.localidaEspacio && (it.localidaEspacio.localidad || it.localidaEspacio.nombre)) || "Localidad",
    cantidad: Number(it.cantidad) || 0,
    max: maximoGratis(it.localidaEspacio || it),
})).map((l) => ({ ...l, exceso: Math.max(0, l.cantidad - l.max) }));

function ListaGratis({ items }) {
    return (
        <ul className="boletos-gratis__lista">
            {lineas(items).map((l) => (
                <li key={l.clave}>
                    <span>{l.localidad} × {l.cantidad}</span>
                    <span className="boletos-gratis__precio">GRATIS</span>
                </li>
            ))}
        </ul>
    );
}

export function PasoBoletosGratis({ onContinuar }) {
    const dispatch = useDispatch();
    const items = getVerTienda();
    const estado = estadoCarritoGratis(items);
    const volver = () => dispatch(setModal({ nombre: "ModalCarritov", estado: "" }));
    const continuar = () => {
        sessionStorage.setItem(Metodos, FORMA_PAGO_GRATIS);
        onContinuar();
    };
    const maximos = [...new Set(lineas(items).map((l) => l.max))];
    // Carrito con mas boletos gratis que el maximo por persona: hay que quitar los que sobran en el mapa
    const excedidas = lineas(items).filter((l) => l.exceso > 0);
    return (
        <Modal show fullscreen="md-down" centered dialogClassName="boletos-gratis-modal">
            <Modal.Header className="py-3">
                <h5 className="mb-0">Boletos gratis</h5>
                <button className="close" onClick={volver} aria-label="Volver">X</button>
            </Modal.Header>
            <Modal.Body className="boletos-gratis">
                {estado.mezclado ? (
                    <div className="alert alert-warning mb-0" role="alert">
                        Los boletos gratis se piden aparte. En tu carrito hay localidades gratis y pagadas: quita las pagadas
                        para pedir las gratis, o quita las gratis para comprar las demás.
                    </div>
                ) : excedidas.length ? (
                    <div className="alert alert-warning mb-0" role="alert">
                        {excedidas.map((l) => (
                            <p key={l.clave} className="mb-1">
                                En <b>{l.localidad}</b> tienes {l.cantidad} boletos y el máximo gratis por persona es {l.max}: quita {l.exceso}.
                            </p>
                        ))}
                        <p className="mb-0">Vuelve al mapa para ajustar la cantidad.</p>
                    </div>
                ) : (
                    <>
                        <p className="mb-2">Estos boletos no tienen costo: no pagas nada.</p>
                        <ListaGratis items={items} />
                        <p className="boletos-gratis__nota mb-0">
                            Máximo {maximos.length === 1 ? maximos[0] : maximos.join(" o ")} por persona en cada localidad.
                            En el siguiente paso confirmas tus datos y los boletos llegan a tu correo.
                        </p>
                    </>
                )}
            </Modal.Body>
            <Modal.Footer className="d-flex justify-content-between">
                <button className="btn btn-outline-secondary" onClick={volver}>Volver al mapa</button>
                {!estado.mezclado && !excedidas.length && <button className="btn btn-success" onClick={continuar}>Continuar</button>}
            </Modal.Footer>
        </Modal>
    );
}

export function ModalBoletosGratis({ detenervelocidad }) {
    const dispatch = useDispatch();
    const [items] = useState(() => getVerTienda());
    const [enviando, setEnviando] = useState(false);
    const [error, setError] = useState("");
    const [listo, setListo] = useState(false);
    const datos = getDatosUsuariosLocalStorag() || {};

    const cerrar = () => dispatch(setModal({ nombre: "", estado: "" }));
    const volver = () => dispatch(setModal({ nombre: "ModalDetalle", estado: "" }));

    const obtener = async () => {
        setEnviando(true);
        setError("");
        try {
            const r = await PagoRapido("");
            if (r && r.success) {
                if (typeof detenervelocidad === "function") detenervelocidad();
                Limpiarseleccion();
                LimpiarLocalStore();
                dispatch(clearMapa({}));
                dispatch(borrarseleccion({ estado: "seleccionado" }));
                setListo(true);
            } else {
                setError((r && r.message) || "No se pudieron obtener los boletos. Inténtalo de nuevo.");
            }
        } catch (_e) {
            setError("No se pudieron obtener los boletos. Revisa tu conexión e inténtalo de nuevo.");
        } finally {
            setEnviando(false);
        }
    };

    return (
        <Modal show fullscreen="md-down" centered dialogClassName="boletos-gratis-modal">
            <Modal.Header className="py-3">
                <h5 className="mb-0">{listo ? "¡Listo!" : "Obtener boletos gratis"}</h5>
                <button className="close" onClick={listo ? cerrar : volver} aria-label="Cerrar">X</button>
            </Modal.Header>
            <Modal.Body className="boletos-gratis">
                {listo ? (
                    <div role="status">
                        <p className="boletos-gratis__listo">Tus boletos gratis ya están confirmados.</p>
                        <p className="mb-0">Te llegan en unos minutos a <b>{datos.email || "tu correo"}</b>.</p>
                    </div>
                ) : (
                    <>
                        <ListaGratis items={items} />
                        <p className="mb-1">Total a pagar: <b>$0.00</b></p>
                        <p className="boletos-gratis__nota">Los boletos se envían a <b>{datos.email || "tu correo"}</b>.</p>
                        {error && <div className="alert alert-danger py-2 mb-0" role="alert">{error}</div>}
                    </>
                )}
            </Modal.Body>
            <Modal.Footer className="d-flex justify-content-between">
                {listo ? (
                    <button className="btn btn-success ms-auto" onClick={cerrar}>Cerrar</button>
                ) : (
                    <>
                        <button className="btn btn-outline-secondary" onClick={volver} disabled={enviando}>Volver</button>
                        <button className="btn btn-success" onClick={obtener} disabled={enviando || !items.length}>
                            {enviando ? "Confirmando…" : "Obtener boletos gratis"}
                        </button>
                    </>
                )}
            </Modal.Footer>
        </Modal>
    );
}
