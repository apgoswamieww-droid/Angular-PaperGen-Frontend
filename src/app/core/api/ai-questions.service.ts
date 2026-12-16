import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  AiGenerationBatchesPage,
  AiGenerationBatchRecord,
  AiQuestionCountsResponse,
  GenerateAiQuestionsRequest,
  RegenerateAiItemRequest,
  SaveAiBatchRequest,
  SaveAiBatchResponse,
} from './ai-questions.types';

@Injectable({ providedIn: 'root' })
export class AiQuestionsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/ai-questions';

  getQuestionCounts(): Observable<AiQuestionCountsResponse> {
    return this.http.get<AiQuestionCountsResponse>(`${this.baseUrl}/question-counts`);
  }

  generate(payload: GenerateAiQuestionsRequest): Observable<AiGenerationBatchRecord> {
    return this.http.post<AiGenerationBatchRecord>(`${this.baseUrl}/generate`, payload);
  }

  listBatches(page = 1, pageSize = 10): Observable<AiGenerationBatchesPage> {
    const params = new HttpParams().set('page', String(page)).set('pageSize', String(pageSize));

    return this.http.get<AiGenerationBatchesPage>(`${this.baseUrl}/batches`, { params });
  }

  getBatch(batchId: string): Observable<AiGenerationBatchRecord> {
    return this.http.get<AiGenerationBatchRecord>(`${this.baseUrl}/batches/${batchId}`);
  }

  deleteBatch(batchId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/batches/${batchId}`);
  }

  regenerateItem(
    batchId: string,
    draftId: string,
    payload: RegenerateAiItemRequest = {},
  ): Observable<AiGenerationBatchRecord> {
    return this.http.post<AiGenerationBatchRecord>(
      `${this.baseUrl}/batches/${batchId}/items/${draftId}/regenerate`,
      payload,
    );
  }

  saveBatch(batchId: string, payload: SaveAiBatchRequest): Observable<SaveAiBatchResponse> {
    return this.http.post<SaveAiBatchResponse>(`${this.baseUrl}/batches/${batchId}/save`, payload);
  }
}
