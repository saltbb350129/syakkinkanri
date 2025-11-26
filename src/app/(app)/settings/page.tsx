'use client';

import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function SettingsPage() {

  return (
    <>
      <PageHeader
        title="設定"
        description="アプリケーション全体の設定と個人設定を行います。"
      />
      <div className="max-w-2xl mx-auto grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>手数料管理</CardTitle>
            <CardDescription>
              借金に対する全体的または個別の手数料を設定します。これらの設定は新しい借金に適用されます。
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid w-full max-w-sm items-center gap-2">
              <Label htmlFor="late-fee">全体的な延滞手数料 (%)</Label>
              <Input id="late-fee" type="number" placeholder="例: 5" defaultValue="5" />
              <p className="text-sm text-muted-foreground">延滞額のパーセンテージを延滞手数料として請求します。</p>
            </div>
          </CardContent>
          <CardFooter>
            <Button className="btn-gradient">変更を保存</Button>
          </CardFooter>
        </Card>
      </div>
    </>
  );
}
