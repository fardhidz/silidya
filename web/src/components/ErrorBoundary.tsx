import { Component, type ReactNode } from "react";
import { ErrorState } from "./State";

type Props = { children: ReactNode; resetKey?: string };
type S = { error: Error | null };

/** Menangkap galat render (mis. WebGL tak tersedia di ponsel lama) agar aplikasi tidak layar-putih. */
export default class ErrorBoundary extends Component<Props, S> {
  state: S = { error: null };
  static getDerivedStateFromError(error: Error): S { return { error }; }
  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }
  render() {
    if (this.state.error) {
      return <div className="page"><ErrorState error={this.state.error} onRetry={() => this.setState({ error: null })} /></div>;
    }
    return this.props.children;
  }
}
