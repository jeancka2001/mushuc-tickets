import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import BotonProximo, { colorTextoPara } from "./index";

test("sin configurar: 'Próximamente' gris y sin enlace (como siempre)", () => {
  render(<BotonProximo evento={{}} />);
  const boton = screen.getByText("Próximamente");
  expect(boton.tagName).toBe("SPAN");
  expect(boton).toHaveClass("bg-secondary");
});

test("con enlace, texto y color: es un enlace que abre en pestaña nueva", () => {
  render(<BotonProximo evento={{ boton_link: "https://t-ickets.net/X", boton_texto: "Compra aquí", boton_color: "#ff0000" }} />);
  const boton = screen.getByText("Compra aquí");
  expect(boton.tagName).toBe("A");
  expect(boton).toHaveAttribute("href", "https://t-ickets.net/X");
  expect(boton).toHaveAttribute("target", "_blank");
  expect(boton).not.toHaveClass("bg-secondary");
  expect(boton).toHaveStyle({ backgroundColor: "#ff0000" });
});

test("solo enlace: mantiene texto y color por defecto", () => {
  render(<BotonProximo evento={{ boton_link: "https://t-ickets.net/FIESTADELOSDESPECHADOS" }} />);
  const boton = screen.getByText("Próximamente");
  expect(boton.tagName).toBe("A");
  expect(boton).toHaveClass("bg-secondary");
});

test("ignora enlaces y colores invalidos", () => {
  render(<BotonProximo evento={{ boton_link: "javascript:alert(1)", boton_color: "rojo" }} />);
  const boton = screen.getByText("Próximamente");
  expect(boton.tagName).toBe("SPAN");
  expect(boton).toHaveClass("bg-secondary");
});

test("letra negra en fondos claros y blanca en oscuros", () => {
  expect(colorTextoPara("#ffff00")).toBe("#000");
  expect(colorTextoPara("#000080")).toBe("#fff");
  expect(colorTextoPara("#fff")).toBe("#000");
});
