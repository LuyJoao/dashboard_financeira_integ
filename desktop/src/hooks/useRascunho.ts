import { useCallback, useState } from "react";

const PREFIXO = "dashboard-financeira-rascunho:";

export function lerRascunho<T>(chave: string, inicial: T, habilitado: boolean): T {
  if (!habilitado) return inicial;
  try {
    const salvo = localStorage.getItem(`${PREFIXO}${chave}`);
    if (salvo === null) return inicial;

    const lido = JSON.parse(salvo) as T;
    const lidoObjeto = typeof lido === "object" && lido !== null;
    const inicialObjeto = typeof inicial === "object" && inicial !== null;
    return lidoObjeto && inicialObjeto ? { ...inicial, ...lido } : lido;
  } catch {
    return inicial;
  }
}

export function salvarRascunho<T>(chave: string, valor: T, habilitado: boolean): void {
  if (!habilitado) return;
  try {
    localStorage.setItem(`${PREFIXO}${chave}`, JSON.stringify(valor));
  } catch (erro) {
    console.error("Não foi possível salvar o rascunho:", erro);
  }
}

export function limparRascunho(chave: string): void {
  try {
    localStorage.removeItem(`${PREFIXO}${chave}`);
  } catch (erro) {
    console.error("Não foi possível limpar o rascunho:", erro);
  }
}

export function useRascunho<T>(chave: string, inicial: T, habilitado = true) {
  const [dados, setDados] = useState<T>(() => lerRascunho(chave, inicial, habilitado));

  const atualizar = useCallback((novosDados: T | ((anterior: T) => T)) => {
    setDados((anterior) => {
      const novos = typeof novosDados === "function"
        ? (novosDados as (anterior: T) => T)(anterior)
        : novosDados;

      salvarRascunho(chave, novos, habilitado);
      return novos;
    });
  }, [chave, habilitado]);

  const limpar = () => {
    if (habilitado) limparRascunho(chave);
    setDados(inicial);
  };

  return { dados, atualizar, limpar };
}
