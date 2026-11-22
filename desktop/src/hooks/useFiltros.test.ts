import { describe, expect, it } from "vitest";
import { filtrarValoresInvalidos } from "./useFiltros";

describe("validação de filtros restaurados", () => {
  it("mantém valores válidos", () => {
    const params = new URLSearchParams("mes=05-2026&conta=104+-+Caixa");
    const novos = filtrarValoresInvalidos(params, { mes: ["05-2026"], conta: ["104 - Caixa"] });
    expect(novos.toString()).toBe(params.toString());
  });

  it("remove valores que não existem mais", () => {
    const params = new URLSearchParams("mes=04-2026&conta=104+-+Caixa");
    const novos = filtrarValoresInvalidos(params, { mes: ["05-2026"], conta: ["104 - Caixa"] });
    expect(novos.get("mes")).toBeNull();
    expect(novos.get("conta")).toBe("104 - Caixa");
  });

  it("mantém parâmetros sem regra de validação", () => {
    const params = new URLSearchParams("busca=abc&de=2026-01-01");
    const novos = filtrarValoresInvalidos(params, { mes: ["05-2026"] });
    expect(novos.get("busca")).toBe("abc");
    expect(novos.get("de")).toBe("2026-01-01");
  });

  it("ignora chave ausente ou vazia", () => {
    const params = new URLSearchParams("mes=");
    const novos = filtrarValoresInvalidos(params, { mes: ["05-2026"] });
    expect(novos.get("mes")).toBe("");
  });

  it("não muta o original", () => {
    const params = new URLSearchParams("mes=04-2026");
    filtrarValoresInvalidos(params, { mes: ["05-2026"] });
    expect(params.get("mes")).toBe("04-2026");
  });

  it("retorna a mesma string quando nada muda", () => {
    const params = new URLSearchParams("mes=05-2026&busca=x");
    const novos = filtrarValoresInvalidos(params, { mes: ["05-2026"] });
    expect(novos.toString()).toBe(params.toString());
  });
});
