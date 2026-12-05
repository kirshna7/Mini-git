const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/+$/, '');

async function request(path, { method = 'GET', body, headers = {} } = {}) {
  const init = {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  };

  const response = await fetch(`${API_BASE}${path}`, init);
  const text = await response.text();
  let data = null;

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!response.ok) {
    const err = new Error(data?.error || `Request failed (${response.status})`);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const minigitApi = {
  getHealth() {
    return request('/api/health');
  },

  getState() {
    return request('/api/state');
  },

  listFiles() {
    return request('/api/files');
  },

  getFileContent(name) {
    return request(`/api/files/content?name=${encodeURIComponent(name)}`);
  },

  createFile(name, { content = '', overwrite = false } = {}) {
    return request('/api/files', {
      method: 'POST',
      body: { name, content, overwrite },
    });
  },

  editFile(name, content, { appendMode = false, overwrite = true } = {}) {
    return request('/api/files', {
      method: 'PUT',
      body: { name, content, appendMode, overwrite },
    });
  },

  deleteFile(name) {
    return request(`/api/files?name=${encodeURIComponent(name)}`, {
      method: 'DELETE',
    });
  },

  getVersions({ searchType = '', query = '', sortBy = '', filename = '' } = {}) {
    const params = new URLSearchParams();
    if (searchType) params.set('searchType', searchType);
    if (query) params.set('query', query);
    if (sortBy) params.set('sortBy', sortBy);
    if (filename) params.set('filename', filename);
    const qs = params.toString();
    return request(`/api/versions${qs ? `?${qs}` : ''}`);
  },

  commitVersion(name) {
    return request('/api/versions', {
      method: 'POST',
      body: { name },
    });
  },

  sortVersions(criteria, ascending = true) {
    return request('/api/versions/sort', {
      method: 'POST',
      body: { criteria, ascending },
    });
  },

  restoreVersion(versionId, targetFilename) {
    return request('/api/versions/restore', {
      method: 'POST',
      body: { versionId, targetFilename },
    });
  },

  deleteVersion(versionId) {
    return request(`/api/versions?id=${encodeURIComponent(versionId)}`, {
      method: 'DELETE',
    });
  },

  compareVersions(v1, v2) {
    const params = new URLSearchParams({
      v1: String(v1),
      v2: String(v2),
    });
    return request(`/api/compare?${params.toString()}`);
  },

  getStacks() {
    return request('/api/stacks');
  },

  undo() {
    return request('/api/undo', { method: 'POST', body: {} });
  },

  redo() {
    return request('/api/redo', { method: 'POST', body: {} });
  },

  saveStorage(adminToken) {
    return request('/api/storage/save', {
      method: 'POST',
      body: {},
      headers: adminToken ? { 'X-Admin-Token': adminToken } : {},
    });
  },

  loadStorage(adminToken) {
    return request('/api/storage/load', {
      method: 'POST',
      body: {},
      headers: adminToken ? { 'X-Admin-Token': adminToken } : {},
    });
  },
};
