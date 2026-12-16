import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type { SchoolDashboardSummary } from './dashboard.types';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/dashboard';

  getSummary(): Observable<SchoolDashboardSummary> {
    return this.http.get<SchoolDashboardSummary>(this.baseUrl);
  }
}
