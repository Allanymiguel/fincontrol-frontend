import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

export const MENSAGEM_ACESSO_NEGADO = 'Você não tem permissão para acessar este recurso.';

// Funcao que avisa a falta de permissao. Chame em contexto de injecao (guard ou interceptor).
export function avisoDeAcessoNegado(): () => void {
  const snackBar = inject(MatSnackBar);
  return () => {
    snackBar.open(MENSAGEM_ACESSO_NEGADO, 'Fechar', { duration: 6000 });
  };
}
