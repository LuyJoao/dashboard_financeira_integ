import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lerRascunho, limparRascunho, salvarRascunho } from "./useRascunho";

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

describe("rascunho persistido", () => {
  it("retorna o inicial quando desabilitado, sem acessar o storage", () => {
    expect(lerRascunho("x", { a: 1 }, false)).toEqual({ a: 1 });
    expect(armazenamento.getItem).not.toHaveBeenCalled();
  });

  it("retorna o inicial quando a chave não existe", () => {
    expect(lerRascunho("x", { a: 1 }, true)).toEqual({ a: 1 });
  });

  it("retorna o objeto salvo", () => {
    valores.set("dashboard-financeira-rascunho:x", JSON.stringify({ a: 2 }));
    expect(lerRascunho("x", { a: 1 }, true)).toEqual({ a: 2 });
  });

  it("mescla o salvo com o inicial para preservar campos novos", () => {
    valores.set("dashboard-financeira-rascunho:x", JSON.stringify({ a: 2 }));
    expect(lerRascunho("x", { a: 1, b: "novo" }, true)).toEqual({ a: 2, b: "novo" });
  });

  it("retorna o inicial quando o JSON é inválido", () => {
    valores.set("dashboard-financeira-rascunho:x", "{");
    expect(lerRascunho("x", { a: 1 }, true)).toEqual({ a: 1 });
  });

  it("grava o rascunho com o prefixo", () => {
    salvarRascunho("x", { a: 2 }, true);
    expect(valores.get("dashboard-financeira-rascunho:x")).toBe(JSON.stringify({ a: 2 }));
  });

  it("não grava quando desabilitado", () => {
    salvarRascunho("x", { a: 2 }, false);
    expect(valores.has("dashboard-financeira-rascunho:x")).toBe(false);
  });

  it("remove o rascunho", () => {
    valores.set("dashboard-financeira-rascunho:x", "{}");
    limparRascunho("x");
    expect(valores.has("dashboard-financeira-rascunho:x")).toBe(false);
  });
});
