# FinControl — front-end

Interface do FinControl (Tópicos II, UNITINS): Angular 22 com Angular Material.

## Requisitos

| O quê | Versão |
|---|---|
| Node.js | **22.22.3 ou mais novo** (exigência do Angular CLI 22) |
| Back-end | rodando em `http://localhost:8080` (veja o README do `fincontrol-backend`) |
| Keycloak | rodando em `http://localhost:8180` (`docker compose up -d` no back-end) |
| SeaweedFS (S3) | sobe junto no `docker compose up -d` do back-end; guarda as imagens dos planos |

## Como subir

```bash
npm ci
npx ng serve
```

Abra <http://localhost:4200>: sem sessão, o app leva para a tela de login do Keycloak (com o
visual do FinControl). Entre com `admin@fincontrol.com` / `admin12345`. O admin cai no **Painel**.

## Login

O login é feito na tela do **Keycloak** (Authorization Code com PKCE, biblioteca `keycloak-js`): a senha é
digitada só lá e o app recebe apenas os tokens, que ficam em memória.

- `src/app/auth/auth-config.ts`: endereço do Keycloak, realm e client (`fincontrol-frontend`), e a chave
  `AUTH_HABILITADA` para usar o app sem login.
- `AuthService` abre o app recuperando a sessão do Keycloak sem pedir senha (`check-sso`, com
  `public/silent-check-sso.html`), renova o token e faz o logout direto no Keycloak.
- `/login` não tem tela: o `loginGuard` redireciona para o Keycloak, que depois volta para a tela pedida.
- A tela de login (tema), o "Esqueci minha senha" e o Mailpit ficam no `fincontrol-backend` (veja o `KEYCLOAK.md`).
- A tela **Criar conta** continua no app; depois do cadastro, o login do Keycloak já vem com o e-mail preenchido.

## Área administrativa (menu "Admin")

| Tela | O que faz |
|---|---|
| Painel | MRR, receita do mês, receita em risco, novos cadastros e conversão; receita, assinantes e evolução por plano (com a fórmula de cada indicador) |
| Usuários | filtros (situação, cadastro incompleto, troca ou cancelamento agendado), exportar CSV, resumo com linha do tempo, encerrar sessões, simular recusa da cobrança, estornar pagamento |
| Cobranças | "a cobrança de ontem rodou?", dias sem a automática, histórico com falhas e recusas em destaque, rodar agora ("cobrar até" uma data) |
| Pagamentos | todos os pagamentos com filtros (período, plano, forma, situação, nome ou e-mail), totais por situação e estorno com motivo |
| Cupons | limite de usos, planos em que o cupom vale e métricas (usos, desconto concedido) |
| Planos | cadastro dos planos, com a imagem do catálogo (miniatura na lista e botão **Ver catálogo**) |
| Categorias Padrão, Parâmetros Fiscais, Faixas IRPF | cadastros do FinControl |
| Base de CEPs | revisão, verificação, revalidação com o ViaCEP, importação CSV, interruptor da consulta externa e log de consultas |
| Auditoria | quem fez o quê e quando, com o "antes e depois" (somente leitura) |

## Imagens dos planos e catálogo

Atende ao Trabalho 5 (upload em Object Storage S3): no FinControl, os "produtos" são os **planos**.

- **Catálogo de planos** (menu Operacional, rota `/planos/catalogo`): os planos ativos em cards com a imagem,
  os preços, os limites e os módulos. O plano do usuário aparece com o selo **Seu plano**. O admin abre a mesma
  tela pelo botão **Ver catálogo** da lista de planos.
- **Imagem no formulário do plano** (seção "Imagem do catálogo", só na edição; depois de criar um plano, o app
  já abre a edição dele): escolher, trocar, baixar e remover. Escolher ou remover só deixa a alteração
  **pendente** (com prévia local e opção de desfazer); ela é aplicada ao clicar em **Salvar**, depois dos dados
  do plano. Cancelar descarta. Se os dados forem salvos e a imagem falhar, o formulário avisa e mantém a
  alteração pendente para tentar de novo.
- **Validação:** JPEG, PNG ou WebP, até 2 MB. O front confere tipo e tamanho antes de enviar (feedback
  imediato); o back confere de novo pelo conteúdo do arquivo e é quem decide.
- A imagem é lida direto da API (`GET /planos/{id}/imagem?v=...`, pública): o `<img>` e o link **Baixar**
  (`&download=true`) não passam pelo `HttpClient`. O `?v=` muda a cada envio, então o navegador guarda a
  imagem em cache e busca a nova quando ela é trocada.
- Sem imagem, ou se ela não carregar (armazenamento fora do ar), aparece o marcador "Sem imagem".

O endereço do **cadastro completo de cliente** (Criar conta e formulário do admin) usa o componente
`endereco-cliente`, ligado à base própria de CEPs. O formulário de **contatos** continua com o `CepService`.

## Testes e build

```bash
npx ng test --watch=false
npx ng build
```

No Node 25 ou mais novo, o teste `auth.service.spec.ts` ("apaga a sessao do login antigo") falha porque o
`localStorage` experimental do próprio Node substitui o do jsdom. Com o Node 22 LTS ele passa.
