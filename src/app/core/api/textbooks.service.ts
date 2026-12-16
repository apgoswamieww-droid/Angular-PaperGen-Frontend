import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  StorageConnectionTestResult,
  TenantStorageSettings,
  TextbookChapterRange,
  TextbooksPage,
  TextbooksQuery,
  TextbookSummary,
  UpdateTenantStoragePayload,
  UploadTextbookMetadata,
} from './textbooks.types';

export type TextbookPortalMode = 'admin' | 'school';

@Injectable({ providedIn: 'root' })
export class TextbooksService {
  private readonly http = inject(HttpClient);

  private baseUrl(portal: TextbookPortalMode): string {
    return portal === 'admin' ? '/api/admin/textbooks' : '/api/textbooks';
  }

  list(portal: TextbookPortalMode, query: TextbooksQuery = {}): Observable<TextbooksPage> {
    let params = new HttpParams();

    if (query.search) {
      params = params.set('search', query.search);
    }

    if (query.scope) {
      params = params.set('scope', query.scope);
    }

    if (query.tenantId) {
      params = params.set('tenantId', query.tenantId);
    }

    if (query.board) {
      params = params.set('board', query.board);
    }

    if (query.language) {
      params = params.set('language', query.language);
    }

    if (query.standardOrder !== undefined && query.standardOrder !== null) {
      params = params.set('standardOrder', String(query.standardOrder));
    }

    if (query.readyOnly) {
      params = params.set('readyOnly', 'true');
    }

    if (query.page !== undefined) {
      params = params.set('page', String(query.page));
    }

    if (query.pageSize !== undefined) {
      params = params.set('pageSize', String(query.pageSize));
    }

    return this.http.get<TextbooksPage>(this.baseUrl(portal), { params });
  }

  get(portal: TextbookPortalMode, id: string): Observable<TextbookSummary> {
    return this.http.get<TextbookSummary>(`${this.baseUrl(portal)}/${id}`);
  }

  downloadBlob(portal: TextbookPortalMode, id: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl(portal)}/${id}/file`, {
      responseType: 'blob',
    });
  }

  upload(
    portal: TextbookPortalMode,
    file: File,
    metadata: UploadTextbookMetadata,
  ): Observable<TextbookSummary> {
    const form = new FormData();

    form.append('file', file, file.name);
    form.append('title', metadata.title);
    form.append('board', metadata.board);
    form.append('language', metadata.language);
    form.append('materialType', metadata.materialType);
    form.append('standardOrder', String(metadata.standardOrder));
    form.append('subjectName', metadata.subjectName);

    if (metadata.editionYear) {
      form.append('editionYear', metadata.editionYear);
    }

    return this.http.post<TextbookSummary>(`${this.baseUrl(portal)}/upload`, form);
  }

  updateChapters(
    portal: TextbookPortalMode,
    id: string,
    chaptersMap: Array<Omit<TextbookChapterRange, 'chunkCount'>>,
  ): Observable<TextbookSummary> {
    return this.http.patch<TextbookSummary>(`${this.baseUrl(portal)}/${id}/chapters`, {
      chaptersMap,
    });
  }

  reprocess(portal: TextbookPortalMode, id: string): Observable<TextbookSummary> {
    return this.http.post<TextbookSummary>(`${this.baseUrl(portal)}/${id}/reprocess`, {});
  }

  delete(portal: TextbookPortalMode, id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl(portal)}/${id}`);
  }

  getSchoolStorage(): Observable<TenantStorageSettings> {
    return this.http.get<TenantStorageSettings>('/api/textbooks/storage');
  }

  updateSchoolStorage(payload: UpdateTenantStoragePayload): Observable<TenantStorageSettings> {
    return this.http.patch<TenantStorageSettings>('/api/textbooks/storage', payload);
  }

  testSchoolStorage(
    payload: Partial<UpdateTenantStoragePayload>,
  ): Observable<StorageConnectionTestResult> {
    return this.http.post<StorageConnectionTestResult>('/api/textbooks/storage/test', payload);
  }

  getAdminSchoolStorage(schoolId: string): Observable<TenantStorageSettings> {
    return this.http.get<TenantStorageSettings>(`/api/admin/schools/${schoolId}/storage`);
  }

  updateAdminSchoolStorage(
    schoolId: string,
    payload: UpdateTenantStoragePayload,
  ): Observable<TenantStorageSettings> {
    return this.http.patch<TenantStorageSettings>(
      `/api/admin/schools/${schoolId}/storage`,
      payload,
    );
  }

  testAdminSchoolStorage(
    schoolId: string,
    payload: Partial<UpdateTenantStoragePayload>,
  ): Observable<StorageConnectionTestResult> {
    return this.http.post<StorageConnectionTestResult>(
      `/api/admin/schools/${schoolId}/storage/test`,
      payload,
    );
  }
}
