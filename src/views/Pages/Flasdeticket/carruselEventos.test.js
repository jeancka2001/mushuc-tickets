import { carruselConEventos } from "./carruselEventos";

const manual = { id: 1, evento: null, link_img: "a", redirect: "b" };
const auto = { id: 2, codigo_evento: "ABC", evento: '{"codigoEvento":"ABC","estado":"ACTIVO","viejo":true}', link_img: "c", redirect: "d" };

describe("carruselConEventos", () => {
  test("banner de evento: usa el evento vivo del listado", () => {
    const r = carruselConEventos([auto], [{ codigoEvento: "ABC", estado: "ACTIVO", nombreConcierto: "Nuevo" }], true);
    expect(r).toHaveLength(1);
    expect(JSON.parse(r[0].evento).nombreConcierto).toBe("Nuevo");
    expect(JSON.parse(r[0].evento).viejo).toBeUndefined();
  });

  test("banner de evento que ya no esta activo: se oculta", () => {
    expect(carruselConEventos([auto], [{ codigoEvento: "OTRO" }], true)).toEqual([]);
  });

  test("antes de cargar los eventos se muestra como llego (sin vaciar el carrusel)", () => {
    expect(carruselConEventos([auto], [], false)).toEqual([auto]);
  });

  test("los banners manuales (Noticias) no cambian nunca", () => {
    expect(carruselConEventos([manual, auto], [], true)).toEqual([manual]);
    expect(carruselConEventos([manual], [], false)).toEqual([manual]);
  });

  test("conserva el orden y tolera datos vacios", () => {
    const r = carruselConEventos([auto, manual], [{ codigoEvento: "ABC" }], true);
    expect(r.map((x) => x.id)).toEqual([2, 1]);
    expect(carruselConEventos(undefined, [], true)).toEqual([]);
  });
});

describe("imagenMovil", () => {
  const { imagenMovil } = require("./carruselEventos");
  const pc = "https://codigomarret.online/upload/img/banner.jpg";
  test("usa la imagen de celular; si ahi hay un enlace o nada, la de PC", () => {
    const cel = "https://codigomarret.online/upload/img/celular.jpg";
    expect(imagenMovil({ link_img: pc, redirect: cel })).toBe(cel);
    expect(imagenMovil({ link_img: pc, redirect: "https://docs.google.com/forms/d/e/abc/viewform" })).toBe(pc);
    expect(imagenMovil({ link_img: pc, redirect: "" })).toBe(pc);
    expect(imagenMovil({ link_img: pc })).toBe(pc);
  });
});
