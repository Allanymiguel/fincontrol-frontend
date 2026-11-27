import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../services/auth.service';
import { TOKEN_USER, URL_AUTH, criarJwt, entrarComo } from '../testing/sessao-falsa';
import { MENSAGEM_ACESSO_NEGADO } from './acesso-negado';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  const URL_API = 'http://localhost:8080/transacoes';
  const NOVO = criarJwt({ sub: 'joao-id', realm_access: { roles: ['USER'] } });
  const naoAutorizado = { status: 401, statusText: 'Unauthorized' };
  let http: HttpTestingController;
  let cliente: HttpClient;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    cliente = TestBed.inject(HttpClient);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => http.verify());

  const autorizacao = (token: string) => `Bearer ${token}`;

  it('envia o access token nas chamadas da API', () => {
    entrarComo(TOKEN_USER);
    cliente.get(URL_API).subscribe();

    const pedido = http.expectOne(URL_API);
    expect(pedido.request.headers.get('Authorization')).toBe(autorizacao(TOKEN_USER));
    pedido.flush([]);
  });

  it('nao envia o token nas rotas publicas', () => {
    entrarComo(TOKEN_USER);
    cliente.post(`${URL_AUTH}/registro/simples`, {}).subscribe();

    const pedido = http.expectOne(`${URL_AUTH}/registro/simples`);
    expect(pedido.request.headers.has('Authorization')).toBe(false);
    pedido.flush({});
  });

  it('no 401 renova uma vez e repete a chamada com o token novo', () => {
    entrarComo(TOKEN_USER);
    cliente.get(URL_API).subscribe();

    http.expectOne(URL_API).flush(null, naoAutorizado);
    http.expectOne(`${URL_AUTH}/refresh`).flush({ accessToken: NOVO, expiresIn: 1800 });
    const repetido = http.expectOne(URL_API);
    expect(repetido.request.headers.get('Authorization')).toBe(autorizacao(NOVO));
    repetido.flush([]);
  });

  it('no 403 avisa a falta de permissao, sem renovar nem deslogar', async () => {
    const auth = entrarComo(TOKEN_USER);
    const avisar = vi.spyOn(TestBed.inject(MatSnackBar), 'open');
    const chamada = firstValueFrom(cliente.get(URL_API));

    http.expectOne(URL_API).flush(null, { status: 403, statusText: 'Forbidden' });

    await expect(chamada).rejects.toBeTruthy();
    expect(avisar).toHaveBeenCalledWith(MENSAGEM_ACESSO_NEGADO, 'Fechar', expect.anything());
    expect(auth.logado()).toBe(true);
  });

  it('se a sessao acabou, encerra e propaga o erro', async () => {
    const auth = entrarComo(TOKEN_USER);
    const chamada = firstValueFrom(cliente.get(URL_API));

    http.expectOne(URL_API).flush(null, naoAutorizado);
    http.expectOne(`${URL_AUTH}/refresh`).flush(null, naoAutorizado);

    await expect(chamada).rejects.toBeTruthy();
    expect(auth.logado()).toBe(false);
  });

  it('com o Keycloak fora do ar a sessao e mantida', async () => {
    const auth = entrarComo(TOKEN_USER);
    const chamada = firstValueFrom(cliente.get(URL_API));

    http.expectOne(URL_API).flush(null, naoAutorizado);
    http.expectOne(`${URL_AUTH}/refresh`).flush(null, { status: 503, statusText: 'Indisponivel' });

    await expect(chamada).rejects.toBeTruthy();
    expect(auth.logado()).toBe(true);
  });

  it('token perto de vencer e renovado antes; se o servico falhar, usa o atual', () => {
    entrarComo(TOKEN_USER, 10);
    cliente.get(URL_API).subscribe();

    http.expectOne(`${URL_AUTH}/refresh`).flush(null, { status: 503, statusText: 'Indisponivel' });
    const pedido = http.expectOne(URL_API);
    expect(pedido.request.headers.get('Authorization')).toBe(autorizacao(TOKEN_USER));
    pedido.flush([]);
  });
});
