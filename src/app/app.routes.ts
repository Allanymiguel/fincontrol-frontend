import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { adminGuard, authGuard, userGuard, visitanteGuard } from './auth/auth.guards';
import { AuthService } from './services/auth.service';
import { Login } from './components/auth/login/login';
import { EsqueciSenha } from './components/auth/esqueci-senha/esqueci-senha';
import { Registro } from './components/auth/registro/registro';
import { TransacaoList } from './components/transacoes/transacao-list/transacao-list';
import { TransacaoForm } from './components/transacoes/transacao-form/transacao-form';
import { transacaoResolver } from './resolvers/transacao-resolver';
import { CategoriaList } from './components/categorias/categoria-list/categoria-list';
import { CategoriaForm } from './components/categorias/categoria-form/categoria-form';
import { categoriaResolver } from './resolvers/categoria-resolver';
import { ContatoList } from './components/contatos/contato-list/contato-list';
import { ContatoForm } from './components/contatos/contato-form/contato-form';
import { contatoResolver } from './resolvers/contato-resolver';
import { PlanoList } from './components/planos/plano-list/plano-list';
import { PlanoForm } from './components/planos/plano-form/plano-form';
import { planoResolver } from './resolvers/plano-resolver';
import { CupomList } from './components/cupons/cupom-list/cupom-list';
import { CupomForm } from './components/cupons/cupom-form/cupom-form';
import { cupomResolver } from './resolvers/cupom-resolver';
import { CategoriaPadraoList } from './components/categorias-padrao/categoria-padrao-list/categoria-padrao-list';
import { CategoriaPadraoForm } from './components/categorias-padrao/categoria-padrao-form/categoria-padrao-form';
import { categoriaPadraoResolver } from './resolvers/categoria-padrao-resolver';
import { ParametroFiscalList } from './components/parametros-fiscais/parametro-fiscal-list/parametro-fiscal-list';
import { ParametroFiscalForm } from './components/parametros-fiscais/parametro-fiscal-form/parametro-fiscal-form';
import { parametroFiscalResolver } from './resolvers/parametro-fiscal-resolver';
import { FaixaIrpfList } from './components/faixas-irpf/faixa-irpf-list/faixa-irpf-list';
import { FaixaIrpfForm } from './components/faixas-irpf/faixa-irpf-form/faixa-irpf-form';
import { faixaIrpfResolver } from './resolvers/faixa-irpf-resolver';
import { UsuarioList } from './components/usuarios/usuario-list/usuario-list';
import { UsuarioDetalhe } from './components/usuarios/usuario-detalhe/usuario-detalhe';
import { UsuarioForm } from './components/usuarios/usuario-form/usuario-form';
import { usuarioResolver } from './resolvers/usuario-resolver';
import { usuarioResumoResolver } from './resolvers/usuario-resumo-resolver';
import { PainelAdmin } from './components/painel/painel-admin/painel-admin';
import { AuditoriaList } from './components/auditoria/auditoria-list/auditoria-list';
import { CepList } from './components/ceps/cep-list/cep-list';
import { ConsultaCepList } from './components/ceps/consulta-cep-list/consulta-cep-list';
import { CobrancaList } from './components/cobrancas/cobranca-list/cobranca-list';
import { PagamentoList } from './components/pagamentos/pagamento-list/pagamento-list';
import { Perfil } from './components/perfil/perfil';
import { PlanoCatalogo } from './components/planos/plano-catalogo/plano-catalogo';

export const routes: Routes = [
    {path: 'login', component: Login, title: 'Entrar', canActivate: [visitanteGuard]},
    {path: 'esqueci-senha', component: EsqueciSenha, title: 'Esqueci minha senha', canActivate: [visitanteGuard]},
    {path: 'registro', component: Registro, title: 'Criar conta', canActivate: [visitanteGuard]},

    // tudo abaixo exige login
    {path: '', canActivateChild: [authGuard], children: [
        // tela inicial depende do papel: admin -> /painel, usuario -> /transacoes
        {path: '', pathMatch: 'full', redirectTo: () => inject(AuthService).rotaInicial()},

        // catalogo de planos: usuario (ve o proprio plano destacado) e admin (confere as imagens).
        // Fica antes das rotas de planos do admin, para "catalogo" nunca ser lido como um :id.
        {path: 'planos/catalogo', component: PlanoCatalogo, title: 'Catálogo de planos'},

        // dados do proprio usuario: os dois papeis acessam
        {path: 'perfil', component: Perfil, title: 'Meu perfil'},

        // ===== Operacional: exige a role USER (dados pessoais de cada usuario) =====
        {path: '', canActivateChild: [userGuard], children: [
            {path: 'transacoes', component: TransacaoList, title: 'Lista de Transações'},
            {path: 'transacoes/new', component: TransacaoForm, title: 'Nova Transação'},
            {path: 'transacoes/edit/:id', component: TransacaoForm, title: 'Editar Transação',
                resolve: { transacao: transacaoResolver }},

            {path: 'categorias', component: CategoriaList, title: 'Lista de Categorias'},
            {path: 'categorias/new', component: CategoriaForm, title: 'Nova Categoria'},
            {path: 'categorias/edit/:id', component: CategoriaForm, title: 'Editar Categoria',
                resolve: { categoria: categoriaResolver }},

            {path: 'contatos', component: ContatoList, title: 'Lista de Contatos'},
            {path: 'contatos/new', component: ContatoForm, title: 'Novo Contato'},
            {path: 'contatos/edit/:id', component: ContatoForm, title: 'Editar Contato',
                resolve: { contato: contatoResolver }},
        ]},

        // ===== Admin: exige a role ADMIN =====
        {path: '', canActivateChild: [adminGuard], children: [
            {path: 'painel', component: PainelAdmin, title: 'Painel'},
            // somente leitura: nao ha rota para criar, editar ou excluir eventos
            {path: 'auditoria', component: AuditoriaList, title: 'Auditoria'},
            {path: 'cobrancas', component: CobrancaList, title: 'Cobranças'},
            {path: 'pagamentos', component: PagamentoList, title: 'Pagamentos'},
            // base propria de CEPs dos enderecos de clientes (os contatos nao usam)
            {path: 'ceps', component: CepList, title: 'Base de CEPs'},
            {path: 'ceps/consultas', component: ConsultaCepList, title: 'Consultas de CEP'},
            {path: 'planos', component: PlanoList, title: 'Lista de Planos'},
            {path: 'planos/new', component: PlanoForm, title: 'Novo Plano'},
            {path: 'planos/edit/:id', component: PlanoForm, title: 'Editar Plano',
                resolve: { plano: planoResolver }},

            {path: 'cupons', component: CupomList, title: 'Lista de Cupons'},
            {path: 'cupons/new', component: CupomForm, title: 'Novo Cupom'},
            {path: 'cupons/edit/:id', component: CupomForm, title: 'Editar Cupom',
                resolve: { cupom: cupomResolver }},

            {path: 'categorias-padrao', component: CategoriaPadraoList, title: 'Lista de Categorias Padrão'},
            {path: 'categorias-padrao/new', component: CategoriaPadraoForm, title: 'Nova Categoria Padrão'},
            {path: 'categorias-padrao/edit/:id', component: CategoriaPadraoForm, title: 'Editar Categoria Padrão',
                resolve: { categoriaPadrao: categoriaPadraoResolver }},

            {path: 'parametros-fiscais', component: ParametroFiscalList, title: 'Lista de Parâmetros Fiscais'},
            {path: 'parametros-fiscais/new', component: ParametroFiscalForm, title: 'Novo Parâmetro Fiscal'},
            {path: 'parametros-fiscais/edit/:id', component: ParametroFiscalForm, title: 'Editar Parâmetro Fiscal',
                resolve: { parametroFiscal: parametroFiscalResolver }},

            {path: 'faixas-irpf', component: FaixaIrpfList, title: 'Lista de Faixas IRPF'},
            {path: 'faixas-irpf/new', component: FaixaIrpfForm, title: 'Nova Faixa IRPF'},
            {path: 'faixas-irpf/edit/:id', component: FaixaIrpfForm, title: 'Editar Faixa IRPF',
                resolve: { faixaIrpf: faixaIrpfResolver }},

            // a assinatura (unica) de cada usuario e gerida no resumo dele (RN16)
            {path: 'usuarios', component: UsuarioList, title: 'Lista de Usuários'},
            {path: 'usuarios/new', component: UsuarioForm, title: 'Novo Usuário'},
            {path: 'usuarios/edit/:id', component: UsuarioForm, title: 'Editar Usuário',
                resolve: { usuario: usuarioResolver }},
            {path: 'usuarios/:id', component: UsuarioDetalhe, title: 'Detalhe do Usuário',
                resolve: { resumo: usuarioResumoResolver }},
        ]},
    ]},

    {path: '**', redirectTo: ''},
];
