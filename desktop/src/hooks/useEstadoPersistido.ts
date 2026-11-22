import { useEffect, useState } from "react";

const PREFIXO = "dashboard-financeira-estado:";

export function lerEstado<T>(chave: string, inicial: T): T {
  try {
    const salvo = localStorage.getItem(`${PREFIXO}${chave}`);
    return salvo === null ? inicial : (JSON.parse(salvo) as T);
  } catch {
    return inicial;
  }
}

export function salvarEstado<T>(chave: string, valor: T): void {
  try {
    localStorage.setItem(`${PREFIXO}${chave}`, JSON.stringify(valor));
  } catch (erro) {
    console.error("Não foi possível salvar o estado da página:", erro);
  }
}

export function limparEstado(chave: string): void {
  try {
    localStorage.removeItem(`${PREFIXO}${chave}`);
  } catch (erro) {
    console.error("Não foi possível limpar o estado da página:", erro);
  }
}

/**
 * Persiste somente estado de interface (modal aberto, ID selecionado etc.).
 * Não use para armazenar tokens ou dados financeiros oficiais.
 */
export function useEstadoPersistido<T>(chave: string, inicial: T) {
  const [valor, setValor] = useState<T>(() => lerEstado(chave, inicial));

  useEffect(() => {
    salvarEstado(chave, valor);
  }, [chave, valor]);

  return [valor, setValor] as const;
}
