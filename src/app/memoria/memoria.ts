import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ControlesPartida } from '../controles-partida/controles-partida';
import { PaginaJogos } from '../pagina-jogos/pagina-jogos';

@Component({
  selector: 'app-jogo-memoria',
  standalone: true,
  imports: [FormsModule, ControlesPartida],
  templateUrl: './memoria.html',
  styleUrl: './memoria.scss',
})
export class JogoMemoria extends PaginaJogos {
  readonly tamanhosGradeMemoria = [4, 6, 8, 10, 12, 14];

  atualizarTamanhoGradeMemoria(tamanho: string | number): void {
    const valor = Number(tamanho);
    if (!this.tamanhosGradeMemoria.includes(valor)) return;
    this.tamanhoGradeMemoria = valor;
    this.dificuldade = valor === 4 ? 'Fácil' : valor <= 8 ? 'Médio' : 'Difícil';
  }

  paresMemoria(): number {
    return this.tamanhoGradeMemoria ** 2 / 2;
  }
}
