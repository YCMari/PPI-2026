import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AutenticacaoService } from './autenticacao.service';
import { mensagemDeErroApi, SessaoContaService } from './sessao.service';

type ModoAutenticacao = 'entrar' | 'criar-conta';

@Component({
  selector: 'app-autenticacao',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './autenticacao.html',
  styleUrl: './autenticacao.scss',
})
export class Autenticacao {
  private readonly construtor = inject(FormBuilder);
  private readonly rota = inject(ActivatedRoute);
  private readonly roteador = inject(Router);
  private readonly autenticacao = inject(AutenticacaoService);
  private readonly sessao = inject(SessaoContaService);
  private readonly dadosRota = toSignal(this.rota.data, { initialValue: this.rota.snapshot.data });

  readonly modo = computed<ModoAutenticacao>(() =>
    this.dadosRota()['modo'] === 'criar-conta' ? 'criar-conta' : 'entrar',
  );
  readonly cadastro = computed(() => this.modo() === 'criar-conta');
  readonly enviando = signal(false);
  readonly erro = signal('');
  readonly erroSessao = this.sessao.erro;

  readonly formulario = this.construtor.nonNullable.group(
    {
      email: ['', [Validators.required, Validators.email]],
      senha: ['', [Validators.required, Validators.minLength(8)]],
      confirmarSenha: [''],
    },
    {
      validators: (grupo) => {
        const senha = grupo.get('senha')?.value;
        const confirmacao = grupo.get('confirmarSenha')?.value;
        if (!this.cadastro()) return null;
        if (!confirmacao) return { confirmacaoObrigatoria: true };
        return senha !== confirmacao ? { senhasDiferentes: true } : null;
      },
    },
  );

  constructor() {
    this.rota.data.subscribe(() => {
      const { confirmarSenha } = this.formulario.controls;
      if (this.cadastro()) {
        confirmarSenha.setValidators(Validators.required);
      } else {
        confirmarSenha.clearValidators();
        confirmarSenha.reset('', { emitEvent: false });
      }
      confirmarSenha.updateValueAndValidity({ emitEvent: false });
      this.formulario.updateValueAndValidity({ emitEvent: false });
    });
  }

  tentarCarregarSessao(): void {
    void this.sessao.inicializar(true);
  }

  async enviar(): Promise<void> {
    this.erro.set('');
    this.formulario.markAllAsTouched();
    if (this.formulario.invalid || this.enviando()) return;

    this.enviando.set(true);
    const { email, senha } = this.formulario.getRawValue();
    try {
      if (this.cadastro()) {
        await this.autenticacao.criarConta(email, senha);
        await this.roteador.navigateByUrl('/configurar-perfil');
      } else {
        const usuario = await this.autenticacao.entrar(email, senha);
        const returnUrl = this.urlDeRetorno();
        if (!usuario.profileComplete) {
          await this.roteador.navigate(['/configurar-perfil'], {
            queryParams: returnUrl ? { returnUrl } : {},
          });
        } else {
          await this.roteador.navigateByUrl(returnUrl ?? '/');
        }
      }
    } catch (erro: unknown) {
      this.erro.set(mensagemDeErroApi(erro, 'Não foi possível concluir a operação.'));
    } finally {
      this.enviando.set(false);
    }
  }

  private urlDeRetorno(): string | null {
    const returnUrl = this.rota.snapshot.queryParamMap.get('returnUrl');
    return returnUrl?.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : null;
  }
}
