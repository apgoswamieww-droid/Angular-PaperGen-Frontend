import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type { QuestionBankReportQuery, QuestionBankReportResponse } from './reports.types';

@Injectable({ providedIn: 'root' })
export class ReportsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/reports';

  getQuestionBankReport(
    query: QuestionBankReportQuery = {},
  ): Observable<QuestionBankReportResponse> {
    return this.http.get<QuestionBankReportResponse>(`${this.baseUrl}/question-bank`, {
      params: this.buildParams(query),
    });
  }

  exportQuestionBankExcel(query: QuestionBankReportQuery = {}): Observable<Blob> {
    const params = this.buildParams(query).set('format', 'xlsx');

    return this.http.get(`${this.baseUrl}/question-bank/export`, {
      params,
      responseType: 'blob',
    });
  }

  private buildParams(query: QuestionBankReportQuery): HttpParams {
    let params = new HttpParams();

    if (query.mediumId) {
      params = params.set('mediumId', query.mediumId);
    }

    if (query.standardId) {
      params = params.set('standardId', query.standardId);
    }

    if (query.subjectId) {
      params = params.set('subjectId', query.subjectId);
    }

    if (query.chapterId) {
      params = params.set('chapterId', query.chapterId);
    }

    if (query.language) {
      params = params.set('language', query.language);
    }

    if (query.includeEmpty !== undefined) {
      params = params.set('includeEmpty', String(query.includeEmpty));
    }

    return params;
  }
}
