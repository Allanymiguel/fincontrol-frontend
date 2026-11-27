import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../services/auth.service';

export const URL_AUTH = 'http://localhost:8080/auth';

// JWT so com o payload (o front nao valida assinatura); aceita acentos, como o Keycloak
export function criarJwt(claims: Record<string, unknown>): string {
  const bytes = new TextEncoder().encode(JSON.stringify(claims));
  const base64 = btoa(String.fromCharCode(...bytes)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `cabecalho.${base64}.assinatura`;
}

export const TOKEN_ADMIN = criarJwt({ sub: 'admin-id', given_name: 'Administrador', realm_access: { roles: ['ADMIN'] } });
export const TOKEN_USER = criarJwt({ sub: 'joao-id', given_name: 'João', realm_access: { roles: ['USER'] } });

// faz o login com a API simulada (o teste precisa de provideHttpClientTesting)
export function entrarComo(token: string, expiresIn = 1800): AuthService {
  const auth = TestBed.inject(AuthService);
  auth.login({ email: 'teste@email.com', senha: 'senha' }).subscribe();
  TestBed.inject(HttpTestingController)
    .expectOne(`${URL_AUTH}/login`)
    .flush({ accessToken: token, expiresIn });
  return auth;
}
