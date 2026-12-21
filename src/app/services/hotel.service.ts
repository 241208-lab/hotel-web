import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Habitacion {
  id: number;
  numero: number | string;
  tipo: string;
  precioNoche: number;
  estado: string;
}

export interface Reserva {
  id: number;
  clienteNombre: string;
  clienteDocumento: string;
  fechaEntrada: string;
  fechaSalida: string;
  estado?: string;
  habitacion?: Habitacion;
}

export interface ReservaPayload {
  clienteNombre: string;
  clienteDocumento: string;
  fechaEntrada: string;
  fechaSalida: string;
  habitacion: { id: number };
}

@Injectable({ providedIn: 'root' })
export class HotelService {
  private http = inject(HttpClient);
  private baseUrl = 'http://localhost:8080/api';

  listarHabitaciones(): Observable<Habitacion[]> {
    return this.http.get<Habitacion[]>(`${this.baseUrl}/habitaciones`);
  }

  listarReservas(): Observable<Reserva[]> {
    return this.http.get<Reserva[]>(`${this.baseUrl}/reservas`);
  }

  crearReserva(payload: ReservaPayload): Observable<Reserva> {
    return this.http.post<Reserva>(`${this.baseUrl}/reservas`, payload);
  }

  finalizarReserva(id: number): Observable<Reserva> {
    return this.http.patch<Reserva>(`${this.baseUrl}/reservas/${id}/finalizar`, {});
  }
}