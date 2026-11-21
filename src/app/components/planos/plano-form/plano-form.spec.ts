import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { Plano } from '../../../models/plano.model';
import { criarPlano } from '../../../testing/planos-falsos';
import { PlanoForm } from './plano-form';

describe('PlanoForm', () => {
  const API = 'http://localhost:8080/planos';
  let fixture: ComponentFixture<PlanoForm>;
  let http: HttpTestingController;
  let navegar: ReturnType<typeof vi.spyOn>;

  function abrir(plano?: Plano): PlanoForm {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { data: plano ? { plano } : {} } } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(PlanoForm);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  function preencherValido(form: PlanoForm): void {
    form.form.patchValue({
      nome: 'Premium',
      precoMensal: 59.9,
      precoAnual: 599,
      limiteTransacoes: 5000,
      limiteMetas: 50,
    });
  }

  afterEach(() => http.verify());

  it('depois de criar o plano abre a edicao dele para enviar a imagem', () => {
    const form = abrir();
    preencherValido(form);

    form.salvar();
    const req = http.expectOne(API);
    expect(req.request.method).toBe('POST');
    req.flush(criarPlano({ id: 9, nome: 'Premium' }));

    expect(navegar).toHaveBeenCalledWith(['/planos/edit', 9]);
  });

  it('depois de editar volta para a lista', () => {
    const form = abrir(criarPlano({ id: 4 }));

    form.salvar();
    const req = http.expectOne(`${API}/4`);
    expect(req.request.method).toBe('PUT');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(navegar).toHaveBeenCalledWith(['/planos']);
  });
});
