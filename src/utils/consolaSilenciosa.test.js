import { silenciarConsola } from "./consolaSilenciosa";

const consolaFalsa = () => {
    const llamadas = [];
    const c = {};
    ["log", "info", "debug", "warn", "error"].forEach((m) => { c[m] = (...a) => llamadas.push([m, ...a]); });
    return { c, llamadas };
};

test("en produccion calla log/info/debug/warn pero deja error", () => {
    const { c, llamadas } = consolaFalsa();
    expect(silenciarConsola("production", c)).toBe(true);
    c.log("a"); c.info("b"); c.debug("c"); c.warn("d"); c.error("e");
    expect(llamadas).toEqual([["error", "e"]]);
});

test("en local y en pruebas no toca nada", () => {
    const { c, llamadas } = consolaFalsa();
    expect(silenciarConsola("development", c)).toBe(false);
    expect(silenciarConsola("test", c)).toBe(false);
    c.log("a");
    expect(llamadas).toEqual([["log", "a"]]);
});
