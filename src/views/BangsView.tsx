import React, { useMemo, useState } from 'react';
import { InfoTooltip } from '../components/InfoTooltip';
import { SettingsLayout } from '../components/SettingsLayout';
import { ToggleSwitch } from '../components/ToggleSwitch';
import { useBrowser } from '../context/BrowserContext';
import { getSafeExternalHref } from '../utils/webSearch';

export const BangsView: React.FC = () => {
  const { bangs, toggleBang, addBang, deleteBang, submitOmnibox, t } = useBrowser();
  const [filter, setFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [prefix, setPrefix] = useState('!so');
  const [name, setName] = useState('Stack Overflow');
  const [template, setTemplate] = useState('https://stackoverflow.com/search?q={q}');

  const activeCount = useMemo(() => bangs.filter((b) => b.enabled).length, [bangs]);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return bangs;
    return bangs.filter(
      (b) =>
        b.prefix.toLowerCase().includes(q) ||
        b.name.toLowerCase().includes(q) ||
        b.template.toLowerCase().includes(q)
    );
  }, [bangs, filter]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prefix.trim() || !name.trim() || !template.trim()) return;
    addBang({
      prefix: prefix.trim(),
      name: name.trim(),
      template: template.trim().includes('{q}') ? template.trim() : `${template.trim()}{q}`,
    });
    setPrefix('');
    setName('');
    setTemplate('');
    setModalOpen(false);
  };

  return (
    <SettingsLayout
      activeRoute="settings-bangs"
      title={t('bangsTitle')}
      subtitle={t('bangsSubtitle')}
      headerRight={
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold inline-flex items-center gap-1.5 hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">add</span>
          {t('createCustomBang')}
        </button>
      }
    >
      {/* Top Info + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-purple/12 text-brand-purple text-[12px] font-semibold tabular-nums self-start">
          <span className="material-symbols-outlined text-[15px] icon-filled" aria-hidden="true">bolt</span>
          {activeCount} {t('activeBangsRedirect')}
          <InfoTooltip text={t('tipBangs')} />
        </div>

        <input
          type="text"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={t('filterBangs')}
          aria-label={t('filterBangs')}
          className="h-9 px-3.5 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] text-light-on-surface dark:text-dark-on-surface sm:w-64 focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
        />
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60 text-[11px] uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant bg-light-surface-container-low/60 dark:bg-dark-surface-container-low/60">
                <th className="py-3 px-4 font-semibold">{t('colTrigger')}</th>
                <th className="py-3 px-4 font-semibold">{t('colService')}</th>
                <th className="py-3 px-4 font-semibold hidden md:table-cell">{t('colTemplate')}</th>
                <th className="py-3 px-4 font-semibold text-right">{t('colActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/50">
              {filtered.map((bang) => (
                <tr key={bang.id} className="hover:bg-light-surface-container-low/40 dark:hover:bg-dark-surface-container-high/30 transition-colors">
                  <td className="py-3.5 px-4">
                    <span className="px-2 py-0.5 rounded bg-brand-purple/12 text-brand-purple font-mono text-[12px] font-semibold">
                      {bang.prefix}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {bang.name}
                    {bang.isCustom && (
                      <span className="ml-2 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-light-primary/12 dark:bg-electric-blue/15 text-light-primary dark:text-electric-blue">
                        {t('customBadge')}
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 hidden md:table-cell font-mono text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xs truncate">
                    {bang.template}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => submitOmnibox(`${bang.prefix} rust`)}
                        className="text-[12px] font-semibold text-light-primary dark:text-electric-blue hover:underline whitespace-nowrap cursor-pointer"
                      >
                        {t('tryBtn')}
                      </button>
                      {getSafeExternalHref(bang.template.replace('{q}', 'rust')) && (
                        <a
                          href={getSafeExternalHref(bang.template.replace('{q}', 'rust'))!}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={t('openInNewTab')}
                          aria-label={`${t('openSite')} ${bang.name}`}
                          className="w-7 h-7 rounded flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-electric-blue"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">open_in_new</span>
                        </a>
                      )}
                      <ToggleSwitch
                        checked={bang.enabled}
                        onChange={() => toggleBang(bang.id)}
                        ariaLabel={`${t('toggleLabel')} ${bang.prefix}`}
                        size="sm"
                      />
                      {bang.isCustom && (
                        <button
                          type="button"
                          onClick={() => deleteBang(bang.id)}
                          aria-label={`${t('delete')} ${bang.prefix}`}
                          className="w-7 h-7 rounded flex items-center justify-center text-light-on-surface-variant hover:text-red-500 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[17px]" aria-hidden="true">delete</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Custom Bang Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('createCustomBang')}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-[19px] font-bold font-headline text-light-on-surface dark:text-dark-on-surface">
              {t('createCustomBang')}
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-[12px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                  {t('prefixLabel')}
                </label>
                <input
                  type="text"
                  required
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                  placeholder="!so"
                  className="w-full h-10 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] font-mono text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-brand-purple"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                  {t('nameLabel')}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Stack Overflow"
                  className="w-full h-10 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-brand-purple"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                  {t('templateLabel')}
                </label>
                <input
                  type="text"
                  required
                  value={template}
                  onChange={(e) => setTemplate(e.target.value)}
                  placeholder="https://stackoverflow.com/search?q={q}"
                  className="w-full h-10 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] font-mono text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-brand-purple"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-9 px-4 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold cursor-pointer"
              >
                {t('createBangBtn')}
              </button>
            </div>
          </form>
        </div>
      )}
    </SettingsLayout>
  );
};
