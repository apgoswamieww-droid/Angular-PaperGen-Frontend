import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  GeneratedPaperRecord,
  GeneratePaperPayload,
  PapersPage,
  PapersQuery,
  SwapCandidateItem,
  UpdatePaperPayload,
} from './papers.types';

@Injectable({ providedIn: 'root' })
export class PapersService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/papers';

  list(query: PapersQuery = {}): Observable<PapersPage> {
    let params = new HttpParams();

    if (query.search) params = params.set('search', query.search);
    if (query.examCategory) params = params.set('examCategory', query.examCategory);
    if (query.examBoardOrTrack) params = params.set('examBoardOrTrack', query.examBoardOrTrack);
    if (query.blueprintId) params = params.set('blueprintId', query.blueprintId);
    if (query.subjectId) params = params.set('subjectId', query.subjectId);
    if (query.status) params = params.set('status', query.status);
    if (query.page) params = params.set('page', String(query.page));
    if (query.pageSize) params = params.set('pageSize', String(query.pageSize));

    return this.http.get<PapersPage>(this.baseUrl, { params });
  }

  get(id: string): Observable<GeneratedPaperRecord> {
    return this.http.get<GeneratedPaperRecord>(`${this.baseUrl}/${encodeURIComponent(id)}`);
  }

  generate(payload: GeneratePaperPayload): Observable<GeneratedPaperRecord> {
    return this.http.post<GeneratedPaperRecord>(`${this.baseUrl}/generate`, payload);
  }

  update(id: string, payload: UpdatePaperPayload): Observable<GeneratedPaperRecord> {
    return this.http.patch<GeneratedPaperRecord>(
      `${this.baseUrl}/${encodeURIComponent(id)}`,
      payload,
    );
  }

  getSwapCandidates(paperId: string, slotId: string): Observable<SwapCandidateItem[]> {
    return this.http.get<SwapCandidateItem[]>(
      `${this.baseUrl}/${encodeURIComponent(paperId)}/slots/${encodeURIComponent(slotId)}/candidates`,
    );
  }

  swapSlot(
    paperId: string,
    slotId: string,
    payload: { replacementQuestionId?: string; replaceOrAlternative?: boolean } = {},
  ): Observable<GeneratedPaperRecord> {
    return this.http.post<GeneratedPaperRecord>(
      `${this.baseUrl}/${encodeURIComponent(paperId)}/slots/${encodeURIComponent(slotId)}/swap`,
      payload,
    );
  }

  regenerate(
    paperId: string,
    payload: {
      excludeRecentPapersCount?: number;
      setCount?: number;
      shuffleOptions?: boolean;
    } = {},
  ): Observable<GeneratedPaperRecord> {
    return this.http.post<GeneratedPaperRecord>(
      `${this.baseUrl}/${encodeURIComponent(paperId)}/regenerate`,
      payload,
    );
  }

  finalize(paperId: string): Observable<GeneratedPaperRecord> {
    return this.http.post<GeneratedPaperRecord>(
      `${this.baseUrl}/${encodeURIComponent(paperId)}/finalize`,
      {},
    );
  }

  duplicate(paperId: string): Observable<GeneratedPaperRecord> {
    return this.http.post<GeneratedPaperRecord>(
      `${this.baseUrl}/${encodeURIComponent(paperId)}/duplicate`,
      {},
    );
  }

  remove(paperId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${encodeURIComponent(paperId)}`);
  }

  exportPdf(paperId: string, html: string, fileName: string): Observable<Blob> {
    return this.http.post(
      `${this.baseUrl}/${encodeURIComponent(paperId)}/export-pdf`,
      { html, fileName },
      { responseType: 'blob' },
    );
  }
}
