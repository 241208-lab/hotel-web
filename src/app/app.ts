import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import Swal from 'sweetalert2';
import { HotelService, Habitacion, Reserva } from './services/hotel.service';
import { AuthService } from './services/auth';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  private hotelService = inject(HotelService);
  private authService = inject(AuthService);
  private router = inject(Router);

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

  get usuarioActual(): string {
    return localStorage.getItem('hotel_user') || 'Recepción';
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
      error: (err) => {
        this.error =
          err?.status === 401 || err?.status === 403
            ? 'Sesión expirada o no autorizada. Inicia sesión nuevamente.'
            : 'No se pudieron cargar las habitaciones. Verifica el backend en :8080.';
        this.cargando = false;
      }
    });

    this.hotelService.listarReservas().subscribe({
      next: (data) => (this.reservas = data),
      error: () => {
        if (!this.error) {
          this.error = 'No se pudieron cargar las reservas.';
        }
      }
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

  async registrarReserva(): Promise<void> {
    this.mensaje = '';
    this.error = '';

    if (
      !this.form.clienteNombre.trim() ||
      !this.form.clienteDocumento.trim() ||
      !this.form.habitacionId ||
      this.nochesEstimadas <= 0
    ) {
      this.error = 'Completa huésped, documento, habitación disponible y fechas válidas (salida > entrada).';
      Swal.fire('Datos incompletos', this.error, 'warning');
      return;
    }

    const confirmacion = await Swal.fire({
      title: '¿Confirmar reserva?',
      text: `Huésped: ${this.form.clienteNombre.trim()} — Total estimado: S/ ${this.totalEstimado}`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, registrar',
      cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    this.hotelService
      .crearReserva({
        clienteNombre: this.form.clienteNombre.trim(),
        clienteDocumento: this.form.clienteDocumento.trim(),
        fechaEntrada: this.form.fechaEntrada,
        fechaSalida: this.form.fechaSalida,
        habitacion: { id: Number(this.form.habitacionId) }
      })
      .subscribe({
        next: () => {
          this.mensaje = 'Reserva registrada y habitación marcada como OCUPADA.';
          this.form.clienteNombre = '';
          this.form.clienteDocumento = '';
          this.form.fechaEntrada = '';
          this.form.fechaSalida = '';
          this.form.habitacionId = 0;
          this.cargarTodo();
          Swal.fire({
            icon: 'success',
            title: 'Se guardó correctamente',
            text: 'La reserva quedó registrada en el sistema.',
            timer: 1800,
            showConfirmButton: false
          });
        },
        error: (err) => {
          this.error = err?.error?.message || 'No se pudo registrar la reserva.';
          Swal.fire('Error', this.error, 'error');
        }
      });
  }

  async actualizarHabitacion(id: number, data: Partial<Habitacion>): Promise<void> {
    const confirmacion = await Swal.fire({
      title: '¿Estás seguro de actualizar?',
      text: 'Se modificarán los datos de la habitación.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, actualizar',
      cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    const service = this.hotelService as unknown as {
      actualizarHabitacion?: (id: number, payload: Partial<Habitacion>) => {
        subscribe: (obs: { next: () => void; error: () => void }) => void;
      };
    };

    if (!service.actualizarHabitacion) {
      Swal.fire('Pendiente', 'Agrega actualizarHabitacion() en HotelService.', 'info');
      return;
    }

    service.actualizarHabitacion(id, data).subscribe({
      next: () => {
        this.mensaje = `Habitación #${id} actualizada.`;
        this.cargarTodo();
        Swal.fire({
          icon: 'success',
          title: 'Se guardó correctamente',
          timer: 1600,
          showConfirmButton: false
        });
      },
      error: () => {
        this.error = 'No se pudo actualizar la habitación.';
        Swal.fire('Error', this.error, 'error');
      }
    });
  }

  async eliminarHabitacion(id: number): Promise<void> {
    const confirmacion = await Swal.fire({
      title: '¿Estás seguro de eliminar?',
      text: `Se eliminará la habitación #${id}.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    const service = this.hotelService as unknown as {
      eliminarHabitacion?: (id: number) => {
        subscribe: (obs: { next: () => void; error: () => void }) => void;
      };
    };

    if (!service.eliminarHabitacion) {
      Swal.fire('Pendiente', 'Agrega eliminarHabitacion() en HotelService.', 'info');
      return;
    }

    service.eliminarHabitacion(id).subscribe({
      next: () => {
        this.mensaje = `Habitación #${id} eliminada.`;
        this.cargarTodo();
        Swal.fire({
          icon: 'success',
          title: 'Eliminado correctamente',
          timer: 1600,
          showConfirmButton: false
        });
      },
      error: () => {
        this.error = 'No se pudo eliminar la habitación.';
        Swal.fire('Error', this.error, 'error');
      }
    });
  }

  async finalizar(reservaId: number): Promise<void> {
    this.mensaje = '';
    this.error = '';

    const confirmacion = await Swal.fire({
      title: '¿Finalizar reserva?',
      text: `Se realizará el check-out de la reserva #${reservaId} y se liberará la habitación.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, finalizar',
      cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    this.hotelService.finalizarReserva(reservaId).subscribe({
      next: () => {
        this.mensaje = `Reserva #${reservaId} finalizada. Habitación liberada.`;
        this.cargarTodo();
        Swal.fire({
          icon: 'success',
          title: 'Check-out completado',
          text: this.mensaje,
          timer: 1800,
          showConfirmButton: false
        });
      },
      error: () => {
        this.error = 'No se pudo finalizar la reserva.';
        Swal.fire('Error', this.error, 'error');
      }
    });
  }

  async cerrarSesion(): Promise<void> {
    const confirmacion = await Swal.fire({
      title: '¿Cerrar sesión?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Salir',
      cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    this.authService.logout();
    this.router.navigate(['/login']);
  }
}