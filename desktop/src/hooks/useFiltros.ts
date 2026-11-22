import { useCallback, useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";

const PREFIXO = "dashboard-financeira-filtros:";

export function filtrarValoresInvalidos(
  params: URLSearchParams,
  validos: Record<string, string[]>
): URLSearchParams {
  const novos = new URLSearchParams(params);
  for (const [chave, opcoes] of Object.entries(validos)) {
    const valor = novos.get(chave);
    if (valor && !opcoes.includes(valor)) novos.delete(chave);
  }
  return novos;
}

export function useFiltros() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const caminho = location.pathname;
  const chaveStorage = `${PREFIXO}${caminho}`;
  const [caminhoRestaurado, setCaminhoRestaurado] = useState("");

  useEffect(() => {
    if (caminhoRestaurado === caminho) return;

    // A URL tem prioridade; caso contrário, restaura os filtros desta página.
    if (!location.search) {
      try {
        const salvos = localStorage.getItem(chaveStorage);
        if (salvos !== null) {
          setParams(new URLSearchParams(salvos), { replace: true });
        }
      } catch (erro) {
        console.error("Não foi possível restaurar os filtros:", erro);
      }
    }

    setCaminhoRestaurado(caminho);
  }, [caminho, caminhoRestaurado, chaveStorage, location.search, setParams]);

  useEffect(() => {
    // Impede gravar os filtros da página anterior na chave da página atual.
    if (caminhoRestaurado !== caminho) return;

    try {
      localStorage.setItem(chaveStorage, params.toString());
    } catch (erro) {
      console.error("Não foi possível salvar os filtros:", erro);
    }
  }, [params, caminho, chaveStorage, caminhoRestaurado]);

  const get = useCallback((chave: string) => params.get(chave) ?? "", [params]);

  const set = useCallback((chave: string, valor: string) => {
    const novos = new URLSearchParams(params);
    if (valor) novos.set(chave, valor);
    else novos.delete(chave);
    setParams(novos, { replace: true });
  }, [params, setParams]);

  const limpar = useCallback(() => {
    setParams(new URLSearchParams(), { replace: true });
  }, [setParams]);

  const validar = useCallback((validos: Record<string, string[]>) => {
    const novos = filtrarValoresInvalidos(params, validos);
    if (novos.toString() !== params.toString()) {
      setParams(novos, { replace: true });
    }
  }, [params, setParams]);

  return {
    get,
    set,
    limpar,
    validar,
    temFiltro: Array.from(params.keys()).length > 0,
  };
}
