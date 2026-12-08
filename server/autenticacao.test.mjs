import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AVATARES_ANIMAIS, criarManipuladorAutenticacao } from './autenticacao.mjs';

describe('API de autenticação', () => {
  let banco;
  let servidor;
  let baseUrl;

  beforeEach(async () => {
    banco = new DatabaseSync(':memory:');
    const lidarComAutenticacao = criarManipuladorAutenticacao(banco);
    servidor = createServer((requisicao, resposta) => {
      void lidarComAutenticacao(requisicao, resposta);
    });
    await new Promise((resolver) => servidor.listen(0, '127.0.0.1', resolver));
    const endereco = servidor.address();
    baseUrl = `http://127.0.0.1:${endereco.port}`;
  });

  afterEach(async () => {
    await new Promise((resolver, rejeitar) => {
      servidor.close((erro) => erro ? rejeitar(erro) : resolver());
    });
    banco.close();
  });

  async function requisitar(caminho, { metodo = 'GET', corpo, cookie } = {}) {
    const headers = {};
    if (corpo !== undefined) headers['content-type'] = 'application/json';
    if (cookie) headers.cookie = cookie;
    const resposta = await fetch(`${baseUrl}${caminho}`, {
      method: metodo,
      headers,
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    return {
      status: resposta.status,
      body: await resposta.json(),
      cookie: resposta.headers.get('set-cookie')?.split(';')[0],
      cookieCompleto: resposta.headers.get('set-cookie'),
    };
  }

  async function criarConta(email) {
    return requisitar('/api/auth/register', {
      metodo: 'POST',
      corpo: { email, password: 'senha-segura-123' },
    });
  }

  it('creates a random initial identity and an HttpOnly session', async () => {
    const resposta = await criarConta('ana@example.com');

    expect(resposta.status).toBe(200);
    expect(resposta.body.user.id).toBeTruthy();
    expect(resposta.body.user.username).toMatch(/^[\p{L}]+ [\p{L}-]+$/u);
    expect(AVATARES_ANIMAIS).toContain(resposta.body.user.avatar);
    expect(resposta.body.user.profileComplete).toBe(false);
    expect(resposta.body.user.provider).toBe('email');
    expect(resposta.cookieCompleto).toContain('HttpOnly');
    expect(resposta.cookieCompleto).toContain('SameSite=Lax');

    const sessao = await requisitar('/api/auth/session', { cookie: resposta.cookie });
    expect(sessao.body.user).toEqual(resposta.body.user);
  });

  it('isolates profile updates by session and validates profile fields', async () => {
    const ana = await criarConta('ana@example.com');
    const bia = await criarConta('bia@example.com');

    const tentativaInvalida = await requisitar('/api/auth/profile', {
      metodo: 'PATCH',
      cookie: ana.cookie,
      corpo: { username: '   ', avatar: '🚀' },
    });
    expect(tentativaInvalida.status).toBe(400);

    const atualizado = await requisitar('/api/auth/profile', {
      metodo: 'PATCH',
      cookie: ana.cookie,
      corpo: { username: 'Ana Curiosa', avatar: '🦊' },
    });
    expect(atualizado.body.user.username).toBe('Ana Curiosa');
    expect(atualizado.body.user.avatar).toBe('🦊');
    expect(atualizado.body.user.profileComplete).toBe(true);

    const perfilBia = await requisitar('/api/auth/profile', { cookie: bia.cookie });
    expect(perfilBia.body.user.id).toBe(bia.body.user.id);
    expect(perfilBia.body.user.username).toBe(bia.body.user.username);
    expect(perfilBia.body.user.username).not.toBe('Ana Curiosa');
  });

  it('rejects duplicate registrations and invalid credentials, then revokes logout sessions', async () => {
    const conta = await criarConta('ana@example.com');
    const duplicada = await criarConta('ANA@example.com');
    expect(duplicada.status).toBe(409);

    const loginInvalido = await requisitar('/api/auth/login', {
      metodo: 'POST',
      corpo: { email: 'ana@example.com', password: 'senha-incorreta' },
    });
    expect(loginInvalido.status).toBe(401);

    const login = await requisitar('/api/auth/login', {
      metodo: 'POST',
      corpo: { email: 'ANA@example.com', password: 'senha-segura-123' },
    });
    expect(login.status).toBe(200);
    const logout = await requisitar('/api/auth/logout', { metodo: 'POST', cookie: login.cookie });
    expect(logout.status).toBe(200);
    const sessao = await requisitar('/api/auth/session', { cookie: login.cookie });
    expect(sessao.body.user).toBeNull();
    expect(conta.body.user.id).toBe(login.body.user.id);
  });
});