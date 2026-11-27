# FinControl — front-end

@AGENTS.md

Interface do FinControl (Tópicos II, UNITINS): controle financeiro pessoal/MEI (área do usuário) e área
administrativa (painel, usuários, cobranças, pagamentos, cupons, planos, auditoria, base de CEPs).
Angular 22 com componentes standalone, Angular Material e testes com Vitest.

A API é **outro repositório** (`fincontrol-backend`, normalmente clonado ao lado deste, em
`../fincontrol-backend`), que também sobe o Keycloak (`docker compose up -d`); o front não fala com ele. Os `models/*.model.ts` espelham os
DTOs do back: quando um DTO, endpoint ou código de enum muda lá, ajuste aqui num commit próprio deste repositório.

Documentação para humanos: `README.md` (como subir, login, telas da área administrativa).

## Comandos

```bash
npm ci
npx ng serve                       # http://localhost:4200 (precisa do back em :8080)
npx ng test --watch=false          # Vitest + jsdom
npx ng test --watch=false --include src/app/services/auth.service.spec.ts   # um arquivo
npx ng build                       # build de produção (falha se passar dos budgets do angular.json)
```

Node 22.22.3 ou mais novo (exigência do Angular CLI 22). Prettier: `printWidth` 100 e aspas simples.

## Estrutura (`src/app`)

| Pasta | Conteúdo |
|---|---|
| `components/<area>/<area>-list`, `-form`, `-dialog` | Uma pasta por tela, com `.ts`, `.html` e `.css` separados. Classes sem sufixo (`CupomForm`, `CupomList`) |
| `services` | Um service por recurso da API (`findAll`, `findById`, `create`, `update`, `delete`) |
| `models` | Interfaces da resposta (`Cupom`) e do corpo enviado (`CupomRequest`), mais funções puras do domínio |
| `resolvers` | `ResolveFn` que carrega a entidade nas rotas `edit/:id` |
| `auth` | `auth-config.ts` (`AUTH_HABILITADA`), guards, interceptor do token e aviso de acesso negado |
| `utils` | `form-errors.ts`, `data.ts` (datas ISO), `documento.ts` (CPF/CNPJ), `data-br-adapter.ts`, `arquivo.ts` (validação de imagem e erros de envio) |
| `testing` | `sessao-falsa.ts` (JWT falso e `entrarComo`) e `planos-falsos.ts` (`criarPlano`, `criarImagem`) para os testes |

Rotas em `app.routes.ts`, num único arquivo: as telas do usuário ficam sob `userGuard` e as do admin sob
`adminGuard`, com `title` em pt-BR e `resolve` nas rotas de edição. O menu lateral fica em `app.html`.
`planos/catalogo` fica fora dos dois grupos (USER e ADMIN acessam) e é declarada antes das rotas de planos.

## Convenções do projeto

O `AGENTS.md` traz as boas práticas gerais de Angular. O código atual diverge delas em alguns pontos.
Em código **novo**, siga o `AGENTS.md`. Em código existente, siga o padrão do arquivo e **não** refatore em
massa sem pedirem:

- **Injeção:** use `inject()`. Metade dos arquivos ainda usa injeção pelo construtor; não converta arquivos
  inteiros de passagem.
- **Rotas:** os componentes são importados diretamente, sem lazy loading. Mantenha assim, a menos que a tarefa
  seja justamente essa.
- **Formulários:** use **Reactive Forms** (`FormBuilder`), não Signal Forms, porque os utilitários de erro
  dependem de `FormGroup`. Padrão: um mapa `fieldMessages` por campo, `mensagemDeErro()` no template e
  `limparErrosDaApi()` + `aplicarErrosDaApi()` ao salvar. O back devolve erros no formato `ApiProblem`
  (RFC 9457) com `errors[].field`, que precisa ter o mesmo nome do controle do formulário para o erro aparecer
  no campo certo.
- **URL da API:** cada service tem `private readonly apiUrl = 'http://localhost:8080/...'` (não existe
  `environments/`). Service novo segue o mesmo padrão.
- **Paginação:** listagens usam `PagedResponse<T>` (exportado de `services/categoria.service.ts`) com parâmetros
  `page` e `pageSize`, exibidas com `MatTable` + `MatPaginator` (já traduzido para pt-BR no `app.config.ts`).
- **Datas:** a API usa `yyyy-MM-dd`; converta com `paraDataIso()` e `deDataIso()` de `utils/data.ts`. Locale
  `pt-BR` global: o pipe `| date` já mostra `dd/MM/yyyy` e `| number` usa vírgula.
- **Enums do back:** viram uma classe com `id` e `nome` e uma lista constante (ex.: `models/papel.ts`). Os ids
  são os mesmos do `EnumComId` do back e é o `id` que vai nos campos `idXxx` do request.
- **Feedback:** `MatSnackBar` para mensagens e `ConfirmacaoService.confirmar(...)` (Promise) antes de ações
  destrutivas.
- **Idioma:** nomes de componentes, métodos e campos em português. Comentários sem acentos; textos da interface em
  pt-BR com acentos. Ícones: `<mat-icon>` usa a fonte Material Symbols Outlined.
- **Imagens dos planos (S3 no back):**
  - Validação no front com `validarImagem()` de `utils/arquivo.ts`, só para feedback imediato: o back confere
    de novo pelo conteúdo e é quem decide. O limite (`LIMITE_IMAGEM_BYTES`, 2 MiB) é o mesmo número do back.
  - Erros de envio e remoção passam por `mensagemDeErroDoEnvio()` (trata 0, 413, 503 e o campo `arquivo`).
  - Exiba a imagem salva com o componente `plano-imagem` (`NgOptimizedImage` com `fill` e marcador "Sem
    imagem"). A prévia do arquivo ainda não enviado usa `<img>` comum com URL `blob:` (o `NgOptimizedImage`
    não aceita `blob:`), revogada com `URL.revokeObjectURL` quando deixa de ser usada.
  - A URL vem de `PlanoService.urlImagem(plano)`, com `?v=<versao>`; o download é um link comum com
    `&download=true`, sem blob.
  - A imagem só é alterada no **Salvar** do formulário: escolher ou remover deixa uma alteração pendente
    (`alteracaoImagem`), e o Salvar faz o PUT dos dados e, se der certo, o PUT/DELETE em `/planos/{id}/imagem`.
    Se só a imagem falhar, o form avisa que os dados foram salvos e mantém a alteração pendente. A imagem só
    existe na edição: depois de criar um plano, o form navega para a edição dele.
- **Privacidade (regra do produto):** telas do admin nunca mostram o conteúdo das finanças pessoais dos usuários
  (transações, categorias, contatos), só quantidades.

## Autenticação

O front fala **só com a API** (nunca com o Keycloak, e sem bibliotecas dele). O `AuthService` guarda o access
token em memória; o refresh token fica num cookie `HttpOnly` que só vai nas chamadas a `/auth` com
`withCredentials` e, em `refresh` e `logout`, com o header `X-Requested-With`. O `authInterceptor` envia o token
em toda chamada do `HttpClient`, exceto nas rotas listadas em `ROTAS_PUBLICAS`; endpoint público novo no back
chamado pelo `HttpClient` precisa entrar nessa regex. Só um 401 da renovação encerra a sessão.
A imagem do plano (`GET /planos/{id}/imagem`) é pública, mas o `<img>` e o link de download não passam pelo
`HttpClient`, então o interceptor não muda. Se um dia algum GET dela passar pelo `HttpClient`, libere só o GET
dessa rota: o PUT e o DELETE precisam do token. Para trabalhar sem
login, use `AUTH_HABILITADA = false` em `auth/auth-config.ts` junto com `FINCONTROL_AUTH=false` no back.
**Não commite `AUTH_HABILITADA = false`.**

## Git

Commits no padrão Conventional Commits, em inglês: `feat(cupons): ...`, `fix(usuarios): ...`,
`docs(readme): ...`, `refactor(auth): ...`.
