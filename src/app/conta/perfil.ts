import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AutenticacaoService } from './autenticacao.service';
import { AVATARES_ANIMAIS, nomeDoAnimal } from './animais';
import { mensagemDeErroApi, SessaoContaService, type UsuarioAutenticado } from './sessao.service';

const PADRAO_NOME = /^[\p{L}\d][\p{L}\d -]{1,23}$/u;

function exigirUsuario(usuario: UsuarioAutenticado | null): UsuarioAutenticado {
  if (!usuario) throw new Error('A sessão da conta não está disponível.');
  return usuario;
}

@Component({
  selector: 'app-perfil',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './perfil.html',
  styleUrl: './perfil.scss',
})
export class Perfil {
  private readonly construtor = inject(FormBuilder);
  private readonly roteador = inject(Router);
  private readonly autenticacao = inject(AutenticacaoService);
  private readonly sessao = inject(SessaoContaService);
  private readonly usuarioInicial = exigirUsuario(this.sessao.usuario());

  readonly usuario = this.sessao.usuario;
  readonly animais = AVATARES_ANIMAIS;
  readonly editando = signal(false);
  readonly salvando = signal(false);
  readonly saindo = signal(false);
  readonly erro = signal('');
  readonly formulario = this.construtor.nonNullable.group({
    username: [
      this.usuarioInicial.username,
      [Validators.required, Validators.minLength(2), Validators.maxLength(24), Validators.pattern(PADRAO_NOME)],
    ],
    avatar: [this.usuarioInicial.avatar, Validators.required],
  });

  nomeAnimal(emoji: string): string {
    return nomeDoAnimal(emoji);
  }

  formatarData(data: string): string {
    return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(new Date(data));
  }

  editar(): void {
    const usuario = this.sessao.usuario();
    if (!usuario) return;
    this.formulario.reset({ username: usuario.username, avatar: usuario.avatar });
    this.erro.set('');
    this.editando.set(true);
  }

  cancelar(): void {
    const usuario = this.sessao.usuario();
    if (usuario) this.formulario.reset({ username: usuario.username, avatar: usuario.avatar });
    this.erro.set('');
    this.editando.set(false);
  }

  async salvarAlteracoes(): Promise<void> {
    this.erro.set('');
    this.formulario.markAllAsTouched();
    if (this.formulario.invalid || this.salvando()) return;

    this.salvando.set(true);
    try {
      const { username, avatar } = this.formulario.getRawValue();
      await this.autenticacao.atualizarPerfil(username, avatar);
      this.editando.set(false);
    } catch (erro: unknown) {
      this.erro.set(mensagemDeErroApi(erro, 'Não foi possível salvar as alterações.'));
    } finally {
      this.salvando.set(false);
    }
  }

  async sair(): Promise<void> {
    this.erro.set('');
    this.saindo.set(true);
    try {
      await this.autenticacao.sair();
      await this.roteador.navigateByUrl('/');
    } catch (erro: unknown) {
      this.erro.set(mensagemDeErroApi(erro, 'Não foi possível sair da conta.'));
    } finally {
      this.saindo.set(false);
    }
  }
}
