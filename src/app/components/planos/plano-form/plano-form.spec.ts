import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { Plano } from '../../../models/plano.model';
import { ConfirmacaoService } from '../../../services/confirmacao.service';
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

  describe('imagem do catalogo', () => {
    function elemento(): HTMLElement {
      return fixture.nativeElement as HTMLElement;
    }

    function botaoEnviar(): HTMLButtonElement | null {
      return elemento().querySelector('.botao-enviar-imagem');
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

    function avisos(): string {
      // um aviso novo entra enquanto o anterior ainda esta saindo: junta o texto de todos
      return Array.from(document.body.querySelectorAll('.mat-mdc-snack-bar-container'))
        .map((aviso) => aviso.textContent)
        .join(' ');
    }

    it('no modo criacao so mostra a dica, sem botao de envio', () => {
      abrir();

      expect(elemento().textContent).toContain('Salve o plano para enviar a imagem do catálogo.');
      expect(botaoEnviar()).toBeNull();
    });

    it('GIF ou arquivo de 3 MB mostra a mensagem e nao chama a API', () => {
      abrir(criarPlano({ id: 4 }));

      escolher(arquivo('animacao.gif', 'image/gif'));
      expect(avisos()).toContain('Envie uma imagem JPEG, PNG ou WebP.');

      escolher(arquivo('grande.jpg', 'image/jpeg', 3 * 1024 * 1024));
      expect(avisos()).toContain('A imagem pode ter no máximo 2 MB.');

      http.expectNone(`${API}/4/imagem`);
    });

    it('PNG valido gera o PUT e atualiza a previa e os metadados', () => {
      abrir(criarPlano({ id: 4, nome: 'Essencial' }));
      expect(botaoEnviar()?.textContent).toContain('Enviar imagem');

      escolher(arquivo('logo.png', 'image/png'));
      const req = http.expectOne(`${API}/4/imagem`);
      expect(req.request.method).toBe('PUT');
      req.flush(criarPlano({ id: 4, imagem: criarImagem({ nome: 'logo.png', versao: 'nova' }) }));
      fixture.detectChanges();

      expect(elemento().querySelector('app-plano-imagem img')?.getAttribute('src')).toContain('v=nova');
      expect(elemento().textContent).toContain('logo.png');
      expect(botaoEnviar()?.textContent).toContain('Trocar imagem');
    });

    it('desabilita o botao enquanto envia', () => {
      abrir(criarPlano({ id: 4 }));

      escolher(arquivo('logo.png', 'image/png'));
      expect(botaoEnviar()?.disabled).toBe(true);
      expect(botaoEnviar()?.textContent).toContain('Enviando');

      http.expectOne(`${API}/4/imagem`).flush(criarPlano({ id: 4, imagem: criarImagem() }));
      fixture.detectChanges();
      expect(botaoEnviar()?.disabled).toBe(false);
    });

    it('mostra a mensagem do back quando ele recusa o arquivo', () => {
      abrir(criarPlano({ id: 4 }));

      escolher(arquivo('falso.png', 'image/png'));
      http.expectOne(`${API}/4/imagem`).flush(
        { status: 400, detail: 'Dados inválidos', errors: [{ field: 'arquivo', message: 'Envie uma imagem JPEG, PNG ou WebP.' }] },
        { status: 400, statusText: 'Bad Request' },
      );
      fixture.detectChanges();

      expect(avisos()).toContain('Envie uma imagem JPEG, PNG ou WebP.');
      expect(botaoEnviar()?.disabled).toBe(false);
    });

    describe('baixar e remover', () => {
      const comImagem = () => criarPlano({ id: 4, nome: 'Essencial', imagem: criarImagem({ versao: 'v-1' }) });

      function responderConfirmacao(resposta: boolean): ReturnType<typeof vi.spyOn> {
        return vi.spyOn(TestBed.inject(ConfirmacaoService), 'confirmar').mockResolvedValue(resposta);
      }

      it('o link Baixar aponta para a URL com download=true', () => {
        abrir(comImagem());

        const link = elemento().querySelector('.link-baixar-imagem') as HTMLAnchorElement;
        expect(link.getAttribute('href')).toBe(`${API}/4/imagem?v=v-1&download=true`);
      });

      it('sem imagem nao mostra Baixar nem Remover', () => {
        abrir(criarPlano({ id: 4 }));

        expect(elemento().querySelector('.link-baixar-imagem')).toBeNull();
        expect(elemento().querySelector('.botao-remover-imagem')).toBeNull();
      });

      it('cancelar a confirmacao nao chama a API', async () => {
        const form = abrir(comImagem());
        const confirmar = responderConfirmacao(false);

        await form.removerImagem();

        expect(confirmar).toHaveBeenCalled();
        http.expectNone(`${API}/4/imagem`);
      });

      it('confirmar remove a imagem e mostra o marcador', async () => {
        const form = abrir(comImagem());
        responderConfirmacao(true);

        await form.removerImagem();
        const req = http.expectOne(`${API}/4/imagem`);
        expect(req.request.method).toBe('DELETE');
        req.flush(null, { status: 204, statusText: 'No Content' });
        fixture.detectChanges();

        expect(elemento().querySelector('app-plano-imagem img')).toBeNull();
        expect(elemento().querySelector('app-plano-imagem')?.textContent).toContain('Sem imagem');
        expect(elemento().querySelector('.link-baixar-imagem')).toBeNull();
        expect(avisos()).toContain('Imagem removida.');
      });
    });
  });
});
