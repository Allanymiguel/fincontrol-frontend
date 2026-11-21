import { HttpErrorResponse } from '@angular/common/http';
import { DatePipe, Location } from '@angular/common';
import { Component, DestroyRef, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, of } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Plano, PlanoRequest } from '../../../models/plano.model';
import { PlanoService } from '../../../services/plano.service';
import { aplicarErrosDaApi, limparErrosDaApi, mensagemDeErro } from '../../../utils/form-errors';
import { ConfirmacaoService } from '../../../services/confirmacao.service';
import { ACEITA_IMAGEM, formatarTamanho, mensagemDeErroDoEnvio, validarImagem } from '../../../utils/arquivo';
import { PlanoImagem } from '../plano-imagem/plano-imagem';

// inteiro sem sinal: os limites nao aceitam negativo nem casas decimais
const INTEIRO = /^\d+$/;
// valor monetario com ate 2 casas decimais
const DINHEIRO = /^\d+(\.\d{1,2})?$/;

// alteracao da imagem escolhida no formulario: so e aplicada ao clicar em Salvar.
// previa = URL local (blob:) do arquivo escolhido, revogada quando deixa de ser usada.
type AlteracaoImagem =
  | { tipo: 'manter' }
  | { tipo: 'enviar'; arquivo: File; previa: string }
  | { tipo: 'remover' };

@Component({
  imports: [
    DatePipe,
    PlanoImagem,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatCheckboxModule,
    MatIconModule,
    MatSnackBarModule,
  ],
  selector: 'app-plano-form',
  styleUrl: './plano-form.css',
  templateUrl: './plano-form.html',
})
export class PlanoForm implements OnInit {
  private readonly confirmacao = inject(ConfirmacaoService);
  readonly form: FormGroup;
  private readonly location = inject(Location);

  // plano salvo (so na edicao). A imagem escolhida fica pendente e so vai para o back no Salvar.
  readonly plano = signal<Plano | null>(null);
  readonly alteracaoImagem = signal<AlteracaoImagem>({ tipo: 'manter' });
  readonly novaImagem = computed(() => {
    const alteracao = this.alteracaoImagem();
    return alteracao.tipo === 'enviar' ? alteracao : null;
  });
  readonly remocaoPendente = computed(() => this.alteracaoImagem().tipo === 'remover');
  readonly salvando = signal(false);
  // link direto para a imagem JA salva: o back responde com Content-Disposition attachment
  readonly urlDownload = computed(() => {
    const plano = this.plano();
    return plano ? this.planoService.urlImagem(plano, { download: true }) : null;
  });
  readonly aceitaImagem = ACEITA_IMAGEM;
  readonly formatarTamanho = formatarTamanho;

  private readonly fieldMessages: Record<string, Record<string, string>> = {
    nome: {
      required: 'Nome é obrigatório.',
      minlength: 'Nome deve ter ao menos 2 caracteres.',
      maxlength: 'Nome deve ter no máximo 60 caracteres.',
    },
    precoMensal: {
      required: 'Preço mensal é obrigatório.',
      min: 'Preço mensal não pode ser negativo.',
      pattern: 'Use no máximo 2 casas decimais.',
    },
    precoAnual: {
      required: 'Preço anual é obrigatório.',
      min: 'Preço anual não pode ser negativo.',
      pattern: 'Use no máximo 2 casas decimais.',
    },
    limiteTransacoes: {
      required: 'Limite de transações é obrigatório.',
      pattern: 'Informe um número inteiro maior ou igual a zero.',
    },
    limiteMetas: {
      required: 'Limite de metas é obrigatório.',
      pattern: 'Informe um número inteiro maior ou igual a zero.',
    },
  };

  constructor(
    private fb: FormBuilder,
    private planoService: PlanoService,
    private activatedRoute: ActivatedRoute,
    private snack: MatSnackBar,
    private router: Router,
  ) {
    this.form = this.fb.group({
      id: [null],
      nome: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(60)]],
      // 0 e aceito: e o plano Gratuito que toda conta nova recebe (RN13)
      precoMensal: [null, [Validators.required, Validators.min(0), Validators.pattern(DINHEIRO)]],
      precoAnual: [null, [Validators.required, Validators.min(0), Validators.pattern(DINHEIRO)]],
      limiteTransacoes: [null, [Validators.required, Validators.pattern(INTEIRO)]],
      limiteMetas: [null, [Validators.required, Validators.pattern(INTEIRO)]],
      liberaRecorrencias: [false],
      liberaFiscal: [false],
      liberaExportacao: [false],
      ativo: [true],
    });
    inject(DestroyRef).onDestroy(() => this.liberarPrevia());
  }

  ngOnInit(): void {
    const plano = this.activatedRoute.snapshot.data['plano'] as Plano | undefined;

    if (plano) {
      this.form.patchValue(plano);
      this.plano.set(plano);
    }
  }

  // o <input type="file"> fica escondido e e aberto por um botao de verdade (acessivel pelo teclado).
  // Escolher so valida e mostra a previa local: nada e enviado antes do Salvar.
  escolherImagem(input: HTMLInputElement): void {
    const arquivo = input.files?.[0];
    // limpo sempre, para o mesmo arquivo poder ser escolhido de novo
    input.value = '';
    if (!arquivo || !this.plano()) return;

    const problema = validarImagem(arquivo);
    if (problema) {
      this.exibirMensagem(problema);
      return;
    }

    this.liberarPrevia();
    this.alteracaoImagem.set({ tipo: 'enviar', arquivo, previa: URL.createObjectURL(arquivo) });
  }

  descartarNovaImagem(): void {
    this.liberarPrevia();
    this.alteracaoImagem.set({ tipo: 'manter' });
  }

  // marca a remocao; a imagem so e apagada no Salvar (e da para desfazer antes)
  marcarRemocaoImagem(): void {
    this.liberarPrevia();
    this.alteracaoImagem.set({ tipo: 'remover' });
  }

  desfazerRemocaoImagem(): void {
    this.alteracaoImagem.set({ tipo: 'manter' });
  }

  salvar(): void {
    limparErrosDaApi(this.form);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.exibirMensagem('Corrija os campos destacados antes de salvar.');
      return;
    }

    const id = this.form.get('id')?.value as number | null;
    const payload = this.toRequest();
    this.salvando.set(true);

    if (!id) {
      // plano novo: abre a edicao dele, que e onde a imagem do catalogo pode ser escolhida
      this.planoService.create(payload).subscribe({
        next: (criado) => {
          this.salvando.set(false);
          this.exibirMensagem('Plano criado. Agora você pode escolher a imagem do catálogo.');
          this.router.navigate(['/planos/edit', criado.id]);
        },
        error: (error: HttpErrorResponse) => this.falhaAoSalvarDados(error),
      });
      return;
    }

    // primeiro os dados; so se derem certo, a alteracao pendente da imagem
    this.planoService.update(id, payload).subscribe({
      next: () => this.aplicarAlteracaoImagem(id),
      error: (error: HttpErrorResponse) => this.falhaAoSalvarDados(error),
    });
  }

  // Se a imagem falhar, os dados ja foram salvos: o form continua aberto com a alteracao pendente,
  // e um novo Salvar tenta de novo (reenviar os mesmos dados nao muda nada nem gera auditoria).
  private aplicarAlteracaoImagem(id: number): void {
    const alteracao = this.alteracaoImagem();
    const operacao: Observable<unknown> =
      alteracao.tipo === 'enviar'
        ? this.planoService.enviarImagem(id, alteracao.arquivo)
        : alteracao.tipo === 'remover'
          ? this.planoService.removerImagem(id)
          : of(null);

    operacao.subscribe({
      next: () => {
        this.salvando.set(false);
        this.descartarNovaImagem();
        this.exibirMensagem('Plano salvo com sucesso!');
        this.router.navigate(['/planos']);
      },
      error: (error: unknown) => {
        this.salvando.set(false);
        const padrao = alteracao.tipo === 'remover' ? 'Não foi possível remover a imagem.' : undefined;
        this.exibirMensagem(
          `Os dados do plano foram salvos, mas a imagem não foi alterada: ${mensagemDeErroDoEnvio(error, padrao)}`,
          6000,
        );
      },
    });
  }

  private falhaAoSalvarDados(error: HttpErrorResponse): void {
    this.salvando.set(false);
    this.exibirMensagem(aplicarErrosDaApi(this.form, error, 'Erro ao salvar plano.'));
    console.error('Erro ao salvar plano:', error);
  }

  private liberarPrevia(): void {
    const alteracao = this.alteracaoImagem();
    if (alteracao.tipo === 'enviar') URL.revokeObjectURL(alteracao.previa);
  }

  async excluir(): Promise<void> {
    const id = this.form.get('id')?.value as number | null;
    if (!id) return;

    if (!(await this.confirmacao.confirmar({ titulo: 'Excluir plano', mensagem: 'Deseja realmente excluir este plano? Esta ação não pode ser desfeita.', confirmar: 'Excluir', perigo: true }))) return;

    this.planoService.delete(id).subscribe({
      next: () => {
        this.exibirMensagem('Plano excluído com sucesso!');
        this.router.navigate(['/planos']);
      },
      error: (error: HttpErrorResponse) => {
        this.exibirMensagem(aplicarErrosDaApi(this.form, error, 'Erro ao excluir plano.'));
        console.error('Erro ao excluir plano:', error);
      },
    });
  }

  voltar(): void {
    this.location.back();
  }

  getErrorMessage(field: string): string | null {
    return mensagemDeErro(this.form.get(field), this.fieldMessages[field] ?? {});
  }

  private toRequest(): PlanoRequest {
    const value = this.form.getRawValue();

    return {
      nome: String(value.nome).trim(),
      precoMensal: Number(value.precoMensal),
      precoAnual: Number(value.precoAnual),
      limiteTransacoes: Number(value.limiteTransacoes),
      limiteMetas: Number(value.limiteMetas),
      liberaRecorrencias: !!value.liberaRecorrencias,
      liberaFiscal: !!value.liberaFiscal,
      liberaExportacao: !!value.liberaExportacao,
      ativo: !!value.ativo,
    };
  }

  private exibirMensagem(mensagem: string, duracao = 3000): void {
    this.snack.open(mensagem, 'Ok', {
      duration: duracao,
      horizontalPosition: 'end',
      verticalPosition: 'top',
    });
  }
}
