(() => {
  const track = (name, params = {}) => {
    if (window.INSTAGRAM_METRICA_ID && typeof window.ym === 'function') window.ym(window.INSTAGRAM_METRICA_ID, 'reachGoal', name, { ui_version: '2026-v3', ...params });
  };
  document.addEventListener('click', event => {
    if (!event.target.closest('a[data-open-support]')) return;
    track('open_support');
    track('support_method', { provider: 'yoomoney', action: 'open_provider' });
  });
})();
