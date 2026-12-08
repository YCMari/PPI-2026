import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AutenticacaoService } from './autenticacao.service';
import { SessaoContaService, type UsuarioAutenticado } from './sessao.service';

const usuarioExemplo: UsuarioAutenticado = {
  id: 'user-123',
  email: 'ana@example.com',
  username: 'Curiosa Raposa',
  avatar: '🦊',
  provider: 'email',
  profileComplete: false,
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('serviços de conta', () => {
  let autenticacao: AutenticacaoService;
  let sessao: SessaoContaService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    autenticacao = TestBed.inject(AutenticacaoService);
    sessao = TestBed.inject(SessaoContaService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('restores a server session before revealing authenticated state', async () => {
    const inicializacao = sessao.inicializar();
    expect(sessao.estado()).toBe('loading');
    expect(sessao.usuario()).toBeNull();

    http.expectOne('/api/auth/session').flush({ user: usuarioExemplo });
    await inicializacao;

    expect(sessao.estado()).toBe('authenticated');
    expect(sessao.usuario()).toEqual(usuarioExemplo);
  });

  it('updates the shared session after account creation and profile changes', async () => {
    const cadastro = autenticacao.criarConta('ana@example.com', 'senha-segura');
    http.expectOne((requisicao) =>
      requisicao.url === '/api/auth/register'
      && requisicao.method === 'POST'
      && requisicao.body.email === 'ana@example.com',
    ).flush({ user: usuarioExemplo });
    expect(await cadastro).toEqual(usuarioExemplo);

    const atualizado = { ...usuarioExemplo, username: 'Ana Brilhante', avatar: '🐼', profileComplete: true };
    const atualizacao = autenticacao.atualizarPerfil(atualizado.username, atualizado.avatar);
    http.expectOne((requisicao) =>
      requisicao.url === '/api/auth/profile'
      && requisicao.method === 'PATCH',
    ).flush({ user: atualizado });
    await atualizacao;

    expect(sessao.usuario()).toEqual(atualizado);
  });

  it('clears the authenticated user only after the server confirms logout', async () => {
    sessao.definirUsuario(usuarioExemplo);
    const saida = autenticacao.sair();
    http.expectOne((requisicao) =>
      requisicao.url === '/api/auth/logout'
      && requisicao.method === 'POST',
    ).flush({ ok: true });
    await saida;
    expect(sessao.estado()).toBe('unauthenticated');
    expect(sessao.usuario()).toBeNull();
  });
});
