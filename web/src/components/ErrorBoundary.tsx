import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "./ui/primitives";

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || "Unexpected rendering error" };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-danger/15 text-danger mb-4">
            <AlertTriangle className="h-8 w-8" />
          </div>
          <h1 className="font-display text-2xl font-bold text-foreground">
            Something hit a wrong note
          </h1>
          <p className="mt-2 max-w-md text-sm text-muted">{this.state.message}</p>
          <Button
            className="mt-6"
            onClick={() => {
              this.setState({ hasError: false, message: "" });
              window.location.reload();
            }}
          >
            <RefreshCw className="h-4 w-4" /> Reload MusicManager
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
