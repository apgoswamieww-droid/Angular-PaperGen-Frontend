import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  AutoMcqRunLogRecord,
  AutoMcqRunsPage,
  AutoMcqStatusResponse,
  UpdateAutoMcqConfigRequest,
} from './auto-mcq.types';

@Injectable({ providedIn: 'root' })
export class AutoMcqService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/ai-questions/auto';

  getStatus(): Observable<AutoMcqStatusResponse> {
    return this.http.get<AutoMcqStatusResponse>(`${this.baseUrl}/config`);
  }

  updateConfig(payload: UpdateAutoMcqConfigRequest): Observable<AutoMcqStatusResponse> {
    return this.http.put<AutoMcqStatusResponse>(`${this.baseUrl}/config`, payload);
  }

  runNow(count?: number): Observable<AutoMcqRunLogRecord> {
    return this.http.post<AutoMcqRunLogRecord>(
      `${this.baseUrl}/run-now`,
      count !== undefined ? { count } : {},
    );
  }

  listRuns(page = 1, pageSize = 10): Observable<AutoMcqRunsPage> {
    const params = new HttpParams().set('page', String(page)).set('pageSize', String(pageSize));
    return this.http.get<AutoMcqRunsPage>(`${this.baseUrl}/runs`, { params });
  }
}
