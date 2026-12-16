export type TextbookScope = 'platform' | 'school';
export type TextbookBoard = 'ncert' | 'gseb' | 'cbse' | 'icse' | 'state' | 'other';
export type TextbookLanguage = 'en' | 'gu';
export type TextbookMaterialType = 'textbook' | 'reference' | 'notes';
export type TextbookIngestionStatus =
  'queued' | 'extracting' | 'ocr_processing' | 'embedding' | 'ready' | 'failed';

export type TenantStorageMode = 'platform_default' | 's3_custom';
export type S3ProviderPreset = 'backblaze_b2' | 'cloudflare_r2' | 's3_other';

export interface TextbookChapterRange {
  chapterOrder: number;
  title: string;
  equivalenceKey: string | null;
  startPage: number;
  endPage: number;
  chunkCount: number;
}

export interface TextbookSummary {
  id: string;
  scope: TextbookScope;
  tenantId: string | null;
  tenantName: string | null;
  title: string;
  board: TextbookBoard;
  language: TextbookLanguage;
  materialType: TextbookMaterialType;
  standardOrder: number;
  subjectName: string;
  subjectKey: string;
  editionYear: string;
  fileName: string;
  fileSizeBytes: number;
  storageDriver: 'local' | 's3';
  storageBucket: string;
  totalPages: number;
  processedPages: number;
  ocrPagesCount: number;
  chunkCount: number;
  ingestionStatus: TextbookIngestionStatus;
  ingestionProgress: number;
  errorMessage: string;
  chaptersMap: TextbookChapterRange[];
  createdAt: string;
  updatedAt: string;
}

export interface TextbooksPage {
  items: TextbookSummary[];
  total: number;
  page: number;
  pageSize: number;
}

export interface TextbooksQuery {
  search?: string;
  scope?: TextbookScope | '';
  tenantId?: string;
  board?: TextbookBoard | '';
  language?: TextbookLanguage | '';
  standardOrder?: number | null;
  readyOnly?: boolean;
  page?: number;
  pageSize?: number;
}

export interface UploadTextbookMetadata {
  title: string;
  board: TextbookBoard;
  language: TextbookLanguage;
  materialType: TextbookMaterialType;
  standardOrder: number;
  subjectName: string;
  editionYear?: string;
}

export interface TenantStorageSettings {
  provider: TenantStorageMode;
  s3ProviderLabel: S3ProviderPreset;
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyIdMasked: string;
  hasSecretKey: boolean;
  prefix: string;
  forcePathStyle: boolean;
  updatedAt: string | null;
}

export interface UpdateTenantStoragePayload {
  provider: TenantStorageMode;
  s3ProviderLabel?: S3ProviderPreset;
  endpoint?: string;
  region?: string;
  bucket?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  prefix?: string;
  forcePathStyle?: boolean;
}

export interface StorageConnectionTestResult {
  ok: boolean;
  message: string;
  bucket: string;
  endpoint: string;
}
