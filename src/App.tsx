import { MotionConfig } from 'framer-motion';
import { useCallback, useState } from 'react';
import { BreakdownView } from './components/BreakdownView';
import { ColumnMapperModal } from './components/ColumnMapperModal';
import { PasswordModal } from './components/PasswordModal';
import { UnwrappingInterstitial } from './components/UnwrappingInterstitial';
import { UploadHero } from './components/UploadHero';
import { WrappedStoryPlayer } from './components/WrappedStoryPlayer';
import { computeWrappedAnalytics } from './lib/analytics/engine';
import { trackEvent } from './lib/analytics/telemetry';
import { buildStatementFromRows, parseStatementFile } from './lib/parsers';
import type { BankId, ColumnMapping, ParseResult, WrappedAnalytics } from './types/statement';

type ViewMode = 'upload' | 'unwrapping' | 'wrapped' | 'breakdown';

interface PendingMappingState {
  fileName: string;
  fileType: 'pdf' | 'csv' | 'xlsx';
  headers: string[];
  previewRows: string[][];
  allRows: string[][];
  detectedBank: BankId;
  currency: string;
  currencySymbol: string;
}

export function App() {
  const [view, setView] = useState<ViewMode>('upload');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<{ message: string; details?: string; diagnostics?: string } | null>(null);
  const [analytics, setAnalytics] = useState<WrappedAnalytics | null>(null);
  const [hideAmounts, setHideAmounts] = useState(false);

  const [pendingPasswordFile, setPendingPasswordFile] = useState<{
    file: File;
    incorrectPassword?: boolean;
  } | null>(null);

  const [pendingMapping, setPendingMapping] = useState<PendingMappingState | null>(null);

  const handleFinishUnwrapping = useCallback(() => {
    setView('wrapped');
  }, []);

  const handleParseResult = (result: ParseResult, file: File) => {
    if (result.status === 'success') {
      const computed = computeWrappedAnalytics(result.statement);
      trackEvent('statement_unwrapped', {
        bank: result.statement.bank.id,
        fileType: result.statement.fileType,
      });
      setAnalytics(computed);
      setPendingPasswordFile(null);
      setPendingMapping(null);
      setError(null);
      setView('unwrapping');
      return;
    }

    if (result.status === 'needs_password') {
      setPendingPasswordFile({
        file,
        incorrectPassword: result.incorrectPassword,
      });
      return;
    }

    if (result.status === 'needs_mapping') {
      const lowerName = file.name.toLowerCase();
      const fileType = lowerName.endsWith('.pdf') ? 'pdf' : lowerName.endsWith('.csv') ? 'csv' : 'xlsx';
      trackEvent('column_mapper_opened', {
        bank: result.detectedBank,
        fileType,
      });
      setPendingMapping({
        fileName: result.fileName,
        fileType,
        headers: result.headers,
        previewRows: result.previewRows,
        allRows: result.allRows,
        detectedBank: result.detectedBank,
        currency: result.currency,
        currencySymbol: result.currencySymbol,
      });
      return;
    }

    const ext = file.name.split('.').pop()?.toLowerCase() ?? 'unknown';
    trackEvent('parse_failed', { fileType: ext });
    setError({ message: result.message, details: result.details, diagnostics: result.diagnostics });
  };

  const handleFileSelect = async (file: File) => {
    setError(null);
    setIsLoading(true);
    try {
      const result = await parseStatementFile(file);
      handleParseResult(result, file);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordSubmit = async (password: string) => {
    if (!pendingPasswordFile) return;
    setIsLoading(true);
    try {
      const result = await parseStatementFile(pendingPasswordFile.file, { password });
      handleParseResult(result, pendingPasswordFile.file);
    } finally {
      setIsLoading(false);
    }
  };

  const handleMappingConfirm = (mapping: ColumnMapping) => {
    if (!pendingMapping) return;
    const result = buildStatementFromRows({
      rows: pendingMapping.allRows,
      mapping,
      bankId: pendingMapping.detectedBank,
      currency: pendingMapping.currency,
      currencySymbol: pendingMapping.currencySymbol,
      fileName: pendingMapping.fileName,
      fileType: pendingMapping.fileType,
    });

    if (result.status === 'success') {
      trackEvent('statement_unwrapped', {
        bank: result.statement.bank.id,
        fileType: result.statement.fileType,
        mapped: true,
      });
      setAnalytics(computeWrappedAnalytics(result.statement));
      setPendingMapping(null);
      setError(null);
      setView('unwrapping');
    } else if (result.status === 'error') {
      setPendingMapping(null);
      setError({ message: result.message, details: result.details, diagnostics: result.diagnostics });
    }
  };

  const handleReset = () => {
    setAnalytics(null);
    setError(null);
    setView('upload');
  };

  return (
    <MotionConfig reducedMotion="user">
      {view === 'upload' && (
        <UploadHero
          isLoading={isLoading}
          error={error}
          onFileSelect={handleFileSelect}
          onDismissError={() => setError(null)}
        />
      )}

      {view === 'unwrapping' && analytics && (
        <UnwrappingInterstitial
          analytics={analytics}
          onComplete={handleFinishUnwrapping}
        />
      )}

      {view === 'wrapped' && analytics && (
        <WrappedStoryPlayer
          analytics={analytics}
          hideAmounts={hideAmounts}
          onToggleHideAmounts={() => setHideAmounts((h) => !h)}
          onOpenBreakdown={() => setView('breakdown')}
          onReset={handleReset}
        />
      )}

      {view === 'breakdown' && analytics && (
        <BreakdownView
          analytics={analytics}
          hideAmounts={hideAmounts}
          onToggleHideAmounts={() => setHideAmounts((h) => !h)}
          onBackToStory={() => setView('wrapped')}
          onReset={handleReset}
        />
      )}

      {pendingPasswordFile && (
        <PasswordModal
          fileName={pendingPasswordFile.file.name}
          incorrectPassword={pendingPasswordFile.incorrectPassword}
          isSubmitting={isLoading}
          onSubmit={handlePasswordSubmit}
          onCancel={() => setPendingPasswordFile(null)}
        />
      )}

      {pendingMapping && (
        <ColumnMapperModal
          fileName={pendingMapping.fileName}
          headers={pendingMapping.headers}
          previewRows={pendingMapping.previewRows}
          onConfirm={handleMappingConfirm}
          onCancel={() => setPendingMapping(null)}
        />
      )}
    </MotionConfig>
  );
}

export default App;
