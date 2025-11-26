'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle, Loader, Sparkles } from 'lucide-react';
import { analyzeDelinquencies } from '@/app/actions/kashikanri';
import { delinquencyAlerts } from '@/lib/data';
import { Skeleton } from '@/components/ui/skeleton';

export function DelinquencyAnalyzer() {
  const [isPending, startTransition] = useTransition();
  const [summary, setSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAnalysis = () => {
    startTransition(async () => {
      setError(null);
      const result = await analyzeDelinquencies({ alerts: delinquencyAlerts });
      if (result.success) {
        setSummary(result.summary);
      } else {
        setError(result.error ?? 'An unknown error occurred.');
      }
    });
  };

  return (
    <Card className="col-span-1 lg:col-span-3">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Sparkles className="h-6 w-6 text-primary" />
          <CardTitle>AI Delinquency Summary</CardTitle>
        </div>
        <CardDescription>
          Use generative AI to get a concise summary of critical overdue loans.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {summary || isPending || error ? (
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
              <blockquote className="border-l-2 border-primary pl-4 italic text-muted-foreground">
                {summary}
              </blockquote>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSummary(null);
                setError(null);
              }}
            >
              Start Over
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-4">
            <p className="text-sm text-muted-foreground">
              Analyze {delinquencyAlerts.length} current delinquency alerts to identify risks.
            </p>
            <Button onClick={handleAnalysis} disabled={isPending} className="btn-gradient">
              {isPending ? (
                <Loader className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="mr-2 h-4 w-4" />
              )}
              Analyze Delinquencies
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
