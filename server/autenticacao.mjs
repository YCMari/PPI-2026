import {
  createHash,
  pbkdf2 as pbkdf2Callback,
  randomBytes,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';

const derivarSenha = promisify(pbkdf2Callback);
const NOME_COOKIE = 'leftbrained_session';
const DURACAO_SESSAO_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_CORPO_BYTES = 8192;
const ITERACOES_HASH_SENHA = 310_000;

export const AVATARES_ANIMAIS = [
  '🐱', '🐶', '🦊', '🐼', '🐨', '🦉', '🐸', '🐢',
  '🦁', '🐧', '🐰', '🐻', '🐯', '🐬', '🦋', '🦄',
];

const ADJETIVOS_USUARIO = [
  'Curiosa', 'Brilhante', 'Atenta', 'Criativa', 'Serena', 'Ágil', 'Sábia', 'Radiante',
];
const ANIMAIS_USUARIO = [
  'Raposa', 'Coruja', 'Lontra', 'Panda', 'Golfinho', 'Tartaruga', 'Lince', 'Beija-flor',
];
const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
const NOME_USUARIO_VALIDO = /^[\p{L}\d][\p{L}\d -]{1,23}$/u;
const AVATARES_VALIDOS = new Set(AVATARES_ANIMAIS);

function aleatorio(itens) {
  return itens[randomInt(itens.length)];
}

function gerarNomeUsuario() {
  return `${aleatorio(ADJETIVOS_USUARIO)} ${aleatorio(ANIMAIS_USUARIO)}`;
}

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function cookieSessao(token, secure) {
  return `${NOME_COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${DURACAO_SESSAO_MS / 1000}${secure ? '; Secure' : ''}`;
}

function lerCookie(cabecalho, nome) {
  const prefixo = `${nome}=`;
  const valor = (cabecalho ?? '').split(';').map((item) => item.trim()).find((item) => item.startsWith(prefixo));
  return valor ? decodeURIComponent(valor.slice(prefixo.length)) : '';
}

function lerUsuario(registro) {
  if (!registro) return null;
  return {
    id: registro.id,
    email: registro.email,
    username: registro.username,
    avatar: registro.avatar,
    provider: registro.provider,
    profileComplete: Boolean(registro.profile_complete),
    createdAt: registro.created_at,
  };
}

function enviar(resposta, status, corpo, headers = {}) {
  resposta.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    ...headers,
  });
  resposta.end(JSON.stringify(corpo));
}

async function lerJson(requisicao) {
  const partes = [];
  let tamanho = 0;
  for await (const parte of requisicao) {
    tamanho += parte.length;
    if (tamanho > MAX_CORPO_BYTES) throw new RangeError('Corpo da requisição excede o limite.');
    partes.push(parte);
  }
  const conteudo = Buffer.concat(partes).toString('utf8');
  if (!conteudo) return {};
  return JSON.parse(conteudo);
}

function respostaErro(status, error) {
  return { status, body: { error } };
}

function instalarEsquema(database) {
  database.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      username TEXT NOT NULL,
      avatar TEXT NOT NULL,
      provider TEXT NOT NULL,
      profile_complete INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_user_id ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS sessions_expires_at ON sessions(expires_at);
  `);
}

export function criarManipuladorAutenticacao(database, { secureCookies = false } = {}) {
  instalarEsquema(database);

  const buscarUsuarioPorId = database.prepare('SELECT * FROM users WHERE id = ?');
  const buscarUsuarioPorEmail = database.prepare('SELECT * FROM users WHERE email = ?');
  const buscarSessao = database.prepare(`
    SELECT users.*
    FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
  `);
  const inserirUsuario = database.prepare(`
    INSERT INTO users (id, email, password_hash, password_salt, username, avatar, provider, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'email', ?)
  `);
  const inserirSessao = database.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
  );
  const limparSessoesExpiradas = database.prepare('DELETE FROM sessions WHERE expires_at <= ?');
  const atualizarPerfil = database.prepare(`
    UPDATE users SET username = ?, avatar = ?, profile_complete = 1 WHERE id = ?
  `);
  const removerSessao = database.prepare('DELETE FROM sessions WHERE token_hash = ?');

  async function criarHashSenha(senha, salt) {
    const hash = await derivarSenha(senha, salt, ITERACOES_HASH_SENHA, 32, 'sha256');
    return hash.toString('hex');
  }

  function usuarioDaRequisicao(requisicao) {
    const token = lerCookie(requisicao.headers.cookie, NOME_COOKIE);
    if (!token) return null;
    return buscarSessao.get(hashToken(token), Date.now()) ?? null;
  }

  function abrirSessao(usuarioId) {
    const token = randomBytes(32).toString('base64url');
    const agora = Date.now();
    limparSessoesExpiradas.run(agora);
    inserirSessao.run(hashToken(token), usuarioId, agora + DURACAO_SESSAO_MS);
    return token;
  }

  async function processar(requisicao) {
    const url = new URL(requisicao.url, 'http://localhost');
    const caminho = url.pathname;
    const metodo = requisicao.method ?? 'GET';
    const cookieHeaders = (token) => ({ 'set-cookie': cookieSessao(token, secureCookies) });
    const cookiesExpirados = () => ({
      'set-cookie': `${NOME_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secureCookies ? '; Secure' : ''}`,
    });

    if (caminho === '/api/auth/session' && metodo === 'GET') {
      const registro = usuarioDaRequisicao(requisicao);
      if (!registro && lerCookie(requisicao.headers.cookie, NOME_COOKIE)) {
        return { status: 200, body: { user: null }, headers: cookiesExpirados() };
      }
      return { status: 200, body: { user: lerUsuario(registro) } };
    }

    if (caminho === '/api/auth/profile' && metodo === 'GET') {
      const registro = usuarioDaRequisicao(requisicao);
      if (!registro) return respostaErro(401, 'Entre na sua conta para acessar o perfil.');
      return { status: 200, body: { user: lerUsuario(registro) } };
    }

    if (caminho === '/api/auth/profile' && metodo === 'PATCH') {
      const registro = usuarioDaRequisicao(requisicao);
      if (!registro) return respostaErro(401, 'Entre na sua conta para editar o perfil.');
      const body = await lerJson(requisicao);
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return respostaErro(400, 'Formato de requisição inválido.');
      }
      const username = typeof body.username === 'string' ? body.username.trim() : '';
      const avatar = body.avatar;
      if (!NOME_USUARIO_VALIDO.test(username)) {
        return respostaErro(400, 'O nome deve ter de 2 a 24 caracteres e usar apenas letras, números, espaços ou hífen.');
      }
      if (typeof avatar !== 'string' || !AVATARES_VALIDOS.has(avatar)) {
        return respostaErro(400, 'Escolha um avatar da galeria de animais.');
      }
      atualizarPerfil.run(username, avatar, registro.id);
      const usuarioAtualizado = buscarUsuarioPorId.get(registro.id);
      return { status: 200, body: { user: lerUsuario(usuarioAtualizado) } };
    }

    if (caminho === '/api/auth/logout' && metodo === 'POST') {
      const token = lerCookie(requisicao.headers.cookie, NOME_COOKIE);
      if (token) removerSessao.run(hashToken(token));
      return { status: 200, body: { ok: true }, headers: cookiesExpirados() };
    }

    if (caminho !== '/api/auth/register' && caminho !== '/api/auth/login') {
      return null;
    }
    if (metodo !== 'POST') return respostaErro(405, 'Método não permitido.');

    const body = await lerJson(requisicao);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return respostaErro(400, 'Formato de requisição inválido.');
    }
    const email = typeof body.email === 'string' ? body.email.trim().toLocaleLowerCase('en-US') : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!EMAIL_VALIDO.test(email)) return respostaErro(400, 'Digite um e-mail válido.');
    if (password.length < 8 || password.length > 128) {
      return respostaErro(400, 'A senha deve ter entre 8 e 128 caracteres.');
    }

    let usuario;
    if (caminho === '/api/auth/register') {
      if (buscarUsuarioPorEmail.get(email)) {
        return respostaErro(409, 'Já existe uma conta com este e-mail.');
      }
      const id = randomUUID();
      const salt = randomBytes(16);
      const hashSenha = await criarHashSenha(password, salt);
      const avatar = aleatorio(AVATARES_ANIMAIS);
      try {
        inserirUsuario.run(
          id,
          email,
          hashSenha,
          salt.toString('hex'),
          gerarNomeUsuario(),
          avatar,
          new Date().toISOString(),
        );
      } catch (erro) {
        if (erro?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
          return respostaErro(409, 'Já existe uma conta com este e-mail.');
        }
        throw erro;
      }
      usuario = buscarUsuarioPorId.get(id);
    } else {
      const conta = buscarUsuarioPorEmail.get(email);
      const hash = conta
        ? await criarHashSenha(password, Buffer.from(conta.password_salt, 'hex'))
        : await criarHashSenha(password, Buffer.alloc(16));
      if (!conta || !timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(conta.password_hash, 'hex'))) {
        return respostaErro(401, 'E-mail ou senha inválidos.');
      }
      usuario = conta;
    }

    const token = abrirSessao(usuario.id);
    return {
      status: 200,
      body: { user: lerUsuario(usuario) },
      headers: cookieHeaders(token),
    };
  }

  return async function lidarComAutenticacao(requisicao, resposta) {
    const url = new URL(requisicao.url, 'http://localhost');
    if (!url.pathname.startsWith('/api/auth/')) return false;

    try {
      const resultado = await processar(requisicao);
      if (!resultado) {
        enviar(resposta, 404, { error: 'Endpoint de autenticação não encontrado.' });
      } else {
        enviar(resposta, resultado.status, resultado.body, resultado.headers);
      }
    } catch (erro) {
      if (erro instanceof RangeError) {
        enviar(resposta, 413, { error: 'Requisição muito grande.' });
      } else if (erro instanceof SyntaxError) {
        enviar(resposta, 400, { error: 'JSON inválido.' });
      } else {
        console.error('Erro interno na API de autenticação.', erro);
        enviar(resposta, 500, { error: 'Erro interno na API de autenticação.' });
      }
    }
    return true;
  };
}