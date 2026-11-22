import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { limparPersistencia } from "./persistencia";

const valores = new Map<string, string>();
const armazenamento = {
  get length() {
    return valores.size;
  },
  key: vi.fn((i: number) => Array.from(valores.keys())[i] ?? null),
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

describe("limpeza da persistência local", () => {
  it("remove apenas as chaves do aplicativo", () => {
    valores.set("dashboard-financeira-filtros:/contas", "empresa=X");
    valores.set("dashboard-financeira-rascunho:titulo-novo", "{}");
    valores.set("dashboard-financeira-estado:contas-criando", "true");
    valores.set("dashboard-financeira-importacao", "{}");
    valores.set("token", "abc");
    valores.set("outra-chave", "1");

    limparPersistencia();

    expect(valores.has("dashboard-financeira-filtros:/contas")).toBe(false);
    expect(valores.has("dashboard-financeira-rascunho:titulo-novo")).toBe(false);
    expect(valores.has("dashboard-financeira-estado:contas-criando")).toBe(false);
    expect(valores.has("dashboard-financeira-importacao")).toBe(false);
    expect(valores.get("token")).toBe("abc");
    expect(valores.get("outra-chave")).toBe("1");
  });

  it("não quebra quando o storage falha", () => {
    vi.stubGlobal("localStorage", {
      get length(): number {
        throw new Error("falha");
      },
      key: vi.fn(),
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    });

    expect(() => limparPersistencia()).not.toThrow();
  });
});
