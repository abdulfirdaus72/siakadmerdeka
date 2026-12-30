import {
  clearWorkspaceAccessToken,
  connectGoogleWorkspace,
  getWorkspaceAccessToken,
} from './firebase';
import {
  buildCalendarEventPayload,
  type CalendarEventInput,
  encodeMimeMessageBase64Url,
  type GoogleCalendarEventItem,
} from '../utils/workspaceComm';
import type {
  ClassroomCourse,
  ClassroomCourseWork,
  ClassroomSubmission,
  GoogleFormBody,
  GoogleFormResponseItem,
} from '../utils/workspaceLms';

export class WorkspaceAuthError extends Error {
  constructor(message = 'Sesi Google Drive & Sheets berakhir. Silakan hubungkan kembali.') {
    super(message);
    this.name = 'WorkspaceAuthError';
  }
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  modifiedTime?: string;
  size?: string;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  sheetTitles: string[];
  spreadsheetUrl: string;
}

async function workspaceFetch<T>(
  url: string,
  options: RequestInit = {},
  explicitToken?: string
): Promise<T> {
  const token = explicitToken ?? getWorkspaceAccessToken();
  if (!token) {
    throw new WorkspaceAuthError('Hubungkan akun Google Drive & Sheets terlebih dahulu.');
  }

  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body && !(options.body instanceof FormData)
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...(options.headers ?? {}),
    },
  });

  if (res.status === 401) {
    clearWorkspaceAccessToken();
    throw new WorkspaceAuthError();
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      `Permintaan Google Workspace gagal (${res.status})${errText ? `: ${errText.slice(0, 180)}` : '.'}`
    );
  }

  return (await res.json()) as T;
}

export async function ensureWorkspaceToken(): Promise<string> {
  const existing = getWorkspaceAccessToken();
  if (existing) return existing;
  return connectGoogleWorkspace();
}

export async function listDriveFiles(params: {
  searchQuery?: string;
  mimeFilter?: 'all' | 'pdf' | 'video' | 'docs' | 'spreadsheet' | 'folder' | 'form';
  folderId?: string;
  pageSize?: number;
}): Promise<DriveFileItem[]> {
  const clauses: string[] = ['trashed = false'];
  if (params.folderId) {
    const safeFolderId = params.folderId.replace(/[^a-zA-Z0-9_-]/g, '');
    clauses.push(`'${safeFolderId}' in parents`);
  }
  if (params.mimeFilter === 'pdf') {
    clauses.push(`mimeType = 'application/pdf'`);
  } else if (params.mimeFilter === 'video') {
    clauses.push(`mimeType contains 'video/'`);
  } else if (params.mimeFilter === 'spreadsheet') {
    clauses.push(`mimeType = 'application/vnd.google-apps.spreadsheet'`);
  } else if (params.mimeFilter === 'form') {
    clauses.push(`mimeType = 'application/vnd.google-apps.form'`);
  } else if (params.mimeFilter === 'folder') {
    clauses.push(`mimeType = 'application/vnd.google-apps.folder'`);
  } else if (params.mimeFilter === 'docs') {
    clauses.push(
      `(mimeType = 'application/vnd.google-apps.document' or mimeType = 'application/vnd.google-apps.presentation' or mimeType = 'application/vnd.google-apps.spreadsheet')`
    );
  }

  if (params.searchQuery?.trim()) {
    const escaped = params.searchQuery.trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    clauses.push(`name contains '${escaped}'`);
  }

  const queryStr = encodeURIComponent(clauses.join(' and '));
  const fields = encodeURIComponent('files(id,name,mimeType,webViewLink,modifiedTime,size)');
  const pageSize = Math.min(Math.max(params.pageSize ?? 25, 1), 100);

  const data = await workspaceFetch<{ files?: DriveFileItem[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${queryStr}&fields=${fields}&orderBy=modifiedTime%20desc&pageSize=${pageSize}`
  );
  return data.files ?? [];
}

export async function listDriveSpreadsheets(searchQuery?: string): Promise<DriveFileItem[]> {
  return listDriveFiles({
    searchQuery,
    mimeFilter: 'spreadsheet',
    pageSize: 30,
  });
}

export async function getSpreadsheetMetadata(
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const safeId = encodeURIComponent(spreadsheetId.trim());
  const data = await workspaceFetch<{
    spreadsheetId: string;
    properties?: { title?: string };
    sheets?: { properties?: { title?: string } }[];
    spreadsheetUrl?: string;
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}?fields=spreadsheetId,properties.title,spreadsheetUrl,sheets.properties.title`
  );

  const sheetTitles = (data.sheets ?? [])
    .map((s) => s.properties?.title ?? '')
    .filter(Boolean);

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title ?? 'Spreadsheet',
    sheetTitles,
    spreadsheetUrl:
      data.spreadsheetUrl ?? `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}`,
  };
}

export async function readSpreadsheetValues(
  spreadsheetId: string,
  sheetTitle: string
): Promise<unknown[][]> {
  const safeId = encodeURIComponent(spreadsheetId.trim());
  const escapedTab = sheetTitle.replace(/'/g, "''");
  const range = encodeURIComponent(`'${escapedTab}'!A1:Z1500`);
  const data = await workspaceFetch<{ values?: unknown[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${range}?valueRenderOption=FORMATTED_VALUE`
  );
  return data.values ?? [];
}

export async function createSpreadsheetWithTabs(
  title: string,
  tabs: { title: string; rows: (string | number)[][] }[]
): Promise<SpreadsheetMetadata> {
  const safeTabs = tabs.length > 0 ? tabs : [{ title: 'Data', rows: [] }];

  const created = await workspaceFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: { properties?: { title?: string } }[];
  }>('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: safeTabs.map((t) => ({
        properties: { title: t.title.slice(0, 90) },
      })),
    }),
  });

  const valueData = safeTabs.map((t) => ({
    range: `'${t.title.slice(0, 90).replace(/'/g, "''")}'!A1`,
    values: t.rows,
  }));

  await workspaceFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(created.spreadsheetId)}/values:batchUpdate`,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: valueData,
      }),
    }
  );

  return {
    spreadsheetId: created.spreadsheetId,
    title: created.properties?.title ?? title,
    sheetTitles: safeTabs.map((t) => t.title.slice(0, 90)),
    spreadsheetUrl:
      created.spreadsheetUrl ??
      `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}`,
  };
}

export async function findOrCreateDriveFolder(
  folderName: string,
  parentId?: string
): Promise<DriveFileItem> {
  const existing = await listDriveFiles({
    searchQuery: folderName,
    mimeFilter: 'folder',
    folderId: parentId,
    pageSize: 15,
  });
  const exact = existing.find((f) => f.name.toLowerCase() === folderName.toLowerCase());
  if (exact) return exact;

  const body: Record<string, unknown> = {
    name: folderName,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    body.parents = [parentId];
  }

  return workspaceFetch<DriveFileItem>(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,webViewLink',
    {
      method: 'POST',
      body: JSON.stringify(body),
    }
  );
}

export async function uploadBlobToDriveFolder(params: {
  folderId: string;
  fileName: string;
  mimeType: string;
  blob: Blob;
}): Promise<DriveFileItem> {
  const token = getWorkspaceAccessToken();
  if (!token) {
    throw new WorkspaceAuthError('Hubungkan akun Google Drive terlebih dahulu.');
  }

  const metadata = {
    name: params.fileName,
    mimeType: params.mimeType,
    parents: [params.folderId],
  };

  const formData = new FormData();
  formData.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  formData.append('file', params.blob, params.fileName);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink,modifiedTime,size',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    }
  );

  if (res.status === 401) {
    clearWorkspaceAccessToken();
    throw new WorkspaceAuthError();
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      `Gagal mengunggah foto/scan ke Google Drive (${res.status})${errText ? `: ${errText.slice(0, 160)}` : '.'}`
    );
  }

  return (await res.json()) as DriveFileItem;
}

export async function shareDriveFileAnyoneReader(fileId: string): Promise<void> {
  await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions`,
    {
      method: 'POST',
      body: JSON.stringify({
        role: 'reader',
        type: 'anyone',
      }),
    }
  );
}

export async function uploadFileToDriveFolder(params: {
  folderId: string;
  fileName: string;
  mimeType: string;
  content: string;
}): Promise<DriveFileItem> {
  const token = getWorkspaceAccessToken();
  if (!token) {
    throw new WorkspaceAuthError('Hubungkan akun Google Drive & Sheets terlebih dahulu.');
  }

  const boundary = `siakad_boundary_${Date.now()}`;
  const metadata = {
    name: params.fileName,
    mimeType: params.mimeType,
    parents: [params.folderId],
  };

  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${params.mimeType}; charset=UTF-8\r\n\r\n` +
    `${params.content}\r\n` +
    `--${boundary}--`;

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink,modifiedTime',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  if (res.status === 401) {
    clearWorkspaceAccessToken();
    throw new WorkspaceAuthError();
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      `Gagal mengunggah arsip ke Google Drive (${res.status})${errText ? `: ${errText.slice(0, 160)}` : '.'}`
    );
  }

  return (await res.json()) as DriveFileItem;
}

export async function moveFileToDriveFolder(fileId: string, folderId: string): Promise<void> {
  await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?addParents=${encodeURIComponent(folderId)}&fields=id`,
    { method: 'PATCH' }
  );
}

// ---------- Gmail API (gmail.send) ----------

export async function sendGmailMessage(params: {
  to: string[];
  bcc?: string[];
  subject: string;
  bodyText: string;
}): Promise<{ id: string; threadId?: string }> {
  const raw = encodeMimeMessageBase64Url(params);
  return workspaceFetch<{ id: string; threadId?: string }>(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      body: JSON.stringify({ raw }),
    }
  );
}

// ---------- Google Calendar API (calendar.events) ----------

export async function listCalendarEvents(params?: {
  timeMin?: string;
  maxResults?: number;
}): Promise<GoogleCalendarEventItem[]> {
  const timeMin = params?.timeMin ?? new Date().toISOString();
  const maxResults = Math.min(Math.max(params?.maxResults ?? 15, 1), 50);
  const url =
    `https://www.googleapis.com/calendar/v3/calendars/primary/events` +
    `?singleEvents=true&orderBy=startTime&timeMin=${encodeURIComponent(timeMin)}&maxResults=${maxResults}`;
  const data = await workspaceFetch<{ items?: GoogleCalendarEventItem[] }>(url);
  return data.items ?? [];
}

export async function createCalendarEvent(
  input: CalendarEventInput
): Promise<GoogleCalendarEventItem> {
  const payload = buildCalendarEventPayload(input);
  return workspaceFetch<GoogleCalendarEventItem>(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export async function deleteCalendarEvent(eventId: string): Promise<void> {
  const token = getWorkspaceAccessToken();
  if (!token) {
    throw new WorkspaceAuthError('Hubungkan akun Google terlebih dahulu.');
  }
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (res.status === 401) {
    clearWorkspaceAccessToken();
    throw new WorkspaceAuthError();
  }
  if (!res.ok && res.status !== 204) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      `Gagal menghapus agenda kalender (${res.status})${errText ? `: ${errText.slice(0, 140)}` : '.'}`
    );
  }
}

// ---------- Google Classroom API (readonly) ----------

export async function listClassroomCourses(): Promise<ClassroomCourse[]> {
  const data = await workspaceFetch<{ courses?: ClassroomCourse[] }>(
    'https://classroom.googleapis.com/v1/courses?courseStates=ACTIVE&pageSize=30'
  );
  return data.courses ?? [];
}

export async function listClassroomCourseWork(courseId: string): Promise<ClassroomCourseWork[]> {
  const safeCourseId = encodeURIComponent(courseId.trim());
  const data = await workspaceFetch<{ courseWork?: ClassroomCourseWork[] }>(
    `https://classroom.googleapis.com/v1/courses/${safeCourseId}/courseWork?pageSize=30`
  );
  return data.courseWork ?? [];
}

export async function listClassroomSubmissions(
  courseId: string,
  courseWorkId: string
): Promise<ClassroomSubmission[]> {
  const safeCourseId = encodeURIComponent(courseId.trim());
  const safeCwId = encodeURIComponent(courseWorkId.trim());
  const data = await workspaceFetch<{ studentSubmissions?: ClassroomSubmission[] }>(
    `https://classroom.googleapis.com/v1/courses/${safeCourseId}/courseWork/${safeCwId}/studentSubmissions?pageSize=100`
  );
  return data.studentSubmissions ?? [];
}

// ---------- Google Forms API (readonly) ----------

export async function listDriveForms(searchQuery?: string): Promise<DriveFileItem[]> {
  return listDriveFiles({
    searchQuery,
    mimeFilter: 'form',
    pageSize: 30,
  });
}

export async function getGoogleForm(formId: string): Promise<GoogleFormBody> {
  const safeFormId = encodeURIComponent(formId.trim());
  return workspaceFetch<GoogleFormBody>(
    `https://forms.googleapis.com/v1/forms/${safeFormId}`
  );
}

export async function getGoogleFormResponses(
  formId: string
): Promise<GoogleFormResponseItem[]> {
  const safeFormId = encodeURIComponent(formId.trim());
  const data = await workspaceFetch<{ responses?: GoogleFormResponseItem[] }>(
    `https://forms.googleapis.com/v1/forms/${safeFormId}/responses?pageSize=100`
  );
  return data.responses ?? [];
}
