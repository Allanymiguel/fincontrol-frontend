import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { URL_AUTH } from '../../testing/sessao-falsa';
import { Perfil } from './perfil';

describe('Perfil', () => {
  let fixture: ComponentFixture<Perfil>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Perfil);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  const texto = () => (fixture.nativeElement as HTMLElement).textContent;

  it('mostra os dados devolvidos por /auth/me', () => {
    http.expectOne(`${URL_AUTH}/me`).flush({
      id: 2,
      nome: 'João Silva',
      email: 'joao@email.com',
      documento: '12345678901',
      telefone: null,
      perfilFiscal: { id: 1, nome: 'Pessoa Física' },
      atividadeMei: null,
      papel: { id: 1, nome: 'Usuário' },
      ativo: true,
      endereco: null,
      cadastroCompleto: false,
    });
    fixture.detectChanges();

    expect(texto()).toContain('João Silva');
    expect(texto()).toContain('joao@email.com');
    expect(texto()).toContain('123.456.789-01');
  });

  it('permite tentar de novo quando a consulta falha', () => {
    http.expectOne(`${URL_AUTH}/me`).flush(null, { status: 503, statusText: 'x' });
    fixture.detectChanges();
    expect(texto()).toContain('Não foi possível carregar o seu perfil.');

    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    http.expectOne(`${URL_AUTH}/me`).flush(null, { status: 503, statusText: 'x' });
  });
});
