import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ControlesPartida } from '../controles-partida/controles-partida';
import { PaginaJogos } from '../pagina-jogos/pagina-jogos';

interface NumeroTabuleiro {
  numero: number;
  x: number;
  y: number;
  rotacao: number;
}

interface PosicaoTabuleiro {
  x: number;
  y: number;
}

@Component({
  selector: 'app-encontre-numero',
  standalone: true,
  imports: [FormsModule, ControlesPartida],
  templateUrl: './encontre-numero.html',
  styleUrl: './encontre-numero.scss',
})
export class EncontreNumero extends PaginaJogos {
  readonly numerosEncontrados = signal<number[]>([]);
  readonly casasTabuleiro = signal<NumeroTabuleiro[]>([]);
  readonly erroNumero = signal<number | null>(null);
  errosNumero = 0;
  retornoFoiErro = false;
  private atrasoErro?: ReturnType<typeof setTimeout>;

  override async iniciarRodada(): Promise<void> {
    await super.iniciarRodada();
    this.limparErroVisual();
    this.numerosEncontrados.set([]);
    this.errosNumero = 0;
    this.casasTabuleiro.set(this.posicionarNumeros(this.gradeNumerica()));
  }

  override voltarParaInicio(): void {
    this.reiniciarRodada();
    this.numerosEncontrados.set([]);
    this.casasTabuleiro.set([]);
    this.errosNumero = 0;
    this.limparErroVisual();
  }

  escolherNumero(valor: number): void {
    if (
      this.finalizada ||
      this.pausada ||
      !this.iniciada ||
      this.numerosEncontrados().includes(valor)
    )
      return;
    this.tentativas += 1;
    if (valor === this.numeroAlvo) {
      this.limparErroVisual();
      this.numerosEncontrados.update((encontrados) => [...encontrados, valor]);
      if (this.numeroAlvo === this.gradeNumerica().length) {
        this.concluirRodada(true, 'Sequência completa! Você encontrou todos os números.');
      } else {
        this.numeroAlvo += 1;
        this.retorno = `Muito bem! Agora encontre o ${this.numeroAlvo}.`;
        this.atualizarPontuacao();
      }
      return;
    }

    this.errosNumero += 1;
    this.atualizarPontuacao();
    this.erroNumero.set(valor);
    this.retornoFoiErro = true;
    this.retorno = `Esse era o ${valor}. Continue procurando o ${this.numeroAlvo}.`;
    if (this.atrasoErro) clearTimeout(this.atrasoErro);
    this.atrasoErro = setTimeout(() => {
      this.erroNumero.set(null);
      this.atrasoErro = undefined;
    }, 550);
  }

  override ngOnDestroy(): void {
    super.ngOnDestroy();
    if (this.atrasoErro) clearTimeout(this.atrasoErro);
    this.atrasoErro = undefined;
  }

  private limparErroVisual(): void {
    if (this.atrasoErro) clearTimeout(this.atrasoErro);
    this.atrasoErro = undefined;
    this.erroNumero.set(null);
    this.retornoFoiErro = false;
  }

  private atualizarPontuacao(): void {
    const fatorDificuldade =
      this.dificuldade === 'Difícil' ? 2 : this.dificuldade === 'Médio' ? 1.5 : 1;
    this.pontuacao = Math.max(
      0,
      Math.round(
        ((this.numerosEncontrados().length * 100) / this.gradeNumerica().length -
          this.errosNumero * 8) *
          fatorDificuldade,
      ),
    );
  }

  private posicionarNumeros(numeros: number[]): NumeroTabuleiro[] {
    const pontos = this.gerarPosicoes(numeros.length);
    const caminho =
      this.dificuldade === 'Difícil'
        ? this.embaralhar(pontos)
        : this.ordenarPorProximidade(pontos, this.dificuldade === 'Fácil');
    const inclinacaoMaxima =
      this.dificuldade === 'Fácil' ? 1.5 : this.dificuldade === 'Médio' ? 4 : 8;
    return numeros.map((numero, indice) => ({
      numero,
      ...caminho[indice]!,
      rotacao: Math.random() * inclinacaoMaxima * 2 - inclinacaoMaxima,
    }));
  }

  private gerarPosicoes(quantidade: number): PosicaoTabuleiro[] {
    for (let tentativaTabuleiro = 0; tentativaTabuleiro < 20; tentativaTabuleiro += 1) {
      const pontos: PosicaoTabuleiro[] = [];
      for (let indice = 0; indice < quantidade; indice += 1) {
        let ponto: PosicaoTabuleiro | undefined;
        for (let tentativa = 0; tentativa < 4000; tentativa += 1) {
          const candidato = { x: 4 + Math.random() * 92, y: 3 + Math.random() * 94 };
          if (
            pontos.every((outro) => Math.hypot(candidato.x - outro.x, candidato.y - outro.y) >= 7.6)
          ) {
            ponto = candidato;
            break;
          }
        }
        if (!ponto) break;
        pontos.push(ponto);
      }

      if (pontos.length !== quantidade) continue;
      const cobertura = Array<number>(16).fill(0);
      for (const ponto of pontos) {
        const coluna = Math.min(3, Math.floor(ponto.x / 25));
        const linha = Math.min(3, Math.floor(ponto.y / 25));
        cobertura[linha * 4 + coluna]! += 1;
      }
      if (cobertura.every((quantidade) => quantidade >= 3)) return pontos;
    }
    throw new Error('Não foi possível preencher o tabuleiro sem deixar áreas vazias.');
  }

  private ordenarPorProximidade(pontos: PosicaoTabuleiro[], facil: boolean): PosicaoTabuleiro[] {
    const restantes = [...pontos];
    const caminho = [restantes.splice(Math.floor(Math.random() * restantes.length), 1)[0]!];
    while (restantes.length) {
      const atual = caminho[caminho.length - 1]!;
      const proximos = restantes
        .map((ponto, indice) => ({
          ponto,
          indice,
          distancia: Math.hypot(ponto.x - atual.x, ponto.y - atual.y),
        }))
        .sort((a, b) => a.distancia - b.distancia);
      const primeiraOpcao = facil ? 0 : Math.min(2, proximos.length - 1);
      const ultimaOpcao = facil ? 0 : Math.min(5, proximos.length - 1);
      const escolhido =
        proximos[primeiraOpcao + Math.floor(Math.random() * (ultimaOpcao - primeiraOpcao + 1))]!;
      caminho.push(restantes.splice(escolhido.indice, 1)[0]!);
    }
    return caminho;
  }
}
