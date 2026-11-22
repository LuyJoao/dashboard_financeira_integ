const PREFIXO = "dashboard-financeira-";

/**
 * Remove somente o estado local do aplicativo (filtros, rascunhos, modais e wizard de importação).
 * Não remove o token de login nem chaves de terceiros.
 */
export function limparPersistencia(): void {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const chave = localStorage.key(i);
      if (chave?.startsWith(PREFIXO)) localStorage.removeItem(chave);
    }
  } catch (erro) {
    console.error("Não foi possível limpar o estado persistido:", erro);
  }
}
