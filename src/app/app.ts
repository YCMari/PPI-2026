import { Component, HostListener, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { carregarPreferencias, carregarProgresso, salvarPreferencias as salvarPreferenciasLocais, type ResultadoPartida } from './armazenamento-local';
import { JOGOS, type Jogo } from './dados-jogos';
import { SessaoContaService } from './conta/sessao.service';

function ehRotaStandalone(url: string): boolean {
  return /^\/(entrar|criar-conta|configurar-perfil|perfil-pronto)(?:\/|$)/u.test(url.split('?')[0] ?? '');
}

@Component({
  selector: 'app-raiz',
  imports: [FormsModule, RouterLink, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class Aplicacao {
  private readonly roteador = inject(Router);
  private readonly sessaoConta = inject(SessaoContaService);
  readonly estaNaRotaJogos = signal(this.roteador.url.startsWith('/jogos'));
  readonly estaNaRotaConta = signal(ehRotaStandalone(this.roteador.url));
  readonly estaNaRotaPerfil = signal(this.roteador.url.startsWith('/perfil'));
  readonly usuario = this.sessaoConta.usuario;
  readonly estadoSessao = this.sessaoConta.estado;
  readonly erroSessao = this.sessaoConta.erro;
  readonly jogos = JOGOS;
  readonly categorias = [
    { nome: 'Memória', descricaoBreve: 'Teste sua memória', icone: '🧠', cor: 'lavanda' },
    { nome: 'Linguagem', descricaoBreve: 'Amplie seu vocabulário', icone: '🔠', cor: 'azul' },
    { nome: 'Raciocínio Lógico', descricaoBreve: 'Resolva desafios', icone: '♞', cor: 'menta' },
    { nome: 'Cálculo', descricaoBreve: 'Faça contas e pense rápido', icone: '🧮', cor: 'pessego' },
    { nome: 'Atenção', descricaoBreve: 'Concentre-se mais', icone: '🎯', cor: 'rosa' },
  ];
  readonly navegacao = [
    { nome: 'Início', icone: '⌂' },
    { nome: 'Jogos', icone: '🎮' },
    { nome: 'Meu Progresso', icone: '▥' },
    { nome: 'Metas', icone: '◎' },
    { nome: 'Configurações', icone: '⚙' },
    { nome: 'Ajuda', icone: '?' },
  ];
  readonly busca = signal('');
  readonly pagina = signal('Início');
  readonly historico = signal<ResultadoPartida[]>([]);
  readonly partidasConcluidas = signal(0);
  readonly pontuacaoTotal = signal(0);
  readonly partidasDeHoje = signal(0);
  readonly metaDiaria = signal(1);
  readonly tamanhoFonte = signal('normal');
  readonly altoContraste = signal(false);
  readonly leituraSimplificada = signal(false);
  readonly aviso = signal('');
  private temporizadorAviso?: ReturnType<typeof setTimeout>;

  constructor() {
    this.carregarDadosSalvos();
    void this.sessaoConta.inicializar();
    this.roteador.events.subscribe((evento) => {
      if (!(evento instanceof NavigationEnd)) return;
      this.estaNaRotaJogos.set(evento.urlAfterRedirects.startsWith('/jogos'));
      this.estaNaRotaConta.set(ehRotaStandalone(evento.urlAfterRedirects));
      this.estaNaRotaPerfil.set(evento.urlAfterRedirects.startsWith('/perfil'));
      if (this.estaNaRotaJogos()) this.pagina.set('Jogos');
    });
  }

  @HostListener('window:leftbrained-progresso-atualizado')
  atualizarProgresso(): void {
    this.carregarDadosSalvos();
  }

  abrirPagina(nome: string): void {
    this.pagina.set(nome);
    if (nome === 'Jogos') {
      void this.roteador.navigate(['/jogos'], { queryParams: this.busca() ? { q: this.busca() } : {} });
      return;
    }
    this.busca.set('');
    if (this.estaNaRotaJogos()) void this.roteador.navigate(['/']);
  }

  abrirJogo(jogo: Jogo): void {
    void this.roteador.navigate(['/jogos', jogo.id]);
  }

  recarregarSessao(): void {
    void this.sessaoConta.inicializar(true);
  }

  percentualProgresso(): number {
    return Math.min(100, this.partidasDeHoje() / this.metaDiaria() * 100);
  }

  definirMeta(valor: string): void {
    const meta = Number(valor);
    if (Number.isInteger(meta) && meta >= 1 && meta <= 5) {
      this.metaDiaria.set(meta);
      this.salvarPreferencias();
    }
  }

  definirTamanhoFonte(valor: string): void {
    this.tamanhoFonte.set(valor);
    this.salvarPreferencias();
  }

  alternarContraste(): void {
    this.altoContraste.update((valor) => !valor);
    this.salvarPreferencias();
  }

  alternarLeituraSimplificada(): void {
    this.leituraSimplificada.update((valor) => !valor);
    this.salvarPreferencias();
  }

  notificar(mensagem: string): void {
    this.aviso.set(mensagem);
    if (this.temporizadorAviso) clearTimeout(this.temporizadorAviso);
    this.temporizadorAviso = setTimeout(() => this.aviso.set(''), 2600);
  }

  private carregarDadosSalvos(): void {
    const preferencias = carregarPreferencias();
    if (preferencias) {
      if (preferencias.metaDiaria >= 1 && preferencias.metaDiaria <= 5) this.metaDiaria.set(preferencias.metaDiaria);
      this.tamanhoFonte.set(preferencias.tamanhoFonte);
      this.altoContraste.set(preferencias.altoContraste);
      this.leituraSimplificada.set(preferencias.leituraSimplificada);
    }
    const progresso = carregarProgresso();
    this.historico.set(progresso.historico);
    this.partidasConcluidas.set(progresso.partidasConcluidas);
    this.pontuacaoTotal.set(progresso.pontuacaoTotal);
    this.partidasDeHoje.set(progresso.partidasDeHoje);
  }

  private salvarPreferencias(): void {
    salvarPreferenciasLocais({
      nome: this.usuario()?.username ?? '',
      metaDiaria: this.metaDiaria(),
      tamanhoFonte: this.tamanhoFonte(),
      altoContraste: this.altoContraste(),
      leituraSimplificada: this.leituraSimplificada(),
    });
  }
}
