import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lerEstado, limparEstado, salvarEstado } from "./useEstadoPersistido";

const valores = new Map<string, string>();
const armazenamento = {
  getItem: vi.fn((chave: string) => valores.get(chave) ?? null),
  setItem: vi.fn((chave: string, valor: string) => valores.set(chave, valor)),
  removeItem: vi.fn((chave: string) => valores.delete(chave)),
};

beforeEach(() => {
  valores.clear();
  vi.stubGlobal("localStorage", armazenamento);
  vi.clearAllMocks();
});

afterEach(() => vi.unstubAllGlobals());

describe("estado de interface persistido", () => {
  it("lê booleanos", () => {
    valores.set("dashboard-financeira-estado:x", "true");
    expect(lerEstado("x", false)).toBe(true);
  });

  it("lê números e null", () => {
    valores.set("dashboard-financeira-estado:n", "7");
    expect(lerEstado("n", 0)).toBe(7);

    valores.set("dashboard-financeira-estado:n", "null");
    expect(lerEstado("n", 0)).toBeNull();
  });

  it("lê objetos", () => {
    valores.set("dashboard-financeira-estado:o", JSON.stringify({ a: 1 }));
    expect(lerEstado("o", {})).toEqual({ a: 1 });
  });

  it("retorna o inicial quando a chave não existe", () => {
    expect(lerEstado("x", false)).toBe(false);
  });

  it("retorna o inicial quando o JSON é inválido", () => {
    valores.set("dashboard-financeira-estado:x", "{");
    expect(lerEstado("x", false)).toBe(false);
  });

  it("grava com o prefixo", () => {
    salvarEstado("x", true);
    expect(valores.get("dashboard-financeira-estado:x")).toBe("true");
  });

  it("remove a chave", () => {
    valores.set("dashboard-financeira-estado:x", "true");
    limparEstado("x");
    expect(valores.has("dashboard-financeira-estado:x")).toBe(false);
  });
});
