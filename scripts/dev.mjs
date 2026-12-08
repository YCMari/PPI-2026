import { spawn } from 'node:child_process';

const processos = [
  spawn(process.execPath, ['server/index.mjs'], { stdio: 'inherit' }),
  spawn(process.execPath, [
    'node_modules/@angular/cli/bin/ng.js',
    'serve',
    '--port',
    process.env.NG_PORT ?? '4200',
    '--proxy-config',
    'proxy.conf.json',
  ], {
    stdio: 'inherit',
  }),
];

let encerrando = false;

function encerrar(codigo = 0) {
  if (encerrando) return;
  encerrando = true;
  for (const processo of processos) {
    if (processo.exitCode === null && processo.signalCode === null) processo.kill();
  }
  process.exitCode = codigo;
}

for (const processo of processos) {
  processo.on('error', (erro) => {
    console.error('Não foi possível iniciar um dos serviços do LeftBrained.', erro);
    encerrar(1);
  });
  processo.on('exit', (codigo, sinal) => {
    if (!encerrando) encerrar(codigo ?? (sinal ? 1 : 0));
  });
}

for (const sinal of ['SIGINT', 'SIGTERM']) {
  process.on(sinal, () => encerrar(0));
}
