import { apiClient } from '@/lib/axios';
import { apiArray } from '@/lib/apiResponse';
import type { ArticleListResponse } from '../types/warta.types';
import { parseWartaArticle } from './wartaApi';

// Endpoint ini mengembalikan pengajuan milik Contributor atau antrean Admin.
export async function fetchWartaSubmissions(page: number): Promise<ArticleListResponse> {
  const response = await apiClient.get<ArticleListResponse<unknown>>('/articles/unpublished', { params: { page, per_page: 20 } });
  return { ...response.data, data: apiArray<unknown>(response.data?.data).map(parseWartaArticle) };
}

export async function updateWartaSubmission(id: number | string, status: 'Review' | 'Published' | 'Rejected', note = '') {
  await apiClient.put(`/submissions/warta/${id}/status`, { status, review_note: note });
}
