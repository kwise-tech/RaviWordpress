(() => {
  const tabs = document.querySelectorAll('.authyo-tab-button');
  const panels = document.querySelectorAll('.authyo-tab-panel');
  const settingsForm = document.getElementById('authyo-settings-form');
  const statusEl = document.getElementById('settings-status');
  const logsTableBody = document.querySelector('#logs-table tbody');
  const logsPagination = document.getElementById('logs-pagination');
  const refreshLogsBtn = document.getElementById('refresh-logs');
  const bulkDeleteBtn = document.getElementById('bulk-delete-logs');
  const deleteAllBtn = document.getElementById('delete-all-logs');
  const toggleAllLogs = document.getElementById('toggle-all-logs');
  const clearCountryCacheBtn = document.getElementById('clear-country-cache');

  let currentPage = 1;
  const perPage = 20;

  const activateTab = (target) => {
    tabs.forEach((tab) => {
      const isActive = tab.dataset.tabTarget === target;
      tab.classList.toggle('is-active', isActive);
    });
    panels.forEach((panel) => {
      panel.classList.toggle('authyo-hidden', panel.dataset.tabPanel !== target);
    });
  };

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      activateTab(tab.dataset.tabTarget);
      if (tab.dataset.tabTarget === 'logs') {
        fetchLogs(1);
      }
    });
  });

  const showStatus = (message, type = 'success') => {
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.className = `form-status ${type}`;
    setTimeout(() => {
      statusEl.textContent = '';
      statusEl.className = 'form-status';
    }, 4000);
  };

  const serializeSettingsForm = () => {
    const formData = new FormData(settingsForm);
    const payload = {
      enableLogin: formData.has('enableLogin'),
      enableRegistration: formData.has('enableRegistration'),
      fallbackEnabled: formData.has('fallbackEnabled'),
      bypassEnabled: formData.has('bypassEnabled'),
      emailEnabled: formData.has('emailEnabled'),
      whatsappEnabled: formData.has('whatsappEnabled'),
      smsEnabled: formData.has('smsEnabled'),
      voiceEnabled: formData.has('voiceEnabled'),
      priorityMethod: formData.get('priorityMethod'),
      otpLength: Number(formData.get('otpLength')),
      otpExpiry: Number(formData.get('otpExpiry')),
      defaultCountry: formData.get('defaultCountry')?.trim(),
      authyoAppId: formData.get('authyoAppId')?.trim(),
      authyoClientId: formData.get('authyoClientId')?.trim(),
      authyoClientSecret: formData.get('authyoClientSecret')?.trim(),
      testPhones: (formData.get('testPhones') || '')
        .toString()
        .split('\n')
        .map((item) => item.trim())
        .filter(Boolean),
      testEmails: (formData.get('testEmails') || '')
        .toString()
        .split('\n')
        .map((item) => item.trim())
        .filter(Boolean),
    };
    return payload;
  };

  if (settingsForm) {
    settingsForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      showStatus('Saving…', 'info');
      try {
        const response = await fetch('/api/admin/settings', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(serializeSettingsForm()),
        });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.message || 'Failed to save settings');
        }
        showStatus('Settings saved successfully.', 'success');
      } catch (error) {
        showStatus(error.message, 'error');
      }
    });
  }

  const createLogsRow = (log) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><input type="checkbox" data-log-id="${log.id}"></td>
      <td>${log.identifier}</td>
      <td>${log.status}</td>
      <td>${log.method}</td>
      <td>${log.ipAddress}</td>
      <td>${new Date(log.createdAt).toLocaleString()}</td>
    `;
    return tr;
  };

  const fetchLogs = async (page) => {
    currentPage = page;
    logsTableBody.innerHTML = '<tr><td colspan="6">Loading…</td></tr>';
    try {
      const response = await fetch(`/api/admin/logs?page=${page}&perPage=${perPage}`);
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Failed to load logs');
      }
      const { logs, total } = result.data;
      if (!logs.length) {
        logsTableBody.innerHTML = '<tr><td colspan="6">No logs found.</td></tr>';
      } else {
        logsTableBody.innerHTML = '';
        logs.forEach((log) => logsTableBody.appendChild(createLogsRow(log)));
      }
      renderPagination(total, page);
    } catch (error) {
      logsTableBody.innerHTML = `<tr><td colspan="6">${error.message}</td></tr>`;
    }
  };

  const renderPagination = (total, page) => {
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    logsPagination.innerHTML = '';
    if (totalPages <= 1) {
      return;
    }
    const createButton = (label, targetPage, disabled = false) => {
      const button = document.createElement('button');
      button.className = 'button';
      button.textContent = label;
      button.disabled = disabled;
      button.addEventListener('click', () => fetchLogs(targetPage));
      return button;
    };
    logsPagination.appendChild(createButton('Prev', Math.max(1, page - 1), page === 1));
    logsPagination.appendChild(
      Object.assign(document.createElement('span'), {
        textContent: `Page ${page} of ${totalPages}`,
      }),
    );
    logsPagination.appendChild(
      createButton('Next', Math.min(totalPages, page + 1), page === totalPages),
    );
  };

  const selectedLogIds = () => {
    return Array.from(
      document.querySelectorAll('#logs-table tbody input[type="checkbox"]:checked'),
    ).map((checkbox) => Number(checkbox.dataset.logId));
  };

  if (toggleAllLogs) {
    toggleAllLogs.addEventListener('change', () => {
      const checkboxes = document.querySelectorAll('#logs-table tbody input[type="checkbox"]');
      checkboxes.forEach((checkbox) => {
        checkbox.checked = toggleAllLogs.checked;
      });
    });
  }

  const deleteLogs = async (ids) => {
    const response = await fetch('/api/admin/logs', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ids }),
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.message || 'Failed to delete logs');
    }
    fetchLogs(currentPage);
  };

  if (refreshLogsBtn) {
    refreshLogsBtn.addEventListener('click', () => fetchLogs(currentPage));
  }

  if (bulkDeleteBtn) {
    bulkDeleteBtn.addEventListener('click', async () => {
      const ids = selectedLogIds();
      if (!ids.length) {
        alert('Select at least one log entry.');
        return;
      }
      if (!window.confirm('Delete selected log entries?')) return;
      try {
        await deleteLogs(ids);
      } catch (error) {
        alert(error.message);
      }
    });
  }

  if (deleteAllBtn) {
    deleteAllBtn.addEventListener('click', async () => {
      if (!window.confirm('Delete all log entries? This cannot be undone.')) return;
      try {
        await deleteLogs('all');
      } catch (error) {
        alert(error.message);
      }
    });
  }

  if (clearCountryCacheBtn) {
    clearCountryCacheBtn.addEventListener('click', async () => {
      clearCountryCacheBtn.disabled = true;
      clearCountryCacheBtn.textContent = 'Clearing…';
      try {
        const response = await fetch('/api/admin/cache/countries/clear', { method: 'POST' });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.message || 'Failed to clear cache');
        }
        showStatus('Country cache cleared.', 'success');
      } catch (error) {
        showStatus(error.message, 'error');
      } finally {
        clearCountryCacheBtn.disabled = false;
        clearCountryCacheBtn.textContent = 'Clear Country Cache';
      }
    });
  }

  // Initialize default tab
  activateTab('settings');
})();
