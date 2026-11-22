import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { Previa, Importacao } from "../api/importacoes";
import type { LancamentoEdicao } from "../api/lancamentos";

// O backend guarda a prévia por 30 minutos; usamos uma margem menor para não confirmar uma prévia já expirada.
export const TTL_PREVIA_MS = 25 * 60 * 1000;

export function previaExpirada(criadaEm: number | null | undefined, agora = Date.now()): boolean {
  return typeof criadaEm === "number" && agora - criadaEm > TTL_PREVIA_MS;
}

type ImportacaoState = {
  previa: Previa | null;
  concluida: Importacao | null;
  correcoes: Record<number, LancamentoEdicao>;
  corrigindoLinha: number | null;
  previaCriadaEm: number | null;

  setPrevia: (previa: Previa) => void;
  setCorrigindoLinha: (linha: number | null) => void;
  atualizarCorrecao: (linha: number, dados: LancamentoEdicao) => void;
  finalizarImportacao: (importacao: Importacao) => void;
  limparRascunho: () => void;
};

export const useImportacaoStore = create<ImportacaoState>()(
  persist(
    (set) => ({
      previa: null,
      concluida: null,
      correcoes: {},
      corrigindoLinha: null,
      previaCriadaEm: null,

      setPrevia: (previa) =>
        set({
          previa,
          correcoes: {},
          concluida: null,
          corrigindoLinha: null,
          previaCriadaEm: Date.now(),
        }),

      setCorrigindoLinha: (linha) =>
        set({ corrigindoLinha: linha }),

      atualizarCorrecao: (linha, dados) =>
        set((state) => ({
          correcoes: {
            ...state.correcoes,
            [linha]: dados,
          },
          corrigindoLinha: null,
        })),

      finalizarImportacao: (importacao) =>
        set({
          concluida: importacao,
          previa: null,
          correcoes: {},
          corrigindoLinha: null,
          previaCriadaEm: null,
        }),

      limparRascunho: () =>
        set({
          previa: null,
          concluida: null,
          correcoes: {},
          corrigindoLinha: null,
          previaCriadaEm: null,
        }),
    }),
    {
      name: "dashboard-financeira-importacao",
      storage: createJSONStorage(() => localStorage),
      version: 1,
      partialize: (state) => ({
        previa: state.previa,
        concluida: state.concluida,
        correcoes: state.correcoes,
        corrigindoLinha: state.corrigindoLinha,
        previaCriadaEm: state.previaCriadaEm,
      }),
    }
  )
);
