import { HttpErrorResponse } from '@angular/common/http';
import { DatePipe, Location } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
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

  // plano salvo (so na edicao): a imagem e enviada para ele na hora, sem depender do botao Salvar
  readonly plano = signal<Plano | null>(null);
  readonly enviandoImagem = signal(false);
  readonly removendoImagem = signal(false);
  readonly imagemOcupada = computed(() => this.enviandoImagem() || this.removendoImagem());
  // link direto: o back responde com Content-Disposition attachment (nao passa pelo HttpClient)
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
  }

  ngOnInit(): void {
    const plano = this.activatedRoute.snapshot.data['plano'] as Plano | undefined;

    if (plano) {
      this.form.patchValue(plano);
      this.plano.set(plano);
    }
  }

  // o <input type="file"> fica escondido e e aberto por um botao de verdade (acessivel pelo teclado)
  enviarImagem(input: HTMLInputElement): void {
    const arquivo = input.files?.[0];
    // limpo sempre, para o mesmo arquivo poder ser escolhido de novo
    input.value = '';
    const plano = this.plano();
    if (!arquivo || !plano) return;

    const problema = validarImagem(arquivo);
    if (problema) {
      this.exibirMensagem(problema);
      return;
    }

    this.enviandoImagem.set(true);
    this.planoService.enviarImagem(plano.id, arquivo).subscribe({
      next: (atualizado) => {
        this.enviandoImagem.set(false);
        this.plano.set(atualizado);
        this.exibirMensagem('Imagem do plano salva.');
      },
      error: (error: unknown) => {
        this.enviandoImagem.set(false);
        this.exibirMensagem(mensagemDeErroDoEnvio(error));
      },
    });
  }

  async removerImagem(): Promise<void> {
    const plano = this.plano();
    if (!plano?.imagem) return;

    const confirmado = await this.confirmacao.confirmar({
      titulo: 'Remover imagem',
      mensagem: `Remover a imagem do plano ${plano.nome}? Ela sai do catálogo e o arquivo é apagado do armazenamento.`,
      confirmar: 'Remover',
      perigo: true,
    });
    if (!confirmado) return;

    this.removendoImagem.set(true);
    this.planoService.removerImagem(plano.id).subscribe({
      next: () => {
        this.removendoImagem.set(false);
        this.plano.set({ ...plano, imagem: null });
        this.exibirMensagem('Imagem removida.');
      },
      error: (error: unknown) => {
        this.removendoImagem.set(false);
        this.exibirMensagem(mensagemDeErroDoEnvio(error, 'Não foi possível remover a imagem.'));
      },
    });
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

    // plano novo: abre a edicao dele, que e onde a imagem do catalogo pode ser enviada
    const resultado: Observable<Plano | void> = id
      ? this.planoService.update(id, payload)
      : this.planoService.create(payload);

    resultado.subscribe({
      next: (criado) => {
        if (criado) {
          this.exibirMensagem('Plano criado. Agora você pode enviar a imagem do catálogo.');
          this.router.navigate(['/planos/edit', criado.id]);
          return;
        }
        this.exibirMensagem('Plano salvo com sucesso!');
        this.router.navigate(['/planos']);
      },
      error: (error: HttpErrorResponse) => {
        this.exibirMensagem(aplicarErrosDaApi(this.form, error, 'Erro ao salvar plano.'));
        console.error('Erro ao salvar plano:', error);
      },
    });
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

  private exibirMensagem(mensagem: string): void {
    this.snack.open(mensagem, 'Ok', {
      duration: 3000,
      horizontalPosition: 'end',
      verticalPosition: 'top',
    });
  }
}
