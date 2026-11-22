# Plano — Persistência de dados nas telas Contas, Dashboard, Lançamentos, Empresas e Importar

> Status: plano de implementação (testes primeiro).
> Escopo: persistência de **estado local** (filtros, modais/IDs, rascunhos de formulário e wizard de importação).
> Fora do escopo: persistência dos dados financeiros oficiais, que continua sendo responsabilidade do backend/Postgres.

## 1. Princípios e padrões do projeto

Seguir estritamente o que já existe:

- Hooks em `desktop/src/hooks/` (`useFiltros`, `useRascunho`, `useEstadoPersistido`).
- `localStorage` com prefixo `dashboard-financeira-` e `try/catch` com `console.error`.
- Zustand `persist` + `createJSONStorage` para o wizard de importação (`desktop/src/stores/importacaoStore.ts`).
- React Query com `invalidateQueries` após mutations.
- Componentes de formulário com `inputCls`, `btnCls`, `rotulo`, `erroServidor`, `enviando`, `onSalvar`, `onCancelar`.
- Testes com Vitest, no padrão de `desktop/src/lib/token.test.ts`: stub manual de `localStorage` com `vi.stubGlobal`, sem jsdom/Testing Library (não existem no projeto).
- Nada de bibliotecas novas, contextos novos, Redux, sessionStorage ou padrões que não estejam no repositório.

## 2. Estado atual (o que já funciona e o que falta)

| Tela | Filtros | Modal/ID | Rascunho do formulário | Situação |
|---|---|---|---|---|
| Dashboard | `useFiltros` | não se aplica | não se aplica | Funciona; falta validar filtro restaurado inválido |
| Lançamentos | `useFiltros` | `useEstadoPersistido` | `useRascunho` em `FormLancamento` | Funciona; falta limpar rascunho órfão e ID órfão |
| Contas | `useFiltros` | `useEstadoPersistido` | **não existe** em `FormTitulo`/`FormEmpresa`/`FormPagamento` | Incompleto |
| Empresas | `useFiltros` | **`useState`** | **não existe** em `FormEmpresa` | Incompleto |
| Importar | não se aplica | Zustand `persist` | correções no Zustand | Funciona, mas sem TTL e sem limpeza no logout |

Problemas transversais confirmados:

- Chaves de `localStorage` não são por usuário e o `logout` não limpa nada (`desktop/src/auth/AuthContext.tsx:67-71`).
- Filtros restaurados não são validados contra as opções atuais (`useFiltros.ts:13-29`).
- IDs persistidos de registros excluídos ficam presos (`Contas.tsx`, `Lancamentos.tsx`).
- Rascunho antigo pode sobrescrever dados atualizados do servidor sem aviso.
- `Importar.tsx:143-145` não invalida `["saldos"]`.
- Prévia de importação persiste token que expira em 30 min no backend (`backend/app/services/previas.py:9`).

## 3. Decisões de design

1. **Reutilizar os três hooks existentes**, sem criar uma camada nova de estado.
2. **Chaves de rascunho**:
   - Contas: `titulo-novo`, `titulo-edicao-<id>`, `contas-pagamento-<id>`, `contas-nova-empresa`.
   - Empresas: `empresa-nova`.
   - Lançamentos: `lancamento-novo`, `lancamento-edicao-<id>` (já existentes).
3. **Chaves de estado de modal**:
   - Contas: `contas-criando`, `contas-editando-id`, `contas-pagando-id`, `contas-excluindo-id`, `contas-nova-empresa` (já existentes).
   - Lançamentos: `lancamentos-criando`, `lancamentos-editando-id`, `lancamentos-excluindo-id` (já existentes).
   - Empresas: `empresas-nova-empresa` (nova).
4. **Rascunho por ID**: sempre usar `key` no componente e `rascunhoId` específico, como já é feito em `Lancamentos.tsx:224` e `:241`.
5. **Limpeza**: rascunho é limpo **somente no sucesso** da mutation; no cancelar ele é mantido para retomada (mesmo comportamento atual de Lançamentos).
6. **Filtros inválidos**: validar após os dados carregarem e remover apenas a chave inválida.
7. **Isolamento entre usuários**: limpar todas as chaves `dashboard-financeira-*` no `logout` (mínimo viável e sem mudar a assinatura dos hooks).
8. **Importação**: manter o padrão atual (`localStorage` + Zustand), mas adicionar timestamp da prévia e TTL de 25 min (margem para os 30 min do backend) e limpar no logout. O token de prévia continua persistido; isso é uma decisão consciente para preservar a retomada. Alternativa mais segura, se desejado: não persistir `previa` e exigir reenvio do arquivo.
9. **Compatibilidade de rascunho**: ao ler, mesclar o rascunho com o valor inicial, para que campos novos não fiquem `undefined`.

## 4. Fase 0 — Testes primeiro (obrigatório antes da implementação)

Criar os arquivos abaixo **antes** de alterar a implementação. Rodar `npm test` e confirmar que falham pelos motivos esperados (exports/funções ainda inexistentes). Depois implementar até todos passarem.

### 4.1 `desktop/src/hooks/useRascunho.test.ts`

Stub manual de `localStorage` no padrão de `src/lib/token.test.ts`.

Casos:

- `lerRascunho(chave, inicial, false)` retorna `inicial` e não acessa o storage.
- `lerRascunho` retorna `inicial` quando a chave não existe.
- `lerRascunho` retorna o objeto salvo.
- `lerRascunho` mescla o salvo com o inicial: `{ ...inicial, ...salvo }` (campo novo do inicial preservado).
- `lerRascunho` retorna `inicial` quando o JSON é inválido.
- `salvarRascunho(chave, valor, true)` grava JSON com o prefixo `dashboard-financeira-rascunho:`.
- `salvarRascunho(..., false)` não grava.
- `limparRascunho(chave)` remove a chave.

API esperada após a implementação:

```ts
export function lerRascunho<T>(chave: string, inicial: T, habilitado: boolean): T;
export function salvarRascunho<T>(chave: string, valor: T, habilitado: boolean): void;
export function limparRascunho(chave: string): void;
```

### 4.2 `desktop/src/hooks/useEstadoPersistido.test.ts`

Casos:

- Lê valor booleano, número, `null` e objeto.
- Retorna o inicial quando a chave não existe.
- Retorna o inicial quando o JSON é inválido.
- `salvarEstado` grava com o prefixo `dashboard-financeira-estado:`.
- `limparEstado` remove a chave.

API esperada:

```ts
export function lerEstado<T>(chave: string, inicial: T): T;
export function salvarEstado<T>(chave: string, valor: T): void;
export function limparEstado(chave: string): void;
```

### 4.3 `desktop/src/hooks/useFiltros.test.ts`

Testar apenas a função pura, sem renderizar o hook nem o router.

Casos de `filtrarValoresInvalidos(params, validos)`:

- Mantém valores válidos.
- Remove valores que não existem na lista de opções.
- Mantém parâmetros sem regra de validação (ex.: `busca`, `de`, `ate`).
- Ignora chave ausente ou vazia.
- Não muta o `URLSearchParams` original.
- Retorna `toString()` igual quando nada muda (para o hook evitar `setParams` desnecessário).

API esperada:

```ts
export function filtrarValoresInvalidos(
  params: URLSearchParams,
  validos: Record<string, string[]>
): URLSearchParams;
```

### 4.4 `desktop/src/lib/persistencia.test.ts`

Testar a limpeza global no logout.

Casos de `limparPersistencia()`:

- Remove `dashboard-financeira-filtros:/contas`.
- Remove `dashboard-financeira-rascunho:titulo-novo`.
- Remove `dashboard-financeira-estado:contas-criando`.
- Remove `dashboard-financeira-importacao`.
- **Não** remove `token` nem chaves de terceiros.
- Não quebra se o storage lançar erro (opcional, mas recomendado).

API esperada:

```ts
export function limparPersistencia(): void;
```

Para testar, o stub precisa de `length` e `key(i)`, no mesmo estilo manual do teste de token:

```ts
const armazenamento = {
  get length() { return valores.size; },
  key: vi.fn((i: number) => Array.from(valores.keys())[i] ?? null),
  getItem: vi.fn((chave: string) => valores.get(chave) ?? null),
  setItem: vi.fn((chave: string, valor: string) => valores.set(chave, valor)),
  removeItem: vi.fn((chave: string) => valores.delete(chave)),
};
```

### 4.5 `desktop/src/stores/importacaoStore.test.ts`

Importar o store dinamicamente após stubbnar `localStorage` (`vi.resetModules()` + `await import(...)`) para testar a hidratação real do Zustand.

Casos:

- `setPrevia(p)` grava `previa`, `previaCriadaEm` e limpa `correcoes`, `concluida`, `corrigindoLinha`.
- `atualizarCorrecao(linha, dados)` grava a correção e zera `corrigindoLinha`.
- `finalizarImportacao(imp)` grava `concluida` e limpa `previa`, `correcoes`, `corrigindoLinha`, `previaCriadaEm`.
- `limparRascunho()` zera tudo.
- O `localStorage` contém a chave `dashboard-financeira-importacao` após uma ação.
- Ao importar o store com um JSON previamente salvo, `getState()` hidrata os valores.
- `previaExpirada(criadaEm, agora)`:
  - `false` quando `criadaEm` é `null`.
  - `false` antes de 25 min.
  - `true` depois de 25 min.

API esperada:

```ts
export const TTL_PREVIA_MS: number; // 25 * 60 * 1000
export function previaExpirada(criadaEm: number | null, agora?: number): boolean;
```

### 4.6 Testes de formulários

Não criar testes de renderização de formulário: o projeto não tem jsdom nem Testing Library, e adicioná-los seria introduzir um padrão/dependência nova. A integração dos formulários será garantida por:

- `npx tsc --noEmit` (props e tipos).
- Checklist manual da seção 7.
- Testes dos hooks puros (seções 4.1 a 4.3), que são a base da persistência.

## 5. Fase 1 — Implementação

### 5.1 Novo `desktop/src/lib/persistencia.ts`

Criar seguindo o padrão de `lib/token.ts` (lógica de armazenamento isolada e testável).

```ts
const PREFIXO = "dashboard-financeira-";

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
```

### 5.2 `desktop/src/hooks/useRascunho.ts`

- Exportar `lerRascunho` e `salvarRascunho`.
- Manter `limparRascunho` como está.
- `lerRascunho` deve mesclar objeto salvo com o inicial:

```ts
const salvo = JSON.parse(texto) as T;
const objeto = typeof salvo === "object" && salvo !== null;
const inicialObjeto = typeof inicial === "object" && inicial !== null;
return objeto && inicialObjeto ? { ...inicial, ...salvo } : salvo;
```

- `useRascunho` passa a usar os helpers exportados.
- `limpar` do hook deve remover do storage **e** resetar o estado em memória para o último `inicial` (usar `useRef`). Isso permite um botão “Descartar rascunho” sem desmontar o formulário.
- Manter a assinatura `{ dados, atualizar, limpar }`.

### 5.3 `desktop/src/hooks/useEstadoPersistido.ts`

- Exportar `lerEstado`, `salvarEstado` e `limparEstado`.
- O hook continua retornando `[valor, setValor] as const`.
- Nenhuma mudança de comportamento além da extração dos helpers.

### 5.4 `desktop/src/hooks/useFiltros.ts`

- Exportar `filtrarValoresInvalidos`.
- Adicionar `validar` ao retorno:

```ts
const validar = useCallback((validos: Record<string, string[]>) => {
  const novos = filtrarValoresInvalidos(params, validos);
  if (novos.toString() !== params.toString()) {
    setParams(novos, { replace: true });
  }
}, [params, setParams]);
```

- Retornar `{ get, set, limpar, validar, temFiltro }`.
- Manter o comportamento atual de restauração/gravação por rota.

### 5.5 `desktop/src/components/FormTitulo.tsx`

- Adicionar `rascunhoId?: string` ao `Props`.
- Substituir os `useState` de `tipo`, `forma`, `empresaId`, `numero`, `valorTxt`, `vencimento`, `descricao`, `pagoEm` por um único `useRascunho`, no mesmo formato de `FormLancamento.tsx:38-87`.

```ts
const inicialRascunho = {
  tipo: inicial.tipo,
  forma: inicial.forma,
  empresaId: inicial.empresa_id,
  numero: inicial.numero,
  valorTxt: inicial.valor === 0 ? "" : valorParaCampo(inicial.valor),
  vencimento: inicial.vencimento,
  descricao: inicial.descricao,
  pagoEm: inicial.pago_em ?? "",
};
const { dados, atualizar, limpar } = useRascunho(
  rascunhoId ?? "titulo-sem-persistencia",
  inicialRascunho,
  Boolean(rascunhoId)
);
```

- Cada `onChange` atualiza via `atualizar(anterior => ({ ...anterior, campo }))`.
- `enviar` monta `TituloEdicao` a partir de `dados`:

```ts
const dadosTitulo: TituloEdicao = {
  tipo: dados.tipo,
  forma: dados.forma,
  empresa_id: dados.empresaId,
  numero: dados.numero.trim(),
  descricao: dados.descricao.trim(),
  valor: centavos,
  vencimento: dados.vencimento,
  pago_em: dados.pagoEm || null,
};
```

- Manter `erros` como `useState`.
- Opcional (recomendado): quando `rascunhoId` existir, exibir um botão secundário “Descartar rascunho” ao lado de “Cancelar”, chamando `limpar`. Mesmo estilo do botão “Cancelar”.

### 5.6 `desktop/src/components/FormEmpresa.tsx`

- Adicionar `rascunhoId?: string` ao `Props`.
- Substituir `nome`, `tipo`, `cnpj` por `useRascunho`:

```ts
const inicialRascunho = { nome: "", tipo: "fornecedor" as TipoEmpresa, cnpj: "" };
const { dados, atualizar, limpar } = useRascunho(
  rascunhoId ?? "empresa-sem-persistencia",
  inicialRascunho,
  Boolean(rascunhoId)
);
```

- `enviar` usa `dados.nome`, `dados.tipo`, `dados.cnpj`.
- Manter `erro` como `useState`.
- Opcional: botão “Descartar rascunho” com `limpar`.

### 5.7 `desktop/src/pages/Contas.tsx`

- Importar `limparRascunho` de `../hooks/useRascunho`.
- `FormPagamento`: trocar `useState(hojeSaoPauloISO())` por `useRascunho` com chave `contas-pagamento-${titulo.id}`:

```ts
const { dados, atualizar } = useRascunho(
  `contas-pagamento-${titulo.id}`,
  { data: hojeSaoPauloISO() },
  true
);
```

- Passar `rascunhoId` ao `FormTitulo`:

```tsx
rascunhoId={editando ? `titulo-edicao-${editando.id}` : "titulo-novo"}
```

- Passar `rascunhoId="contas-nova-empresa"` ao `FormEmpresa`.
- `salvar.onSuccess`: limpar o rascunho correspondente usando as variáveis da mutation:

```ts
onSuccess: (_dados, variaveis) => {
  if (variaveis.id) limparRascunho(`titulo-edicao-${variaveis.id}`);
  else limparRascunho("titulo-novo");
  if (pagandoId != null) limparRascunho(`contas-pagamento-${pagandoId}`);
  setCriando(false);
  setEditandoId(null);
  setPagandoId(null);
  qc.invalidateQueries({ queryKey: ["titulos"] });
},
```

- `excluir.onSuccess`: limpar `titulo-edicao-${excluindoId}` antes de zerar o ID.
- Adicionar efeito de limpeza de IDs órfãos após `consulta.data` carregar:

```ts
useEffect(() => {
  if (!consulta.data) return;
  const ids = new Set(consulta.data.map((t) => t.id));
  if (editandoId != null && !ids.has(editandoId)) setEditandoId(null);
  if (pagandoId != null && !ids.has(pagandoId)) setPagandoId(null);
  if (excluindoId != null && !ids.has(excluindoId)) setExcluindoId(null);
}, [consulta.data, editandoId, pagandoId, excluindoId]);
```

- Validar filtros restaurados depois que os dados carregarem:

```ts
useEffect(() => {
  if (!consulta.data) return;
  f.validar({
    tipo: Object.keys(TIPOS),
    status: Object.values(ROTULO_STATUS),
    empresa: nomesEmpresas,
  });
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [consulta.data, nomesEmpresas, tipo, status, empresa]);
```

### 5.8 `desktop/src/pages/Empresas.tsx`

- Trocar `const [novaEmpresa, setNovaEmpresa] = useState(false);` por:

```ts
const [novaEmpresa, setNovaEmpresa] = useEstadoPersistido("empresas-nova-empresa", false);
```

- Importar `useEstadoPersistido` e `limparRascunho`.
- Passar `rascunhoId="empresa-nova"` ao `FormEmpresa`.
- Em `cadastrar.onSuccess`, chamar `limparRascunho("empresa-nova")`.
- Remover `useState` do import de React se não sobrar uso.
- Validar `tipo` restaurado:

```ts
useEffect(() => {
  if (!empresasQ.data) return;
  f.validar({ tipo: Object.keys(TIPOS) });
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [empresasQ.data, tipo]);
```

### 5.9 `desktop/src/pages/Lancamentos.tsx`

- `salvar.onSuccess` deve limpar usando a variável da mutation, não o estado do closure:

```ts
onSuccess: (_dados, variaveis) => {
  limparRascunho(`lancamento-edicao-${variaveis.id}`);
  setEditandoId(null);
  atualizarTelas();
},
```

- `excluir.onSuccess`: limpar `lancamento-edicao-${excluindoId}` antes de zerar o ID.
- Adicionar o mesmo efeito de IDs órfãos de Contas para `editandoId` e `excluindoId`.
- Adicionar `qc.invalidateQueries({ queryKey: ["saldos"] })` em `atualizarTelas`.
- Validar filtros restaurados após `categoriasQ.data`:

```ts
useEffect(() => {
  if (!categoriasQ.data) return;
  f.validar({
    banco: CONTAS_FIXAS,
    categoria: categorias,
    tipo: ["Receita", "Despesa", "Investimento"],
  });
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [categoriasQ.data, categorias, banco, categoria, tipo]);
```

### 5.10 `desktop/src/pages/Dashboard.tsx`

- Validar os filtros restaurados após `d` carregar:

```ts
useEffect(() => {
  if (!d) return;
  f.validar({ mes: d.meses, conta: d.contas, categoria: d.categorias });
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [d, mes, conta, categoria]);
```

- Importar `useEffect` de React.
- Não mudar o cálculo de `calcular` nem os componentes de gráfico.

### 5.11 `desktop/src/stores/importacaoStore.ts`

- Adicionar `previaCriadaEm: number | null` ao state.
- `setPrevia` grava `previaCriadaEm: Date.now()`.
- `finalizarImportacao` e `limparRascunho` gravam `previaCriadaEm: null`.
- Incluir `previaCriadaEm` no `partialize`.
- Exportar `TTL_PREVIA_MS` e `previaExpirada`.
- Manter `version: 1` e o nome `dashboard-financeira-importacao`.

### 5.12 `desktop/src/pages/Importar.tsx`

- Ler `previaCriadaEm` do store.
- Calcular `const expirada = previa ? previaExpirada(previaCriadaEm) : false;`.
- Se `expirada`:
  - Mostrar aviso no mesmo estilo dos avisos existentes (`rounded-xl border border-amber-200 bg-amber-50 ...`).
  - Desabilitar o botão de confirmar (`bloqueado` inclui `expirada`).
  - Manter “Escolher outro arquivo” e “Cancelar” funcionando.
- Em `confirmar.onSuccess`, adicionar `qc.invalidateQueries({ queryKey: ["saldos"] })`.
- Não persistir `arquivo` (é `File`); manter como está.
- Não mudar o fluxo de correções.

### 5.13 `desktop/src/auth/AuthContext.tsx`

- Importar `limparPersistencia` de `../lib/persistencia` e `useImportacaoStore` de `../stores/importacaoStore`.
- No `logout`, antes de `setUser(null)`:

```ts
useImportacaoStore.getState().limparRascunho();
limparPersistencia();
```

- A ordem importa: o reset do store grava no `localStorage`; a limpeza remove a chave em seguida.

### 5.14 Opcional — `desktop/src/pages/Saldos.tsx`

- Mesmo problema de filtro `mes` inválido. Se quiser consistência total, adicionar:

```ts
useEffect(() => {
  if (!d) return;
  f.validar({ mes: d.meses });
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [d, mes]);
```

Não é obrigatório para o escopo pedido.

## 6. Ordem de execução (checklist)

1. Criar os 5 arquivos de teste da seção 4.
2. Rodar `npm test` e registrar as falhas esperadas (funções/exports ausentes).
3. Implementar `lib/persistencia.ts` + helpers dos hooks (5.1 a 5.4).
4. Rodar `npm test` até os testes de hooks/lib passarem.
5. Implementar formulários (5.5 e 5.6).
6. Implementar páginas Contas, Empresas, Lançamentos e Dashboard (5.7 a 5.10).
7. Implementar store/Importar (5.11 e 5.12).
8. Implementar limpeza no logout (5.13).
9. Rodar `npm test` e `npx tsc --noEmit`.
10. Rodar `npm run build` (o projeto usa `tsc --noEmit && vite build`).
11. Executar o checklist manual da seção 7.

## 7. Checklist manual de validação

### Contas
- Abrir “Novo título”, preencher tipo, empresa, número, valor, vencimento, descrição e “pago em”.
- Fechar o app e reabrir: o modal deve reabrir com os dados preenchidos.
- Salvar com sucesso: o rascunho deve sumir; reabrir “Novo título” deve começar vazio.
- Editar um título, alterar campos, fechar sem salvar e reabrir: o rascunho deve voltar.
- “Marcar como pago”, alterar a data, fechar e reabrir: a data deve voltar.
- “Nova empresa” dentro de Contas: preencher, fechar e reabrir; os dados devem voltar.

### Empresas
- Abrir “Nova empresa”, preencher, fechar o app e reabrir: modal e dados devem voltar.
- Salvar: rascunho deve sumir.
- Filtrar por tipo, sair e voltar: filtro deve permanecer.

### Lançamentos
- Criar lançamento, digitar, fechar o app e reabrir: rascunho deve voltar.
- Salvar: rascunho deve sumir.
- Editar lançamento, alterar, cancelar e reabrir: rascunho deve voltar.
- Excluir um lançamento: o rascunho daquele ID não deve ficar órfão no `localStorage`.
- Sair e entrar com outro usuário: nenhum rascunho do anterior deve aparecer.

### Dashboard
- Selecionar mês/conta/categoria, sair e voltar: filtros devem permanecer.
- Simular remoção de uma conta/mês/categoria (ou usar dados de teste): o filtro inválido deve ser descartado, sem deixar o select em branco nem o dashboard zerado.

### Importar
- Enviar planilha, chegar à prévia, fechar o app e reabrir em menos de 25 min: a prévia deve voltar.
- Deixar passar mais de 25 min: a tela deve avisar que a prévia expirou e bloquear o confirmar, mantendo “Escolher outro arquivo”.
- Corrigir uma linha, fechar e reabrir: a correção deve permanecer.
- Concluir a importação: a tela de sucesso deve aparecer; “Importar outra planilha” deve limpar tudo.
- Sair e entrar com outro usuário: nenhuma prévia/correção do anterior deve aparecer.
- Após importar, abrir Saldos: os saldos devem refletir os lançamentos importados (invalidação de `["saldos"]`).

## 8. Riscos e observações

- **Token da prévia**: o padrão atual persiste o token no `localStorage`. O plano mantém isso por compatibilidade com o Zustand `persist`, mas adiciona TTL e limpeza no logout. Se a política do projeto for “nenhum token no localStorage”, a alternativa é remover `previa` do `partialize` e exigir reenvio do arquivo após reload.
- **Rascunho antigo x dado atualizado**: o rascunho tem prioridade sobre o valor do servidor. O botão opcional “Descartar rascunho” existe para o usuário voltar ao valor atual. Sem ele, o comportamento é o mesmo já usado em Lançamentos.
- **Testes de formulário**: não serão automatizados sem jsdom/Testing Library. A cobertura fica nos hooks puros + typecheck + checklist manual, respeitando as dependências atuais.
- **Filtros por rota**: o comportamento de a URL ter prioridade sobre o storage é mantido. Links com query string continuam sobrescrevendo os filtros salvos daquela rota, como hoje.

## 9. Arquivos afetados (resumo)

Novos:
- `desktop/src/lib/persistencia.ts`
- `desktop/src/lib/persistencia.test.ts`
- `desktop/src/hooks/useRascunho.test.ts`
- `desktop/src/hooks/useEstadoPersistido.test.ts`
- `desktop/src/hooks/useFiltros.test.ts`
- `desktop/src/stores/importacaoStore.test.ts`

Alterados:
- `desktop/src/hooks/useRascunho.ts`
- `desktop/src/hooks/useEstadoPersistido.ts`
- `desktop/src/hooks/useFiltros.ts`
- `desktop/src/components/FormTitulo.tsx`
- `desktop/src/components/FormEmpresa.tsx`
- `desktop/src/pages/Contas.tsx`
- `desktop/src/pages/Empresas.tsx`
- `desktop/src/pages/Lancamentos.tsx`
- `desktop/src/pages/Dashboard.tsx`
- `desktop/src/pages/Importar.tsx`
- `desktop/src/stores/importacaoStore.ts`
- `desktop/src/auth/AuthContext.tsx`
- (opcional) `desktop/src/pages/Saldos.tsx`

## 10. Critérios de aceite

- Todos os testes novos passam com `npm test`.
- `npx tsc --noEmit` sem erros.
- `npm run build` conclui.
- Checklist manual da seção 7 aprovado.
- Nenhuma chave `dashboard-financeira-*` sobrevive ao logout.
- Nenhum dado financeiro oficial é gravado no `localStorage` além dos rascunhos/prévia já existentes.
