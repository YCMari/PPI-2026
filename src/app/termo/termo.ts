import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ControlesPartida } from '../controles-partida/controles-partida';
import { PaginaJogos } from '../pagina-jogos/pagina-jogos';

@Component({
  selector: 'app-termo',
  standalone: true,
  imports: [FormsModule, ControlesPartida],
  templateUrl: './termo.html',
  styleUrl: './termo.scss',
})
export class Termo extends PaginaJogos {}
