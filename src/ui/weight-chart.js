import {
  Chart,
  CategoryScale,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from "chart.js";
import { fmt, num } from "./components.js";
import { weightSeries } from "./trends.js";

Chart.register(
  CategoryScale,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
);

export function updateWeightChartTheme(chart) {
  const styles = getComputedStyle(document.documentElement);
  const accent = styles.getPropertyValue("--color-accent").trim();
  const text = styles.getPropertyValue("--color-text-secondary").trim();
  const border = styles.getPropertyValue("--color-border").trim();
  const weighing = styles.getPropertyValue("--color-data3").trim();
  chart.data.datasets[0].pointBackgroundColor = weighing;
  chart.data.datasets[0].pointBorderColor = weighing;
  chart.data.datasets[1].borderColor = accent;
  chart.options.scales.x.ticks.color = text;
  chart.options.scales.y.ticks.color = text;
  chart.options.scales.x.grid.color = border;
  chart.options.scales.y.grid.color = border;
  chart.update("none");
}

export function createWeightChart(canvas, weights, date, span, openDay) {
  const points = weightSeries(weights, date, span);
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  const chart = new Chart(canvas, {
    type: "line",
    data: {
      labels: points.map((point) => fmt(point.date)),
      datasets: [
        {
          label: "Pesée",
          data: points.map((point) => point.kg),
          showLine: false,
          pointRadius: 4,
          pointHitRadius: 8,
        },
        {
          label: "Moyenne sur 7 jours",
          data: points.map((point) => point.average),
          pointRadius: 0,
          borderWidth: 2,
          spanGaps: false,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        tooltip: {
          callbacks: {
            label: (context) =>
              `${context.dataset.label} · ${num(context.parsed.y)} kg`,
          },
        },
      },
      scales: {
        x: { offset: true, ticks: { maxTicksLimit: 7 }, grid: {} },
        y: {
          ticks: { callback: (value) => `${num(value)} kg` },
          grid: {},
        },
      },
      onClick: (event, _elements, current) => {
        const index = Math.round(current.scales.x.getValueForPixel(event.x));
        if (points[index]) queueMicrotask(() => openDay(points[index].date));
      },
    },
  });
  updateWeightChartTheme(chart);
  return chart;
}
