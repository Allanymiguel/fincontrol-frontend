import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { vi } from 'vitest';
import { TOKEN_ADMIN, TOKEN_USER, URL_AUTH, criarJwt, entrarComo } from '../testing/sessao-falsa';
import { AuthService, RECARREGAR_APP } from './auth.service';

describe('AuthService (login pela API)', () => {
  let http: HttpTestingController;
  let recarregar: ReturnType<typeof vi.fn>;
  let auth: AuthService;
  let navegar: ReturnType<typeof vi.spyOn>;

  const resposta = (accessToken: string) => ({ accessToken, expiresIn: 1800 });
  const semSessao = { status: 401, statusText: 'Unauthorized' };

  beforeEach(() => {
    recarregar = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: RECARREGAR_APP, useValue: recarregar },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('login envia e-mail e senha a API, aceitando o cookie, e guarda o token em memoria', () => {
    auth.login({ email: 'a@b.com', senha: 'segredo' }).subscribe();

    const pedido = http.expectOne(`${URL_AUTH}/login`);
    expect(pedido.request.body).toEqual({ email: 'a@b.com', senha: 'segredo' });
    expect(pedido.request.withCredentials).toBe(true);
    pedido.flush(resposta(TOKEN_ADMIN));

    expect(auth.logado()).toBe(true);
    expect(auth.accessToken()).toBe(TOKEN_ADMIN);
  });

  it('login recusado continua deslogado', async () => {
    const tentativa = firstValueFrom(auth.login({ email: 'a@b.com', senha: 'errada' }));
    http.expectOne(`${URL_AUTH}/login`).flush({ detail: 'E-mail ou senha inválidos.' }, semSessao);

    await expect(tentativa).rejects.toBeTruthy();
    expect(auth.logado()).toBe(false);
  });

  it('abre o app recuperando a sessao pelo cookie', async () => {
    const abertura = auth.iniciar();
    const pedido = http.expectOne(`${URL_AUTH}/refresh`);
    expect(pedido.request.withCredentials).toBe(true);
    expect(pedido.request.headers.get('X-Requested-With')).toBe('fincontrol');
    pedido.flush(resposta(TOKEN_ADMIN));
    await abertura;

    expect(auth.accessToken()).toBe(TOKEN_ADMIN);
  });

  it('sem sessao ou com a API fora do ar o app abre deslogado, sem erro', async () => {
    for (const status of [401, 503]) {
      const abertura = auth.iniciar();
      http.expectOne(`${URL_AUTH}/refresh`).flush(null, { status, statusText: 'erro' });

      await expect(abertura).resolves.toBeUndefined();
      expect(auth.logado()).toBe(false);
    }
  });

  it('apaga a sessao do login antigo guardada no navegador', async () => {
    const removeItem = vi.fn();
    vi.stubGlobal('localStorage', { removeItem });

    const abertura = auth.iniciar();
    http.expectOne(`${URL_AUTH}/refresh`).flush(null, semSessao);
    await abertura;

    expect(removeItem).toHaveBeenCalledWith('fincontrol.sessao');
  });

  it('admin puro cai no painel e usuario em transacoes', () => {
    entrarComo(TOKEN_ADMIN);
    expect(auth.isAdmin()).toBe(true);
    expect(auth.temRoleUser()).toBe(false);
    expect(auth.rotaInicial()).toBe('/painel');

    entrarComo(TOKEN_USER);
    expect(auth.isAdmin()).toBe(false);
    expect(auth.rotaInicial()).toBe('/transacoes');
  });

  it('le o nome com acento do token', () => {
    entrarComo(TOKEN_USER);

    expect(auth.nome()).toBe('João');
  });

  it('avisa quando o token esta perto de vencer', () => {
    entrarComo(TOKEN_USER);
    expect(auth.accessTokenPertoDeVencer()).toBe(false);

    entrarComo(TOKEN_USER, 20);
    expect(auth.accessTokenPertoDeVencer()).toBe(true);
  });

  it('renovacoes simultaneas fazem uma chamada so', async () => {
    entrarComo(TOKEN_ADMIN);
    const novo = criarJwt({ sub: 'admin-id', realm_access: { roles: ['ADMIN'] } });

    const duas = Promise.all([firstValueFrom(auth.renovar()), firstValueFrom(auth.renovar())]);
    http.expectOne(`${URL_AUTH}/refresh`).flush(resposta(novo));

    expect(await duas).toEqual([novo, novo]);
    expect(auth.accessToken()).toBe(novo);
  });

  it('renovar sem login falha sem chamar a API', async () => {
    await expect(firstValueFrom(auth.renovar())).rejects.toThrow();
    http.expectNone(`${URL_AUTH}/refresh`);
  });

  it('renovacao que termina depois da saida e descartada', async () => {
    entrarComo(TOKEN_ADMIN);
    const renovacao = firstValueFrom(auth.renovar());
    const pendente = http.expectOne(`${URL_AUTH}/refresh`);

    auth.logout();
    http.expectOne(`${URL_AUTH}/logout`).flush(null);
    pendente.flush(resposta(TOKEN_ADMIN));

    await expect(renovacao).rejects.toThrow();
    expect(auth.logado()).toBe(false);
  });

  it('se outra conta entrou em outra aba, recarrega o app em vez de trocar de conta', async () => {
    entrarComo(TOKEN_ADMIN);
    const renovacao = firstValueFrom(auth.renovar());
    http.expectOne(`${URL_AUTH}/refresh`).flush(resposta(TOKEN_USER));

    await expect(renovacao).rejects.toThrow();
    expect(recarregar).toHaveBeenCalled();
    expect(auth.logado()).toBe(false);
  });

  it('sair pede a API o fim da sessao e vai para o login', () => {
    entrarComo(TOKEN_ADMIN);

    auth.logout();

    const pedido = http.expectOne(`${URL_AUTH}/logout`);
    expect(pedido.request.withCredentials).toBe(true);
    expect(pedido.request.headers.get('X-Requested-With')).toBe('fincontrol');
    pedido.flush(null);
    expect(auth.logado()).toBe(false);
    expect(navegar).toHaveBeenCalledWith(['/login']);
  });

  it('sessao expirada volta ao login lembrando a tela atual, uma vez so', () => {
    entrarComo(TOKEN_ADMIN);
    const router = TestBed.inject(Router);

    auth.encerrarSessaoExpirada();
    auth.encerrarSessaoExpirada();

    expect(auth.logado()).toBe(false);
    expect(navegar).toHaveBeenCalledTimes(1);
    expect(navegar).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: router.url, expirada: true } });
  });
});
