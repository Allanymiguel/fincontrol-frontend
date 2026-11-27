import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { URL_AUTH } from '../../../testing/sessao-falsa';
import { EsqueciSenha } from './esqueci-senha';

describe('EsqueciSenha', () => {
  let fixture: ComponentFixture<EsqueciSenha>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(EsqueciSenha);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function enviar(email: string): void {
    fixture.componentInstance.form.setValue({ email });
    fixture.componentInstance.enviar();
  }

  const texto = () => (fixture.nativeElement as HTMLElement).textContent;

  it('e-mail invalido nao chama a API', () => {
    enviar('sem-arroba');

    http.expectNone(`${URL_AUTH}/esqueci-senha`);
  });

  it('pede o link a API e confirma sem revelar se a conta existe', () => {
    enviar('joao@email.com');
    const pedido = http.expectOne(`${URL_AUTH}/esqueci-senha`);
    expect(pedido.request.body).toEqual({ email: 'joao@email.com' });
    pedido.flush(null);
    fixture.detectChanges();

    expect(texto()).toContain('Se houver uma conta ativa com esse e-mail');
  });

  it('mostra a mensagem quando o servico esta indisponivel', () => {
    enviar('joao@email.com');
    http
      .expectOne(`${URL_AUTH}/esqueci-senha`)
      .flush({ detail: 'O serviço de contas está indisponível no momento.' }, { status: 503, statusText: 'x' });
    fixture.detectChanges();

    expect(texto()).toContain('O serviço de contas está indisponível');
  });
});
