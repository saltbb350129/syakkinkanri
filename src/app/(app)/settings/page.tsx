import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function SettingsPage() {
  return (
    <>
      <PageHeader
        title="Settings"
        description="Configure application-wide settings and preferences."
      />
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle>Fee Management</CardTitle>
            <CardDescription>
              Set up global or individual fees for loans. These settings will apply to new loans.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid w-full max-w-sm items-center gap-2">
              <Label htmlFor="late-fee">Global Late Fee (%)</Label>
              <Input id="late-fee" type="number" placeholder="e.g., 5" defaultValue="5" />
              <p className="text-sm text-muted-foreground">A percentage of the overdue amount to be charged as a late fee.</p>
            </div>
          </CardContent>
          <CardFooter>
            <Button className="btn-gradient">Save Changes</Button>
          </CardFooter>
        </Card>
      </div>
    </>
  );
}
