
import { FormEvent, useState } from "react";
import type { LancamentoEdicao, Tipo } from "../api/lancamentos";
import {
  OBS_APLICACAO,
  parseValorBRL,
  validar,
  valorParaCampo,
} from "../lib/lancamentos";
import { useRascunho } from "../hooks/useRascunho";
import { btnCls, inputCls } from "./ui";

type Props = {
  inicial: LancamentoEdicao;
  contas: string[];
  categorias: string[];
  enviando: boolean;
  erroServidor?: string;
  rascunhoId?: string;
  nota?: string;
  onSalvar: (dados: LancamentoEdicao) => void;
  onCancelar: () => void;
};

const rotulo = "mb-1 block text-xs text-slate-500";

export function FormLancamento({
  inicial,
  contas,
  categorias,
  enviando,
  erroServidor,
  nota,
  onSalvar,
  onCancelar,
  rascunhoId,
}: Props) {
  const inicialRascunho = {
    data: inicial.data,
    banco: inicial.banco,
    categoria: inicial.categoria,
    tipo: inicial.tipo,
    descricao: inicial.descricao,
    observacao: inicial.observacao,
    valorTxt: inicial.valor === 0 ? "" : valorParaCampo(inicial.valor),
  };

  const chaveRascunho = rascunhoId ?? "lancamento-sem-persistencia";

  const { dados, atualizar, limpar } = useRascunho(
    chaveRascunho,
    inicialRascunho,
    Boolean(rascunhoId)
  );

  const [erros, setErros] = useState<string[]>([]);

  const {
    data,
    banco,
    categoria,
    tipo,
    descricao,
    observacao,
    valorTxt,
  } = dados;

  const setData = (data: string) =>
    atualizar((atual) => ({ ...atual, data }));

  const setBanco = (banco: string) =>
    atualizar((atual) => ({ ...atual, banco }));

  const setCategoria = (categoria: string) =>
    atualizar((atual) => ({ ...atual, categoria }));

  const setTipo = (tipo: Tipo) =>
    atualizar((atual) => ({ ...atual, tipo }));

  const setDescricao = (descricao: string) =>
    atualizar((atual) => ({ ...atual, descricao }));

  const setObservacao = (observacao: string) =>
    atualizar((atual) => ({ ...atual, observacao }));

  const setValorTxt = (valorTxt: string) =>
    atualizar((atual) => ({ ...atual, valorTxt }));

  function enviar(e: FormEvent) {
    e.preventDefault();

    const centavos = parseValorBRL(valorTxt);

    if (centavos === null) {
      setErros([
        "Valor inválido. Digite só números e vírgula, por exemplo 1234,56 (o sinal vem do tipo).",
      ]);
      return;
    }

    // Receita entra com sinal positivo; Despesa e Investimento, negativo.
    const dadosLancamento: LancamentoEdicao = {
      data,
      banco,
      categoria,
      tipo,
      descricao: descricao.trim(),
      observacao: observacao.trim(),
      valor: (tipo === "Receita" ? 1 : -1) * centavos,
    };

    const problemas = validar(dadosLancamento);
    setErros(problemas);

    if (problemas.length === 0) {
      onSalvar(dadosLancamento);
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className={rotulo}>Data</span>
          <input
            className={inputCls}
            type="date"
            value={data}
            onChange={(e) => setData(e.target.value)}
            required
          />
        </label>

        <label>
          <span className={rotulo}>Conta</span>
          <select
            className={inputCls}
            value={banco}
            onChange={(e) => setBanco(e.target.value)}
          >
            {contas.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>

        <label>
          <span className={rotulo}>Categoria</span>
          <select
            className={inputCls}
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
          >
            {categorias.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>

        <label>
          <span className={rotulo}>Tipo</span>
          <select
            className={inputCls}
            value={tipo}
            onChange={(e) => setTipo(e.target.value as Tipo)}
          >
            <option>Receita</option>
            <option>Despesa</option>
            <option>Investimento</option>
          </select>
        </label>

        <label>
          <span className={rotulo}>Valor (R$)</span>
          <input
            className={inputCls}
            inputMode="decimal"
            value={valorTxt}
            onChange={(e) => setValorTxt(e.target.value)}
          />
        </label>

        <label>
          <span className={rotulo}>Observação</span>

          {categoria === "Aplicação Financeira" ? (
            <select
              className={inputCls}
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
            >
              <option value="">Escolha...</option>
              {OBS_APLICACAO.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          ) : (
            <input
              className={inputCls}
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
            />
          )}
        </label>
      </div>

      <label className="block">
        <span className={rotulo}>Descrição</span>
        <input
          className={inputCls}
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />
      </label>

      <p className="text-xs text-slate-500">
        {nota ??
          "O sinal do valor vem do tipo. Reimportar a mesma planilha sobrescreve esta edição."}
      </p>

      {erros.length > 0 && (
        <ul className="list-disc space-y-1 rounded-md bg-red-50 p-3 pl-6 text-sm text-red-700">
          {erros.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      {erroServidor && (
        <p className="text-sm text-red-600">{erroServidor}</p>
      )}

      <div className="flex justify-end gap-3 pt-2">
        {rascunhoId && (
          <button
            type="button"
            className="rounded-md border px-4 py-2 text-sm hover:bg-slate-50"
            onClick={limpar}
            disabled={enviando}
          >
            Descartar rascunho
          </button>
        )}

        <button
          type="button"
          className="rounded-md border px-4 py-2 text-sm hover:bg-slate-50"
          onClick={onCancelar}
          disabled={enviando}
        >
          Cancelar
        </button>

        <button className={btnCls} disabled={enviando}>
          {enviando ? "Salvando..." : "Salvar"}
        </button>
      </div>
    </form>
  );
}
