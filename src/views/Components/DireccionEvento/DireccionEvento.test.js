import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { LugarEvento, CampoDireccionExacta, enlaceMapa, limpiarDireccion } from "./index";

describe("Direccion exacta del evento", () => {
  test("sin direccion muestra el lugar", () => {
    render(<p><LugarEvento evento={{ lugarConcierto: "Coliseo" }} /></p>);
    expect(screen.getByText("Coliseo")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });

  test("con direccion la muestra en vez del lugar, con enlace a Google Maps", () => {
    render(<p><LugarEvento evento={{ lugarConcierto: "Coliseo", direccion_exacta: " Av. 10  de Agosto ", cuidadConcert: "Quito" }} /></p>);
    const link = screen.getByRole("link", { name: "Av. 10 de Agosto" });
    expect(link.getAttribute("href")).toBe("https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("Av. 10 de Agosto, Quito"));
    expect(screen.queryByText("Coliseo")).toBeNull();
  });

  test("no repite la ciudad si ya esta en la direccion", () => {
    expect(enlaceMapa({ direccion_exacta: "Calle 1, Ambato", cuidadConcert: "ambato" })).toContain(encodeURIComponent("Calle 1, Ambato"));
    expect(enlaceMapa({ direccion_exacta: "   " })).toBeNull();
    expect(limpiarDireccion("x".repeat(400))).toHaveLength(300);
  });

  test("el boton abre el campo y Quitar lo vacia", () => {
    const cambios = [];
    const { rerender } = render(<CampoDireccionExacta valor="" onChange={(v) => cambios.push(v)} />);
    expect(screen.queryByRole("textbox")).toBeNull();
    fireEvent.click(screen.getByText(/Agregar dirección exacta/));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Calle 1" } });
    expect(cambios).toEqual(["Calle 1"]);
    rerender(<CampoDireccionExacta valor="Calle 1" onChange={(v) => cambios.push(v)} />);
    fireEvent.click(screen.getByText("Quitar"));
    expect(cambios[cambios.length - 1]).toBe("");
  });

  test("si el evento ya tiene direccion, el campo aparece abierto", () => {
    render(<CampoDireccionExacta valor="Calle 1" onChange={() => {}} />);
    expect(screen.getByRole("textbox").value).toBe("Calle 1");
  });
});
