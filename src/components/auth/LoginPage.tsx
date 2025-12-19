import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../ui/card';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Button } from '../ui/button';
import { Alert, AlertDescription } from '../ui/alert';
import { apiService } from '../../api/ApiService';
import { Mail, Lock, FileText } from 'lucide-react';

interface LoginPageProps {
  onLoginSuccess: (tokenOrUser: any, email: string) => void;
}

export default function LoginPage({ onLoginSuccess }: LoginPageProps) {
  const [email, setEmail] = useState('admin@system.com');
  const [password, setPassword] = useState('admin123');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const result = await apiService.login({ email, password });

      // Optionally store token if backend returns one
      if (result?.token) {
        localStorage.setItem('auth_token', result.token);
      }

      onLoginSuccess(result, email);
    } catch (err) {
      console.error('Login failed', err);
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to login. Please check your credentials and try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-slate-50 via-slate-100 to-slate-200">
      <Card className="w-full max-w-md overflow-hidden shadow-2xl border-0 bg-white">
        {/* Top blue header */}
        <div className="bg-blue-600 px-6 py-5 flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-blue-500/90 flex items-center justify-center shadow-lg border border-white/10">
            <FileText className="w-7 h-7 text-white" />
          </div>
          <div>
            <p className="text-xs text-blue-100 uppercase tracking-[0.14em]">Municipal GIS</p>
            <p className="text-lg font-semibold text-white leading-tight">DDN Management System</p>
          </div>
        </div>

        <CardHeader className="pb-4 pt-6">
          <CardTitle className="text-2xl font-semibold text-slate-900 tracking-tight">
            Welcome Back
          </CardTitle>
          <CardDescription className="text-slate-500 text-sm mt-1">
            Enter your credentials to access the system.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-5 pt-2">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-slate-700 text-xs font-medium">
                Email Address
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                  <Mail className="w-4 h-4" />
                </span>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9 bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus-visible:ring-blue-500 focus-visible:ring-2 focus-visible:border-transparent rounded-xl h-11"
                  placeholder="admin@system.com"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-slate-700 text-xs font-medium">
                Password
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                  <Lock className="w-4 h-4" />
                </span>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9 bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus-visible:ring-blue-500 focus-visible:ring-2 focus-visible:border-transparent rounded-xl h-11"
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-3">
            <Button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-500 text-sm font-semibold shadow-[0_10px_30px_rgba(37,99,235,0.55)] hover:shadow-[0_14px_40px_rgba(59,130,246,0.7)] transition-all rounded-full h-11"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Signing in…' : 'Sign in'}
            </Button>
            <p className="text-[11px] text-slate-500 text-center pb-1">
              Demo: <span className="font-mono text-slate-700">admin@system.com / admin123</span>
            </p>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}


