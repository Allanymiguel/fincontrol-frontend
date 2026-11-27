import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { TOKEN_USER, URL_AUTH } from '../../../testing/sessao-falsa';
import { Login } from './login';

describe('Login', () => {
  let fixture: ComponentFixture<Login>;
  let http: HttpTestingController;
  let navegar: ReturnType<typeof vi.spyOn>;

  function abrir(params: Record<string, string> = {}): Login {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(params) } } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  function entrar(tela: Login): void {
    tela.form.setValue({ email: 'joao@email.com', senha: 'joao12345' });
    tela.entrar();
    http.expectOne(`${URL_AUTH}/login`).flush({ accessToken: TOKEN_USER, expiresIn: 1800 });
  }

  afterEach(() => http.verify());

  it('formulario vazio nao chama a API', () => {
    abrir().entrar();

    http.expectNone(`${URL_AUTH}/login`);
  });

  it('depois de entrar volta para a tela pedida', () => {
    entrar(abrir({ returnUrl: '/contatos' }));

    expect(navegar).toHaveBeenCalledWith('/contatos');
  });

  it.each(['https://site-falso.com', '//site-falso.com', '/login?returnUrl=/painel'])(
    'returnUrl %s vira o inicio do app',
    (returnUrl) => {
      entrar(abrir({ returnUrl }));

      expect(navegar).toHaveBeenCalledWith('/');
    },
  );

  it('mostra a mensagem da API quando o login e recusado', () => {
    const tela = abrir();
    tela.form.setValue({ email: 'joao@email.com', senha: 'errada' });
    tela.entrar();
    http
      .expectOne(`${URL_AUTH}/login`)
      .flush({ detail: 'E-mail ou senha inválidos.' }, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent).toContain(
      'E-mail ou senha inválidos.',
    );
  });

  it('depois do cadastro o e-mail ja vem preenchido', () => {
    expect(abrir({ cadastrado: 'nova@email.com' }).form.value.email).toBe('nova@email.com');
  });
});
