import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import BannerEvento, { BANNER_VACIO, faltaBanner, prepararBanner, bannerDesdeServidor } from "./index";

const mockSubir = jest.fn();
jest.mock("utils/Querypanel", () => ({ Obtenerlinkimagen: (...a) => mockSubir(...a) }));

describe("faltaBanner", () => {
  test("apagado: nunca falta nada", () => expect(faltaBanner(BANNER_VACIO)).toBe(""));
  test("activo sin imagenes dice cual falta", () => {
    expect(faltaBanner({ ...BANNER_VACIO, activo: true })).toMatch(/PC y de celular/);
    expect(faltaBanner({ ...BANNER_VACIO, activo: true, pc: "https://x/a.jpg" })).toMatch(/celular/);
    expect(faltaBanner({ ...BANNER_VACIO, activo: true, movil: "https://x/a.jpg" })).toMatch(/PC/);
  });
  test("activo con las dos: listo", () => {
    expect(faltaBanner({ ...BANNER_VACIO, activo: true, pc: "https://x/a.jpg", movil: "https://x/b.jpg" })).toBe("");
  });
});

describe("prepararBanner", () => {
  beforeEach(() => { mockSubir.mockReset(); });

  test("apagado o incompleto: null y no sube nada", async () => {
    expect(await prepararBanner(BANNER_VACIO, {})).toBeNull();
    expect(await prepararBanner({ ...BANNER_VACIO, activo: true, pc: "https://x/a.jpg" }, {})).toBeNull();
    expect(mockSubir).not.toHaveBeenCalled();
  });

  test("sube solo los archivos nuevos y reutiliza los enlaces ya guardados", async () => {
    mockSubir.mockResolvedValue("https://img/nueva.jpg");
    const archivo = new File(["x"], "a.png", { type: "image/png" });
    const r = await prepararBanner({ activo: true, pc: archivo, movil: "https://img/vieja.jpg", encabezado: "", descripcion: "" },
      { nombreConcierto: "Show", descripcionConcierto: "Desc", fechaConcierto: "2027-05-01" });
    expect(mockSubir).toHaveBeenCalledTimes(1);
    expect(r).toEqual({ link_img: "https://img/nueva.jpg", redirect: "https://img/vieja.jpg", encabezado: "Show", descripcion: "Desc", fecha_presentacion: "2027-05-01" });
  });

  test("si una subida falla, avisa con un error (no crea nada a medias)", async () => {
    mockSubir.mockResolvedValue(null);
    const archivo = new File(["x"], "a.png", { type: "image/png" });
    await expect(prepararBanner({ activo: true, pc: archivo, movil: "https://img/v.jpg" }, {})).rejects.toThrow(/subir/);
  });
});

test("bannerDesdeServidor", () => {
  expect(bannerDesdeServidor(null)).toEqual(BANNER_VACIO);
  expect(bannerDesdeServidor({ link_img: "a", redirect: "b", encabezado: "T", descripcion: "D" })).toEqual({ activo: true, pc: "a", movil: "b", encabezado: "T", descripcion: "D" });
});

describe("<BannerEvento />", () => {
  test("apagado solo muestra el interruptor; al encenderlo aparecen las dos imagenes", () => {
    const onChange = jest.fn();
    const { rerender } = render(<BannerEvento valor={BANNER_VACIO} onChange={onChange} />);
    expect(screen.queryByText(/Imagen para computador/)).toBeNull();
    fireEvent.click(screen.getByRole("checkbox"));
    expect(onChange).toHaveBeenCalledWith({ ...BANNER_VACIO, activo: true });
    rerender(<BannerEvento valor={{ ...BANNER_VACIO, activo: true }} onChange={onChange} />);
    expect(screen.getByText(/Imagen para computador/)).toBeTruthy();
    expect(screen.getByText(/Imagen para celular/)).toBeTruthy();
    expect(screen.getByText(/Falta la imagen de PC y de celular/)).toBeTruthy();
  });

  test("rechaza imagenes de mas de 15 MB", () => {
    const aviso = jest.fn(); const onChange = jest.fn();
    const { container } = render(<BannerEvento valor={{ ...BANNER_VACIO, activo: true }} onChange={onChange} aviso={aviso} idBase="t" />);
    const grande = new File(["x"], "g.png", { type: "image/png" });
    Object.defineProperty(grande, "size", { value: 16 * 1024 * 1024 });
    fireEvent.change(container.querySelector("#tPc"), { target: { files: [grande] } });
    expect(aviso).toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });
});
