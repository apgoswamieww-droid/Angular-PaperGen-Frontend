import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  BlueprintAvailabilityReport,
  BlueprintLanguageMode,
  BlueprintRecord,
  BlueprintSectionInput,
  BlueprintsPage,
  BlueprintsQuery,
  BlueprintStatus,
  SaveBlueprintPayload,
} from './blueprints.types';

@Injectable({ providedIn: 'root' })
export class BlueprintsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/blueprints';

  list(query: BlueprintsQuery = {}): Observable<BlueprintsPage> {
    let params = new HttpParams();

    if (query.search) params = params.set('search', query.search);
    if (query.examCategory) params = params.set('examCategory', query.examCategory);
    if (query.examBoardOrTrack) params = params.set('examBoardOrTrack', query.examBoardOrTrack);
    if (query.examTypeId) params = params.set('examTypeId', query.examTypeId);
    if (query.mediumId) params = params.set('mediumId', query.mediumId);
    if (query.standardId) params = params.set('standardId', query.standardId);
    if (query.subjectId) params = params.set('subjectId', query.subjectId);
    if (query.languageMode) params = params.set('languageMode', query.languageMode);
    if (query.status) params = params.set('status', query.status);
    if (query.page) params = params.set('page', String(query.page));
    if (query.pageSize) params = params.set('pageSize', String(query.pageSize));

    return this.http.get<BlueprintsPage>(this.baseUrl, { params });
  }

  get(id: string): Observable<BlueprintRecord> {
    return this.http.get<BlueprintRecord>(`${this.baseUrl}/${encodeURIComponent(id)}`);
  }

  create(payload: SaveBlueprintPayload): Observable<BlueprintRecord> {
    return this.http.post<BlueprintRecord>(this.baseUrl, payload);
  }

  update(id: string, payload: Partial<SaveBlueprintPayload>): Observable<BlueprintRecord> {
    return this.http.patch<BlueprintRecord>(`${this.baseUrl}/${encodeURIComponent(id)}`, payload);
  }

  updateStatus(id: string, status: BlueprintStatus): Observable<BlueprintRecord> {
    return this.http.patch<BlueprintRecord>(`${this.baseUrl}/${encodeURIComponent(id)}/status`, {
      status,
    });
  }

  clone(
    id: string,
    payload: { name?: string; targetMediumId?: string; examTypeId?: string } = {},
  ): Observable<BlueprintRecord> {
    return this.http.post<BlueprintRecord>(
      `${this.baseUrl}/${encodeURIComponent(id)}/clone`,
      payload,
    );
  }

  checkAvailability(payload: {
    mediumId: string;
    standardId: string;
    subjectId: string;
    languageMode: BlueprintLanguageMode;
    sections: BlueprintSectionInput[];
  }): Observable<BlueprintAvailabilityReport> {
    return this.http.post<BlueprintAvailabilityReport>(
      `${this.baseUrl}/check-availability`,
      payload,
    );
  }

  getAvailability(id: string): Observable<BlueprintAvailabilityReport> {
    return this.http.get<BlueprintAvailabilityReport>(
      `${this.baseUrl}/${encodeURIComponent(id)}/availability`,
    );
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${encodeURIComponent(id)}`);
  }
}
