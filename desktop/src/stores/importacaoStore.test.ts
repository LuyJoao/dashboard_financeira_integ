import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Importacao, Previa } from "../api/importacoes";
import type { LancamentoEdicao } from "../api/lancamentos";

const valores = new Map<string, string>();
const armazenamento = {
  getItem: vi.fn((chave: string) => valores.get(chave) ?? null),
  setItem: vi.fn((chave: string, valor: string) => valores.set(chave, valor)),
  removeItem: vi.fn((chave: string) => valores.delete(chave)),
};

beforeEach(() => {
  valores.clear();
  vi.resetModules();
  vi.stubGlobal("localStorage", armazenamento);
  vi.clearAllMocks();
});

afterEach(() => vi.unstubAllGlobals());

const previa = (): Previa => ({
  token: "t",
  arquivo_nome: "Base.xlsx",
  total_linhas: 10,
  novas: 1,
  atualizadas: 0,
  iguais: 9,
  linhas_erro: 0,
  periodos: ["05-2026"],
  categorias: ["Categoria"],
  amostra: [],
  atualizadas_detalhe: [],
  erros: [],
  saldos: [],
  aplicado: [],
});

const correcao: LancamentoEdicao = {
  data: "2026-05-01",
  banco: "104 - Caixa",
  categoria: "Categoria",
  tipo: "Despesa",
  descricao: "Teste",
  observacao: "",
  valor: -100,
};

const importacao: Importacao = {
  id: 1,
  arquivo_nome: "Base.xlsx",
  enviado_em: "2026-05-01T10:00:00-03:00",
  usuario_nome: "Teste",
  linhas_total: 10,
  linhas_novas: 1,
  linhas_atualizadas: 0,
  linhas_iguais: 9,
  linhas_erro: 0,
  status: "concluida",
};

describe("persistência do wizard de importação", () => {
  it("setPrevia grava a prévia e limpa o estado anterior", async () => {
    const { useImportacaoStore } = await import("./importacaoStore");
    useImportacaoStore.getState().setCorrigindoLinha(187);
    useImportacaoStore.getState().atualizarCorrecao(187, correcao);

    useImportacaoStore.getState().setPrevia(previa());

    const estado = useImportacaoStore.getState();
    expect(estado.previa).toEqual(previa());
    expect(estado.previaCriadaEm).toBeTypeOf("number");
    expect(estado.correcoes).toEqual({});
    expect(estado.concluida).toBeNull();
    expect(estado.corrigindoLinha).toBeNull();
  });

  it("atualizarCorrecao grava a correção e fecha o modal", async () => {
    const { useImportacaoStore } = await import("./importacaoStore");
    useImportacaoStore.getState().setCorrigindoLinha(187);

    useImportacaoStore.getState().atualizarCorrecao(187, correcao);

    expect(useImportacaoStore.getState().correcoes[187]).toEqual(correcao);
    expect(useImportacaoStore.getState().corrigindoLinha).toBeNull();
  });

  it("finalizarImportacao grava a conclusão e limpa a prévia", async () => {
    const { useImportacaoStore } = await import("./importacaoStore");
    useImportacaoStore.getState().setPrevia(previa());

    useImportacaoStore.getState().finalizarImportacao(importacao);

    const estado = useImportacaoStore.getState();
    expect(estado.concluida).toEqual(importacao);
    expect(estado.previa).toBeNull();
    expect(estado.correcoes).toEqual({});
    expect(estado.corrigindoLinha).toBeNull();
    expect(estado.previaCriadaEm).toBeNull();
  });

  it("limparRascunho zera todo o estado", async () => {
    const { useImportacaoStore } = await import("./importacaoStore");
    useImportacaoStore.getState().setPrevia(previa());
    useImportacaoStore.getState().atualizarCorrecao(187, correcao);

    useImportacaoStore.getState().limparRascunho();

    const estado = useImportacaoStore.getState();
    expect(estado.previa).toBeNull();
    expect(estado.concluida).toBeNull();
    expect(estado.correcoes).toEqual({});
    expect(estado.corrigindoLinha).toBeNull();
    expect(estado.previaCriadaEm).toBeNull();
  });

  it("persiste no localStorage após uma ação", async () => {
    const { useImportacaoStore } = await import("./importacaoStore");
    useImportacaoStore.getState().setPrevia(previa());

    const salvo = valores.get("dashboard-financeira-importacao");
    expect(salvo).toBeTruthy();

    const json = JSON.parse(salvo!);
    expect(json.state.previa.token).toBe("t");
    expect(json.state.previaCriadaEm).toBeTypeOf("number");
  });

  it("hidrata a prévia salva", async () => {
    valores.set(
      "dashboard-financeira-importacao",
      JSON.stringify({
        state: {
          previa: previa(),
          concluida: null,
          correcoes: {},
          corrigindoLinha: null,
          previaCriadaEm: 123,
        },
        version: 1,
      })
    );

    const { useImportacaoStore } = await import("./importacaoStore");
    expect(useImportacaoStore.getState().previa).toEqual(previa());
    expect(useImportacaoStore.getState().previaCriadaEm).toBe(123);
  });

  it("expira a prévia após o TTL", async () => {
    const { TTL_PREVIA_MS, previaExpirada } = await import("./importacaoStore");
    const agora = 1_000_000;

    expect(previaExpirada(null, agora)).toBe(false);
    expect(previaExpirada(agora - TTL_PREVIA_MS + 1, agora)).toBe(false);
    expect(previaExpirada(agora - TTL_PREVIA_MS - 1, agora)).toBe(true);
  });
});
