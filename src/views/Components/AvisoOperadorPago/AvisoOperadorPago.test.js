import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import AvisoOperadorPago, { textoAvisoOperadorPago } from "./index";

describe("Aviso de que el pago va a Tickets Ecuador", () => {
  test("explica que Tickets Ecuador presta el servicio a Mushuc Ticket y que es correcto", () => {
    const t = textoAvisoOperadorPago();
    expect(t).toMatch(/^Tickets Ecuador presta sus servicios a Mushuc Ticket para la venta de boletos\./);
    expect(t).toContain("TICKETSECUADOR S.A.");
    expect(t).toContain("es correcto");
  });

  test("se muestra como nota con el texto", () => {
    render(<AvisoOperadorPago />);
    const nota = screen.getByTestId("aviso-operador-pago");
    expect(nota).toHaveTextContent("Pago seguro.");
    expect(nota).toHaveTextContent("Tickets Ecuador presta sus servicios a Mushuc Ticket");
  });
});
