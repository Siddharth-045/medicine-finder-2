import React, { useState, useEffect, useCallback } from 'react';
import {
  FileSpreadsheet,
  RefreshCw,
  Upload,
  Download,
  ExternalLink,
  LogOut,
  CheckCircle2,
  AlertTriangle,
  X,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { GoogleSignInButton } from './GoogleSignInButton';
import {
  initGoogleAuth,
  googleSignIn,
  googleSignOut,
  getGoogleAccessToken,
  getCurrentGoogleUser,
  listUserSpreadsheets,
  getSpreadsheetMetadata,
  readSheetValues,
  createSpreadsheetWithRows,
  overwriteSheetValues,
  extractSpreadsheetId,
  type DriveSpreadsheetFile,
  type SpreadsheetMetadata,
} from '../services/googleSheets';

export interface ExportDataset {
  id: string;
  label: string;
  defaultTitle: string;
  sheetTabName: string;
  rows: Array<Array<string | number>>;
}

interface GoogleSheetsPanelProps {
  datasets: ExportDataset[];
  onImportRows?: (headers: string[], dataRows: string[][]) => Promise<string>;
  importHint?: string;
}

export function GoogleSheetsPanel({ datasets, onImportRows, importHint }: GoogleSheetsPanelProps) {
  const [needsAuth, setNeedsAuth] = useState<boolean>(() => !getGoogleAccessToken());
  const [googleUser, setGoogleUser] = useState<FirebaseUser | null>(() => getCurrentGoogleUser());
  const [authBusy, setAuthBusy] = useState(false);

  const [files, setFiles] = useState<DriveSpreadsheetFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [manualUrlOrId, setManualUrlOrId] = useState('');

  const [selectedMeta, setSelectedMeta] = useState<SpreadsheetMetadata | null>(null);
  const [selectedTab, setSelectedTab] = useState<string>('');
  const [sheetRows, setSheetRows] = useState<string[][]>([]);
  const [loadingSheet, setLoadingSheet] = useState(false);

  const [selectedDatasetId, setSelectedDatasetId] = useState<string>(datasets[0]?.id || '');
  const [newSheetTitle, setNewSheetTitle] = useState<string>(datasets[0]?.defaultTitle || 'Medicine Finder Export');
  const [busyAction, setBusyAction] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Explicit Confirmation Modal state for mutating/overwriting existing Google Sheets data
  const [pendingAction, setPendingAction] = useState<{
    type: 'overwrite_sheet' | 'import_to_db';
    title: string;
    description: string;
    confirmLabel: string;
  } | null>(null);

  useEffect(() => {
    const selected = datasets.find((d) => d.id === selectedDatasetId) || datasets[0];
    if (selected) {
      setNewSheetTitle(selected.defaultTitle);
    }
  }, [selectedDatasetId, datasets]);

  const loadDriveFiles = useCallback(async () => {
    if (!getGoogleAccessToken()) {
      setNeedsAuth(true);
      return;
    }
    setLoadingFiles(true);
    setStatusMsg(null);
    try {
      const list = await listUserSpreadsheets();
      setFiles(list);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load Google Drive spreadsheets.';
      setStatusMsg({ type: 'error', text: msg });
      if (msg.toLowerCase().includes('auth') || msg.toLowerCase().includes('token')) {
        setNeedsAuth(true);
      }
    } finally {
      setLoadingFiles(false);
    }
  }, []);

  useEffect(() => {
    const unsub = initGoogleAuth(
      (user) => {
        setGoogleUser(user);
        setNeedsAuth(false);
        loadDriveFiles();
      },
      () => {
        setGoogleUser(null);
        setNeedsAuth(true);
      }
    );
    if (getGoogleAccessToken()) {
      setNeedsAuth(false);
      loadDriveFiles();
    }
    return () => unsub();
  }, [loadDriveFiles]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setStatusMsg(null);
    try {
      const res = await googleSignIn();
      setGoogleUser(res.user);
      setNeedsAuth(false);
      await loadDriveFiles();
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Google sign-in failed or was cancelled.',
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await googleSignOut();
    setGoogleUser(null);
    setNeedsAuth(true);
    setFiles([]);
    setSelectedMeta(null);
    setSheetRows([]);
  };

  const handleOpenSpreadsheet = async (spreadsheetId: string) => {
    const id = extractSpreadsheetId(spreadsheetId);
    if (!id) return;
    setLoadingSheet(true);
    setStatusMsg(null);
    try {
      const meta = await getSpreadsheetMetadata(id);
      setSelectedMeta(meta);
      const firstTab = meta.sheets[0]?.title || '';
      setSelectedTab(firstTab);
      if (firstTab) {
        const values = await readSheetValues(meta.spreadsheetId, firstTab);
        setSheetRows(values);
      } else {
        setSheetRows([]);
      }
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to open spreadsheet.',
      });
    } finally {
      setLoadingSheet(false);
    }
  };

  const handleTabChange = async (tabTitle: string) => {
    if (!selectedMeta) return;
    setSelectedTab(tabTitle);
    setLoadingSheet(true);
    try {
      const values = await readSheetValues(selectedMeta.spreadsheetId, tabTitle);
      setSheetRows(values);
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load sheet tab.',
      });
    } finally {
      setLoadingSheet(false);
    }
  };

  const handleExportNewSheet = async () => {
    const dataset = datasets.find((d) => d.id === selectedDatasetId) || datasets[0];
    if (!dataset) return;
    setBusyAction(true);
    setStatusMsg(null);
    try {
      const created = await createSpreadsheetWithRows(
        newSheetTitle.trim() || dataset.defaultTitle,
        dataset.sheetTabName,
        dataset.rows
      );
      setStatusMsg({
        type: 'success',
        text: `Created Google Sheet "${created.title}" with ${Math.max(0, dataset.rows.length - 1)} data rows.`,
      });
      await loadDriveFiles();
      await handleOpenSpreadsheet(created.spreadsheetId);
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Export to Google Sheets failed.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const executeConfirmedAction = async () => {
    if (!pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    setBusyAction(true);
    setStatusMsg(null);
    try {
      if (action.type === 'overwrite_sheet' && selectedMeta && selectedTab) {
        const dataset = datasets.find((d) => d.id === selectedDatasetId) || datasets[0];
        if (!dataset) return;
        await overwriteSheetValues(selectedMeta.spreadsheetId, selectedTab, dataset.rows);
        const refreshed = await readSheetValues(selectedMeta.spreadsheetId, selectedTab);
        setSheetRows(refreshed);
        setStatusMsg({
          type: 'success',
          text: `Updated "${selectedMeta.title}" (${selectedTab}) with ${dataset.rows.length} rows.`,
        });
      } else if (action.type === 'import_to_db' && onImportRows && sheetRows.length > 1) {
        const [headers, ...dataRows] = sheetRows;
        const msg = await onImportRows(headers, dataRows);
        setStatusMsg({ type: 'success', text: msg });
      }
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Operation failed.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  if (needsAuth) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3">
          <FileSpreadsheet className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-lg font-display font-bold text-slate-900">
              Google Sheets & Drive Integration
            </h2>
            <p className="text-sm text-slate-600 max-w-2xl">
              Connect your Google account to browse your Google Drive spreadsheets, export Medicine Finder inventory or comparison tables to Google Sheets, and sync updates directly.
            </p>
          </div>
        </div>

        {statusMsg && (
          <div
            className={`p-3 rounded-lg text-xs font-medium ${
              statusMsg.type === 'error'
                ? 'bg-red-50 border border-red-200 text-red-800'
                : 'bg-emerald-50 border border-emerald-200 text-emerald-800'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        <div>
          <GoogleSignInButton
            onClick={handleGoogleSignIn}
            disabled={authBusy}
            label={authBusy ? 'Connecting Google Account...' : 'Sign in with Google'}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Connected Account Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <FileSpreadsheet className="w-5 h-5 text-emerald-700 shrink-0" />
          <div>
            <div className="text-sm font-semibold text-slate-900">
              Connected to Google Sheets ({googleUser?.email || 'Google Account'})
            </div>
            <div className="text-xs text-slate-500">
              OAuth access token cached in memory for this session.
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleGoogleSignOut}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer self-start sm:self-auto"
        >
          <LogOut className="w-3.5 h-3.5" />
          Disconnect Google
        </button>
      </div>

      {statusMsg && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium flex items-center justify-between ${
            statusMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {statusMsg.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            {statusMsg.text}
          </span>
          <button type="button" onClick={() => setStatusMsg(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Export to New Google Sheet */}
      {datasets.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h3 className="text-base font-display font-bold text-slate-900">
              Export Data to a New Google Sheet
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Creates a new spreadsheet in your Google Drive populated with live records from Medicine Finder.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">Dataset to Export</label>
              <select
                value={selectedDatasetId}
                onChange={(e) => setSelectedDatasetId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50"
              >
                {datasets.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label} ({Math.max(0, d.rows.length - 1)} rows)
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-5">
              <label className="block text-xs font-medium text-slate-700 mb-1">New Spreadsheet Name</label>
              <input
                type="text"
                value={newSheetTitle}
                onChange={(e) => setNewSheetTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="md:col-span-3">
              <button
                type="button"
                disabled={busyAction}
                onClick={handleExportNewSheet}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-4 h-4" />
                {busyAction ? 'Exporting...' : 'Create Google Sheet'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Browse Drive Spreadsheets & Sheet Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-bold text-slate-900">Your Google Spreadsheets</h3>
            <button
              type="button"
              onClick={loadDriveFiles}
              disabled={loadingFiles}
              className="p-1.5 text-slate-500 hover:text-sky-700 rounded cursor-pointer"
              aria-label="Refresh spreadsheets"
            >
              <RefreshCw className={`w-4 h-4 ${loadingFiles ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={manualUrlOrId}
              onChange={(e) => setManualUrlOrId(e.target.value)}
              placeholder="Paste Sheet URL or ID..."
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
            />
            <button
              type="button"
              onClick={() => handleOpenSpreadsheet(manualUrlOrId)}
              className="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer shrink-0"
            >
              Open
            </button>
          </div>

          {loadingFiles ? (
            <div className="h-32 bg-slate-50 rounded-lg animate-pulse" />
          ) : files.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">
              No spreadsheets found in Drive yet. Create one above to get started.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {files.map((file) => {
                const isSelected = selectedMeta?.spreadsheetId === file.id;
                return (
                  <li key={file.id}>
                    <button
                      type="button"
                      onClick={() => handleOpenSpreadsheet(file.id)}
                      className={`w-full text-left py-2.5 px-2 rounded-lg transition-colors cursor-pointer ${
                        isSelected ? 'bg-sky-50 text-sky-800' : 'hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <div className="text-xs font-semibold truncate">{file.name}</div>
                      {file.modifiedTime && (
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          {file.modifiedTime.slice(0, 10)}
                        </div>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          {!selectedMeta ? (
            <div className="py-12 text-center space-y-2">
              <FileSpreadsheet className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="text-sm font-medium text-slate-700">Select a spreadsheet to inspect or sync</div>
              <p className="text-xs text-slate-500">
                Sheet tab names are loaded automatically from spreadsheet metadata.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-display font-bold text-slate-900 truncate">
                      {selectedMeta.title}
                    </h3>
                    <a
                      href={selectedMeta.spreadsheetUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sky-700 hover:text-sky-800 shrink-0"
                      aria-label="Open in Google Sheets"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                  <div className="flex items-center gap-2 mt-1.5">
                    <label className="text-xs text-slate-500">Sheet Tab:</label>
                    <select
                      value={selectedTab}
                      onChange={(e) => handleTabChange(e.target.value)}
                      className="px-2.5 py-1 text-xs border border-slate-200 rounded-md bg-slate-50"
                    >
                      {selectedMeta.sheets.map((tab) => (
                        <option key={tab.sheetId} value={tab.title}>
                          {tab.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  {datasets.length > 0 && (
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => {
                        const ds = datasets.find((d) => d.id === selectedDatasetId) || datasets[0];
                        setPendingAction({
                          type: 'overwrite_sheet',
                          title: `Overwrite "${selectedMeta.title}" (${selectedTab})?`,
                          description: `This will clear existing cells in tab "${selectedTab}" of "${selectedMeta.title}" and write ${ds.rows.length} rows from "${ds.label}". This action modifies your Google Sheet.`,
                          confirmLabel: 'Confirm Overwrite',
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Sync Dataset to This Tab
                    </button>
                  )}

                  {onImportRows && sheetRows.length > 1 && (
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() =>
                        setPendingAction({
                          type: 'import_to_db',
                          title: `Import Inventory Updates from "${selectedTab}"?`,
                          description: `This will read ${sheetRows.length - 1} data rows from "${selectedMeta.title}" (${selectedTab}) and update matching medicine prices and stock quantities in your Medicine Finder pharmacy inventory.`,
                          confirmLabel: 'Confirm Import',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Import Rows to Inventory
                    </button>
                  )}
                </div>
              </div>

              {importHint && (
                <p className="text-xs text-slate-500">{importHint}</p>
              )}

              {loadingSheet ? (
                <div className="h-44 bg-slate-50 rounded-lg animate-pulse" />
              ) : sheetRows.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  The selected sheet tab "{selectedTab}" is currently empty.
                </p>
              ) : (
                <div className="overflow-x-auto max-h-96 border border-slate-200 rounded-lg">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 sticky top-0">
                      <tr className="border-b border-slate-200 text-slate-600 font-semibold">
                        {sheetRows[0].map((header, idx) => (
                          <th key={idx} className="py-2 px-3 whitespace-nowrap">
                            {header || `Col ${idx + 1}`}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sheetRows.slice(1, 51).map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50">
                          {sheetRows[0].map((_, cIdx) => (
                            <td key={cIdx} className="py-2 px-3 text-slate-700 whitespace-nowrap font-mono tabular-nums">
                              {row[cIdx] ?? ''}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Explicit Confirmation Dialog for Mutating Operations */}
      {pendingAction && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-display font-bold text-slate-900">{pendingAction.title}</h3>
            <p className="text-sm text-slate-600 leading-relaxed">{pendingAction.description}</p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="px-4 py-2 text-sm text-slate-700 border border-slate-200 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeConfirmedAction}
                className="px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer"
              >
                {pendingAction.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
