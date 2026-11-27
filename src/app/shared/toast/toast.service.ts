import { Injectable } from '@angular/core';
import Swal from 'sweetalert2';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

const VARIANT_TITLES: Record<ToastVariant, string> = {
  success: 'Success',
  error: 'Error',
  warning: 'Notice',
  info: 'Info',
};

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly toast = Swal.mixin({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    showCloseButton: true,
    timer: 3600,
    timerProgressBar: true,
    didOpen: (toastElement) => {
      toastElement.onmouseenter = () => Swal.stopTimer();
      toastElement.onmouseleave = () => Swal.resumeTimer();
    },
  });

  success(message: string, title = VARIANT_TITLES.success): void {
    this.show('success', message, title);
  }

  error(message: string, title = VARIANT_TITLES.error): void {
    this.show('error', message, title);
  }

  warning(message: string, title = VARIANT_TITLES.warning): void {
    this.show('warning', message, title);
  }

  info(message: string, title = VARIANT_TITLES.info): void {
    this.show('info', message, title);
  }

  close(): void {
    Swal.close();
  }

  private show(variant: ToastVariant, message: string, title: string): void {
    ensureMatchMedia();
    void this.toast.fire({
      icon: variant,
      title,
      text: message,
      customClass: {
        container: 'pg-swal-toast-container',
        popup: `pg-swal-toast pg-swal-toast--${variant}`,
        title: 'pg-swal-toast__title',
        htmlContainer: 'pg-swal-toast__text',
        closeButton: 'pg-swal-toast__close',
        timerProgressBar: 'pg-swal-toast__progress',
      },
    });
  }
}

function ensureMatchMedia(): void {
  if (typeof window === 'undefined' || typeof window.matchMedia === 'function') {
    return;
  }

  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string): MediaQueryList =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false,
      }) as MediaQueryList,
  });
}
