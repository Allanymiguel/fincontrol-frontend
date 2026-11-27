# FinControl — front-end

Interface do FinControl (Tópicos II, UNITINS): Angular 22 com Angular Material.

## Requisitos

| O quê | Versão |
|---|---|
| Node.js | **22.22.3 ou mais novo** (exigência do Angular CLI 22) |
| Back-end | rodando em `http://localhost:8080` (veja o README do `fincontrol-backend`) |
| Keycloak | sobe com `docker compose up -d` no back-end; só o back-end fala com ele |
| SeaweedFS (S3) | sobe junto no `docker compose up -d` do back-end; guarda as imagens dos planos |

## Como subir

```bash
npm ci
npx ng serve
```

Abra <http://localhost:4200>: sem sessão, o app mostra a tela de login. Entre com
`admin@fincontrol.com` / `admin12345`. O admin cai no **Painel**.

## Autenticação

O front fala **só com a API**; é o back-end Quarkus que conversa com o Keycloak.

| Tela ou ação | Chamada |
|---|---|
| Entrar (`/login`) | `POST /auth/login` |
| Criar conta (`/registro`) | `POST /auth/registro/simples` ou `/completo` |
| Esqueci minha senha (`/esqueci-senha`) | `POST /auth/esqueci-senha` (o link chega por e-mail) |
| Recuperar a sessão ao abrir e renovar o token | `POST /auth/refresh` |
| Meu perfil (`/perfil`) | `GET /auth/me` |
| Sair | `POST /auth/logout` |

- O **access token** fica só em memória (`AuthService`). O **refresh token** fica num cookie `HttpOnly`
  criado pela API, que o JavaScript não lê.
- `auth/auth.interceptor.ts` envia o token, renova antes de vencer ou no 401 e avisa no 403. A sessão só é
  encerrada quando a renovação responde 401: com a API ou o Keycloak fora do ar, a pessoa continua logada.
- `auth/auth.guards.ts`: `authGuard` (exige login), `userGuard` e `adminGuard` (papéis `USER` e `ADMIN`) e
  `visitanteGuard` (telas de acesso). Os guards melhoram a navegação; quem protege os dados é a API.
- `auth/auth-config.ts` tem a chave `AUTH_HABILITADA` para usar o app sem login.
- Em produção, o front e a API precisam estar no mesmo *site* (o cookie é `SameSite=Strict`).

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
