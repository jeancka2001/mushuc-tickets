import React from "react";
import { MARCA } from "marca";

/* Aviso al cliente de Mushuc: los pagos (tarjeta, transferencia, deposito, Deuna...) se hacen a nombre de Tickets
   Ecuador, que presta sus servicios a Mushuc Ticket para la venta de boletos. Asi no se asusta al ver otro nombre en la
   pasarela, en su estado de cuenta o en las cuentas bancarias. */
export const textoAvisoOperadorPago = () =>
    `${MARCA.operador.nombre} presta sus servicios a ${MARCA.nombre} para la venta de boletos. ` +
    `Por eso tu pago aparece a nombre de ${MARCA.operador.nombre} (${MARCA.pagos.titular}): es correcto y tu compra queda registrada en ${MARCA.nombre}.`;

const AvisoOperadorPago = ({ className = "" }) => (
    <div className={`d-flex align-items-start rounded p-2 ${className}`}
        style={{ background: "#EAFBF4", color: "#000000", fontSize: "0.85rem", lineHeight: 1.4, textAlign: "left" }}
        role="note" data-testid="aviso-operador-pago">
        <i className="bi bi-shield-check mr-2 me-2" aria-hidden="true" style={{ fontSize: "1.1rem", color: "#3C3C3C" }}></i>
        <span><b>Pago seguro.</b> {textoAvisoOperadorPago()}</span>
    </div>
);

export default AvisoOperadorPago;
