import { useState } from 'react';
import { DashboardLayout } from '@/components/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Upload, Download, Users, CheckCircle, XCircle } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

interface UserImportData {
  email: string;
  full_name: string;
  role: 'admin' | 'manager' | 'team_lead' | 'team_member';
  department?: string;
  years_experience?: number;
  bio?: string;
}

interface ImportResult {
  email: string;
  status: 'success' | 'error';
  message: string;
}

export default function BulkUserImport() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [results, setResults] = useState<ImportResult[]>([]);

  // Check if user has permission
  if (!profile || (profile.role !== 'admin' && profile.role !== 'manager')) {
    navigate('/dashboard');
    return null;
  }

  const downloadTemplate = () => {
    const template = `email,full_name,role,department,years_experience,bio
john.doe@example.com,John Doe,team_member,Engineering,5,Software developer with 5 years experience
jane.smith@example.com,Jane Smith,team_lead,Marketing,8,Marketing team lead
bob.wilson@example.com,Bob Wilson,manager,Operations,10,Operations manager`;

    const blob = new Blob([template], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'user_import_template.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const parseCSV = (text: string): UserImportData[] => {
    const lines = text.trim().split('\n');
    const headers = lines[0].split(',').map(h => h.trim());
    
    return lines.slice(1).map(line => {
      const values = line.split(',').map(v => v.trim());
      const user: any = {};
      
      headers.forEach((header, index) => {
        const value = values[index];
        if (header === 'years_experience') {
          user[header] = value ? parseFloat(value) : undefined;
        } else {
          user[header] = value || undefined;
        }
      });
      
      return user as UserImportData;
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      if (selectedFile.type !== 'text/csv' && !selectedFile.name.endsWith('.csv')) {
        toast({
          variant: 'destructive',
          title: 'Invalid file type',
          description: 'Please upload a CSV file',
        });
        return;
      }
      setFile(selectedFile);
      setResults([]);
    }
  };

  const handleImport = async () => {
    if (!file) {
      toast({
        variant: 'destructive',
        title: 'No file selected',
        description: 'Please select a CSV file to import',
      });
      return;
    }

    setImporting(true);

    try {
      const text = await file.text();
      const users = parseCSV(text);

      const { data, error } = await supabase.functions.invoke('bulk-create-users', {
        body: { users },
      });

      if (error) throw error;

      setResults(data.results);
      
      const successCount = data.results.filter((r: any) => r.status === 'success').length;
      const errorCount = data.results.filter((r: any) => r.status === 'error').length;

      toast({
        title: 'Import completed',
        description: `${successCount} users created successfully, ${errorCount} errors`,
      });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Import failed',
        description: error.message,
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <DashboardLayout title="Bulk User Import">
      <div className="space-y-6">
        <Card className="shadow-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              Import Users from CSV
            </CardTitle>
            <CardDescription>
              Upload a CSV file to create multiple user accounts at once
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Template Download */}
            <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
              <div>
                <h3 className="font-medium">Download CSV Template</h3>
                <p className="text-sm text-muted-foreground">
                  Get a template file with the correct format
                </p>
              </div>
              <Button onClick={downloadTemplate} variant="outline">
                <Download className="h-4 w-4 mr-2" />
                Download Template
              </Button>
            </div>

            {/* File Upload */}
            <div className="space-y-2">
              <Label htmlFor="csv-file">Upload CSV File</Label>
              <div className="flex gap-4">
                <Input
                  id="csv-file"
                  type="file"
                  accept=".csv"
                  onChange={handleFileChange}
                  className="flex-1"
                />
                <Button
                  onClick={handleImport}
                  disabled={!file || importing}
                  className="bg-gradient-primary"
                >
                  <Upload className="h-4 w-4 mr-2" />
                  {importing ? 'Importing...' : 'Import Users'}
                </Button>
              </div>
              {file && (
                <p className="text-sm text-muted-foreground">
                  Selected: {file.name}
                </p>
              )}
            </div>

            {/* Instructions */}
            <div className="p-4 bg-muted/50 rounded-lg space-y-2">
              <h3 className="font-medium">CSV Format Requirements:</h3>
              <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
                <li>Required columns: email, full_name, role</li>
                <li>Optional columns: department, years_experience, bio</li>
                <li>Valid roles: admin, manager, team_lead, team_member</li>
                <li>First row must contain column headers</li>
                <li>Use commas to separate values</li>
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* Import Results */}
        {results.length > 0 && (
          <Card className="shadow-elevated">
            <CardHeader>
              <CardTitle>Import Results</CardTitle>
              <CardDescription>
                {results.filter(r => r.status === 'success').length} successful,{' '}
                {results.filter(r => r.status === 'error').length} failed
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {results.map((result, index) => (
                  <div
                    key={index}
                    className={`flex items-start gap-3 p-3 rounded-lg ${
                      result.status === 'success'
                        ? 'bg-green-500/10 border border-green-500/20'
                        : 'bg-destructive/10 border border-destructive/20'
                    }`}
                  >
                    {result.status === 'success' ? (
                      <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="h-5 w-5 text-destructive flex-shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{result.email}</p>
                      <p className="text-sm text-muted-foreground">{result.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
