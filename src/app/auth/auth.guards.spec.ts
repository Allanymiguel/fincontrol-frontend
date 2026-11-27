import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  RouterStateSnapshot,
  UrlTree,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { TOKEN_ADMIN, TOKEN_USER, entrarComo } from '../testing/sessao-falsa';
import { adminGuard, authGuard, userGuard, visitanteGuard } from './auth.guards';

describe('guards de autenticacao', () => {
  function preparar(token?: string): void {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    if (token) entrarComo(token);
  }

  function rodar(guard: CanActivateFn, params: Record<string, string> = {}, url = '/'): ReturnType<CanActivateFn> {
    const route = { queryParamMap: convertToParamMap(params) } as ActivatedRouteSnapshot;
    const state = { url } as RouterStateSnapshot;
    return TestBed.runInInjectionContext(() => guard(route, state));
  }

  function destino(resultado: ReturnType<CanActivateFn>): string {
    return (resultado as UrlTree).toString();
  }

  describe('visitanteGuard (login e cadastro)', () => {
    it('sem login abre a tela', () => {
      preparar();

      expect(rodar(visitanteGuard)).toBe(true);
    });

    it('quem ja esta logado vai direto para o sistema', () => {
      preparar(TOKEN_ADMIN);

      expect(destino(rodar(visitanteGuard))).toBe('/');
    });
  });

  describe('authGuard', () => {
    it('sem login manda para /login lembrando a tela', () => {
      preparar();

      expect(destino(rodar(authGuard, {}, '/pagamentos'))).toBe('/login?returnUrl=%2Fpagamentos');
    });

    it('logado entra', () => {
      preparar(TOKEN_ADMIN);

      expect(rodar(authGuard)).toBe(true);
    });
  });

  describe('adminGuard', () => {
    it('admin entra na area administrativa', () => {
      preparar(TOKEN_ADMIN);

      expect(rodar(adminGuard, {}, '/painel')).toBe(true);
    });

    it('usuario sem ADMIN volta para a area dele', () => {
      preparar(TOKEN_USER);

      expect(destino(rodar(adminGuard, {}, '/painel'))).toBe('/transacoes');
    });
  });

  describe('userGuard', () => {
    it('usuario entra na area operacional', () => {
      preparar(TOKEN_USER);

      expect(rodar(userGuard, {}, '/transacoes')).toBe(true);
    });

    it('admin puro vai para a area dele', () => {
      preparar(TOKEN_ADMIN);

      expect(destino(rodar(userGuard, {}, '/transacoes'))).toBe('/painel');
    });
  });
});
