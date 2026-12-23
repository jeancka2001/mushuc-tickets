import { cabecerasPlataforma, esBackendPlataforma } from "./plataformaHttp";

describe("cabeceras de plataforma (Mushuc)", () => {
  test("solo las llamadas al backend ms_login", () => {
    expect(esBackendPlataforma("https://api.t-ickets.com/ms_login/api/v1/listareventos/PROCESO/0")).toBe(true);
    expect(esBackendPlataforma("https://api.t-ickets.com/mikroti/algo")).toBe(false);
    expect(esBackendPlataforma("https://pay.deuna.app/x")).toBe(false);
    expect(esBackendPlataforma("")).toBe(false);
  });

  test("XMLHttpRequest (axios) lleva x-plataforma hacia ms_login y nada hacia otros", () => {
    const puestas = [];
    const original = XMLHttpRequest.prototype.setRequestHeader;
    XMLHttpRequest.prototype.setRequestHeader = function (k, v) { puestas.push([this.__urlPlataforma, k, v]); };
    const enviar = (url) => {
      const x = new XMLHttpRequest();
      x.open("GET", url);
      try { x.send(); } catch (_e) { /* jsdom sin red */ }
      x.abort();
    };
    enviar("https://api.t-ickets.com/ms_login/api/v1/meta/config");
    enviar("https://api.t-ickets.com/mikroti/x");
    XMLHttpRequest.prototype.setRequestHeader = original;
    expect(puestas).toEqual([["https://api.t-ickets.com/ms_login/api/v1/meta/config", "x-plataforma", "mushuc"]]);
    expect(cabecerasPlataforma()).toEqual({ "x-plataforma": "mushuc" });
  });
});
