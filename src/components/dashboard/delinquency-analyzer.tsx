'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle, Loader2, Sparkles } from 'lucide-react';
import { analyzeDelinquencies } from '@/app/actions/kashikanri';
import { Skeleton } from '@/components/ui/skeleton';
import type { DelinquencyAlert } from '@/lib/types';

type DelinquencyAnalyzerProps = {
  alerts: DelinquencyAlert[];
  isLoading: boolean;
};

export function DelinquencyAnalyzer({ alerts, isLoading }: DelinquencyAnalyzerProps) {
  const [isPending, startTransition] = useTransition();
  const [summary, setSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAnalysis = () => {
    startTransition(async () => {
      setError(null);
      setSummary(null);
      if (alerts.length === 0) {
        setError('分析対象の延滞アラートがありません。');
        return;
      }
      const result = await analyzeDelinquencies({ alerts });
      if (result.success) {
        setSummary(result.summary);
      } else {
        setError(result.error ?? '不明なエラーが発生しました。');
      }
    });
  };

  return (
    <Card className="col-span-1 lg:col-span-4">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Sparkles className="h-6 w-6 text-primary" />
          <CardTitle>AIによる延滞概要</CardTitle>
        </div>
        <CardDescription>
          生成AIを使用して、重要な延滞ローンの簡潔な概要を取得します。
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
           <Skeleton className="h-20 w-full" />
        ) : summary || isPending || error ? (
          <div className="space-y-4">
            {isPending && (
              <div className="space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            )}
            {error && (
              <div className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="h-5 w-5" />
                <p>{error}</p>
              </div>
            )}
            {summary && (
              <>
                <blockquote className="border-l-2 border-primary pl-4 italic text-muted-foreground">
                  {summary}
                </blockquote>
                 <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                        setSummary(null);
                        setError(null);
                    }}
                    >
                    やり直す
                </Button>
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-start gap-4">
             {alerts.length > 0 ? (
                 <p className="text-sm text-muted-foreground">
                    {alerts.length}件の現在の延滞アラートを分析してリスクを特定します。
                </p>
             ) : (
                <p className="text-sm text-muted-foreground">
                    現在、分析対象の延滞アラートはありません。
                </p>
             )}
            <Button onClick={handleAnalysis} disabled={isPending || alerts.length === 0} className="btn-gradient">
              {isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="mr-2 h-4 w-4" />
              )}
              延滞を分析
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
