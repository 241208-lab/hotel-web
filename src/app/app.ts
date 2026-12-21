import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HotelService, Habitacion, Reserva } from './services/hotel.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  private hotelService = inject(HotelService);

  habitaciones: Habitacion[] = [];
  reservas: Reserva[] = [];
  filtroEstado: 'TODAS' | 'DISPONIBLE' | 'OCUPADA' = 'TODAS';

  cargando = false;
  mensaje = '';
  error = '';

  form = {
    clienteNombre: '',
    clienteDocumento: '',
    fechaEntrada: '',
    fechaSalida: '',
    habitacionId: 0
  };

  ngOnInit(): void {
    this.cargarTodo();
  }

  cargarTodo(): void {
    this.cargando = true;
    this.error = '';

    this.hotelService.listarHabitaciones().subscribe({
      next: (data) => {
        this.habitaciones = data;
        const primeraLibre = data.find(h => h.estado?.toUpperCase() === 'DISPONIBLE');
        if (primeraLibre && !this.form.habitacionId) {
          this.form.habitacionId = primeraLibre.id;
        }
        this.cargando = false;
      },
      error: () => {
        this.error = 'No se pudieron cargar las habitaciones. Verifica el backend en :8080.';
        this.cargando = false;
      }
    });

    this.hotelService.listarReservas().subscribe({
      next: (data) => (this.reservas = data),
      error: () => (this.error = 'No se pudieron cargar las reservas.')
    });
  }

  get habitacionesFiltradas(): Habitacion[] {
    if (this.filtroEstado === 'TODAS') return this.habitaciones;
    return this.habitaciones.filter(h => h.estado?.toUpperCase() === this.filtroEstado);
  }

  get disponiblesCount(): number {
    return this.habitaciones.filter(h => h.estado?.toUpperCase() === 'DISPONIBLE').length;
  }

  get ocupadasCount(): number {
    return this.habitaciones.filter(h => h.estado?.toUpperCase() === 'OCUPADA').length;
  }

  get nochesEstimadas(): number {
    if (!this.form.fechaEntrada || !this.form.fechaSalida) return 0;
    const inicio = new Date(this.form.fechaEntrada);
    const fin = new Date(this.form.fechaSalida);
    const diff = (fin.getTime() - inicio.getTime()) / (1000 * 60 * 60 * 24);
    return diff > 0 ? Math.round(diff) : 0;
  }

  get totalEstimado(): number {
    const hab = this.habitaciones.find(h => h.id === Number(this.form.habitacionId));
    return hab ? this.nochesEstimadas * Number(hab.precioNoche || 0) : 0;
  }

  seleccionarHabitacion(hab: Habitacion): void {
    if (hab.estado?.toUpperCase() === 'DISPONIBLE') {
      this.form.habitacionId = hab.id;
    }
  }

  registrarReserva(): void {
    this.mensaje = '';
    this.error = '';

    if (!this.form.habitacionId || this.nochesEstimadas <= 0) {
      this.error = 'Selecciona una habitación disponible y fechas válidas (salida > entrada).';
      return;
    }

    this.hotelService.crearReserva({
      clienteNombre: this.form.clienteNombre.trim(),
      clienteDocumento: this.form.clienteDocumento.trim(),
      fechaEntrada: this.form.fechaEntrada,
      fechaSalida: this.form.fechaSalida,
      habitacion: { id: Number(this.form.habitacionId) }
    }).subscribe({
      next: () => {
        this.mensaje = 'Reserva registrada y habitación marcada como OCUPADA.';
        this.form.clienteNombre = '';
        this.form.clienteDocumento = '';
        this.form.habitacionId = 0;
        this.cargarTodo();
      },
      error: (err) => {
        this.error = err?.error?.message || 'No se pudo registrar la reserva.';
      }
    });
  }

  finalizar(reservaId: number): void {
    this.mensaje = '';
    this.error = '';
    this.hotelService.finalizarReserva(reservaId).subscribe({
      next: () => {
        this.mensaje = `Reserva #${reservaId} finalizada. Habitación liberada.`;
        this.cargarTodo();
      },
      error: () => {
        this.error = 'No se pudo finalizar la reserva.';
      }
    });
  }
}