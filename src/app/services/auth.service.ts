import { HttpClient } from '@angular/common/http';
import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import {
  Observable,
  catchError,
  finalize,
  firstValueFrom,
  map,
  of,
  shareReplay,
  tap,
  throwError,
  timeout,
} from 'rxjs';
import { AUTH_HABILITADA } from '../auth/auth-config';
import { LoginRequest, TokenResponse } from '../models/auth.model';
import { CadastroCompletoRequest, CadastroSimplesRequest } from '../models/cadastro.model';
import { Usuario } from '../models/usuario.model';

// sessao do login antigo (tokens no localStorage); so e apagada, para nao ficar esquecida no navegador
const CHAVE_SESSAO_ANTIGA = 'fincontrol.sessao';

// quanto a abertura do app espera a API antes de seguir sem sessao
const ESPERA_NA_ABERTURA_MS = 5000;

// Claims do access token do Keycloak que o front usa
interface ClaimsKeycloak {
  sub: string;
  email?: string;
  name?: string;
  given_name?: string;
  realm_access?: { roles: string[] };
}

interface Sessao {
  accessToken: string;
  // instante (ms desde 1970) em que o access token deixa de valer
  expiraEm: number;
}

// recarrega o app no inicio; nos testes e trocado
export const RECARREGAR_APP = new InjectionToken<() => void>('RECARREGAR_APP', {
  providedIn: 'root',
  factory: () => () => location.assign('/'),
});

// Toda a autenticacao passa pela API, que conversa com o Keycloak. O access token fica so em memoria;
// o refresh token fica num cookie HttpOnly que o JavaScript nao le.
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly apiUrl: string = 'http://localhost:8080/auth';
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);
  private readonly recarregarApp = inject(RECARREGAR_APP);

  // chamadas que usam o cookie: o navegador so o envia com withCredentials, e o back exige o
  // cabecalho X-Requested-With (protecao contra CSRF)
  private readonly comCookie = {
    withCredentials: true,
    headers: { 'X-Requested-With': 'fincontrol' },
  };

  private readonly sessao = signal<Sessao | null>(null);
  // uma renovacao por vez: requisicoes simultaneas esperam a mesma
  private renovacaoEmAndamento: Observable<string> | null = null;
  // muda a cada login ou saida: uma renovacao que termina depois disso e descartada
  private geracao = 0;

  private readonly claims = computed(() => {
    const sessao = this.sessao();
    return sessao ? lerClaims(sessao.accessToken) : null;
  });

  readonly logado = computed(() => this.sessao() !== null);
  readonly roles = computed(() => this.claims()?.realm_access?.roles ?? []);
  // com o login desligado (AUTH_HABILITADA = false) todas as areas ficam visiveis
  readonly isAdmin = computed(() => !AUTH_HABILITADA || this.roles().includes('ADMIN'));
  // area operacional (transacoes, categorias, contatos) e da role USER; o admin puro nao a ve
  readonly temRoleUser = computed(() => !AUTH_HABILITADA || this.roles().includes('USER'));
  // tela inicial de cada papel: admin puro vai para o painel da area administrativa
  rotaInicial(): string {
    return this.isAdmin() && !this.temRoleUser() ? '/painel' : '/transacoes';
  }

  readonly nome = computed(
    () => this.claims()?.given_name ?? this.claims()?.name ?? this.claims()?.email ?? '',
  );

  // Na abertura do app (provideAppInitializer): se houver o cookie de uma sessao, recupera o login
  // sem pedir senha. Sem sessao ou com a API fora do ar, o app abre deslogado.
  iniciar(): Promise<void> {
    if (!AUTH_HABILITADA) return Promise.resolve();

    try {
      localStorage.removeItem(CHAVE_SESSAO_ANTIGA);
    } catch {
      // navegador sem localStorage: nada a limpar
    }

    return firstValueFrom(
      this.trocarCookiePorToken().pipe(
        timeout(ESPERA_NA_ABERTURA_MS),
        map(() => undefined),
        catchError(() => of(undefined)),
      ),
    );
  }

  login(dados: LoginRequest): Observable<void> {
    return this.http
      .post<TokenResponse>(`${this.apiUrl}/login`, dados, { withCredentials: true })
      .pipe(
        tap((token) => {
          this.novaGeracao();
          this.salvarSessao(token);
        }),
        map(() => undefined),
      );
  }

  // o Keycloak envia por e-mail o link para criar a nova senha. A resposta e a mesma exista a conta
  // ou nao
  esqueciSenha(email: string): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/esqueci-senha`, { email });
  }

  // cadastro publico (papel USER) nas duas formas: simples (so o acesso) ou completo
  registrarSimples(dados: CadastroSimplesRequest): Observable<Usuario> {
    return this.http.post<Usuario>(`${this.apiUrl}/registro/simples`, dados);
  }

  registrarCompleto(dados: CadastroCompletoRequest): Observable<Usuario> {
    return this.http.post<Usuario>(`${this.apiUrl}/registro/completo`, dados);
  }

  usuarioLogado(): Observable<Usuario> {
    return this.http.get<Usuario>(`${this.apiUrl}/me`);
  }

  // a API encerra a sessao no Keycloak e apaga o cookie
  logout(): void {
    this.limparSessao();
    this.http.post<void>(`${this.apiUrl}/logout`, null, this.comCookie).subscribe({
      // sem a resposta o cookie continua no navegador: a pessoa precisa saber
      error: () =>
        this.snackBar.open(
          'Não foi possível encerrar a sessão no servidor. Entre e saia novamente.',
          'Fechar',
          { duration: 8000 },
        ),
    });
    this.router.navigate(['/login']);
  }

  // access token para o header Authorization (null = sem login)
  accessToken(): string | null {
    return this.sessao()?.accessToken ?? null;
  }

  // vence nos proximos 30s: melhor renovar antes de mandar a requisicao
  accessTokenPertoDeVencer(): boolean {
    const sessao = this.sessao();
    return !!sessao && sessao.expiraEm - Date.now() < 30_000;
  }

  // pede um access token novo a API (que usa o cookie). Erro 401 = sessao acabou (expirou, foi
  // encerrada ou a conta foi desativada); outros erros sao passageiros e mantem a sessao
  renovar(): Observable<string> {
    if (!this.logado()) {
      return throwError(() => new Error('Sem sessão para renovar.'));
    }

    return this.trocarCookiePorToken();
  }

  // sessao expirada ou recusada pelo back: limpa e manda para o login, voltando depois para a mesma tela
  encerrarSessaoExpirada(): void {
    // varias requisicoes podem descobrir o fim da sessao ao mesmo tempo
    if (!this.logado()) return;

    this.limparSessao();
    this.router.navigate(['/login'], {
      queryParams: { returnUrl: this.router.url, expirada: true },
    });
  }

  private trocarCookiePorToken(): Observable<string> {
    if (!this.renovacaoEmAndamento) {
      const geracao = this.geracao;
      const renovacao: Observable<string> = this.http
        .post<TokenResponse>(`${this.apiUrl}/refresh`, null, this.comCookie)
        .pipe(
          map((token) => {
            if (geracao !== this.geracao) throw new Error('A sessão mudou durante a renovação.');
            this.conferirDono(token.accessToken);
            this.salvarSessao(token);
            return token.accessToken;
          }),
          finalize(() => {
            if (this.renovacaoEmAndamento === renovacao) this.renovacaoEmAndamento = null;
          }),
          shareReplay(1),
        );
      this.renovacaoEmAndamento = renovacao;
    }

    return this.renovacaoEmAndamento;
  }

  // o cookie e do navegador todo: se outra conta entrou em outra aba, esta nao pode continuar como
  // se fosse a anterior
  private conferirDono(accessToken: string): void {
    const anterior = this.claims()?.sub;
    if (anterior && lerClaims(accessToken)?.sub !== anterior) {
      this.limparSessao();
      this.recarregarApp();
      throw new Error('A sessão agora é de outra conta.');
    }
  }

  private salvarSessao(token: TokenResponse): void {
    this.sessao.set({
      accessToken: token.accessToken,
      expiraEm: Date.now() + token.expiresIn * 1000,
    });
  }

  private limparSessao(): void {
    this.novaGeracao();
    this.sessao.set(null);
  }

  private novaGeracao(): void {
    this.geracao++;
    this.renovacaoEmAndamento = null;
  }
}

// Le o payload do JWT (sem validar a assinatura: isso e trabalho do back).
// O payload e base64url com UTF-8, por isso o TextDecoder (nomes com acento, ex.: "João").
function lerClaims(token: string): ClaimsKeycloak | null {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as ClaimsKeycloak;
  } catch {
    return null;
  }
}
