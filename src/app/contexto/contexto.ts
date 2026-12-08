import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ControlesPartida } from '../controles-partida/controles-partida';
import { PaginaJogos } from '../pagina-jogos/pagina-jogos';

@Component({
  selector: 'app-contexto',
  standalone: true,
  imports: [FormsModule, ControlesPartida],
  templateUrl: './contexto.html',
  styleUrl: './contexto.scss',
})
export class Contexto extends PaginaJogos {}
