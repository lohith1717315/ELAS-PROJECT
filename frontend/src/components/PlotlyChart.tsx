import type { Data, Layout } from "plotly.js";
import type * as PlotlyTypes from "plotly.js";
import Plotly from "plotly.js-dist-min";
import createPlotlyComponent from "react-plotly.js/factory";
import { Component, type ReactNode } from "react";

const Plot = createPlotlyComponent(
  Plotly as unknown as typeof PlotlyTypes,
);

export interface PlotlyFigureJson {
  data?: Data[];
  layout?: Partial<Layout>;
}

interface ServerPlotlyFigureProps {
  figure: PlotlyFigureJson;
  fallbackHeight?: number;
}

interface BoundaryState {
  hasError: boolean;
}

class PlotErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  BoundaryState
> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

export function ServerPlotlyFigure({
  figure,
  fallbackHeight = 360,
}: ServerPlotlyFigureProps) {
  const data = figure?.data ?? [];
  const layout = figure?.layout ?? {};
  const height =
    typeof layout.height === "number" ? layout.height : fallbackHeight;

  if (!data.length) {
    return (
      <p className="text-sm text-slate-500">
        No chart data from model pipeline.
      </p>
    );
  }

  return (
    <PlotErrorBoundary
      fallback={
        <p className="rounded-lg border border-rose-400/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          Plotly chart failed to render. SHAP tables and native waterfall image
          are still valid.
        </p>
      }
    >
      <Plot
        data={data}
        layout={{ ...layout, autosize: true }}
        config={{ displayModeBar: false, responsive: true }}
        style={{ width: "100%", height }}
        useResizeHandler
      />
    </PlotErrorBoundary>
  );
}