import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui';
import { type AppError, normalizeError } from '@/lib/utils';

export interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: AppError | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = {
    error: null,
  };

  public static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      error: normalizeError(error),
    };
  }

  public override componentDidCatch(_error: Error, _errorInfo: ErrorInfo): void {
    // Error state is captured in getDerivedStateFromError for safe UI rendering.
  }

  private handleReset = (): void => {
    this.setState({ error: null });
  };

  public override render(): ReactNode {
    if (this.state.error !== null) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F5F6F8] p-6 dark:bg-[#0C0D10]">
          <Card className="w-full max-w-lg border-[#FDA29B] dark:border-[#542225]">
            <CardHeader>
              <div className="flex items-center gap-2 text-[#B42318] dark:text-[#F97066]">
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                <CardTitle>Application Error</CardTitle>
              </div>
              <CardDescription>{this.state.error.userMessage}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="rounded-[4px] border border-[#E4E7EC] bg-[#F9FAFB] p-3 font-mono text-xs text-[#374151] dark:border-[#232733] dark:bg-[#0F1117] dark:text-[#D1D5DB]">
                {this.state.error.code}: {this.state.error.message}
              </p>
              <Button variant="primary" onClick={this.handleReset}>
                Reload Workspace
              </Button>
            </CardContent>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
