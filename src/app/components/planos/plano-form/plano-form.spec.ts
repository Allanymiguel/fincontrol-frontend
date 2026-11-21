import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { Plano } from '../../../models/plano.model';
import { criarImagem, criarPlano } from '../../../testing/planos-falsos';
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

  describe('imagem do catalogo (so vale ao clicar em Salvar)', () => {
    const comImagem = () => criarPlano({ id: 4, nome: 'Essencial', imagem: criarImagem({ versao: 'v-1' }) });

    // jsdom nao tem URL.createObjectURL: a previa local usa este endereco falso
    beforeEach(() => {
      Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:previa'), revokeObjectURL: vi.fn() });
    });

    function elemento(): HTMLElement {
      return fixture.nativeElement as HTMLElement;
    }

    function botao(classe: string): HTMLButtonElement | null {
      return elemento().querySelector(`.${classe}`);
    }

    function botaoSalvar(): HTMLButtonElement {
      return elemento().querySelector('button[type="submit"]') as HTMLButtonElement;
    }

    // simula a escolha do arquivo no <input type="file"> escondido
    function escolher(arquivo: File): void {
      const input = elemento().querySelector('.seletor-imagem') as HTMLInputElement;
      Object.defineProperty(input, 'files', { value: [arquivo], configurable: true });
      input.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    }

    function arquivo(nome: string, tipo: string, tamanho = 1000): File {
      const file = new File([new Uint8Array(1)], nome, { type: tipo });
      Object.defineProperty(file, 'size', { value: tamanho });
      return file;
    }

    function clicar(classe: string): void {
      botao(classe)!.click();
      fixture.detectChanges();
    }

    function avisos(): string {
      // um aviso novo entra enquanto o anterior ainda esta saindo: junta o texto de todos
      return Array.from(document.body.querySelectorAll('.mat-mdc-snack-bar-container'))
        .map((aviso) => aviso.textContent)
        .join(' ');
    }

    // o Salvar sempre grava os dados primeiro
    function responderDados(): void {
      const req = http.expectOne(`${API}/4`);
      expect(req.request.method).toBe('PUT');
      req.flush(null, { status: 204, statusText: 'No Content' });
      fixture.detectChanges();
    }

    it('no modo criacao so mostra a dica, sem botao de imagem', () => {
      abrir();

      expect(elemento().textContent).toContain('Salve o plano para escolher a imagem do catálogo.');
      expect(botao('botao-escolher-imagem')).toBeNull();
    });

    it('GIF ou arquivo de 3 MB mostra a mensagem e nao fica pendente', () => {
      abrir(criarPlano({ id: 4 }));

      escolher(arquivo('animacao.gif', 'image/gif'));
      expect(avisos()).toContain('Envie uma imagem JPEG, PNG ou WebP.');
      escolher(arquivo('grande.jpg', 'image/jpeg', 3 * 1024 * 1024));
      expect(avisos()).toContain('A imagem pode ter no máximo 2 MB.');

      expect(elemento().querySelector('.imagem-previa img')).toBeNull();
      http.expectNone(`${API}/4/imagem`);
    });

    it('escolher a imagem so mostra a previa local, sem chamar a API', () => {
      abrir(criarPlano({ id: 4, nome: 'Essencial' }));

      escolher(arquivo('logo.png', 'image/png'));

      const previa = elemento().querySelector('.imagem-previa img') as HTMLImageElement;
      expect(previa.getAttribute('src')).toBe('blob:previa');
      expect(previa.getAttribute('alt')).toBe('Nova imagem do plano Essencial');
      expect(elemento().textContent).toContain('logo.png');
      expect(elemento().textContent).toContain('será enviada ao salvar');
      http.expectNone(`${API}/4/imagem`);
    });

    it('Salvar grava os dados, depois envia a imagem e volta para a lista', () => {
      const form = abrir(criarPlano({ id: 4 }));
      const logo = arquivo('logo.png', 'image/png');
      escolher(logo);

      form.salvar();
      responderDados();
      const req = http.expectOne(`${API}/4/imagem`);
      expect(req.request.method).toBe('PUT');
      expect((req.request.body as FormData).get('arquivo')).toBe(logo);
      req.flush(criarPlano({ id: 4, imagem: criarImagem() }));

      expect(navegar).toHaveBeenCalledWith(['/planos']);
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:previa');
    });

    it('Salvar sem alterar a imagem so grava os dados', () => {
      const form = abrir(comImagem());

      form.salvar();
      responderDados();

      http.expectNone(`${API}/4/imagem`);
      expect(navegar).toHaveBeenCalledWith(['/planos']);
    });

    it('erro nos dados nao chega a enviar a imagem', () => {
      const form = abrir(criarPlano({ id: 4 }));
      escolher(arquivo('logo.png', 'image/png'));

      form.salvar();
      http.expectOne(`${API}/4`).flush(
        { status: 400, detail: 'Dados inválidos', errors: [{ field: 'nome', message: 'Já existe um plano com esse nome.' }] },
        { status: 400, statusText: 'Bad Request' },
      );

      http.expectNone(`${API}/4/imagem`);
      expect(navegar).not.toHaveBeenCalled();
    });

    it('Remover so marca a remocao; o Salvar grava os dados e apaga a imagem', () => {
      const form = abrir(comImagem());

      clicar('botao-remover-imagem');
      expect(elemento().textContent).toContain('A imagem será removida ao salvar.');
      expect(elemento().querySelector('.imagem-vazia')?.textContent).toContain('Sem imagem');
      http.expectNone(`${API}/4/imagem`);

      form.salvar();
      responderDados();
      const req = http.expectOne(`${API}/4/imagem`);
      expect(req.request.method).toBe('DELETE');
      req.flush(null, { status: 204, statusText: 'No Content' });

      expect(navegar).toHaveBeenCalledWith(['/planos']);
    });

    it('desfazer a remocao ou descartar a nova imagem volta ao estado salvo', () => {
      const form = abrir(comImagem());

      clicar('botao-remover-imagem');
      clicar('botao-desfazer-remocao');
      escolher(arquivo('logo.png', 'image/png'));
      clicar('botao-descartar-imagem');

      expect(elemento().querySelector('app-plano-imagem img')?.getAttribute('src')).toContain('v=v-1');
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:previa');
      form.salvar();
      responderDados();
      http.expectNone(`${API}/4/imagem`);
    });

    it('se a imagem falhar, avisa que os dados foram salvos e mantem a imagem pendente', () => {
      const form = abrir(criarPlano({ id: 4 }));
      escolher(arquivo('falso.png', 'image/png'));

      form.salvar();
      responderDados();
      http.expectOne(`${API}/4/imagem`).flush(
        { status: 400, detail: 'Dados inválidos', errors: [{ field: 'arquivo', message: 'Envie uma imagem JPEG, PNG ou WebP.' }] },
        { status: 400, statusText: 'Bad Request' },
      );
      fixture.detectChanges();

      expect(avisos()).toContain('Os dados do plano foram salvos, mas a imagem não foi alterada');
      expect(avisos()).toContain('Envie uma imagem JPEG, PNG ou WebP.');
      expect(navegar).not.toHaveBeenCalled();
      expect(elemento().querySelector('.imagem-previa img')).not.toBeNull();
      expect(botaoSalvar().disabled).toBe(false);
    });

    it('desabilita o Salvar e os botoes da imagem enquanto salva', () => {
      const form = abrir(comImagem());

      form.salvar();
      fixture.detectChanges();
      expect(botaoSalvar().disabled).toBe(true);
      expect(botaoSalvar().textContent).toContain('Salvando');
      expect(botao('botao-escolher-imagem')?.disabled).toBe(true);
      expect(botao('botao-remover-imagem')?.disabled).toBe(true);

      responderDados();
    });

    it('Baixar aponta para a imagem salva e some quando ha alteracao pendente', () => {
      abrir(comImagem());

      const link = elemento().querySelector('.link-baixar-imagem') as HTMLAnchorElement;
      expect(link.getAttribute('href')).toBe(`${API}/4/imagem?v=v-1&download=true`);

      escolher(arquivo('logo.png', 'image/png'));
      expect(elemento().querySelector('.link-baixar-imagem')).toBeNull();
    });
  });
});
