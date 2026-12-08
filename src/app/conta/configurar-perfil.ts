import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AutenticacaoService } from './autenticacao.service';
import { AVATARES_ANIMAIS, nomeDoAnimal, sortearOutroAnimal } from './animais';
import { mensagemDeErroApi, SessaoContaService, type UsuarioAutenticado } from './sessao.service';
import { validarUrlDeRetorno } from './url-retorno';

const PADRAO_NOME = /^[\p{L}\d][\p{L}\d -]{1,23}$/u;

function exigirUsuario(usuario: UsuarioAutenticado | null): UsuarioAutenticado {
  if (!usuario) throw new Error('A sessão da conta não está disponível.');
  return usuario;
}

@Component({
  selector: 'app-configurar-perfil',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './configurar-perfil.html',
  styleUrl: './configurar-perfil.scss',
})
export class ConfigurarPerfil {
  private readonly construtor = inject(FormBuilder);
  private readonly rota = inject(ActivatedRoute);
  private readonly roteador = inject(Router);
  private readonly autenticacao = inject(AutenticacaoService);
  private readonly sessao = inject(SessaoContaService);
  private readonly usuarioInicial = exigirUsuario(this.sessao.usuario());

  readonly animais = AVATARES_ANIMAIS;
  readonly enviando = signal(false);
  readonly erro = signal('');
  readonly formulario = this.construtor.nonNullable.group({
    username: [
      this.usuarioInicial.username,
      [Validators.required, Validators.minLength(2), Validators.maxLength(24), Validators.pattern(PADRAO_NOME)],
    ],
    avatar: [this.usuarioInicial.avatar, Validators.required],
  });
  readonly returnUrl = validarUrlDeRetorno(this.rota.snapshot.queryParamMap.get('returnUrl'));

  nomeAnimal(emoji: string): string {
    return nomeDoAnimal(emoji);
  }

  embaralharAvatar(): void {
    this.formulario.controls.avatar.setValue(
      sortearOutroAnimal(this.formulario.controls.avatar.value),
    );
  }

  async confirmar(): Promise<void> {
    await this.salvar(this.formulario.controls.username.value, this.formulario.controls.avatar.value);
  }

  async pular(): Promise<void> {
    await this.salvar(this.usuarioInicial.username, this.usuarioInicial.avatar);
  }

  private async salvar(username: string, avatar: string): Promise<void> {
    this.erro.set('');
    this.formulario.markAllAsTouched();
    if (this.enviando() || (username === this.formulario.controls.username.value && this.formulario.invalid)) {
      return;
    }

    this.enviando.set(true);
    try {
      await this.autenticacao.atualizarPerfil(username, avatar);
      await this.roteador.navigate(['/perfil-pronto'], {
        queryParams: this.returnUrl ? { returnUrl: this.returnUrl } : {},
      });
    } catch (erro: unknown) {
      this.erro.set(mensagemDeErroApi(erro, 'Não foi possível salvar seu perfil.'));
    } finally {
      this.enviando.set(false);
    }
  }
}
