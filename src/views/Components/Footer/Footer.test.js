import React from "react";
import { render, screen } from "@testing-library/react";

jest.mock("react-redux", () => ({ useSelector: (fn) => fn({ SuscritorSlice: {} }) }));
jest.mock("marca", () => {
  const real = jest.requireActual("marca");
  return { ...real, MARCA: { ...real.MARCA, redes: { ...real.MARCA.redes, facebook: "https://facebook.com/mushuc", instagram: "#", tiktok: "#", youtube: "" } } };
});

const Footer = require("./index").default;

describe("Pie de pagina de Mushuc", () => {
  test("solo muestra las redes que tienen cuenta (no las de '#')", () => {
    render(<Footer />);
    expect(screen.getByLabelText("Facebook").getAttribute("href")).toBe("https://facebook.com/mushuc");
    expect(screen.queryByLabelText("Instagram")).toBeNull();
    expect(screen.queryByLabelText("TikTok")).toBeNull();
    expect(screen.queryByLabelText("YouTube")).toBeNull();
  });
});
