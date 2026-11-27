import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { switchMap, catchError, of, tap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { avisoDeAcessoNegado } from './acesso-negado';
import { AUTH_HABILITADA } from './auth-config';

// endpoints de sessao e cadastro nao levam token (e um token vencido nao pode atrapalhar o login)
const ROTAS_PUBLICAS = /\/auth\/(login|refresh|logout|esqueci-senha|registro\/(simples|completo))$/;

// Envia o access token em toda chamada a API. Se ele estiver vencendo, renova antes;
// se o back responder 401, renova uma vez e repete. Sem renovacao possivel: volta para o login.
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.accessToken();

  if (!AUTH_HABILITADA || !token || ROTAS_PUBLICAS.test(req.url)) {
    return next(req);
  }

  const avisarAcessoNegado = avisoDeAcessoNegado();

  // 403 = logado, mas sem o papel exigido: avisa, e o erro segue para quem chamou
  const enviarCom = (accessToken: string) =>
    next(req.clone({ setHeaders: { Authorization: `Bearer ${accessToken}` } })).pipe(
      tap({
        error: (erro) => {
          if (erro instanceof HttpErrorResponse && erro.status === 403) avisarAcessoNegado();
        },
      }),
    );

  // so o 401 da renovacao significa sessao encerrada; API ou Keycloak fora do ar nao deslogam
  const renovar = () =>
    auth.renovar().pipe(
      catchError((erro) => {
        if (naoAutorizado(erro)) auth.encerrarSessaoExpirada();
        return throwError(() => erro);
      }),
    );

  if (auth.accessTokenPertoDeVencer()) {
    // renovacao adiantada: se falhar por outro motivo, o token atual ainda pode servir
    return renovar().pipe(
      catchError((erro) => (naoAutorizado(erro) ? throwError(() => erro) : of(token))),
      switchMap(enviarCom),
    );
  }

  return enviarCom(token).pipe(
    catchError((erro) =>
      naoAutorizado(erro) ? renovar().pipe(switchMap(enviarCom)) : throwError(() => erro),
    ),
  );
};

function naoAutorizado(erro: unknown): boolean {
  return erro instanceof HttpErrorResponse && erro.status === 401;
}
